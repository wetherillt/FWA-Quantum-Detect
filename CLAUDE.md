# Machinify Detect — Quantum Platform

## What This Is
A healthcare payment integrity demo platform powered by Quantum — a Claude-based AI investigative agent. It ingests claims data, reasons across four detection planes (claim, provider, network, member), and surfaces ranked investigative leads with opening briefs, data gaps, contract references, CMS rules, and routing recommendations.

## Deployed At
- GitHub: https://github.com/wetherillt/FWA-Quantum-Detect
- Local dev: npm run dev → http://localhost:5173
- Previous Vercel: https://quantum-detect-demo.vercel.app

## Tech Stack
React + Vite, no Tailwind, custom CSS dark theme (#060910 background, #00FFC8 teal accent), Anthropic API called directly from client using claude-sonnet-4-20250514

## Key Files
- src/App.jsx — state machine: upload → reasoning → leads → investigation | exec | admin
- src/data/claims.js — 444 fabricated claims, 6 embedded scenarios + 360 background claims
- src/data/knowledgeBase.js — staged knowledge base: CMS benchmarks, peer benchmarks, contracts, UM policies, ASO agreement
- src/utils/quantumPipeline.js — 4-call agentic pipeline, standing context injection, fallback leads, chat, exec
- src/utils/sessionLogger.js — event-driven logging, separate demo/live storage keys
- src/utils/adminPipeline.js — admin synthesis (lead-quality-first), improvement proposals, standing context
- src/views/UploadView.jsx — Quantum mark logo, clean upload, no explanatory text
- src/views/ReasoningView.jsx — streaming monologue during analysis
- src/views/LeadSurfaceView.jsx — ranked leads, detection class + routing filters, plane bars with tooltip
- src/views/InvestigationView.jsx — tabbed reference pane + Quantum chat + collapsible data gaps
- src/views/ExecView.jsx — exec brief + persistent conversation history
- src/views/AdminView.jsx — activity metrics → session detail → admin chat with synthesis + proposals

## Environment Variables
VITE_ANTHROPIC_KEY — Anthropic API key, stored in .env.local locally, never committed

## The Six Demo Scenarios
1. EIU Implant Billing Pattern — Dr. Hoffman, Advanced Interventional Spine. Three-signal peer comparison: implant rate 94% vs 34% peer, cost $3,200 vs $980 peer, revenue code 0278 concentration. Routing: SIU/FWA.
2. ED Lab Charge Inflation — Bayou Regional. CPT 80053 at $600 (32x CMS benchmark). Sarah Kowalski outlier Dec 2022 paid $42 — Rider C resolves routing. Upload public/rider-c-meridian.txt to demo.
3. Member Crossover — David Rousseau across two spine providers. Concurrent lumbar fusion + cervical injections, conflicting injury diagnoses.
4. MA Risk Adjustment — Dr. Priya Anand, Coastal Primary Care. 4 HCC codes in 15-day December window, no subsequent treatment. RAF uplift $6,315.
5. E/M Level Inflation — Dr. Tanya Brennan, Southwest Pain Solutions. 96% Level 4/5 rate vs 55% peer. KEY: incident-to billing with NP/PA is legitimate explanation — Quantum asks about mid-level supervision first.
6. Payer-Correlated Modifier 22 — Dr. Victor Tran, Lone Star Surgical. 89% Commercial vs 14% MA on identical procedures. Contract §7.3 prohibits payer-differential billing.

## Detection Classes (7)
Billing Pattern | Charge Integrity | Clinical Coherence | Benefit Compliance | Risk Integrity | Network Behavior | Member Utilization

## Routing Destinations (5)
SIU/FWA | Network Management | Claims Operations/IT | Clinical Review | Finance/Actuarial

## Design System
- Background: #060910 (upload/reasoning), #0B0F18 (main), #0e1420 (panels)
- Quantum teal: #00FFC8 (var(--q))
- Typography tiers: t1=0.97, t2=0.82, t3=0.65, t4=0.52 — nothing informational below 0.65
- Fonts: Syne (display), DM Sans (body), JetBrains Mono (mono)

## Key Architecture Decisions — Do Not Relitigate
- EIU scenario uses peer comparison (rate + cost + revenue code), NOT vendor approval angle
- Incident-to billing is a legitimate explanation for E/M — Quantum asks about NP supervision before concluding upcoding
- Modifier 22 payer differential is Commercial vs MA (not self-pay — payers don't see self-pay claims)
- Clinical trials are NOT exculpatory for excess drug dosage — payers don't cover investigational costs
- Two separate storage keys: quantum_sessions_demo (seeded) and quantum_sessions_live (real sessions)
- Admin synthesis is lead-quality-first — Quantum always has something to say regardless of investigator engagement
- Data gaps are collapsible, Claims tab only — not persistent across all tabs
- Exec state lifted to App.jsx — persists within session, resets on new analysis
- Nothing informational below 0.65 opacity — full 4-tier typography system enforced

## Prompt Engineering Principles Applied
- Identity over rules — Quantum has a coherent investigator character, not a ruleset
- Pre-reasoning step before JSON output — sharper openingBrief
- Staged knowledge base injection by pipeline call — reduces context dilution
- Confidence calibration: STRONG requires specific claim ID or metric
- Monologue specificity: "Hoffman using InnovaSpine PS-7 on every case" not "analyzing billing patterns"
- Formatting rule at top of admin identity — no markdown in admin chat responses
- FORMATTING RULE as first line of any prompt where output format matters

## Production Architecture (Not Yet Built)
Stage 1: DS-owned statistical preprocessing — peer cohort z-scores, signal packet generation
Stage 2: Quantum receives signal packets, reasons over interference patterns
The demo compresses both stages into one pipeline. Production separates them.

## How to Work on This Project
- Always respond before building — critique first, confirm, then build
- Plan → critique plan → update plan → build is the correct sequence for significant features
- Output individual files directly for surgical fixes rather than zipping entire project
- Check for apostrophes in single-quoted JS strings before packaging — breaks Vite build
- The demo scenarios are the product — clinical accuracy matters more than UI polish
