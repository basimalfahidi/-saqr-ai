'use strict';
function evaluateOperationsPermit({ enabled=false, verifiedStages={}, activeCycles=0, failureStreak=0,
  spendToday=0, dailyBudget=0, lastCycleAt=null, now=Date.now(), cooldownMs=30*60*1000 } = {}) {
  const blockers=[];
  for(let stage=1;stage<=6;stage++) if(verifiedStages[stage]!==true) blockers.push('stage_'+stage+'_not_verified');
  if(enabled!==true) blockers.push('trigger_not_enabled');
  if(!Number.isInteger(activeCycles)||activeCycles!==0) blockers.push('active_cycle_exists_or_invalid');
  if(!Number.isInteger(failureStreak)||failureStreak<0||failureStreak>=3) blockers.push('failure_circuit_breaker');
  if(!Number.isFinite(spendToday)||spendToday<0||!Number.isFinite(dailyBudget)||dailyBudget<=0||spendToday>=dailyBudget) blockers.push('daily_budget_exhausted_or_invalid');
  if(!Number.isFinite(now)||!Number.isFinite(cooldownMs)||cooldownMs<0) blockers.push('clock_or_cooldown_invalid');
  if(lastCycleAt!==null&&(!Number.isFinite(lastCycleAt)||lastCycleAt>now||now-lastCycleAt<cooldownMs)) blockers.push('cooldown_active');
  return Object.freeze({ permitted:blockers.length===0, blockers, scheduleActivationRequiresOwnerApproval:true });
}
module.exports={evaluateOperationsPermit};
