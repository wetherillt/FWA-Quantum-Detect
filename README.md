# Quantum Detect

Healthcare payment integrity demo platform powered by Quantum — a Claude-based AI investigative agent.

## Setup

### 1. Install dependencies

Due to npm cache permission issues, you may need to fix permissions first:

```bash
# If you get npm permission errors:
sudo chown -R $(whoami) ~/.npm

# Then install:
npm install
```

### 2. Configure environment variables

Create a `.env.local` file in the project root:

```bash
cp .env.example .env.local
```

Edit `.env.local` and add your Anthropic API key:

```
VITE_ANTHROPIC_KEY=sk-ant-...
```

### 3. Run the application

The application requires **two servers** running simultaneously:

**Terminal 1 - Proxy Server (Port 3001):**
```bash
npm run start:server
```

**Terminal 2 - Vite Dev Server (Port 5173):**
```bash
npm run dev
```

Then open http://localhost:5173 in your browser.

## Architecture

### Security: Proxy Server

The application uses an Express proxy server to keep your Anthropic API key secure:

- **Browser** → `http://localhost:3001/api/anthropic` → **Proxy Server** → `api.anthropic.com`
- API key is stored server-side only (never exposed to the browser)
- CORS configured for `localhost:5173` only

### Multi-Specialist Pipeline

The analysis pipeline uses 8 specialist agents running in parallel:
1. The Coder (billing patterns, CPT codes)
2. The Pharmacist (drug administration, J-codes)
3. The Actuary (statistical outliers)
4. The Contract Specialist (payment policy)
5. The Risk Adjustment Auditor (HCC coding)
6. The Network Analyst (cross-provider patterns)
7. The Member Advocate (member utilization)
8. The Anomalist (residual pattern detection)

### Production Optimizations

- Claims sorted by billed amount (highest value first)
- Top 200 claims sent to specialists 1-6
- Full dataset sent to The Actuary and The Anomalist
- 90-second timeout protection per specialist
- Quality gate: 5+ specialists must complete successfully
- PII stripped before API calls (member names anonymized, zip codes removed)
- Real-time progress updates during analysis

## Project Structure

```
src/
├── data/
│   ├── claims.js          # 444 demo claims (6 scenarios + background)
│   └── knowledgeBase.js   # CMS benchmarks, contracts, UM policies
├── utils/
│   ├── claimsUtils.js     # Claims compression (CSV + demo formats)
│   ├── quantumPipeline.js # Main pipeline orchestration
│   ├── specialists/       # 8 specialist agents + synthesis
│   ├── auditor/           # Session performance auditor
│   ├── adminPipeline.js   # Admin synthesis + improvement proposals
│   ├── sessionLogger.js   # Event-driven session logging
│   └── knowledgeRouter.js # KB section routing per specialist
├── views/
│   ├── UploadView.jsx     # Claims upload
│   ├── ReasoningView.jsx  # Streaming analysis monologue
│   ├── LeadSurfaceView.jsx # Ranked leads with filters
│   ├── InvestigationView.jsx # Lead investigation workspace
│   ├── ExecView.jsx       # Executive briefing
│   └── AdminView.jsx      # Admin session review + standing context
└── App.jsx                # State machine: upload → reasoning → leads → investigation

server.js                  # Express proxy server (port 3001)
```

## Key Features

- **6 Demo Scenarios**: EIU implant billing, ED lab charge inflation, member crossover, MA risk adjustment, E/M level inflation, payer-correlated modifier 22
- **Detection Classes**: Billing Pattern | Charge Integrity | Clinical Coherence | Benefit Compliance | Risk Integrity | Network Behavior | Member Utilization
- **Routing Destinations**: SIU/FWA | Network Management | Claims Operations/IT | Clinical Review | Finance/Actuarial
- **Standing Context**: Per-specialist or global learning from prior sessions
- **Admin Tools**: Session review, auditor findings, improvement proposals

## Tech Stack

- React + Vite
- Claude Sonnet 4 (claude-sonnet-4-20250514)
- Express proxy server
- Custom CSS dark theme (#060910 background, #00FFC8 teal accent)
- No Tailwind, no external UI libraries

## Documentation

See `CLAUDE.md` for complete project architecture and design decisions.

See `IMPLEMENTATION_SUMMARY.md` for multi-specialist pipeline implementation details.
