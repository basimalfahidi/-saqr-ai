# SAQR engineering-memory planner

This module is a pure, read-only decision helper. It ranks proposed/ready backlog items, checks dependency completion, and compares task risk with strategy.risk_policy.max_autonomous_risk (default: low). Unknown or critical risk is never autonomously eligible. Proposed tasks remain subject to human promotion. The planner does not mutate storage, lease work, write files, create PRs, or deploy.
