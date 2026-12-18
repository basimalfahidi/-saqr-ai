'use strict';
const assert=require('node:assert/strict');
const {evaluateRelease}=require('./release-controller');
const result=evaluateRelease({enabled:true,allStagesVerified:true,ownerApproved:true});
assert.equal(result.enabled,false);
assert.equal(result.automaticMerge,false);
assert.equal(result.automaticDeploy,false);
assert.equal(result.ownerApprovalRequired,true);
console.log('Release controller fail-closed tests passed.');
