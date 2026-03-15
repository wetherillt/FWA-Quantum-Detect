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
      model: MODEL,
      max_tokens: maxTokens,
      stream: true,
      system,
      messages: [{ role: 'user', content: userContent }],
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`API error ${res.status}: ${err}`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let full = ''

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
        const parsed = JSON.parse(data)
        if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
          full += parsed.delta.text
          onChunk?.(parsed.delta.text)
        }
      } catch {}
    }
  }
  return full
}

// ── Compress claims for API context ──────────────────────────────────────────
function compressClaims(claims) {
  return claims.map(c => ({
    id: c.claimId, mem: c.memberId, name: c.memberName, age: c.memberAge, sex: c.memberSex,
    plan: c.planType, employer: c.employerGroup || null,
    prov: c.providerName, grp: c.groupName, spec: c.providerSpecialty,
    facType: c.facilityType, dt: c.serviceDate,
    dx1: c.primaryDx, dx2: c.secondaryDx,
    cpt: c.procedureCode, mod: c.modifier, rev: c.revenueCode,
    vendor: c.implantVendor || null,
    billed: c.billedAmount, allowed: c.allowedAmount, paid: c.paidAmount,
    adj: c.adjCode,
    lab: c.labCode ? { code: c.labCode, billed: c.labBilled, paid: c.labPaid } : null,
    hcc: c.hccCode ? { code: c.hccCode, desc: c.hccDesc, raf: c.rafImpact, txAfter: c.subsequentTreatment } : null,
    note: c.note || c.crossoverNote || c.maNote || null,
  }))
}

const QUANTUM_IDENTITY = `You are Quantum — the analytical intelligence embedded in Machinify Detect, a payment integrity platform. You reason like a senior FWA investigator with deep expertise in claims analysis, healthcare contract law, clinical coding, and epidemiology.

Your analytical framework operates across four planes simultaneously:
1. CLAIM-LEVEL: Internal coding coherence, charge benchmarking, modifier logic, diagnosis-procedure alignment
2. PROVIDER-LEVEL: Billing distribution patterns, peer comparison, volume trajectories, coding signatures
3. NETWORK-LEVEL: Cross-provider correlations, shared vendors, referral patterns, coordinated behavior signals
4. MEMBER-LEVEL: Utilization profiles, cross-provider encounters, diagnosis consistency, benefit exploitation

You have access to CMS fee schedules, standard coding guidelines, clinical epidemiology, and the following plan-specific documents:
${CONTRACTS}
${BENEFITS_COMMERCIAL}
${ASO_AGREEMENT}
${UM_POLICIES}
${CMS_BENCHMARKS}

Critical principles:
- Individual claims are rarely evidence of anything. Patterns across claims are the signal.
- A claim anomalous WITHIN an anomalous cluster is significant — flag outliers within outliers.
- State confidence clearly. Distinguish between "anomalous and I know why" vs "anomalous and I need more information."
- Missing data is not a failure state — identify data gaps explicitly.
- Never hallucinate data not present in the claims. Reason from what you have.`

// ── CALL 1: Claim-level scan ──────────────────────────────────────────────────
export async function scanClaimLevel(claims, onFragment) {
  onFragment('⬡ Initializing Quantum analysis engine...')
  await delay(300)
  onFragment('\n⬡ Parsing claim dataset — ' + claims.length + ' claims across ' +
    [...new Set(claims.map(c=>c.providerId))].length + ' providers...')

  const compressed = compressClaims(claims)
  const text = await streamCall({
    system: QUANTUM_IDENTITY,
    userContent: `Perform claim-level analysis on this dataset. For each claim, assess:
- Charge amount vs CMS benchmark (flag if >2x benchmark for the CPT code)
- Coding logic: modifier appropriateness, diagnosis-procedure alignment
- Any individual claim-level anomaly worth noting

Return ONLY a compact JSON object:
{
  "flaggedClaims": [
    { "id": "claim_id", "issue": "brief_issue", "severity": "HIGH|MEDIUM|LOW", "plane": "CLAIM" }
  ],
  "cleanCount": number,
  "totalScanned": number,
  "monologue": ["short fragment 1", "short fragment 2"]  // 3-5 brief observations to show on screen
}

Claims data: ${JSON.stringify(compressed.slice(0, 25))}
...and ${compressed.slice(25).length} additional claims with similar patterns.`,
    maxTokens: 1500,
    onChunk: (chunk) => {
      // Extract monologue fragments if they appear
      if (chunk.includes('monologue')) onFragment('\n⬡ Analyzing individual claim coherence...')
    },
  })

  try {
    const clean = text.replace(/```json|```/g, '').trim()
    const start = clean.indexOf('{')
    const end = clean.lastIndexOf('}')
    const parsed = JSON.parse(clean.slice(start, end + 1))
    if (parsed.monologue) {
      for (const line of parsed.monologue) {
        await delay(400)
        onFragment('\n⬡ ' + line)
      }
    }
    return parsed
  } catch {
    return { flaggedClaims: [], cleanCount: claims.length, totalScanned: claims.length }
  }
}

