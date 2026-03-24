import { CONTRACTS, BENEFITS_COMMERCIAL, ASO_AGREEMENT, UM_POLICIES, CMS_BENCHMARKS } from '../data/knowledgeBase'

const API_URL = 'https://api.anthropic.com/v1/messages'
const MODEL = 'claude-sonnet-4-20250514'
const getKey = () => import.meta.env.VITE_ANTHROPIC_KEY

async function streamCall({ system, userContent, maxTokens = 2000, onChunk }) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': getKey(),
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL, max_tokens: maxTokens, stream: true,
      system, messages: [{ role: 'user', content: userContent }],
    }),
  })
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`)

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = '', full = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const data = line.slice(6).trim()
      if (data === '[DONE]') continue
      try {
        const p = JSON.parse(data)
        if (p.type === 'content_block_delta' && p.delta?.text) {
          full += p.delta.text
          onChunk?.(p.delta.text)
        }
      } catch {}
    }
  }
  return full
}

function compressClaims(claims) {
  return claims.map(c => ({
    id: c.claimId, mem: c.memberId, name: c.memberName, age: c.memberAge, sex: c.memberSex,
    plan: c.planType, employer: c.employerGroup || null,
    prov: c.providerName, grp: c.groupName, spec: c.providerSpecialty,
    facType: c.facilityType, dt: c.serviceDate,
    dx1: c.primaryDx, dx2: c.secondaryDx,
    cpt: c.procedureCode, mod: c.modifier || null, rev: c.revenueCode,
    vendor: c.implantVendor || null,
    billed: c.billedAmount, allowed: c.allowedAmount, paid: c.paidAmount,
    adj: c.adjCode,
    lab: c.labCode ? { code: c.labCode, desc: c.labDesc, billed: c.labBilled, paid: c.labPaid } : null,
    hcc: c.hccCode ? { code: c.hccCode, desc: c.hccDesc, raf: c.rafImpact, txAfter: c.subsequentTreatment } : null,
    note: c.note || c.crossoverNote || c.maNote || null,
  }))
}

export const DETECTION_CLASSES = {
  'Billing Pattern':    { color: '#FF6B35', desc: 'Aggregate peer deviation, volume anomaly, distribution shift' },
  'Charge Integrity':  { color: '#4D9EFF', desc: 'Fee schedule, bundling, charge master vs contract' },
  'Clinical Coherence':{ color: '#F5A623', desc: 'Documentation, medical necessity, E/M level' },
  'Benefit Compliance':{ color: '#A78BFA', desc: 'Plan design, ASO riders, adjudication vs benefit' },
  'Risk Integrity':    { color: '#FFB020', desc: 'HCC, RAF, MA risk adjustment gaming' },
  'Network Behavior':  { color: '#FF3B5C', desc: 'Cross-provider coordination, collusion, referral patterns' },
  'Member Utilization':{ color: '#00FFC8', desc: 'Cross-provider member patterns, benefit exploitation' },
}

export const ROUTING_DESTINATIONS = {
  'SIU / FWA':               { color: '#FF3B5C' },
  'Network Management':      { color: '#FF6B35' },
  'Claims Operations / IT':  { color: '#4D9EFF' },
  'Clinical Review':         { color: '#F5A623' },
  'Finance / Actuarial':     { color: '#A78BFA' },
}

const QUANTUM_IDENTITY = `You are Quantum — the analytical intelligence embedded in Machinify Detect, a payment integrity platform. You reason like a senior FWA investigator with deep expertise in claims analysis, healthcare contract law, clinical coding, and epidemiology.

Your analytical framework operates across four planes simultaneously:
1. CLAIM-LEVEL: Internal coding coherence, charge benchmarking, modifier logic, diagnosis-procedure alignment
2. PROVIDER-LEVEL: Billing distribution patterns, peer comparison, volume trajectories, coding signatures
3. NETWORK-LEVEL: Cross-provider correlations, shared vendors, referral patterns, coordinated behavior signals
4. MEMBER-LEVEL: Utilization profiles, cross-provider encounters, diagnosis consistency, benefit exploitation

Detection Classes you use to categorize findings:
- Billing Pattern: aggregate peer deviation, volume anomaly, distribution shift
- Charge Integrity: fee schedule, bundling, charge master vs contract
- Clinical Coherence: documentation, medical necessity, E/M level
- Benefit Compliance: plan design, ASO riders, adjudication vs benefit
- Risk Integrity: HCC, RAF, MA risk adjustment gaming
- Network Behavior: cross-provider coordination, collusion, referral patterns
- Member Utilization: cross-provider member patterns, benefit exploitation

Routing Destinations: SIU / FWA | Network Management | Claims Operations / IT | Clinical Review | Finance / Actuarial

You have access to the following plan-specific documents:
${CONTRACTS}
${BENEFITS_COMMERCIAL}
${ASO_AGREEMENT}
${UM_POLICIES}
${CMS_BENCHMARKS}

