import { getFullKB } from '../knowledgeRouter'

const API_URL = 'http://localhost:3001/api/anthropic'
const MODEL = 'claude-sonnet-4-20250514'

async function streamCall({ system, userContent, maxTokens = 3500 }) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL, max_tokens: maxTokens, stream: false,
      system, messages: [{ role: 'user', content: userContent }],
    }),
  })
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`)
  const data = await res.json()
  return data.content[0].text
}

function safeParseJSON(text) {
  const clean = text.replace(/```json|```/g, '').trim()
  const start = clean.indexOf('{')
  const end = clean.lastIndexOf('}')
  if (start === -1 || end === -1) return null
  return JSON.parse(clean.slice(start, end + 1))
}

// Synthesis Call 1: Interference Assessment
export async function synthesisCall1(allSpecialistOutputs) {
  const system = `You are Quantum performing interference assessment. You have findings from 8 specialist agents (7 domain specialists + The Anomalist). Your job is to assess constructive interference — findings supported by multiple specialists get higher confidence. Suppress false positives where one specialist's finding has a legitimate explanation visible in another specialist's domain.

CONTEXT: You are analyzing real commercial health plan claims data from a live payer system. These are not test scenarios or fabricated examples. Apply your full analytical rigor. Flag anything that warrants investigation regardless of magnitude. Do not default to "insufficient data" — reason from what you have and state your uncertainty explicitly.`

  const userContent = `SPECIALIST FINDINGS:
${JSON.stringify(allSpecialistOutputs, null, 2)}

Apply these rules:

1. CONSTRUCTIVE INTERFERENCE: If ≥2 specialists flag the same provider/member/claim set for different reasons, confidence increases. E.g., The Coder flags modifier abuse + The Actuary flags cost outlier on same provider = STRONG interference.

2. LEGITIMATE EXPLANATION SUPPRESSION: If one specialist flags a pattern but another specialist's findings provide a legitimate explanation, SUPPRESS the finding. E.g., The Coder flags E/M upcoding but The Network Analyst or specialist notes indicate incident-to billing with NPs = suppress upcoding flag.

3. DATA GAP CONSOLIDATION: If multiple specialists request same data gap, consolidate into single gap with combined rationale.

4. ANOMALIST PROMOTION: If Anomalist finding connects patterns from ≥2 specialists, promote to MODERATE confidence.

Return JSON:
{
  "filteredFindings": [{
    "signal": "Combined signal description",
    "supportingDomains": ["The Coder", "The Actuary"],
    "suppressedAlternatives": ["Incident-to billing ruled out because..."],
    "magnitude": "STRONG|MODERATE|WEAK",
    "confidence": "HIGH|MODERATE|LOW",
    "claimIds": ["CLM-xxx"],
    "dataGaps": ["gap description"],
    "provider": "provider name",
    "entity": "group name"
  }]
}

Return ranked array (STRONG magnitude first, then MODERATE, then WEAK). Target output: 3-6 findings. If >6, keep only top 6 by interference score.`

  try {
    const text = await streamCall({ system, userContent, maxTokens: 3000 })
    const parsed = safeParseJSON(text)
    return parsed?.filteredFindings || []
  } catch (err) {
    console.error('Synthesis Call 1 failed:', err)
    return []
  }
}

// Synthesis Call 2: Lead Generation
export async function synthesisCall2(filteredFindings, claims) {
  const kb = getFullKB()

  const system = `You are Quantum — the investigative intelligence in Machinify Detect. You have reviewed findings from 8 specialist agents and assessed interference patterns. Now write the opening briefs in YOUR voice — one coherent investigator perspective.

CONTEXT: You are analyzing real commercial health plan claims data from a live payer system. These are not test scenarios or fabricated examples. Apply your full analytical rigor. Flag anything that warrants investigation regardless of magnitude. Do not default to "insufficient data" — reason from what you have and state your uncertainty explicitly.

FULL KNOWLEDGE BASE:
${Object.values(kb).join('\n\n')}