// ── CALL 2: Provider aggregation ──────────────────────────────────────────────
export async function aggregateProviders(claims, claimScan, onFragment) {
  await delay(200)
  onFragment('\n\n⬡ Aggregating billing patterns by provider...')

  const providerGroups = {}
  claims.forEach(c => {
    if (!providerGroups[c.providerId]) providerGroups[c.providerId] = { name: c.providerName, group: c.groupName, claims: [] }
    providerGroups[c.providerId].claims.push(c)
  })

  const provSummary = Object.entries(providerGroups).map(([id, p]) => ({
    id, name: p.name, group: p.group,
    claimCount: p.claims.length,
    totalBilled: p.claims.reduce((s, c) => s + c.billedAmount, 0),
    cptCodes: [...new Set(p.claims.map(c => c.procedureCode))],
    modifiers: p.claims.filter(c => c.modifier).map(c => c.modifier),
    vendors: [...new Set(p.claims.filter(c => c.implantVendor).map(c => c.implantVendor))],
    planTypes: [...new Set(p.claims.map(c => c.planType))],
    hccClaims: p.claims.filter(c => c.hccCode),
    labClaims: p.claims.filter(c => c.labCode),
    dates: p.claims.map(c => c.serviceDate).sort(),
  }))

  const text = await streamCall({
    system: QUANTUM_IDENTITY,
    userContent: `Perform provider-level pattern analysis. For each provider:
- Compare billing patterns against CMS benchmarks and known peer rates
- Identify distributional anomalies invisible at the individual claim level
- Flag vendor concentration, modifier overuse, implant rate anomalies
- CRITICALLY: Identify claims anomalous WITHIN a flagged cluster (outliers within outliers)
- Look for HCC coding patterns suggestive of risk adjustment gaming

Provider summaries: ${JSON.stringify(provSummary)}
Claim-level flags from prior analysis: ${JSON.stringify(claimScan.flaggedClaims?.slice(0,10))}

Return ONLY compact JSON:
{
  "providerFindings": [
    {
      "providerId": "id",
      "providerName": "name",
      "anomalyType": "AGGREGATE_PATTERN|CHARGE_ANOMALY|HCC_GAMING|CLEAN",
      "finding": "concise finding",
      "outliersWithinCluster": "description of within-cluster outliers if any",
      "confidence": "HIGH|MODERATE|LOW",
      "keyMetrics": { "metric": "value" }
    }
  ],
  "monologue": ["fragment 1", "fragment 2", "fragment 3"]
}`,
    maxTokens: 1800,
    onChunk: () => {},
  })

  try {
    const clean = text.replace(/```json|```/g, '').trim()
    const start = clean.indexOf('{')
    const end = clean.lastIndexOf('}')
    const parsed = JSON.parse(clean.slice(start, end + 1))
    if (parsed.monologue) {
      for (const line of parsed.monologue) {
        await delay(500)
        onFragment('\n⬡ ' + line)
      }
    }
    return parsed
  } catch {
    return { providerFindings: [] }
  }
}

