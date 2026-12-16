# SAQR AI — Buyer Handover Checklist

This checklist is designed for a controlled asset sale. Complete each item with evidence; do not treat an unchecked item as included in the transaction.

## Before sharing with a buyer
- [ ] Confirm seller identity and authority to sell the assets.
- [ ] Confirm source-code ownership, contributor assignments, and third-party license obligations.
- [ ] Confirm trademark/name clearance and ownership of logo source files.
- [ ] Keep repository private or restrict buyer access to a read-only due-diligence process where commercially appropriate.
- [ ] Prepare a demo account with synthetic data only.
- [ ] Remove personal data and secrets from demo materials and repository history.
- [ ] Prepare a redacted architecture, dependency inventory, known-issues register, and test report.
- [ ] Execute an NDA or other appropriate confidentiality agreement before sharing non-public information.

## Asset schedule
- [ ] GitHub repository and release commit SHA.
- [ ] Application source, tests, documentation, and build/deployment definitions.
- [ ] Brand name, logo artwork, editable source files, and usage guide (only seller-owned rights).
- [ ] Domain names and DNS records (only if explicitly included and transferable).
- [ ] Render service configuration and deployment history (subject to provider transfer rules).
- [ ] Supabase schema, migrations, storage configuration, and data export (subject to privacy and provider rules).
- [ ] Third-party dependency SBOM and license notices.
- [ ] List of external model/API integrations and expected buyer-owned credentials.
- [ ] List of excluded assets and non-transferable provider accounts.

## Data protection
- [ ] Identify personal data, account data, uploaded files, logs, backups, and retention periods.
- [ ] Decide whether user data is excluded, deleted, or transferred under a lawful documented basis.
- [ ] Do not deliver live user data as a generic project asset.
- [ ] Revoke seller access and rotate all API keys, tokens, OAuth secrets, and deployment credentials after closing.
- [ ] Confirm backups and deletion obligations with the buyer.

## Closing and transition
- [ ] Sign an asset purchase / IP assignment agreement reviewed by qualified counsel.
- [ ] Specify purchase price, included assets, exclusions, warranties, liabilities, and acceptance criteria.
- [ ] Confirm third-party provider transfer rules before promising account transfer.
- [ ] Transfer repository ownership or deliver an immutable source archive and release tag.
- [ ] Transfer domains and hosting only through supported provider processes.
- [ ] Buyer creates their own Gemini/Claude credentials and billing arrangements.
- [ ] Rotate credentials and verify buyer-controlled deployment.
- [ ] Record handover date, accepted commit, open defects, and support period.

## Explicit exclusions unless separately agreed

- Google Gemini and Anthropic foundation models, API quotas, and provider accounts.
- Supabase, Render, GitHub, domain registrar, email, and payment-provider accounts where the provider does not permit transfer.
- User personal data and uploaded private documents.
- Any model weights, datasets, or training rights not actually owned by the seller.
