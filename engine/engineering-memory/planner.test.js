'use strict';

const assert = require('node:assert/strict');
const { planEngineeringBacklog } = require('./planner');

const tasks = [
  { id: 'low-ready', title: 'Low risk ready', status: 'ready', risk_level: 'low', priority_score: 50, depends_on: [] },
  { id: 'medium-ready', title: 'Medium risk ready', status: 'ready', risk_level: 'medium', priority_score: 90, depends_on: [] },
  { id: 'high-ready', title: 'High risk ready', status: 'ready', risk_level: 'high', priority_score: 80, depends_on: [] },
  { id: 'critical-ready', title: 'Critical risk ready', status: 'ready', risk_level: 'critical', priority_score: 70, depends_on: [] },
  { id: 'proposed', title: 'Needs promotion', status: 'proposed', risk_level: 'low', priority_score: 40, depends_on: [] },
  { id: 'blocked', title: 'Wait for dependency', status: 'ready', risk_level: 'low', priority_score: 30, depends_on: ['missing'] },
  { id: 'done', title: 'Already complete', status: 'done', risk_level: 'low', priority_score: 100, depends_on: [] }
];

const defaultPlan = planEngineeringBacklog({ backlog: tasks });
assert.deepEqual(defaultPlan.map(x => x.id), ['medium-ready', 'high-ready', 'critical-ready', 'low-ready', 'proposed', 'blocked']);
assert.equal(defaultPlan.find(x => x.id === 'low-ready').recommendation, 'eligible_for_lease');
assert.equal(defaultPlan.find(x => x.id === 'medium-ready').recommendation, 'human_review_required');
assert.equal(defaultPlan.find(x => x.id === 'high-ready').recommendation, 'human_review_required');
assert.equal(defaultPlan.find(x => x.id === 'critical-ready').recommendation, 'human_review_required');
assert.equal(defaultPlan.find(x => x.id === 'proposed').recommendation, 'review_before_ready');
assert.equal(defaultPlan.find(x => x.id === 'blocked').recommendation, 'blocked');

const mediumPolicy = planEngineeringBacklog({
  strategy: { risk_policy: { max_autonomous_risk: 'medium' } },
  backlog: tasks
});
assert.equal(mediumPolicy.find(x => x.id === 'medium-ready').recommendation, 'eligible_for_lease');

const dependencyPlan = planEngineeringBacklog({
  backlog: [
    { id: 'dep', status: 'done', risk_level: 'low', priority_score: 0 },
    { id: 'task', title: 'Dependency met', status: 'ready', risk_level: 'low', priority_score: 1, depends_on: ['dep'] }
  ]
});
assert.equal(dependencyPlan[0].recommendation, 'eligible_for_lease');
assert.throws(() => planEngineeringBacklog({ backlog: {} }), /backlog must be an array/);
console.log('Engineering memory planner tests passed');