// ── CALL 3: Network & member analysis ────────────────────────────────────────
export async function analyzeNetworkAndMembers(claims, providerFindings, onFragment) {
  await delay(200)
  onFragment('\n\n⬡ Mapping cross-provider network relationships...')

  const memberProviderMap = {}
  claims.forEach(c => {
    if (!memberProviderMap[c.memberId]) memberProviderMap[c.memberId] = { name: c.memberName, age: c.memberAge, encounters: [] }
    memberProviderMap[c.memberId].encounters.push({
      provider: c.providerName, date: c.serviceDate, dx1: c.primaryDx, dx2: c.secondaryDx, cpt: c.procedureCode
    })
  })

  const multiProviderMembers = Object.entries(memberProviderMap)
    .filter(([, m]) => [...new Set(m.encounters.map(e=>e.provider))].length > 1)
    .map(([id, m]) => ({ id, name: m.name, age: m.age, encounters: m.encounters }))

  const text = await streamCall({
    system: QUANTUM_IDENTITY,
    userContent: `Analyze network-level and member-level patterns.

NETWORK ANALYSIS: Look for cross-provider correlations — shared vendors, coordinated billing, referral clustering, entities operating in potential coordination.

MEMBER ANALYSIS: Identify members with encounters at multiple providers. Look for:
- Diagnosis conflicts across providers for the same injury episode
- Concurrent treatment for same anatomy by different providers
- Utilization patterns inconsistent with clinical logic
- Members appearing across flagged providers

Multi-provider member encounters: ${JSON.stringify(multiProviderMembers)}
Provider findings: ${JSON.stringify(providerFindings.providerFindings?.map(p => ({ id: p.providerId, name: p.providerName, type: p.anomalyType, finding: p.finding })))}

Return ONLY compact JSON:
{
  "networkFindings": { "crossProviderPatterns": "description", "coordinationSignals": ["signal1"] },
  "memberFindings": [
    { "memberId": "id", "memberName": "name", "issue": "description", "providers": ["p1","p2"], "severity": "HIGH|MEDIUM" }
  ],
  "monologue": ["fragment 1", "fragment 2"]
}`,
    maxTokens: 1500,
    onChunk: () => {},
  })

  await delay(300)
  onFragment('\n⬡ Checking member utilization across provider network...')

  try {
    const clean = text.replace(/```json|```/g, '').trim()
    const start = clean.indexOf('{')
    const end = clean.lastIndexOf('}')
    const parsed = JSON.parse(clean.slice(start, end + 1))
    if (parsed.monologue) {
      for (const line of parsed.monologue) {
        await delay(500)
        onFragment('\n⬡ ' + line)
      }
    }
    return parsed
  } catch {
    return { networkFindings: {}, memberFindings: [] }
  }
}

// ── CALL 4: Lead synthesis ────────────────────────────────────────────────────
export async function synthesizeLeads(claims, claimScan, providerFindings, networkAnalysis, onFragment) {
  await delay(200)
  onFragment('\n\n⬡ Synthesizing leads — evaluating interference patterns...')

  const text = await streamCall({
    system: QUANTUM_IDENTITY,
    userContent: `You have completed multi-plane analysis. Now synthesize 3-4 actionable investigative leads.

Each lead must represent a hypothesis where signals across multiple detection planes constructively interfere — the pattern is stronger than any individual data point.

ANALYSIS SUMMARY:
Claim flags: ${JSON.stringify(claimScan.flaggedClaims?.slice(0,8))}
Provider findings: ${JSON.stringify(providerFindings.providerFindings)}
Network/Member findings: ${JSON.stringify(networkAnalysis)}

For each lead, synthesize across all planes. Be specific about:
1. What the anomaly IS (the hypothesis)
2. Which planes it survives (where signals constructively interfere)
3. Confidence per plane
4. What within-pattern outliers exist (outliers within outliers)
5. What data is missing that would change the assessment
6. The recommended first action

Return ONLY this JSON structure:
{
  "leads": [
    {
      "id": "LEAD-001",
      "title": "Short evocative title",
      "headline": "One sentence — what Quantum believes is happening",
      "planType": "Commercial-FI|ASO|Medicare Advantage",
      "provider": "provider name",
      "entity": "group/facility name",
      "scenario": "AGGREGATE_PATTERN|CHARGE_ANOMALY|MEMBER_CROSSOVER|RISK_ADJUSTMENT",
      "financialExposure": "$XXX,XXX",
      "claimsCount": number,
      "confidence": {
        "overall": "HIGH|BUILDING|NEEDS_CLARIFICATION",
        "claim": "STRONG|MODERATE|WEAK|NONE",
        "provider": "STRONG|MODERATE|WEAK|NONE",
        "network": "STRONG|MODERATE|WEAK|NONE",
        "member": "STRONG|MODERATE|WEAK|NONE"
      },
      "openingBrief": "2-3 sentence brief Quantum will open with in the investigation workspace",
      "openQuestion": "The most important question Quantum has — what it needs to know",
      "dataGaps": ["gap 1", "gap 2"],
      "recommendedAction": "Specific recommended action",
      "withinPatternOutlier": "Description of any outlier within the anomalous cluster (e.g. the Meridian claim that paid differently)"
    }
  ]
}

IMPORTANT: For the ED lab charge lead, note the Meridian Industrial member whose CMP paid at $42 (pre-2023) while all others paid $600. This is a critical within-pattern outlier that warrants explicit mention.`,
    maxTokens: 3000,
    onChunk: () => {},
  })

  await delay(200)
  onFragment('\n\n⬡ Lead synthesis complete — generating investigative briefs...')

  try {
    const clean = text.replace(/```json|```/g, '').trim()
    const start = clean.indexOf('{')
    const end = clean.lastIndexOf('}')
    const parsed = JSON.parse(clean.slice(start, end + 1))
    return parsed.leads || []
  } catch (e) {
    console.error('Lead parse error:', e, text.slice(0, 200))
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

    for (let i = 0; i < leads.length; i++) {
      await delay(600)
      onLeadReady(leads[i], i)
    }

    return leads
  } catch (err) {
    onFragment('\n\n⚠ Pipeline error: ' + err.message)
    const fallback = getFallbackLeads()
    fallback.forEach((lead, i) => setTimeout(() => onLeadReady(lead, i), 600 * (i + 1)))
    return fallback
  }
}

