# SAQR AI — Asset and Rights Register

**Prepared:** 2026-12-16  
**Purpose:** Due-diligence working register. Entries marked “to verify” are not legal conclusions.

| Asset | Current location / evidence | Rights position | Action before sale |
|---|---|---|---|
| Application source | GitHub repository `basimalfahidi/-saqr-ai` | Seller's ownership and contributor history must be verified | Review commits, contributors, assignments, and repository access |
| Server/API source | `server.js`, `agent/`, `lib/` | Original authorship and third-party code must be checked | Run license and provenance audit |
| Web UI | `index.html`, manifest, service worker | Original artwork/code and embedded assets must be checked | Inventory fonts, icons, images, and copied snippets |
| SAQR AI name | Product name in repository and deployment | Trademark status and conflicts unknown | Conduct trademark clearance and confirm registrations |
| Logo and icons | `icon.svg`, `icon-light.svg`, web icons | Creation history and transferability to be confirmed | Preserve source files and document creator/provenance |
| Render deployment | Service associated with `saqr-ai.onrender.com` | Hosting account/service may be transferable only under provider rules | Confirm account owner, plan, service settings, and transfer process |
| Supabase backend | Project URL/config referenced in environment | Database, auth, storage, and account are separate provider assets | Confirm project ownership, data controller role, export and transfer rules |
| Gemini integration | Google AI API integration | API/model rights remain governed by Google terms | Buyer must supply own account and credentials |
| Claude integration | Optional Anthropic API integration | API/model rights remain governed by Anthropic terms | Buyer must supply own account and credentials |
| npm dependencies | `package.json` and lockfile | Third-party licenses apply | Generate SBOM and review every license |
| User data | Supabase and client-side storage, if populated | Not automatically a transferable asset; privacy and consent obligations apply | Determine whether any real user data exists; exclude or lawfully migrate it |

## Ownership evidence to collect

- GitHub repository owner and administrator records.
- Commit and contributor history, including any external contributions.
- Written IP assignments from contractors or collaborators, if applicable.
- Original editable logo/brand source files and design provenance.
- Domain registration and renewal records, if a domain is part of the transaction.
- Third-party license inventory and notices.
- Provider account ownership and transferability confirmation.

## Important distinction

Selling the application source and seller-owned brand assets is different from selling access to third-party AI models, hosting accounts, provider API keys, or user personal data. Those items are governed by separate contracts, platform rules, and applicable privacy law. Never promise a buyer that third-party accounts, quotas, API keys, or model rights are included unless transfer is expressly permitted and documented.

## Current status

This register is a starting point, not proof of title. Do not mark an asset “owned and transferable” until its provenance, contributors, applicable licenses, and relevant provider terms have been checked.
