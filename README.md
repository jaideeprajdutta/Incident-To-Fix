# Incident-to-Fix — Insurance AI Trust & Replay Demo

> AI parses documents. Deterministic code verifies every dollar. Humans approve every action.

**Live demo:** [incident-to-fix.vercel.app](https://incident-to-fix.vercel.app) · **Repository:** [jaideeprajdutta/Incident-To-Fix](https://github.com/jaideeprajdutta/Incident-To-Fix) · **Blueprint:** [architecture.png](https://incident-to-fix.vercel.app/architecture.png)

A 100% client-side single-page app (Vite + React + TypeScript + Tailwind CSS v4). No backend, no login, no external API, CDN, or font calls — everything is bundled locally and every number is computed in the browser from a synthetic, read-only dataset.

The demo shows how a deterministic engine can catch a bad insurance rate change before deploy, replay every policy to attribute a premium variance to the exact change that caused it, route the finding to a human, and verify a SHA-256 evidence chain that detects a 1-byte alteration.

---

## Live demo

**Production:** <https://incident-to-fix.vercel.app>

A quick tour:

1. **Pre-Deploy Gate & Impact Simulator** (default tab): the candidate Tier-4 factor of `1.15` with an approval ticket is **BLOCKED** — Case A, 37 affected policies, `$44,400` projected exposure. Load the presets to compare the approved mistake, an illustrative unapproved Tier-4 stress test (`0.95`, no ticket), and the verified fix (`1.225`, ALLOWED, `$0`).
2. **Live 100-Policy Replay & Human Review**: inspect the `100 / 45 / $48,400 / 55` KPIs, open the **INC-A** and **INC-B** cards, record an Approve / Reject / Request Evidence decision, filter the table, and click a flagged policy (try **1042**) to open its 5-step Cause Chain.
3. **Tamper-Proof Evidence Ledger**: run **Simulate 1-Byte Tamper** on EV-002 to break the chain, **Restore Original Evidence** to verify all 10 records again, and **Download Audit Pack (.json)** to export the replay, decisions, and live chain state.
4. **Architecture** (header button): open *Target Production Architecture (Blueprint)* to see what runs in the browser today versus the planned production layer, with the full blueprint diagram.

---

## Architecture

### Target Production Architecture (Blueprint)

[![Target Production Architecture (Blueprint)](public/architecture.png)](https://incident-to-fix.vercel.app/architecture.png)

*Open the full-size diagram: [live PNG](https://incident-to-fix.vercel.app/architecture.png) · [local copy](public/architecture.png). The same diagram is shown inside the app's header **Architecture** modal.*

### Live in This PoC (Client-Side)

Everything below runs entirely in the browser tab on the synthetic 100-policy book. Nothing is written to disk or sent to a backend.

| Capability | How it works here | Where |
| --- | --- | --- |
| **Deterministic replay** | Recomputes `expected = round(basePremium × approvedTierFactor × approvedAdjFactor)` for all 100 raw policies from the ratified spec and the live change log on each issue date. No incident flags are stored on policies or hardcoded in the UI. | `src/engine.ts`, `src/components/PolicyReplay.tsx` |
| **Case A vs Case B rules** | A non-zero variance links to the causal change live on the issue date. A valid ticket with wrong math is Case A, routed to **Actuary & Engineering**; a missing ticket is Case B, labelled **Suspected Unauthorized Change — Escalate to Security**. | `src/engine.ts`, `src/audit.ts` |
| **Human Approve/Reject log** | Approve, Reject, or Request Evidence on INC-A / INC-B, with UTC timestamps in an in-memory decision log that persists across tabs and is exported in the audit pack. | `src/App.tsx`, `src/components/PolicyReplay.tsx` |
| **Pre-deploy gate** | Re-prices the derived Tier-4 cohort at a candidate factor (0.90–1.35), scales to a portfolio of 100–50,000 policies, evaluates ticket and regression checks, and returns BLOCKED or ALLOWED with routing and projected exposure. | `src/engine.ts`, `src/components/GateSimulator.tsx` |
| **Browser SHA-256 tamper detection** | Seals EV-001…EV-010 into a hash chain with `crypto.subtle.digest`, recomputes every digest and previous-hash link on verify, simulates a 1-byte edit on EV-002 (`1.15 → 1.16`), restores the original, and exports the live chain in the audit pack. | `src/evidence.ts`, `src/components/EvidenceLedger.tsx`, `src/audit.ts` |

**PoC data flow**

```text
Raw policy book (100 policies)
        +  Ratified spec (RR-TERR-01 = 1.225, RR-ADJ-02 = 1.00)
        +  Production change log (CHG-2401 … CHG-2407 + CHG-UNAUTH)
        ↓
Deterministic replay engine  →  KPI reconciliation + causal attribution
        ↓                              ↓                         ↓
Pre-deploy gate              Human review cards + log     SHA-256 evidence chain
(Tab 1)                      + Cause Chain drawer (Tab 2) (Tab 3 + audit pack)
```

### Planned Production Layer (Blueprint)

The blueprint in the **Architecture** modal (and at [`/architecture.png`](https://incident-to-fix.vercel.app/architecture.png)) maps the PoC to the target production platform. These components are **not deployed in this demo**:

| Planned layer | Responsibility |
| --- | --- |
| **Enterprise connectors** | Pull change tickets, config history, policy admin snapshots, and audit logs from enterprise systems (Jira / ServiceNow, Git, PAS, Jenkins, Kubernetes, CloudTrail, SIEM). |
| **FastAPI orchestration** | Coordinate ingestion, replay jobs, evidence sealing, human approvals, and audit-pack generation behind an API. |
| **LLM + RAG (ChromaDB)** | Parse policy documents, memos, and change records into grounded, cited context for investigators; the deterministic engine remains the system of record for dollar math. |
| **PostgreSQL** | Store change-log records, replay runs, review decisions, and metadata. |
| **S3/Supabase storage** | Persist sealed evidence artifacts, audit packs, blueprint assets, and generated reports. |
| **Automated CI test runners** | Run regression tests against candidate rating configurations before release (the PoC already previews the Policy 1042 regression: `18,400 != 19,600` on `v2.4`, `19,600 == 19,600` on `v2.4.3`). |

---

## What's inside

### Tab 1 · Pre-Deploy Gate & Impact Simulator

Configure a candidate **Tier-4 factor** (0.90–1.35), **portfolio size** (100–50,000), and the **approval ticket** state. The deterministic gate re-prices the 37-policy Tier-4 cohort, projects exposure and affected policies linearly to the selected portfolio size, and shows a **BLOCKED / ALLOWED** verdict, routing badge, gate checks, and a regression preview.

Presets:

- **Load INC-A (Approved Mistake: 1.15)** → BLOCKED · Case A · Route to Actuary & Engineering · 37 affected · $44,400 at 100 policies
- **Simulate Unapproved Tier-4 (0.95, No Ticket)** → BLOCKED · Case B · Escalate to Security — Missing Auth · $162,800 at 100 policies. A helper note under the verdict clarifies this is an illustrative Tier-4 stress test: Tab 2's actual INC-B incident applies 0.95 to the policy adjustment factor ($4,000 across 8 policies).
- **Load Verified Fix (1.225)** → ALLOWED · $0 exposure · no routing required

At 100 policies, the default INC-A verdict shows the ratified factor deviation of `-0.075 (-6.12%)`; increasing Portfolio Size to 50,000 projects 18,500 affected policies and `$22,200,000` exposure.

### Tab 2 · Live 100-Policy Replay & Human Review

A pure deterministic replay engine recomputes `expected = round(base × tierFactor × adjFactor)` for all 100 raw policies and links every non-zero variance to the causal change live on its issue date.

| KPI | Value |
| --- | --- |
| Policies replayed | 100 (IDs 1001–1100) |
| Flagged | 45 (37 INC-A + 8 INC-B) |
| Total exposure | $48,400 ($44,400 + $4,000) |
| Clean | 55, zero false positives; decoy CHG-2404 cleared at $0 |

- **INC-A**: 37 Tier-4 policies issued Sep 3–13. `CHG-2403` (`v2.4-prod`, CAB-approved) set the Tier-4 factor from `1.225` to `1.15` — a valid ticket with incorrect math. Exposure: **$44,400**.
- **INC-B**: 8 policies issued Sep 18–21. `CHG-UNAUTH` (`v2.4.4-hotfix`, 2024-09-18 03:14 UTC, no ticket, actor `unknown-operator via cluster-admin`) lowered the policy adjustment factor from `1.00` to `0.95`. Exposure: **$4,000**.
- **Policy 1042**: base `$16,000`, charged `$18,400`, expected `$19,600`, shortfall `$1,200`, linked `CHG-2403`.
- **CHG-2404** (NCR postal remap) is a decoy: operational-only, linked to 0 policies, $0 exposure.
- Incident cards for **INC-A** and **INC-B** with Approve / Reject / Request Evidence buttons and a timestamped **Human Decision Log** (in memory, exported in the audit pack).
- Filterable table (All / INC-A / INC-B / Clean) plus policy-ID search.
- Clicking any flagged row opens the 5-step **Cause Chain** drawer: Policy → Rule → Live config vs ratified memo → Change ticket & actor → Missing test. Clean rows are not clickable.
- Case B is always labelled **Suspected Unauthorized Change — Escalate to Security**; missing evidence is treated as a control gap, never as proof of malicious intent.

### Tab 3 · Tamper-Proof Evidence Ledger

Ten forensic records (EV-001 … EV-010) from Jira, Git, ServiceNow, PAS, Jenkins, Kubernetes, CloudTrail, and SIEM, sealed with real **SHA-256** via `crypto.subtle.digest`:

```text
digest_i = SHA-256(prevHash_i + "\n" + canonicalJSON(record_i))
```

`prevHash_0` is a 64-zero genesis digest; each following record links to the previous record's digest.

- **Simulate 1-Byte Tamper** on EV-002 flips `1.15 → 1.16` in memory and breaks the chain from EV-002 onward. The banner turns red: `INTEGRITY BROKEN — Alteration detected at EV-002`; EV-001 stays verified, EV-002 reports a digest mismatch, and EV-003…EV-010 report a broken chain.
- **Restore Original Evidence** returns to `LEDGER INTACT — All 10 records verified`.
- **Download Audit Pack (.json)** exports the 100-policy replay results, human decisions and decision log, change log, and the live SHA-256 evidence chain (including integrity status, sealed and recomputed hashes, and per-record verification).
- Records are always stored in USD; the currency toggle only changes display formatting in the replay and gate views.

### Header · Architecture modal

The **Architecture** button in the header opens a modal titled *Target Production Architecture (Blueprint)*. Above the `/architecture.png` diagram (`public/architecture.png`) it contrasts two columns: **Live in This PoC (Client-Side)** and **Planned Production Layer (Blueprint)**. Escape, backdrop click, and the Close button dismiss it; focus is trapped inside while open.

---

## Reconciliation & verification

`npm run verify` runs the standing reconciliation checks against the engine and prints `VERIFY OK` when everything matches:

| Check | Expected | Result |
| --- | --- | --- |
| Policies generated | 100 (IDs 1001–1100) | 100 |
| Flagged | 45 | 45 (37 INC-A + 8 INC-B) |
| Clean | 55 | 55, zero false positives on the 10 non-T4 controls |
| Total exposure | $48,400 | $44,400 + $4,000 = $48,400 |
| INC-A | 37 policies / $44,400 / `CHG-2403` | Case A · Route to Actuary & Engineering |
| INC-B | 8 policies / $4,000 / `CHG-UNAUTH` | Case B · Escalate to Security — Missing Auth |
| Decoy `CHG-2404` | 0 policies / $0 | 0 linked, $0 exposure |
| Policy 1042 | base $16,000 → charged $18,400 vs expected $19,600 | shortfall $1,200 |
| Regression preview | `18,400 != 19,600` then `19,600 == 19,600` | `v2.4` fails, `v2.4.3` passes |
| Gate · INC-A at 100 | BLOCKED, 37 affected, $44,400 | matches |
| Gate · INC-B stress test at 100 | BLOCKED, Case B, $162,800 | matches |
| Gate · verified fix | ALLOWED, 0 affected, $0 | matches |
| Gate · 50,000 policies | 18,500 affected, $22,200,000 | matches |

The SHA-256 chain can also be checked directly in a browser console or against the downloaded audit pack: each record's digest is `SHA-256(prevHash + "\n" + canonicalJSON(record))`, and the chain head after EV-010 is the 64-character hex digest of the last record.

---

## Run locally

```bash
npm install
npm run dev        # local dev server (Vite)
npm run build      # type-check (tsc -b) + production bundle in dist/
npm run preview    # serve the production build
npm run verify     # deterministic reconciliation checks on the engine
```

Tech stack: React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, locally bundled Montserrat, DM Sans and JetBrains Mono variable fonts (`@fontsource/*` / `@fontsource-variable/*`), and the browser-native Web Crypto API for SHA-256. No runtime dependencies are fetched from a CDN.

---

## Deploy

The production app is deployed on Vercel at **<https://incident-to-fix.vercel.app>** with the Vite preset (`vite build` → `dist/`). There is no backend, no serverless function, no database, and no environment variables or API keys.

```bash
npx vercel --prod --yes
```

The Vercel project `incident-to-fix` is connected to the GitHub repository [`jaideeprajdutta/Incident-To-Fix`](https://github.com/jaideeprajdutta/Incident-To-Fix). Because the app is a static SPA with a single route, no rewrites are required; `/architecture.png` is served from `public/`.

---

## Security model & disclaimers

The exact disclaimer appears in the **Tab 2 Case B card** and in the **Tab 3 footer**:

> Hashes detect alteration after collection; they do not prove the original record was true. Missing approval evidence never proves malicious intent.

- The evidence chain proves only that records have not changed since they were sealed in this browser session — it is not a truth oracle and does not establish intent.
- Case B findings are routed as a **suspected unauthorized change** with missing authorization evidence; no malicious intent is asserted. The word "attack" is not used in the app.
- The tamper simulation edits EV-002 in memory only; no files, local storage, or remote systems are modified.
- **Synthetic only**: all policies, identities, changes, and amounts are fictional; nothing is written to any production system.

---

## Design notes

- **Engine-first**: `src/engine.ts` holds the ratified spec, the 8-change production log (`CHG-2401` … `CHG-2407` plus `CHG-UNAUTH`), policy generation, replay, reconciliation, and the gate simulator. No incident flags are stored on policies or hardcoded in the UI.
- **Causal attribution**: a non-zero policy links to the last change that wrote the divergent premium factor still live on its issue date. Operational-only changes (e.g. the `CHG-2404` NCR postal remap decoy) attribute zero policies.
- **Currency toggle (USD $ / INR ₹)**: re-formats the same USD integers with no FX conversion. Evidence records and the downloaded audit pack keep their USD values.
- **State survives tab switches**: all three panels stay mounted; only the visible panel is shown, so simulator settings, decisions, tamper state, and ledger seals persist while navigating.
- **Audit pack is generated live**: the JSON export reflects the current decisions, decision log, and whether the evidence chain is intact or tampered at download time.

---

## Project structure

```text
Incident-To-Fix/                 # repository root (also holds the original challenge docs + LICENSE)
├─ index.html
├─ .gitignore
├─ README.md
├─ package.json
├─ package-lock.json
├─ vite.config.ts
├─ tsconfig.json
├─ tsconfig.app.json
├─ tsconfig.node.json
├─ public/
│  └─ architecture.png           # blueprint diagram, served at /architecture.png
├─ scripts/
│  └─ verify.ts                  # reconciliation + gate checks (npm run verify)
└─ src/
   ├─ main.tsx                   # entry, bundled fonts
   ├─ App.tsx                    # header, Architecture button, USD/INR toggle, tabs, shared state
   ├─ engine.ts                  # deterministic spec, change log, replay, reconciliation, gate
   ├─ evidence.ts                # EV-001…EV-010, SHA-256 chain, tamper, disclaimer
   ├─ audit.ts                   # audit pack builder, decision notes, JSON download
   ├─ format.ts                  # money / number / factor / date / hash formatting
   ├─ index.css                  # Tailwind v4 theme, slider, motion, scrollbars
   └─ components/
      ├─ ui.tsx                  # Badge, Card, SectionHeading, cx
      ├─ ArchitectureModal.tsx   # header Architecture blueprint modal
      ├─ GateSimulator.tsx       # Tab 1
      ├─ PolicyReplay.tsx        # Tab 2
      ├─ CauseChainDrawer.tsx    # 5-step cause chain drawer
      └─ EvidenceLedger.tsx      # Tab 3
```

The repository root also contains the original Flarre AI Innovation Challenge submission files (PDF, DOCX, XLSX) and the MIT `LICENSE`. Those documents are reference material only and are not bundled into the Vite build or served by the deployed app.

---

## License

MIT — see [`LICENSE`](LICENSE).
