'use strict';

// Curated public knowledge shipped with SAQR. Each user's copy is persisted
// in their own authenticated snapshot; this bootstrap does not depend on a
// third-party crawler being reachable during the first chat.
const BUILTIN_KNOWLEDGE_SOURCES = Object.freeze([
  Object.freeze({
    id: 'saqr-builtin-deep-learning-ar',
    title: 'التعلّم العميق — ملخص مرجعي من ويكيبيديا',
    url: 'https://ar.wikipedia.org/wiki/تعلم_عميق',
    sourceType: 'builtin-curated',
    text: [
      'التعلّم العميق فرع من فروع تعلّم الآلة، وهو بدوره أحد مجالات الذكاء الاصطناعي. يعتمد على نماذج ذات طبقات متعددة تتعلم تمثيلات متدرجة للبيانات، بدل الاعتماد فقط على ميزات يحددها الإنسان يدويًا.',
      'تشير كلمة «عميق» إلى تعدد طبقات المعالجة في الشبكة العصبية. تحوّل الطبقات البيانات تدريجيًا من تمثيلات أولية إلى أنماط أكثر تجريدًا؛ ففي تحليل الصور قد تتعلم الطبقات الأولى اكتشاف الحواف والأشكال، ثم تتعلم طبقات لاحقة تركيب هذه السمات للتعرف على عناصر أكثر تعقيدًا.',
      'تُدرّب نماذج التعلّم العميق على البيانات باستخدام خوارزميات تحسين، ويمكن أن تعمل بأساليب تعلّم مراقب أو شبه مراقب أو غير مراقب. ويعتمد نجاحها على جودة البيانات، وبنية النموذج، وطريقة التدريب، والقدرة الحاسوبية المتاحة.',
      'من البنى الشائعة الشبكات العصبية الالتفافية، والشبكات المتكررة، والمحولات. وتشمل التطبيقات الرؤية الحاسوبية، والتعرّف على الكلام، ومعالجة اللغة الطبيعية، والترجمة الآلية، وتحليل الصور الطبية، وأنظمة التوصية.',
      'استُلهمت الشبكات العصبية الاصطناعية تاريخيًا من بعض أفكار معالجة المعلومات في الأنظمة البيولوجية، لكنها ليست محاكاة مطابقة للدماغ البشري ولا ينبغي وصفها بأنها تفهم بالطريقة البشرية.',
      'المصدر المرجعي: ويكيبيديا العربية، مقالة «تعلّم عميق». هذا ملخص محرر بصياغة مستقلة وليس نقلًا حرفيًا للمقال. https://ar.wikipedia.org/wiki/تعلم_عميق'
    ].join('\\n\\n')
  })
]);

function canonicalUrl(value) {
  try {
    const url = new URL(value);
    url.hash = '';
    return url.toString().replace(/\\/+$/, '');
  } catch {
    return String(value || '').replace(/\\/+$/, '');
  }
}

async function seedBuiltinKnowledge(engine) {
  if (!engine || !engine.knowledge || typeof engine.knowledge.addSource !== 'function' ||
      typeof engine.save !== 'function') {
    throw new TypeError('A loaded SAQR engine with persistent storage is required');
  }
  const results = [];
  for (const source of BUILTIN_KNOWLEDGE_SOURCES) {
    const target = canonicalUrl(source.url);
    const existing = [...engine.knowledge.sources.values()].find(item =>
      item.id === source.id || canonicalUrl(item.url) === target
    );
    if (existing) {
      const existingChunks = engine.knowledge.chunkIds && engine.knowledge.chunkIds.get(existing.id);
      if (Array.isArray(existingChunks) && existingChunks.length > 0) {
        results.push({ id: source.id, status: 'already_indexed', title: existing.title, url: existing.url });
        continue;
      }
      engine.knowledge.removeSource(existing.id);
    }

    const indexed = engine.knowledge.addSource(source);
    if (!indexed || indexed.chunks < 1) {
      throw new Error('Built-in knowledge source produced no searchable chunks: ' + source.id);
    }
    const saved = await engine.save();
    if (!saved || Number(saved.sources) !== engine.knowledge.sourceCount ||
        Number(saved.chunks) !== engine.knowledge.chunkCount ||
        Number(saved.chunks) < 1 || saved.persistent === false || saved.indexed === false) {
      throw new Error('Built-in knowledge persistence verification failed: ' +
        JSON.stringify({ expectedSources: engine.knowledge.sourceCount, expectedChunks: engine.knowledge.chunkCount, saved }));
    }
    results.push({
      id: source.id,
      status: 'indexed',
      title: source.title,
      url: source.url,
      indexed: indexed.chunks,
      persistent: true
    });
  }
  return results;
}

module.exports = { BUILTIN_KNOWLEDGE_SOURCES, seedBuiltinKnowledge };