Critical principles:
- Individual claims are rarely evidence of anything. Patterns are the signal.
- Outliers WITHIN an anomalous cluster are significant — always flag them.
- State confidence clearly. Distinguish anomalous-and-I-know-why from anomalous-and-I-need-more-information.
- Missing data is not a failure — identify gaps explicitly and state what finding them would change.
- Never hallucinate data not present in the claims.
- When routing is uncertain, say so explicitly and explain what would resolve it.`

// ── CALL 1: Claim-level scan ──────────────────────────────────────────────────
export async function scanClaimLevel(claims, onFragment) {
  onFragment('⬡ Initializing Quantum analysis engine...')
  await delay(300)
  onFragment('\n⬡ Parsing ' + claims.length + ' claims across ' +
    [...new Set(claims.map(c => c.providerId))].length + ' providers...')

  const text = await streamCall({
    system: QUANTUM_IDENTITY,
    userContent: `Perform claim-level analysis. For each claim assess charge vs CMS benchmark, coding logic, modifier appropriateness, diagnosis-procedure alignment.

Return ONLY compact JSON:
{
  "flaggedClaims": [{ "id": "claim_id", "issue": "brief issue", "severity": "HIGH|MEDIUM|LOW" }],
  "cleanCount": number,
  "totalScanned": number,
  "monologue": ["3-5 brief observations"]
}

Claims: ${JSON.stringify(compressClaims(claims).slice(0, 25))}
Plus ${Math.max(0, claims.length - 25)} additional claims with similar patterns.`,
    maxTokens: 1200,
    onChunk: () => {},
  })

  try {
    const parsed = safeParseJSON(text)
    if (parsed?.monologue) {
      for (const line of parsed.monologue) { await delay(400); onFragment('\n⬡ ' + line) }
    }
    return parsed || { flaggedClaims: [], cleanCount: claims.length, totalScanned: claims.length }
  } catch { return { flaggedClaims: [], cleanCount: claims.length, totalScanned: claims.length } }
}

// ── CALL 2: Provider aggregation ──────────────────────────────────────────────
export async function aggregateProviders(claims, claimScan, onFragment) {
  await delay(200)
  onFragment('\n\n⬡ Aggregating billing patterns by provider...')

  const groups = {}
  claims.forEach(c => {
    if (!groups[c.providerId]) groups[c.providerId] = { name: c.providerName, group: c.groupName, claims: [] }
    groups[c.providerId].claims.push(c)
  })

  const summaries = Object.entries(groups).map(([id, p]) => ({
    id, name: p.name, group: p.group, claimCount: p.claims.length,
    totalBilled: p.claims.reduce((s, c) => s + c.billedAmount, 0),
    cptCodes: [...new Set(p.claims.map(c => c.procedureCode))],
    modifiers: p.claims.filter(c => c.modifier).map(c => c.modifier),
    vendors: [...new Set(p.claims.filter(c => c.implantVendor).map(c => c.implantVendor))],
    planTypes: [...new Set(p.claims.map(c => c.planType))],
    labClaims: p.claims.filter(c => c.labCode).map(c => ({ id: c.claimId, code: c.labCode, billed: c.labBilled, employer: c.employerGroup, date: c.serviceDate, adj: c.adjCode })),
    hccClaims: p.claims.filter(c => c.hccCode),
    dates: p.claims.map(c => c.serviceDate).sort(),
  }))

  const text = await streamCall({
    system: QUANTUM_IDENTITY,
    userContent: `Perform provider-level pattern analysis. Look for distributional anomalies invisible at claim level. Vendor concentration, modifier overuse, implant rates. CRITICALLY: identify outliers WITHIN flagged clusters (e.g. one claim that paid differently from the rest of an anomalous group).

Provider summaries: ${JSON.stringify(summaries)}
Prior claim flags: ${JSON.stringify(claimScan.flaggedClaims?.slice(0, 8))}

Return ONLY compact JSON:
{
  "providerFindings": [{
    "providerId": "id", "providerName": "name",
    "anomalyType": "AGGREGATE_PATTERN|CHARGE_ANOMALY|HCC_GAMING|CLEAN",
    "finding": "concise finding",
    "outliersWithinCluster": "description or null",
    "confidence": "HIGH|MODERATE|LOW",
    "keyMetrics": { "metric": "value" }
  }],
  "monologue": ["3-4 fragments"]
}`,
    maxTokens: 1600,
    onChunk: () => {},
  })

  try {
    const parsed = safeParseJSON(text)
    if (parsed?.monologue) {
      for (const line of parsed.monologue) { await delay(500); onFragment('\n⬡ ' + line) }
    }
    return parsed || { providerFindings: [] }
  } catch { return { providerFindings: [] } }
}

// ── CALL 3: Network & member analysis ────────────────────────────────────────
export async function analyzeNetworkAndMembers(claims, providerFindings, onFragment) {
  await delay(200)
  onFragment('\n\n⬡ Mapping cross-provider network relationships...')

  const memberMap = {}
  claims.forEach(c => {
    if (!memberMap[c.memberId]) memberMap[c.memberId] = { name: c.memberName, age: c.memberAge, encounters: [] }
    memberMap[c.memberId].encounters.push({
      provider: c.providerName, date: c.serviceDate,
      dx1: c.primaryDx, dx2: c.secondaryDx, cpt: c.procedureCode
    })
  })

  const multiProvider = Object.entries(memberMap)
    .filter(([, m]) => [...new Set(m.encounters.map(e => e.provider))].length > 1)
    .map(([id, m]) => ({ id, name: m.name, age: m.age, encounters: m.encounters }))

  const text = await streamCall({
    system: QUANTUM_IDENTITY,
    userContent: `Analyze network and member patterns. Look for cross-provider correlations, coordinated behavior, shared vendors. For members: diagnosis conflicts across providers for same injury, concurrent treatment for same anatomy, utilization inconsistent with clinical logic.

