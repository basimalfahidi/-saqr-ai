'use strict';

const RISK = Object.freeze({ low: 0, medium: 1, high: 2, critical: 3 });
const ACTIVE_STATUSES = new Set(['proposed', 'ready']);

function planEngineeringBacklog({ strategy = null, backlog = [] } = {}) {
  if (!Array.isArray(backlog)) throw new TypeError('backlog must be an array');
  const policy = strategy && strategy.risk_policy && typeof strategy.risk_policy === 'object'
    ? strategy.risk_policy : {};
  const maxRisk = Object.prototype.hasOwnProperty.call(RISK, policy.max_autonomous_risk)
    ? policy.max_autonomous_risk : 'low';
  const byId = new Map(backlog.map(task => [String(task.id), task]));

  return backlog
    .filter(task => task && ACTIVE_STATUSES.has(task.status))
    .map(task => {
      const risk = Object.prototype.hasOwnProperty.call(RISK, task.risk_level)
        ? task.risk_level : 'critical';
      const dependencies = Array.isArray(task.depends_on) ? task.depends_on : [];
      const unresolved = dependencies.filter(id => {
        const dependency = byId.get(String(id));
        return !dependency || dependency.status !== 'done';
      });
      const riskAllowed = RISK[risk] <= RISK[maxRisk] && risk !== 'critical';
      let recommendation;
      let reason;
      if (unresolved.length) {
        recommendation = 'blocked';
        reason = 'dependencies_not_complete';
      } else if (!riskAllowed) {
        recommendation = 'human_review_required';
        reason = 'risk_exceeds_autonomous_policy';
      } else if (task.status === 'proposed') {
        recommendation = 'review_before_ready';
        reason = 'task_requires_human_promotion';
      } else {
        recommendation = 'eligible_for_lease';
        reason = 'within_policy_and_dependencies_complete';
      }
      return {
        id: task.id,
        title: String(task.title || '').slice(0, 240),
        status: task.status,
        risk_level: risk,
        priority_score: Number.isFinite(Number(task.priority_score)) ? Number(task.priority_score) : 0,
        recommendation,
        reason,
        unresolved_dependencies: unresolved
      };
    })
    .sort((a, b) => b.priority_score - a.priority_score || String(a.id).localeCompare(String(b.id)));
}

module.exports = { planEngineeringBacklog, RISK };