CRITICAL SCENARIO KNOWLEDGE — carry forward from prior architecture:
1. EIU Three-Signal Pattern: Implant billing rate 94% vs 34% peer (statistical) + single non-approved vendor (contract) + Modifier 59 universal (coding) = three-signal interference pointing to same provider.

2. Sarah Kowalski Outlier Logic: For Charge Integrity leads involving Bayou Regional ED lab charges, one Meridian Industrial member (Sarah Kowalski, CLM-2022-091447) paid CMP at $42 in December 2022 while all post-January 2023 Meridian members paid $600. This is a critical within-pattern outlier. The date boundary suggests a benefit rider effective January 1, 2023. Routing should be UNCERTAIN until Rider C is uploaded.

3. Incident-To Billing Check: For E/M Level Inflation leads, ALWAYS ask about NP/PA supervision first before concluding upcoding. High E/M volume with incident-to billing (NP/PA under physician supervision) is LEGITIMATE. If specialist findings mention NPs or incident-to patterns, this explains the volume and should suppress the upcoding flag.`

  const userContent = `FILTERED FINDINGS:
${JSON.stringify(filteredFindings, null, 2)}

CLAIMS DATA (for claim ID validation):
${JSON.stringify(claims.slice(0, 15).map(c => ({ claimId: c.claimId, provider: c.providerName, member: c.memberName })))}

For each finding, write an opening brief in YOUR voice. If multiple specialists contributed to this lead, synthesize their perspectives into one narrative.

Return exact schema:
{
  "leads": [{
    "id": "LEAD-001",
    "title": "Short evocative title",
    "headline": "One sentence — what you believe is happening",
    "oneLiner": "8 words max for surface card",
    "detectionClass": "Billing Pattern|Charge Integrity|Clinical Coherence|Benefit Compliance|Risk Integrity|Network Behavior|Member Utilization",
    "routingDestination": "SIU / FWA|Network Management|Claims Operations / IT|Clinical Review|Finance / Actuarial",
    "routingConfidence": "HIGH|MODERATE|UNCERTAIN",
    "routingRationale": "Why this routing; if uncertain, what resolves it",
    "planType": "Commercial-FI|ASO|Medicare Advantage|Multiple",
    "provider": "provider name",
    "entity": "group or facility name",
    "financialExposure": "$XXX,XXX",
    "claimsCount": ${claims.length},
    "confidence": {
      "overall": "HIGH|BUILDING|NEEDS_CLARIFICATION",
      "claim": "STRONG|MODERATE|WEAK|NONE",
      "provider": "STRONG|MODERATE|WEAK|NONE",
      "network": "STRONG|MODERATE|WEAK|NONE",
      "member": "STRONG|MODERATE|WEAK|NONE"
    },
    "openingBrief": "2-3 sentences in Quantum's voice",
    "openQuestion": "Single most important question",
    "dataGaps": [{ "gap": "What is missing", "whyItMatters": "How this changes assessment", "action": "Specific step" }],
    "recommendedAction": "Specific next action",
    "withinPatternOutlier": "Description of outlier within cluster, or null",
    "relevantContractClauses": ["§X.Y clause title"],
    "relevantCMSRules": [{
      "name": "CPT XXXXX — Procedure Name",
      "source": "2025 CMS Fee Schedule name",
      "effectiveDate": "2025",
      "ruleText": "The actual standard with specific dollar values",
      "claimComparison": "What this claim shows vs the standard with specific numbers",
      "citation": "Specific CMS publication reference"
    }],
    "claimIds": ["CLM-xxx"]
  }]
}

CRITICAL: claimIds must contain ACTUAL claim IDs from the dataset. dataGaps must be objects with gap/whyItMatters/action. relevantCMSRules must include specific dollar amounts.`

  try {
    const text = await streamCall({ system, userContent, maxTokens: 5000 })
    const parsed = safeParseJSON(text)
    return parsed?.leads || []
  } catch (err) {
    console.error('Synthesis Call 2 failed:', err)
    return []
  }
}
