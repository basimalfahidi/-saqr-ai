'use strict';
const TRANSIENT = new Set(['timeout','network_error','rate_limited','provider_unavailable','github_api_5xx','temporary_backend_error']);
const PERMANENT = new Set(['permission_denied','invalid_owner','policy_rejected','path_outside_allowlist','security_violation','invalid_input']);
function evaluateRecovery({ failureCode, attemptCount=0, consecutiveFailures=0, lastFailureAt=null, now=Date.now(), maxAttempts=2, baseCooldownMs=15*60*1000 }={}) {
  const code=typeof failureCode==='string'?failureCode.toLowerCase():'unknown';
  const validAttempts=Number.isInteger(attemptCount)&&attemptCount>=0&&attemptCount<=100;
  const validFailures=Number.isInteger(consecutiveFailures)&&consecutiveFailures>=0&&consecutiveFailures<=100;
  const validClock=Number.isFinite(now)&&Number.isFinite(baseCooldownMs)&&baseCooldownMs>=0;
  const transient=TRANSIENT.has(code);
  const permanent=PERMANENT.has(code);
  const cooldownMs=validFailures?Math.min(24*60*60*1000,baseCooldownMs*Math.pow(2,Math.min(validFailures,8))):null;
  const timestampValid=lastFailureAt===null||(Number.isFinite(lastFailureAt)&&validClock&&lastFailureAt<=now);
  const cooling=lastFailureAt!==null&&timestampValid&&validClock&&now-lastFailureAt<cooldownMs;
  const circuitOpen=validFailures&&consecutiveFailures>=3;
  const eligible=validAttempts&&validFailures&&validClock&&timestampValid&&transient&&!permanent&&attemptCount<maxAttempts&&!circuitOpen&&!cooling;
  const reasons=[];
  if(!transient) reasons.push('failure_not_allowlisted_transient');
  if(permanent) reasons.push('permanent_failure');
  if(!validAttempts||attemptCount>=maxAttempts) reasons.push('attempt_limit_reached_or_invalid');
  if(!validFailures||!validClock||!timestampValid) reasons.push('recovery_metadata_invalid');
  if(circuitOpen) reasons.push('failure_circuit_breaker_open');
  if(cooling) reasons.push('cooldown_active');
  return Object.freeze({ retryRecommended:eligible, automaticRetry:false, requiresOwnerRequeue:true,
    cooldownMs, circuitOpen:!!circuitOpen, reasons });
}
module.exports={evaluateRecovery,TRANSIENT_FAILURES:TRANSIENT,PERMANENT_FAILURES:PERMANENT};
