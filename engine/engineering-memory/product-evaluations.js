'use strict';
const EVALUATIONS=Object.freeze([
  {key:'arabic_quality',metric:'blind_arabic_rating',minimumSample:30,regressionTolerance:2},
  {key:'search_relevance',metric:'ndcg_at_10',minimumSample:50,regressionTolerance:0.02},
  {key:'evidence_grounding',metric:'supported_claim_rate',minimumSample:50,regressionTolerance:0.01},
  {key:'citation_integrity',metric:'valid_citation_rate',minimumSample:50,regressionTolerance:0.01},
  {key:'latency_reliability',metric:'p95_latency_ms',minimumSample:100,regressionTolerance:100},
  {key:'accessibility',metric:'automated_accessibility_score',minimumSample:20,regressionTolerance:2}
]);
function evaluateProductQuality({baseline={},candidate={},sampleCounts={}}={}) {
  const results=EVALUATIONS.map(spec=>{
    const before=baseline[spec.key], after=candidate[spec.key], samples=sampleCounts[spec.key];
    const valid=Number.isFinite(before)&&Number.isFinite(after)&&Number.isInteger(samples)&&samples>=spec.minimumSample;
    const regressed=valid&&(spec.key==='latency_reliability'?after-before>spec.regressionTolerance:before-after>spec.regressionTolerance);
    return Object.freeze({key:spec.key,metric:spec.metric,valid,baseline:Number.isFinite(before)?before:null,
      candidate:Number.isFinite(after)?after:null,samples:Number.isInteger(samples)?samples:0,
      status:!valid?'insufficient_evidence':regressed?'regression':'passed'});
  });
  return Object.freeze({passed:results.every(r=>r.status==='passed'),results});
}
module.exports={EVALUATIONS,evaluateProductQuality};
