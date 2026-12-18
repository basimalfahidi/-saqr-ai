'use strict';
const PROTECTED = /(^|\/)(\.github|supabase|scripts)(\/|$)|(^|\/)(\.env[^/]*|render\.yaml|package-lock\.json)$/i;
function verifyCandidate({ expectedSha, candidateSha, changedPaths = [], requiredChecks = [], checkResults = [], executorId, reviewerId } = {}) {
  const reasons=[];
  if(typeof expectedSha!=='string'||!expectedSha||candidateSha!==expectedSha) reasons.push('candidate_sha_mismatch');
  if(!Array.isArray(changedPaths)||changedPaths.length===0||changedPaths.some(p=>typeof p!=='string'||p.startsWith('/')||p.split('/').includes('..')||PROTECTED.test(p))) reasons.push('changed_paths_invalid_or_protected');
  if(!Array.isArray(requiredChecks)||requiredChecks.length===0) reasons.push('required_checks_missing');
  const results=new Map(Array.isArray(checkResults)?checkResults.filter(x=>x&&typeof x.name==='string').map(x=>[x.name,x]):[]);
  for(const name of requiredChecks){
    const result=results.get(name);
    if(!result) reasons.push('check_missing:'+name);
    else if(result.sha!==expectedSha) reasons.push('check_sha_mismatch:'+name);
    else if(result.status!=='completed'||result.conclusion!=='success') reasons.push('check_not_green:'+name);
  }
  if(!executorId||!reviewerId||executorId===reviewerId) reasons.push('independent_reviewer_required');
  return Object.freeze({ eligible:reasons.length===0, reasons, verifiedSha:reasons.length===0?expectedSha:null,
    verifier:'independent-verifier-policy-v1' });
}
module.exports={verifyCandidate};