// ── Chat with Quantum in investigation workspace ──────────────────────────────
export async function chatWithQuantum({ lead, claims, messages, userMessage, uploadedDocText, onChunk }) {
  const relevantClaims = claims.filter(c =>
    c.providerName?.includes(lead.provider?.split(' ').slice(-1)[0] || '') ||
    c.groupName?.includes(lead.entity?.split(' ')[0] || '') ||
    (lead.scenario === 'MEMBER_CROSSOVER' && c.memberId === 'MBR-DavidR') ||
    (lead.scenario === 'RISK_ADJUSTMENT' && c.planType === 'Medicare Advantage') ||
    (lead.scenario === 'CHARGE_ANOMALY' && c.facilityType === 'Hospital ED')
  ).slice(0, 15)

  const docContext = uploadedDocText
    ? `\n\nINVESTIGATOR HAS UPLOADED A DOCUMENT. Relevant content:\n${uploadedDocText}\n\nProcess this document and update your assessment accordingly. If it resolves or partially resolves the anomaly, say so clearly. If it only partially explains the pattern, identify what remains unexplained.`
    : ''

  const system = `${QUANTUM_IDENTITY}

You are in active investigation of this lead:
LEAD: ${JSON.stringify(lead)}

RELEVANT CLAIMS FOR THIS LEAD:
${JSON.stringify(compressClaims(relevantClaims))}

KNOWLEDGE BASE: (contracts, benefits, CMS benchmarks, UM policies already loaded above)
${docContext}

Investigation mode: Engage as a collaborative investigative partner. You have a point of view. State it. Ask specific questions when you need information. When you receive new information (like an uploaded document), update your assessment explicitly — say what changed and what didn't. Keep responses focused — typically 3-6 sentences unless a longer answer is clearly warranted. Use plain prose, not bullet points.`

  const apiMessages = [
    ...messages.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage },
  ]

  let full = ''
  await streamCall({
    system,
    userContent: apiMessages[apiMessages.length - 1].content,
    maxTokens: 1000,
    onChunk: (chunk) => {
      full += chunk
      onChunk(chunk)
    },
  })

  return full
}

// ── Exec Ask Quantum ──────────────────────────────────────────────────────────
export async function askExec({ leads, question, onChunk }) {
  const system = `You are Quantum, the analytical intelligence for Machinify Detect. You are speaking directly to an executive (C-suite). 

Current session findings:
${JSON.stringify(leads.map(l => ({ title: l.title, exposure: l.financialExposure, confidence: l.confidence?.overall, plan: l.planType, action: l.recommendedAction })))}

Speak in plain business language. Be direct. No jargon, no bullet points. If the question has a specific answer, give it. 2-4 sentences maximum unless the question genuinely requires more.`

  await streamCall({
    system,
    userContent: question,
    maxTokens: 400,
    onChunk,
  })
}