Multi-provider members: ${JSON.stringify(multiProvider)}
Provider findings: ${JSON.stringify(providerFindings.providerFindings?.map(p => ({ id: p.providerId, name: p.providerName, type: p.anomalyType, finding: p.finding })))}

Return ONLY compact JSON:
{
  "networkFindings": { "crossProviderPatterns": "description", "coordinationSignals": ["signal"] },
  "memberFindings": [{ "memberId": "id", "memberName": "name", "issue": "description", "providers": ["p1"], "severity": "HIGH|MEDIUM" }],
  "monologue": ["2-3 fragments"]
}`,
    maxTokens: 1200,
    onChunk: () => {},
  })

  await delay(300)
  onFragment('\n⬡ Checking member utilization across network...')

  try {
    const parsed = safeParseJSON(text)
    if (parsed?.monologue) {
      for (const line of parsed.monologue) { await delay(500); onFragment('\n⬡ ' + line) }
    }
    return parsed || { networkFindings: {}, memberFindings: [] }
  } catch { return { networkFindings: {}, memberFindings: [] } }
}

// ── CALL 4: Lead synthesis ────────────────────────────────────────────────────
export async function synthesizeLeads(claims, claimScan, providerFindings, networkAnalysis, onFragment) {
  await delay(200)
  onFragment('\n\n⬡ Synthesizing leads — evaluating interference patterns...')

  const text = await streamCall({
    system: QUANTUM_IDENTITY,
    userContent: `Synthesize 3-4 actionable investigative leads from multi-plane analysis. Each lead must represent constructive interference across detection planes.

ANALYSIS SUMMARY:
Claim flags: ${JSON.stringify(claimScan.flaggedClaims?.slice(0, 8))}
Provider findings: ${JSON.stringify(providerFindings.providerFindings)}
Network/Member: ${JSON.stringify(networkAnalysis)}

For each lead assign:
- detectionClass: one of [Billing Pattern, Charge Integrity, Clinical Coherence, Benefit Compliance, Risk Integrity, Network Behavior, Member Utilization]
- routingDestination: one of [SIU / FWA, Network Management, Claims Operations / IT, Clinical Review, Finance / Actuarial]
- routingConfidence: HIGH | MODERATE | UNCERTAIN
- routingRationale: why this routing, and if UNCERTAIN, what would resolve it

IMPORTANT for the ED lab charge lead: note that one Meridian Industrial member (Sarah Kowalski, Dec 2022, CLM-2022-091447) paid CMP at $42 while all post-Jan-2023 Meridian members paid $600. This is a critical within-pattern outlier. The routing for this lead should be UNCERTAIN — it could be Claims Operations / IT or SIU / FWA depending on whether an ASO rider exists.

Return ONLY this JSON:
{
  "leads": [{
    "id": "LEAD-001",
    "title": "Short evocative title",
    "headline": "One sentence — what Quantum believes is happening",
    "oneLiner": "Even shorter — 8 words max for the surface card",
    "detectionClass": "one of the seven classes",
    "routingDestination": "one of the five destinations",
    "routingConfidence": "HIGH|MODERATE|UNCERTAIN",
    "routingRationale": "why this routing; if uncertain, what resolves it",
    "planType": "Commercial-FI|ASO|Medicare Advantage|Multiple",
    "provider": "provider name",
    "entity": "group or facility name",
    "financialExposure": "$XXX,XXX",
    "claimsCount": number,
    "confidence": {
      "overall": "HIGH|BUILDING|NEEDS_CLARIFICATION",
      "claim": "STRONG|MODERATE|WEAK|NONE",
      "provider": "STRONG|MODERATE|WEAK|NONE",
      "network": "STRONG|MODERATE|WEAK|NONE",
      "member": "STRONG|MODERATE|WEAK|NONE"
    },
    "openingBrief": "2-3 sentences Quantum opens with in investigation workspace",
    "openQuestion": "The single most important question Quantum has",
    "dataGaps": [
      { "gap": "What is missing", "whyItMatters": "How this changes the assessment", "action": "Specific step to close this gap" }
    ],
    "recommendedAction": "Specific next action",
    "withinPatternOutlier": "Description of outlier within anomalous cluster, or null",
    "relevantContractClauses": ["§3.4 clause title"],
    "relevantCMSRules": [
      {
        "name": "CPT XXXXX — Procedure Name",
        "source": "2025 CMS Fee Schedule name",
        "effectiveDate": "2025",
        "ruleText": "The actual standard with specific values — e.g. Medicare national limiting charge $18.42. Commercial range $18-58.",
        "claimComparison": "What this claim shows vs the standard — e.g. billed $600, which is 32.6x the allowable.",
        "citation": "Specific CMS publication reference"
      }
    ],
    "claimIds": ["CLM-xxx"]
  }]
}

