# Incident-to-Fix — Insurance AI Trust & Replay Demo

> AI parses documents. Deterministic code verifies every dollar. Humans approve every action.

A 100% client-side single-page app (Vite + React + TypeScript + Tailwind CSS v4). No backend, no login, no external API or CDN calls. Every number is computed in the browser from a synthetic, read-only dataset.

## Run it

```bash
npm install
npm run dev        # local dev server (Vite)
npm run build      # type-check (tsc -b) + production bundle in dist/
npm run preview    # serve the production build
npm run verify     # deterministic reconciliation checks on the engine
```

## What's inside

### Tab 1 · Pre-Deploy Gate & Impact Simulator
Configure a candidate **Tier-4 factor** (0.90–1.35), **portfolio size** (100–50,000) and **approval ticket** state. The deterministic gate re-prices the 37-policy Tier-4 cohort, projects exposure and affected policies linearly to the selected portfolio size, and shows a giant **BLOCKED / ALLOWED** verdict, routing badge, gate checks, and a regression preview (Policy 1042 fails on `v2.4`, passes on `v2.4.3`).

Presets:
- **Load INC-A (Approved Mistake: 1.15)** → BLOCKED · Case A · Route to Actuary & Engineering · 37 affected · $44,400 at 100 policies
- **Simulate Unapproved Tier-4 (0.95, No Ticket)** → BLOCKED · Case B · Escalate to Security — Missing Auth · $162,800 at 100 policies. A helper note under the verdict clarifies this is an illustrative Tier-4 stress test: Tab 2's actual INC-B incident applies 0.95 to the policy adjustment factor ($4,000 across 8 policies).
- **Load Verified Fix (1.225)** → ALLOWED · $0 exposure

### Tab 2 · Live 100-Policy Replay & Human Review
A pure deterministic replay engine recomputes `expected = round(base × tierFactor × adjFactor)` for all 100 raw policies and links every non-zero variance to the causal change live on its issue date.

| KPI | Value |
| --- | --- |
| Policies replayed | 100 (IDs 1001–1100) |
| Flagged | 45 (37 INC-A + 8 INC-B) |
| Total exposure | $48,400 ($44,400 + $4,000) |
| Clean | 55, zero false positives; decoy CHG-2404 cleared at $0 |

Policy 1042: base `$16,000`, charged `$18,400`, expected `$19,600`, shortfall `$1,200`, linked `CHG-2403`.

- Incident cards for **INC-A** and **INC-B** with Approve / Reject / Request Evidence buttons and a timestamped **Human Decision Log** (in memory, exported in the audit pack).
- Filterable table (All / INC-A / INC-B / Clean) plus policy-ID search.
- Clicking any flagged row opens the **Cause Chain** drawer:
  Policy → Rule → Live config vs ratified memo → Change ticket & actor → Missing test.
- Case B is always labelled **Suspected Unauthorized Change — Escalate to Security**; missing evidence is treated as a control gap, never as proof of malicious intent.

### Tab 3 · Tamper-Proof Evidence Ledger
Ten forensic records (EV-001 … EV-010) from Jira, Git, ServiceNow, PAS, Jenkins, Kubernetes, CloudTrail and SIEM, sealed with real **SHA-256** via `crypto.subtle.digest`:

```text
digest_i = SHA-256(prevHash_i + "\n" + canonicalJSON(record_i))
```

- **Simulate 1-Byte Tamper** on EV-002 flips `1.15 → 1.16` in memory, breaks the chain from EV-002 onward, and turns the banner red: `INTEGRITY BROKEN — Alteration detected at EV-002`.
- **Restore Original Evidence** returns to `LEDGER INTACT — All 10 records verified`.
- **Download Audit Pack (.json)** exports the 100-policy replay results, human decisions, change log, and the live SHA-256 evidence chain (including integrity status).
- The Tab 2 Case B card and the Tab 3 footer both carry the same security disclaimer: hashes detect alteration after collection but do not prove the original record was true, and missing approval evidence never proves malicious intent.

### Header · Architecture blueprint modal
The **Architecture** button in the header opens a modal titled *Target Production Architecture (Blueprint)*. Above the `/architecture.png` diagram (`public/architecture.png`) it contrasts two columns: **Live in This PoC (Client-Side)** (deterministic replay, Case A vs Case B rules, human Approve/Reject log, pre-deploy gate, browser SHA-256 tamper detection) and **Planned Production Layer (Blueprint)** (enterprise connectors, FastAPI orchestration, LLM + RAG (ChromaDB), PostgreSQL, S3/Supabase storage, automated CI test runners).

## Design notes

- **Engine-first**: `src/engine.ts` holds the ratified spec, the 8-change production log (`CHG-2401` … `CHG-2407` plus `CHG-UNAUTH`), policy generation, replay, reconciliation, and the gate simulator. No incident flags are stored on policies or hardcoded in the UI.
- **Causal attribution**: a non-zero policy links to the last change that wrote the divergent premium factor still live on its issue date. Operational-only changes (e.g. the `CHG-2404` NCR postal remap decoy) attribute zero policies.
- **Currency toggle (USD $ / INR ₹)**: re-formats the same USD integers with no FX conversion. Evidence records keep their source text untouched.
- **State survives tab switches**: all three panels stay mounted; only the visible panel is shown, so simulator settings, decisions, tamper state, and ledger seals persist while navigating.
- **Synthetic only**: all policies, identities, changes, and amounts are fictional; nothing is written to any production system.

## Project structure

```text
incident-to-fix/
├─ index.html
├─ public/
│  └─ architecture.png          # target production blueprint diagram (served at /architecture.png)
├─ scripts/
│  └─ verify.ts                 # reconciliation + gate checks (npm run verify)
├─ src/
│  ├─ main.tsx                  # entry, bundled fonts
│  ├─ App.tsx                   # header, currency toggle, tab shell, shared state
│  ├─ engine.ts                 # deterministic spec, change log, replay, gate
│  ├─ evidence.ts               # EV-001…EV-010 + SHA-256 chain + tamper
│  ├─ audit.ts                  # audit pack builder + JSON download
│  ├─ format.ts                 # money / number / factor / date formatting
│  ├─ index.css                 # Tailwind v4 theme, slider, motion
│  └─ components/
│     ├─ ui.tsx                 # Badge, Card, SectionHeading
│     ├─ ArchitectureModal.tsx  # header Architecture blueprint modal
│     ├─ GateSimulator.tsx      # Tab 1
│     ├─ PolicyReplay.tsx       # Tab 2
│     ├─ CauseChainDrawer.tsx   # 5-step cause chain drawer
│     └─ EvidenceLedger.tsx     # Tab 3
├─ package.json
├─ vite.config.ts
└─ tsconfig*.json
```
