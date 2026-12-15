'use strict';

const path = require('node:path');
const { Document, Packer, Paragraph, HeadingLevel } = require('docx');
const ExcelJS = require('exceljs');
const PptxGenJS = require('pptxgenjs');

const MIME = {
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};

function textLines(value) {
  return String(value || '').replace(/\r\n?/g, '\n').split('\n').slice(0, 2000);
}

function csvRows(value) {
  return textLines(value).filter(line => line.trim()).map(line => line.split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(cell => cell.trim().replace(/^"|"$/g, '').replace(/""/g, '"')));
}

async function createOfficeArtifact(filename, content) {
  const ext = path.extname(filename).toLowerCase();
  const source = String(content || '');
  if (!MIME[ext]) throw new Error('Unsupported Office format');

  if (ext === '.docx') {
    const children = textLines(source).map(line => {
      const trimmed = line.trim();
      if (!trimmed) return new Paragraph({ text: '' });
      if (/^###?\s+/.test(trimmed)) return new Paragraph({ text: trimmed.replace(/^###?\s+/, ''), heading: HeadingLevel.HEADING_1 });
      if (/^##\s+/.test(trimmed)) return new Paragraph({ text: trimmed.replace(/^##\s+/, ''), heading: HeadingLevel.HEADING_2 });
      if (/^[-*]\s+/.test(trimmed)) return new Paragraph({ text: trimmed.replace(/^[-*]\s+/, ''), bullet: { level: 0 } });
      return new Paragraph({ text: trimmed });
    });
    const doc = new Document({ creator: 'SAQR AI', title: path.basename(filename, ext), sections: [{ children }] });
    return { buffer: await Packer.toBuffer(doc), mime: MIME[ext] };
  }

  if (ext === '.xlsx') {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'SAQR AI';
    const sheet = workbook.addWorksheet('صقر');
    let rows;
    try {
      const parsed = JSON.parse(source);
      if (Array.isArray(parsed) && parsed.length && parsed.every(row => row && typeof row === 'object' && !Array.isArray(row))) {
        const headers = [...new Set(parsed.flatMap(row => Object.keys(row)))].slice(0, 40);
        sheet.addRow(headers);
        for (const row of parsed.slice(0, 2000)) sheet.addRow(headers.map(key => row[key] == null ? '' : String(row[key]).slice(0, 32000)));
        rows = true;
      }
    } catch {}
    if (!rows) {
      const parsedRows = csvRows(source);
      for (const row of parsedRows) sheet.addRow(row.slice(0, 40).map(cell => cell.slice(0, 32000)));
    }
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.columns.forEach(column => { column.width = 22; });
    sheet.getRow(1).font = { bold: true };
    return { buffer: Buffer.from(await workbook.xlsx.writeBuffer()), mime: MIME[ext] };
  }

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'SAQR AI';
  pptx.subject = 'مستند تم إنشاؤه بواسطة صقر';
  pptx.theme = { headFontFace: 'Arial', bodyFontFace: 'Arial', lang: 'ar-SA' };
  const lines = textLines(source).filter(line => line.trim());
  const title = (lines.shift() || path.basename(filename, ext)).replace(/^#+\s*/, '').slice(0, 120);
  let slide = pptx.addSlide();
  slide.background = { color: 'FFFFFF' };
  slide.addText(title, { x: 0.6, y: 0.5, w: 12.1, h: 1.0, fontFace: 'Arial', fontSize: 26, bold: true, align: 'right', color: '111111', margin: 0.08 });
  let body = [];
  const addBodySlide = () => {
    if (!body.length) return;
    const current = pptx.addSlide();
    current.background = { color: 'FFFFFF' };
    current.addText(body.join('\n'), { x: 0.8, y: 0.7, w: 11.7, h: 5.8, fontFace: 'Arial', fontSize: 19, breakLine: false, align: 'right', valign: 'mid', color: '222222', bullet: { indent: 18 }, paraSpaceAfterPt: 14, margin: 0.15 });
    body = [];
  };
  for (const line of lines) {
    if (/^#{1,3}\s+/.test(line) && body.length) addBodySlide();
    body.push(line.replace(/^#{1,3}\s*/, '').replace(/^[-*]\s*/, '• ').slice(0, 500));
    if (body.length >= 7) addBodySlide();
  }
  addBodySlide();
  return { buffer: Buffer.from(await pptx.write({ outputType: 'nodebuffer' })), mime: MIME[ext] };
}

module.exports = { createOfficeArtifact, MIME };