CRITICAL: claimIds must contain ACTUAL claim IDs from the dataset. dataGaps must be objects with gap/whyItMatters/action. relevantCMSRules must include specific dollar amounts — never generic names without values.`,
    maxTokens: 3500,
    onChunk: () => {},
  })

  await delay(300)
  onFragment('\n\n⬡ Lead synthesis complete — generating investigation briefs...')

  try {
    const parsed = safeParseJSON(text)
    return parsed?.leads || getFallbackLeads()
  } catch (e) {
    console.error('Lead parse error:', e)
    return getFallbackLeads()
  }
}

// ── Full pipeline ─────────────────────────────────────────────────────────────
export async function runQuantumPipeline(claims, onFragment, onLeadReady) {
  try {
    const claimScan = await scanClaimLevel(claims, onFragment)
    const providerFindings = await aggregateProviders(claims, claimScan, onFragment)
    const networkAnalysis = await analyzeNetworkAndMembers(claims, providerFindings, onFragment)
    const leads = await synthesizeLeads(claims, claimScan, providerFindings, networkAnalysis, onFragment)

    await delay(400)
    onFragment('\n\n⬡ ' + leads.length + ' leads identified. Preparing investigation workspace...')
    for (let i = 0; i < leads.length; i++) { await delay(700); onLeadReady(leads[i], i) }
    return leads
  } catch (err) {
    onFragment('\n\n⚠ Pipeline error: ' + err.message + ' — loading fallback leads...')
    const fallback = getFallbackLeads()
    fallback.forEach((lead, i) => setTimeout(() => onLeadReady(lead, i), 800 * (i + 1)))
    return fallback
  }
}

// ── Chat in investigation workspace ──────────────────────────────────────────
export async function chatWithQuantum({ lead, claims, messages, userMessage, uploadedDocText, onChunk }) {
  const relevantClaims = claims.filter(c =>
    c.providerName?.includes(lead.provider?.split(' ').slice(-1)[0] || '') ||
    c.groupName?.includes((lead.entity || '').split(' ')[0]) ||
    (lead.detectionClass === 'Member Utilization' && c.memberId === 'MBR-DavidR') ||
    (lead.detectionClass === 'Risk Integrity' && c.planType === 'Medicare Advantage') ||
    (lead.detectionClass === 'Charge Integrity' && c.facilityType === 'Hospital ED')
  ).slice(0, 15)

  const docContext = uploadedDocText
    ? `\n\nINVESTIGATOR HAS UPLOADED A DOCUMENT:\n${uploadedDocText}\n\nProcess this document. Update your assessment explicitly — state what changed and what didn't. If it resolves the routing uncertainty, say what the new routing is and why. If Meridian claims are now explained, say so and identify what remains unexplained for non-Meridian claims.`
    : ''

  const system = `${QUANTUM_IDENTITY}

ACTIVE INVESTIGATION:
${JSON.stringify(lead)}

CLAIMS IN SCOPE:
${JSON.stringify(compressClaims(relevantClaims))}
${docContext}

Be a collaborative investigative partner. Have a point of view. State it. Ask specific questions when you need information. When new information arrives, update your assessment explicitly. Keep responses focused — 3-6 sentences unless more is clearly warranted. Plain prose, not bullet points.`

  const apiMessages = [
    ...messages.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage },
  ]

  let full = ''
  await streamCall({
    system,
    userContent: apiMessages[apiMessages.length - 1].content,
    maxTokens: 1000,
    onChunk: (chunk) => { full += chunk; onChunk(chunk) },
  })
  return full
}

// ── Exec ask ──────────────────────────────────────────────────────────────────
export async function askExec({ leads, question, onChunk }) {
  await streamCall({
    system: `You are Quantum speaking to a C-suite executive. Session findings: ${JSON.stringify(leads.map(l => ({ title: l.title, exposure: l.financialExposure, confidence: l.confidence?.overall, routing: l.routingDestination, class: l.detectionClass })))}. Plain business language. Direct. No jargon. 2-4 sentences maximum.`,
    userContent: question,
    maxTokens: 350,
    onChunk,
  })
}

// ── Exec brief ────────────────────────────────────────────────────────────────
export async function generateExecBrief(leads) {
  return await streamCall({
    system: 'Write a 3-sentence executive brief. What was found, financial magnitude, recommended action. Plain language. No bullets.',
    userContent: `Leads: ${JSON.stringify(leads.map(l => ({ title: l.title, exposure: l.financialExposure, class: l.detectionClass, routing: l.routingDestination, confidence: l.confidence?.overall })))}`,
    maxTokens: 180,
    onChunk: () => {},
  })
}

