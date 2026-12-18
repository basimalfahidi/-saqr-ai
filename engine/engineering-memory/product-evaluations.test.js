'use strict';
const assert=require('node:assert/strict');
const {evaluateProductQuality,EVALUATIONS}=require('./product-evaluations');
const baseline={},candidate={},sampleCounts={};
for(const e of EVALUATIONS){baseline[e.key]=100;candidate[e.key]=100;sampleCounts[e.key]=e.minimumSample;}
assert.equal(evaluateProductQuality({baseline,candidate,sampleCounts}).passed,true);
candidate.search_relevance=90;
assert.equal(evaluateProductQuality({baseline,candidate,sampleCounts}).results.find(x=>x.key==='search_relevance').status,'regression');
delete sampleCounts.arabic_quality;
assert.equal(evaluateProductQuality({baseline,candidate,sampleCounts}).results.find(x=>x.key==='arabic_quality').status,'insufficient_evidence');
console.log('Product quality evaluation tests passed.');
