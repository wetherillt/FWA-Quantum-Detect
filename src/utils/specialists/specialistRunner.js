import {
  CODER_IDENTITY,
  PHARMACIST_IDENTITY,
  ACTUARY_IDENTITY,
  CONTRACT_IDENTITY,
  RISK_IDENTITY,
  NETWORK_IDENTITY,
  MEMBER_IDENTITY
} from './specialistIdentities'
import {
  getCoderKB,
  getPharmacistKB,
  getActuaryKB,
  getContractKB,
  getRiskAuditorKB,
  getNetworkKB,
  getMemberKB
} from '../knowledgeRouter'
import { compressClaims } from '../claimsUtils'

const API_URL = 'http://localhost:3001/api/anthropic'
const MODEL = 'claude-sonnet-4-20250514'

async function streamCall({ system, userContent, maxTokens = 2000 }) {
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

// Filter standing context for specific specialist
function getStandingContextForSpecialist(standingContext, specialistName) {
  if (!standingContext || standingContext.length === 0) return ''
  const relevant = standingContext.filter(sc =>
    sc.status === 'ACTIVE' && (sc.specialist === specialistName || sc.specialist === null)
  )
  if (relevant.length === 0) return ''
  return `\n\nSTANDING CONTEXT (admin-approved learning from prior sessions):\n${relevant.map(s => `- ${s.text}`).join('\n')}\n`
}

// Timeout wrapper - 90 seconds per specialist
function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout: ${label} exceeded ${ms / 1000}s`)), ms)
    )
  ])
}

async function callSpecialist(identity, kb, claims, standingContext, specialistName) {
  const compressed = compressClaims(claims)
  const standingCtx = getStandingContextForSpecialist(standingContext, specialistName)

  const system = `${identity}\n\nKNOWLEDGE BASE:\n${kb}${standingCtx}`

  const userContent = `Analyze these ${claims.length} claims. Look for patterns in your domain only. Do not comment on domains outside your expertise.

CLAIMS DATA:
${JSON.stringify(compressed)}

Return findings in JSON format as specified in your identity. If you find no anomalies in your domain, return empty findings array.`

  const text = await streamCall({ system, userContent, maxTokens: 2500 })
  return safeParseJSON(text) || { domain: specialistName, findings: [] }
}

export async function runSpecialists1to7(claims, standingContext, onProgress) {
  // Sort claims by billed amount descending - highest value claims first
  const sortedClaims = [...claims].sort((a, b) => {
    const aVal = a.billedAmount || a["Claim Billed Amount"] || 0
    const bVal = b.billedAmount || b["Claim Billed Amount"] || 0
    return bVal - aVal
  })

  // Top 200 high-value claims for specialists 1-6, top 500 for The Actuary
  const top200 = sortedClaims.slice(0, 200)
  const top500 = sortedClaims.slice(0, 500)

  const specialists = [
    { name: 'The Coder', kb: getCoderKB(), identity: CODER_IDENTITY, claims: top200 },
    { name: 'The Pharmacist', kb: getPharmacistKB(), identity: PHARMACIST_IDENTITY, claims: top200 },
    { name: 'The Actuary', kb: getActuaryKB(), identity: ACTUARY_IDENTITY, claims: top500 },
    { name: 'The Contract Specialist', kb: getContractKB(), identity: CONTRACT_IDENTITY, claims: top200 },
    { name: 'The Risk Adjustment Auditor', kb: getRiskAuditorKB(), identity: RISK_IDENTITY, claims: top200 },
    { name: 'The Network Analyst', kb: getNetworkKB(), identity: NETWORK_IDENTITY, claims: top200 },
    { name: 'The Member Advocate', kb: getMemberKB(), identity: MEMBER_IDENTITY, claims: top200 },
  ]

  // Trigger all 7 in parallel with timeout protection
  const results = await Promise.allSettled(
    specialists.map(async (spec) => {
      try {
        const result = await withTimeout(
          callSpecialist(spec.identity, spec.kb, spec.claims, standingContext, spec.name),
          90000, // 90 seconds
          spec.name
        )

        // Real-time completion update
        const findingsCount = result.findings?.length || 0
        onProgress(`✓ ${spec.name} complete — ${findingsCount} finding${findingsCount !== 1 ? 's' : ''}`)

        return result
      } catch (err) {
        if (err.message.includes('Timeout')) {
          onProgress(`⚠ ${spec.name} timed out — proceeding with remaining specialists`)
        } else {
          console.error(`${spec.name} failed:`, err)
          onProgress(`⚠ ${spec.name} error — proceeding with remaining specialists`)
        }
        return { domain: spec.name, findings: [], error: err.message }
      }
    })
  )

  // Extract successful outputs
  const outputs = results.map((r, i) =>
    r.status === 'fulfilled' ? r.value : { domain: specialists[i].name, findings: [], error: 'failed' }
  )

  // Quality gate: require 5+ specialists to complete successfully
  const successfulCount = outputs.filter(o => !o.error && o.findings).length
  if (successfulCount < 5) {
    throw new Error(`Only ${successfulCount} of 7 specialists completed successfully. Minimum 5 required.`)
  }

  // Count total findings
  const totalFindings = outputs.reduce((sum, o) => sum + (o.findings?.length || 0), 0)

  return { outputs, totalFindings }
}
