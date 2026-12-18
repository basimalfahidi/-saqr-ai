'use strict';
const RISK = Object.freeze({ low: 0, medium: 1, high: 2, critical: 3 });
const ACTIVE_STATUSES = new Set(['proposed', 'ready']);
const MAX_AUTONOMOUS_ATTEMPTS = 5;
function planEngineeringBacklog({ strategy = null, backlog = [] } = {}) {
  if (!Array.isArray(backlog)) throw new TypeError('backlog must be an array');
  const policy = strategy && strategy.risk_policy && typeof strategy.risk_policy === 'object' ? strategy.risk_policy : {};
  const maxRisk = Object.prototype.hasOwnProperty.call(RISK, policy.max_autonomous_risk) ? policy.max_autonomous_risk : 'low';
  const records = backlog.filter(task => task && typeof task === 'object' && !Array.isArray(task));
  const ids = records.map(task => typeof task.id === 'string' ? task.id.trim() : '');
  const counts = new Map();
  for (const id of ids) if (id) counts.set(id, (counts.get(id) || 0) + 1);
  const byId = new Map();
  records.forEach((task, index) => {
    if (ids[index] && !byId.has(ids[index])) byId.set(ids[index], task);
    if (typeof task.fingerprint === 'string' && task.fingerprint.trim() && !byId.has(task.fingerprint.trim())) byId.set(task.fingerprint.trim(), task);
  });
  return records.filter(task => ACTIVE_STATUSES.has(task.status)).map(task => {
    const id = typeof task.id === 'string' ? task.id.trim() : '';
    const validId = Boolean(id) && counts.get(id) === 1;
    const risk = Object.prototype.hasOwnProperty.call(RISK, task.risk_level) ? task.risk_level : 'critical';
    const dependencies = Array.isArray(task.depends_on) ? task.depends_on : [];
    const unresolved = dependencies.filter(dep => {
      if (typeof dep !== 'string' || !dep.trim()) return true;
      const found = byId.get(dep.trim());
      return !found || found.status !== 'done';
    }).map(dep => typeof dep === 'string' ? dep.trim().slice(0, 120) : '[invalid]');
    const riskAllowed = RISK[risk] <= RISK[maxRisk] && risk !== 'critical';
    let recommendation, reason;
    if (!validId) { recommendation = 'human_review_required'; reason = 'missing_or_duplicate_task_id'; }
    else if (Number(task.attempt_count) >= MAX_AUTONOMOUS_ATTEMPTS) { recommendation = 'human_review_required'; reason = 'max_attempts_exceeded'; }
    else if (unresolved.length) { recommendation = 'blocked'; reason = 'dependencies_not_complete'; }
    else if (!riskAllowed) { recommendation = 'human_review_required'; reason = 'risk_exceeds_autonomous_policy'; }
    else if (task.status === 'proposed') { recommendation = 'review_before_ready'; reason = 'task_requires_human_promotion'; }
    else { recommendation = 'eligible_for_lease'; reason = 'within_policy_and_dependencies_complete'; }
    const priority = Number(task.priority_score);
    return { id: id || null, title: String(task.title || '').slice(0, 240), status: task.status, risk_level: risk,
      priority_score: Number.isFinite(priority) ? Math.max(0, Math.min(100, priority)) : 0,
      recommendation, reason, unresolved_dependencies: unresolved };
  }).sort((a,b) => b.priority_score-a.priority_score || String(a.id).localeCompare(String(b.id)));
}
module.exports = { planEngineeringBacklog, RISK, MAX_AUTONOMOUS_ATTEMPTS };