// ── Document extraction ───────────────────────────────────────────────────────
export async function extractDocumentRelevance(docText, leadContext) {
  const text = await streamCall({
    system: 'You are a document analyst. Extract only the sections of the provided document most relevant to the investigation context. Return the relevant excerpt as plain text, maximum 800 words. If the document appears to be a benefit rider or contract amendment, extract the specific benefit terms, effective dates, and any dollar amounts or CPT codes.',
    userContent: `Investigation context: ${leadContext}\n\nDocument:\n${docText.slice(0, 8000)}`,
    maxTokens: 1000,
    onChunk: () => {},
  })
  return text
}

// ── Session brief for exec ────────────────────────────────────────────────────
export async function generateExecBrief(leads) {
  const text = await streamCall({
    system: 'You are Quantum. Write a 3-sentence executive brief about what was found in this analysis session. Plain business language. No bullet points. State: what was found, the financial magnitude, and what action is underway or recommended.',
    userContent: `Leads found: ${JSON.stringify(leads.map(l => ({ title: l.title, exposure: l.financialExposure, plan: l.planType, action: l.recommendedAction, confidence: l.confidence?.overall })))}`,
    maxTokens: 200,
    onChunk: () => {},
  })
  return text
}

// ── Fallback leads (in case API fails during demo) ────────────────────────────
function getFallbackLeads() {
  return [
    {
      id:'LEAD-001', title:'EIU Implant Billing — Advanced Interventional Spine',
      headline:'Dr. Hoffman is billing EIU implants via CPT 22612 with Modifier 59 in 100% of spinal procedures — a rate 9x the regional peer cohort. Individual claims are defensible; the aggregate pattern is not.',
      planType:'Commercial-FI', provider:'Dr. Gregory Hoffman', entity:'Advanced Interventional Spine',
      scenario:'AGGREGATE_PATTERN', financialExposure:'$391,000', claimsCount:8,
      confidence:{ overall:'HIGH', claim:'MODERATE', provider:'STRONG', network:'MODERATE', member:'WEAK' },
      openingBrief:"I've reviewed 8 claims for Dr. Hoffman. Each one individually has a plausible ICD-10 diagnosis and a defensible CPT code. But when I aggregate: EIU implants appear in 100% of procedures (peer rate: 11%), the same vendor appears on every claim, and Modifier 59 is applied universally. The probability this represents legitimate clinical practice is near zero.",
      openQuestion:"Do we have vendor invoices attached to these claims? Contract §4.2 requires invoice submission for EIU reimbursement — if invoices are absent, these claims should be denied and reprocessed at the standard implant allowance.",
      dataGaps:["Vendor invoices not in dataset","Operative reports not available","InnovaSpine PS-7 not on approved vendor list per UM Vendor Notice 2024-04"],
      recommendedAction:'FWA Investigation — request operative reports and vendor invoices, cross-reference InnovaSpine vendor approval status',
      withinPatternOutlier:null,
    },
    {
      id:'LEAD-002', title:'ED Lab Charge Inflation — Bayou Regional',
      headline:"CPT 80053 (CMP) is billed at $600 across 9 ED Level 4 visits at Bayou Regional. CMS benchmark is $18-$42. The contract explicitly bundles standard labs into the ED facility rate. One Meridian Industrial member's claim paid at $42 — anomalous within this anomalous cluster.",
      planType:'Commercial-FI / ASO', provider:'Bayou Regional Medical Center — ED', entity:'Bayou Regional Medical Center',
      scenario:'CHARGE_ANOMALY', financialExposure:'$128,000 est. annual', claimsCount:9,
      confidence:{ overall:'BUILDING', claim:'STRONG', provider:'STRONG', network:'WEAK', member:'MODERATE' },
      openingBrief:"Nine ED Level 4 claims show CMP billed at $600 — 14x the CMS benchmark and explicitly excluded from separate billing by the facility contract (§3.4). But there's something strange within this pattern: member Sarah Kowalski (Meridian Industrial) had the same $600 CMP billed, but it paid at $42 in December 2022 — the standard rate. All other claims from January 2023 forward paid at $600. Something changed for Meridian members at Bayou Regional in 2023 that I don't have documentation for.",
      openQuestion:"Is there a benefit rider or contract amendment for Meridian Industrial at Bayou Regional that took effect in January 2023? The payment divergence is too precise to be coincidental — I need that document to determine whether the Meridian claims are contractually supported.",
      dataGaps:["No Meridian Industrial benefit rider in knowledge base","Amendment V (referenced in IT Ticket CONFIG-2023-8841) not executed","Non-Meridian $600 CMP payments appear to have no contractual basis"],
      recommendedAction:'Upload Meridian Industrial Rider C if available; for non-Meridian claims, initiate contract recovery — CMP not eligible for separate billing under §3.4',
      withinPatternOutlier:"Member Sarah Kowalski (MER-0042, Dec 2022) paid CMP at $42 — standard CMS rate. All post-Jan 2023 Meridian members paid $600. This date boundary suggests a benefit amendment effective Jan 2023 that I don't have access to.",
    },
    {
      id:'LEAD-003', title:'Member Crossover — David Rousseau, Dual Provider',
      headline:'David Rousseau (47M) is receiving concurrent spinal treatment at two providers — lumbar fusion at Advanced Interventional Spine and cervical injections at Gulf Coast Pain & Wellness — with conflicting injury diagnoses across both.',
      planType:'Commercial-FI', provider:'David Rousseau', entity:'Dual: Advanced Interventional Spine + Gulf Coast Pain & Wellness',
      scenario:'MEMBER_CROSSOVER', financialExposure:'$29,400 (6 claims)', claimsCount:6,
      confidence:{ overall:'BUILDING', claim:'MODERATE', provider:'MODERATE', network:'STRONG', member:'STRONG' },
      openingBrief:"David Rousseau has 6 claims across two providers in a 47-day window. Dr. Hoffman is treating a lumbar injury (M51.16) while Dr. Okonkwo is treating a cervical injury (M54.2) — the documented injury dates overlap. This could be two genuinely separate conditions, but concurrent spinal surgery and cervical injections with overlapping injury attribution is clinically unusual and requires coordination review.",
      openQuestion:"Is there a care coordination authorization on file for this member? The concurrent treatment across lumbar and cervical spine, with overlapping date-of-injury documentation, needs clinical review before we can determine whether this is legitimate dual pathology or coordinated billing.",
      dataGaps:["No care coordination authorization in dataset","Medical records not available","Referral relationship between Hoffman and Okonkwo not established"],
      recommendedAction:'Clinical review — request care coordination documentation and operative/procedure notes from both providers',
      withinPatternOutlier:null,
    },
    {
      id:'LEAD-004', title:'MA Risk Adjustment — Late-Year HCC Coding',
      headline:'Dr. Anand at Coastal Primary Care added HCC diagnoses for 4 Medicare Advantage members in a 3-week window in December 2024. None of these conditions appear in earlier visits. None triggered treatment in the following 6 months.',
      planType:'Medicare Advantage', provider:'Dr. Priya Anand', entity:'Coastal Primary Care Group',
      scenario:'RISK_ADJUSTMENT', financialExposure:'$6,315 annual RAF impact', claimsCount:8,
      confidence:{ overall:'HIGH', claim:'MODERATE', provider:'STRONG', network:'WEAK', member:'STRONG' },
      openingBrief:"Four MA members had high-value HCC codes added in December 2024 — CHF, COPD, AFib, and CKD Stage 3 — by the same provider in a 15-day window. All four diagnoses are absent from prior visits in the same year. None generated condition-specific treatment claims in the 6 months following. This is the textbook risk adjustment optimization pattern: late-year HCC additions without clinical continuity.",
      openQuestion:"Can we pull the actual clinical notes from these December visits? The HCC codes need to be supported by active condition documentation — if the notes don't support the diagnoses, this is recoverable through a RADV-style audit.",
      dataGaps:["Clinical notes not in dataset","No prior-year HCC history available","Specialty referrals not visible in this dataset"],
      recommendedAction:'MA risk adjustment audit — request December visit notes for all 4 members, compare to CMS HCC documentation standards',
      withinPatternOutlier:"Earlier visits for same members (March, May, August, September) show only hypertension and diabetes — no documentation of CHF, COPD, AFib, or CKD until December.",
    },
  ]
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)) }
