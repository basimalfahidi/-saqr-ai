'use strict';
const assert=require('node:assert/strict');
const {verifyCandidate}=require('./independent-verifier');
const input={expectedSha:'abc123',candidateSha:'abc123',changedPaths:['engine/a.js'],requiredChecks:['Tests','Audit'],checkResults:[
{name:'Tests',sha:'abc123',status:'completed',conclusion:'success'},
{name:'Audit',sha:'abc123',status:'completed',conclusion:'success'}],executorId:'coder',reviewerId:'reviewer'};
assert.equal(verifyCandidate(input).eligible,true);
assert.equal(verifyCandidate({...input,reviewerId:'coder'}).eligible,false);
assert.equal(verifyCandidate({...input,candidateSha:'old'}).eligible,false);
assert.equal(verifyCandidate({...input,checkResults:[...input.checkResults,{name:'Tests',sha:'old',status:'completed',conclusion:'success'}]}).eligible,false);
assert.equal(verifyCandidate({...input,changedPaths:['supabase/migrations/x.sql']}).eligible,false);
assert.equal(verifyCandidate({...input,checkResults:[{...input.checkResults[0],status:'in_progress'}]}).eligible,false);
console.log('Independent verifier policy tests passed.');