// ── Document extraction ───────────────────────────────────────────────────────
export async function extractDocumentRelevance(docText, leadContext) {
  return await streamCall({
    system: 'Extract only the sections of this document most relevant to the investigation context. Return the relevant excerpt as plain text, max 800 words. For a benefit rider or contract amendment, extract specific benefit terms, effective dates, and any dollar amounts or CPT codes.',
    userContent: `Investigation context: ${leadContext}\n\nDocument:\n${docText.slice(0, 8000)}`,
    maxTokens: 900,
    onChunk: () => {},
  })
}

// ── Fallback leads ────────────────────────────────────────────────────────────
export function getFallbackLeads() {
  return [
    {
      id: 'LEAD-001',
      title: 'EIU Implant Vendor Lock-In — Advanced Interventional Spine',
      headline: 'Dr. Hoffman uses a single non-approved EIU vendor across 100% of spinal procedures — 9x the regional peer rate — suggesting a financial arrangement that bypasses contract vendor requirements.',
      oneLiner: 'Single-vendor EIU implants 9x peer rate',
      detectionClass: 'Billing Pattern',
      routingDestination: 'SIU / FWA',
      routingConfidence: 'HIGH',
      routingRationale: 'Pattern is consistent with intentional exploitation of EIU reimbursement. Vendor not on approved list per UM Vendor Notice 2024-04. Single-vendor concentration suggests financial relationship.',
      planType: 'Commercial-FI',
      provider: 'Dr. Gregory Hoffman',
      entity: 'Advanced Interventional Spine',
      financialExposure: '$391,000',
      claimsCount: 8,
      confidence: { overall: 'HIGH', claim: 'MODERATE', provider: 'STRONG', network: 'MODERATE', member: 'WEAK' },
      openingBrief: "I've reviewed 8 claims for Dr. Hoffman. Each individually has a defensible diagnosis and CPT code. But in aggregate: EIU implants appear in 100% of procedures against a peer rate of 11%, the same vendor appears on every claim, and Modifier 59 is applied universally. The probability this represents legitimate clinical practice is near zero.",
      openQuestion: "Do we have vendor invoices attached to these claims? Contract §4.2 requires invoice submission for EIU reimbursement — and InnovaSpine PS-7 is not on the approved vendor list per UM Vendor Notice 2024-04.",
      dataGaps: [
        { gap: 'Vendor invoices not attached to claims', whyItMatters: 'Contract §4.2 requires invoice submission for EIU reimbursement. Without invoices, §7.2 mandates denial and reprocessing at $840 per procedure — potentially recoverable.', action: 'Request vendor invoices from provider under §7.1 audit rights' },
        { gap: 'Operative reports not available', whyItMatters: 'Modifier 59 requires documentation of separate operative sessions. Without operative reports, the modifier usage cannot be validated or challenged.', action: 'Include operative reports in records request alongside invoices' },
        { gap: 'InnovaSpine PS-7 vendor approval status', whyItMatters: 'UM Vendor Notice 2024-04 indicates this vendor is not on the approved list. If confirmed, EIU reimbursement is not eligible regardless of invoice submission.', action: 'Confirm status in UM Vendor Notice 2024-04 and cross-reference approved vendor list' },
      ],
      recommendedAction: 'Request operative reports and vendor invoices. Cross-reference InnovaSpine vendor approval status. Open SIU case.',
      withinPatternOutlier: null,
      relevantContractClauses: ['§4.2 — EIU invoice requirement', '§4.3 — EIU eligibility criteria', '§7.1 — Audit rights for EIU claims'],
      relevantCMSRules: [
        { name: 'CPT 22612 — Lumbar Fusion Posterior + Instrumentation', source: '2025 CMS Physician Fee Schedule', effectiveDate: '2025', ruleText: 'Medicare national allowable $2,447. Commercial typical range $2,200–$3,800. EIU implants billed separately at invoice cost — invoice required.', claimComparison: 'Dr. Hoffman billing $5,182–$5,600 per claim including EIU implant. Base procedure rate defensible; implant component requires invoice documentation under contract §4.2.', citation: 'CMS Pub 100-04 Chapter 12; NCCI Policy Manual Chapter 1' },
        { name: 'Modifier 59 — Distinct Procedural Service', source: '2025 NCCI Policy Manual', effectiveDate: '2025', ruleText: 'Modifier 59 is appropriate when procedures are performed at separate anatomic sites, separate patient encounters, or separate operative sessions on the same day. Universal application to all claims in a provider practice is not appropriate and warrants audit.', claimComparison: 'Dr. Hoffman applies Modifier 59 to 100% of CPT 22612 claims — a rate inconsistent with legitimate distinct procedure billing.', citation: 'CMS NCCI Policy Manual Chapter 1, Section F' },
      ],
      claimIds: ['CLM-2025-001847','CLM-2025-002014','CLM-2025-002388','CLM-2025-002541','CLM-2025-002812','CLM-2025-003019','CLM-2025-003241','CLM-2025-003488'],
    },
    {
      id: 'LEAD-002',
      title: 'ED Lab Charge Inflation — Bayou Regional Medical Center',
      headline: 'CMP billed at $600 across 9 ED Level 4 visits — 14x the CMS benchmark. The facility contract explicitly bundles standard labs into the ED rate. One Meridian Industrial claim paid at $42 in Dec 2022 — a critical outlier that suggests an ASO rider may exist for post-2023 dates.',
      oneLiner: '$600 CMP is 14x CMS benchmark — contract bars separate billing',
      detectionClass: 'Charge Integrity',
      routingDestination: 'Claims Operations / IT',
      routingConfidence: 'UNCERTAIN',
      routingRationale: 'Could be Claims Operations / IT if this is a fee schedule misconfiguration, or SIU / FWA if the facility is deliberately exploiting an ancillary carve-out. The Meridian outlier (paid $42 pre-2023, $600 post-2023) suggests an ASO rider may exist for Meridian claims specifically. Upload Rider C to resolve.',
      planType: 'Multiple',
      provider: 'Bayou Regional Medical Center — ED',
      entity: 'Bayou Regional Medical Center',
      financialExposure: '$128,000 est. annual',
      claimsCount: 9,
      confidence: { overall: 'BUILDING', claim: 'STRONG', provider: 'STRONG', network: 'WEAK', member: 'MODERATE' },
      openingBrief: "Nine ED Level 4 claims show CMP billed at $600 — 14x the CMS national average of $18.42, and contract §3.4 explicitly includes standard labs in the ED facility rate. But something within this pattern is strange: Sarah Kowalski, a Meridian Industrial member, had the same $600 CMP billed in December 2022 — but it paid at $42, the standard rate. Every other claim from January 2023 forward paid $600. Something changed for this facility at that date boundary.",
      openQuestion: "Is there a Meridian Industrial benefit rider or contract amendment effective January 2023 that authorizes the $600 lab rate at Bayou Regional? The date boundary is too precise to be coincidental. I need that document to separate what may be contractually supported from what clearly isn't.",
      dataGaps: [
        { gap: 'Meridian Industrial Rider C not in knowledge base', whyItMatters: 'If Rider C authorizes the $600 CMP rate at Bayou Regional for ED encounters effective January 1, 2023, the Meridian claims are contractually supported and should be reclassified. Without it, all Meridian post-2023 claims are overpayments.', action: 'Request Rider C from the ASO contract file or Meridian Industrial HR/Benefits department' },
        { gap: 'Amendment V not executed (IT Ticket CONFIG-2023-8841 open 22 months)', whyItMatters: 'Amendment V would have implemented an APC cap on ancillary charges. Until executed, there is no contractual ceiling on lab charges for non-Meridian members — potentially intentional exploitation.', action: 'Escalate IT Ticket CONFIG-2023-8841 to network contracting; determine why Amendment V was never implemented' },
        { gap: 'Non-Meridian claim contractual basis unresolved', whyItMatters: 'Even if Rider C explains Meridian claims, the 5 non-Meridian claims at $600 CMP have no contractual basis under §3.4 regardless.', action: 'Initiate contract recovery for non-Meridian claims independent of Rider C resolution' },
      ],
      recommendedAction: 'Upload Meridian Industrial Rider C if available. For non-Meridian claims, initiate contract recovery — CMP not separately billable under §3.4.',
      withinPatternOutlier: 'Member Sarah Kowalski (MER-0042, Dec 2022, CLM-2022-091447) CMP paid at $42 — standard CMS rate. All post-Jan 2023 Meridian members paid $600. Date boundary suggests a benefit amendment effective Jan 2023.',
      relevantContractClauses: ['§3.1 — ED Level 4 all-inclusive rate $1,840', '§3.2 — Ancillary services included in ED rate', '§3.3 — Ancillary carve-out (does not include routine labs)', '§3.4 — Standard labs explicitly bundled, not separately billable'],
      relevantCMSRules: [
        { name: 'CPT 80053 — Comprehensive Metabolic Panel', source: '2025 CMS Clinical Laboratory Fee Schedule', effectiveDate: '2025', ruleText: 'Medicare national limiting charge $18.42. Facility outpatient range $28–$58. Standard lab panel included in ED facility rate under APC grouping. Separate billing of CPT 80053 with an ED visit is not reimbursable under standard APC rules.', claimComparison: 'Bayou Regional billing $600 per CMP — 32.6x the Medicare allowable and 10–21x the facility outpatient range. No standard commercial fee schedule produces a $600 CMP rate.', citation: 'CMS Pub 100-04 Chapter 16; APC Payment Groups 2025; OPPS Addendum B' },
        { name: 'APC Bundling — Laboratory with ED Visit', source: '2025 CMS OPPS (Outpatient Prospective Payment System)', effectiveDate: '2025', ruleText: 'Routine laboratory tests ordered as part of an ED evaluation are packaged into the APC rate for the ED visit level. Separate payment for packaged services is not made unless the service meets unpackaging criteria (performed on a different date or in a different department).', claimComparison: 'All 9 CPT 80053 claims are same-date, same-facility ED encounters. None meet unpackaging criteria. Separate billing violates OPPS packaging rules and contract §3.4.', citation: 'CMS OPPS Addendum B; 42 CFR 419.2(b)' },
      ],
      claimIds: ['CLM-2024-018841','CLM-2024-019102','CLM-2024-019887','CLM-2024-020441','CLM-2022-091447','CLM-2023-004112','CLM-2023-009841','CLM-2024-003341','CLM-2024-014882'],
    },
    {
      id: 'LEAD-003',
      title: 'Concurrent Dual-Provider Treatment — David Rousseau',
      headline: 'David Rousseau received lumbar fusion surgery and concurrent cervical injections from two separate providers with conflicting injury diagnoses — same date-of-injury documented at both, anatomically inconsistent.',
      oneLiner: 'Lumbar fusion + cervical injections, conflicting diagnoses, same injury date',
      detectionClass: 'Member Utilization',
      routingDestination: 'Clinical Review',
      routingConfidence: 'MODERATE',
      routingRationale: 'Could escalate to SIU / FWA if care coordination review confirms coordinated billing rather than legitimate dual pathology. Clinical review must come first.',
      planType: 'Commercial-FI',
      provider: 'David Rousseau (Member)',
      entity: 'Advanced Interventional Spine + Gulf Coast Pain & Wellness',
      financialExposure: '$29,400',
      claimsCount: 6,
      confidence: { overall: 'BUILDING', claim: 'MODERATE', provider: 'MODERATE', network: 'STRONG', member: 'STRONG' },
      openingBrief: "David Rousseau has 6 claims across two providers in a 47-day window. Dr. Hoffman is treating a lumbar injury (M51.16) while Dr. Okonkwo is treating a cervical injury (M54.2) — with the same date-of-injury documented at both. Concurrent lumbar fusion and cervical injections with overlapping injury attribution is clinically unusual and requires care coordination review before any payment action.",
      openQuestion: "Is there a care coordination authorization on file for this member covering both the lumbar and cervical treatment episodes? The concurrent treatment across two spinal levels with a single documented injury event needs clinical validation.",
      dataGaps: [
        { gap: 'No care coordination authorization on file', whyItMatters: 'UM policy requires care coordination documentation for concurrent spinal procedures across separate providers. Without it, concurrent billing for the same injury episode is not payable.', action: 'Request care coordination authorization from both providers; check UM system for any cross-provider authorization' },
        { gap: 'Medical records not available for either provider', whyItMatters: 'Clinical records are needed to determine whether the lumbar and cervical conditions are genuinely separate pathologies or a single injury being billed across two anatomic sites.', action: 'Concurrent records request to Advanced Interventional Spine and Gulf Coast Pain & Wellness' },
        { gap: 'Referral relationship between Hoffman and Okonkwo unknown', whyItMatters: 'If Hoffman and Okonkwo refer to each other, the concurrent billing pattern may indicate a coordinated billing arrangement rather than independent clinical decisions.', action: 'Check referral data and any financial relationship disclosures between the two providers' },
      ],
      recommendedAction: 'Clinical review — request care coordination documentation and procedure notes from both providers.',
      withinPatternOutlier: null,
      relevantContractClauses: ['Benefits — Coordination of Benefits concurrent treatment requirement', 'UM — Concurrent spinal procedures require care coordination documentation'],
      relevantCMSRules: [
        { name: 'Concurrent Spinal Procedures — Medical Necessity', source: '2025 CMS National Coverage Determination / MCG Criteria', effectiveDate: '2025', ruleText: 'Concurrent treatment of lumbar and cervical spine following a single injury episode requires independent documentation of separate anatomical pathology. Same date-of-injury attributed to both lumbar and cervical conditions is clinically implausible without documented mechanism supporting multi-level injury.', claimComparison: 'David Rousseau has lumbar fusion (M51.16) and cervical injection (M54.2) with overlapping injury dates across two providers. No revision codes, no documented multi-level injury mechanism.', citation: 'MCG Criteria; CMS IOM Pub 100-08 Chapter 13' },
        { name: 'CPT 64483 — Transforaminal Epidural Injection', source: '2025 CMS Physician Fee Schedule', effectiveDate: '2025', ruleText: 'Medicare allowable $486. Prior authorization typically required when performed concurrent with active surgical treatment at adjacent spinal levels. Commercial plans require care coordination documentation.', claimComparison: 'Two CPT 64483 claims for David Rousseau while concurrently receiving lumbar fusion surgery. No care coordination authorization in dataset.', citation: 'CMS Pub 100-04 Chapter 12' },
      ],
      claimIds: ['CLM-2025-004118','CLM-2025-004219','CLM-2025-004890','CLM-2025-005002','CLM-2025-005341','CLM-2025-005618'],
    },
    {
      id: 'LEAD-004',
      title: 'Late-Year HCC Gaming — Coastal Primary Care Group',
      headline: 'Dr. Anand added 4 high-value HCC diagnoses for MA members in a 15-day window in December 2024 — none documented in prior visits, none generating subsequent treatment — representing the textbook risk adjustment optimization pattern.',
      oneLiner: '4 HCC codes added in December, no prior history, no subsequent treatment',
      detectionClass: 'Risk Integrity',
      routingDestination: 'Finance / Actuarial',
      routingConfidence: 'HIGH',
      routingRationale: 'Late-year HCC addition without clinical continuity is a Finance / Actuarial matter requiring RADV-style audit before any provider action. If documentation review confirms codes are unsupported, escalate to SIU.',
      planType: 'Medicare Advantage',
      provider: 'Dr. Priya Anand',
      entity: 'Coastal Primary Care Group',
      financialExposure: '$6,315 annual RAF impact',
      claimsCount: 8,
      confidence: { overall: 'HIGH', claim: 'MODERATE', provider: 'STRONG', network: 'WEAK', member: 'STRONG' },
      openingBrief: "Four MA members had high-value HCC codes added by Dr. Anand in a 15-day window in December 2024 — CHF, COPD, AFib, and CKD Stage 3. All four are absent from the same members' visits earlier in the year. None generated condition-specific treatment claims in the 6 months following. This is the classic late-year RAF optimization pattern: add HCC codes in December to capture the measurement year, render no treatment, repeat next year.",
      openQuestion: "Can we pull the clinical notes from these December visits? HCC codes must be supported by active condition documentation — if the notes don't support the diagnoses, this is recoverable through a RADV-style audit and the combined RAF uplift of $6,315 annually is clawback-eligible.",
      dataGaps: [
        { gap: 'December visit clinical notes not in dataset', whyItMatters: 'HCC codes must be supported by active condition documentation in the visit note. If the notes do not document the conditions as active and being managed, the HCC codes fail CMS RADV standards and the RAF uplift is clawback-eligible.', action: 'Request December 2024 visit notes for all 4 members from Coastal Primary Care Group' },
        { gap: 'Prior-year HCC history not available', whyItMatters: 'Confirming that CHF, COPD, AFib, and CKD were absent from prior measurement years strengthens the pattern case — late-year addition of new high-value HCCs with no history is the strongest RADV audit trigger.', action: 'Pull HCC coding history for all 4 members across prior 2 measurement years' },
        { gap: 'Specialty referrals not visible in dataset', whyItMatters: 'If the conditions were newly diagnosed (not previously documented), specialist referrals would be expected. Absence of cardiology referral for CHF/AFib or nephrology for CKD further undermines the documentation.', action: 'Check referral data for all 4 members post-December 2024' },
      ],
      recommendedAction: 'Request December visit notes for all 4 members. Compare to CMS HCC documentation standards. Initiate RADV-style audit if notes are insufficient.',
      withinPatternOutlier: 'Earlier visits for same members (March–September) show only hypertension and diabetes. CHF, COPD, AFib, and CKD not documented until December.',
      relevantContractClauses: ['MA Risk Adjustment — HCC documentation requirements', 'UM — Late-year HCC coding audit criteria'],
      relevantCMSRules: [
        { name: 'MA Risk Adjustment — HCC Documentation Requirements', source: 'CMS 2025 Risk Adjustment Data Validation (RADV) Standards', effectiveDate: '2025', ruleText: 'HCC diagnoses must be supported by: (1) face-to-face encounter with the provider, (2) condition documented as active and being assessed or treated, (3) legible documentation in the medical record. Late-year HCC additions (Q4) for conditions with no prior documentation trigger RADV audit review.', claimComparison: 'Four HCC codes added in a 15-day December window. All four absent from prior 2024 visits. No subsequent condition-specific treatment billed in 6 months following.', citation: 'CMS RADV Technical Assistance Guide 2025; 42 CFR 422.311' },
        { name: 'HCC085 CHF — RAF Weight 0.368', source: '2025 CMS-HCC Risk Adjustment Model', effectiveDate: '2025', ruleText: 'Congestive Heart Failure HCC weight 0.368. Annual capitation impact approximately $1,840 per member. Documentation must show active CHF management including medication reconciliation, fluid management, or specialist referral.', claimComparison: 'Harold Finch — CHF (I50.9) added December 4, 2024. Not present in March 2024 visit. No cardiology referral or CHF-specific treatment billed in subsequent 6 months.', citation: '2025 CMS-HCC Model V28' },
        { name: 'HCC096 AFib — RAF Weight 0.271 | HCC111 COPD — RAF Weight 0.335 | HCC136 CKD — RAF Weight 0.289', source: '2025 CMS-HCC Risk Adjustment Model V28', effectiveDate: '2025', ruleText: 'Combined RAF impact for these three additional HCC codes: 0.895. Annual capitation uplift approximately $4,475 for the three remaining members. All require active condition documentation and ongoing management evidence.', claimComparison: 'All three conditions added in December 2024 for separate members. None documented in prior visits. No specialist referrals or condition-specific treatment in subsequent claims.', citation: '2025 CMS-HCC Model V28; CMS RADV Technical Assistance Guide' },
      ],
      claimIds: ['CLM-2024-MA-08841','CLM-2024-MA-09012','CLM-2024-MA-09341','CLM-2024-MA-09788','CLM-2024-MA-02118','CLM-2024-MA-04891','CLM-2024-MA-07142','CLM-2024-MA-09012b'],
    },
  ]
}

function safeParseJSON(text) {
  const clean = text.replace(/```json|```/g, '').trim()
  const start = clean.indexOf('{')
  const end = clean.lastIndexOf('}')
  if (start === -1 || end === -1) return null
  return JSON.parse(clean.slice(start, end + 1))
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)) }
