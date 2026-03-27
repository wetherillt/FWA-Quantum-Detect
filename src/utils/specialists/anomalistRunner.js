import { ANOMALIST_IDENTITY } from './specialistIdentities'
import { compressClaims } from '../claimsUtils'

const API_URL = 'http://localhost:3001/api/anthropic'
const MODEL = 'claude-sonnet-4-20250514'

async function streamCall({ system, userContent, maxTokens = 2000 }) {
  const makeRequest = async () => {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL, max_tokens: maxTokens, stream: false, temperature: 0,
        system, messages: [{ role: 'user', content: userContent }],
      }),
    })
    return res
  }

  // First attempt
  let res = await makeRequest()

  // If 529 overloaded, wait 10 seconds and retry once
  if (res.status === 529) {
    console.log('API overloaded (529), waiting 10 seconds before retry...')
    await new Promise(resolve => setTimeout(resolve, 10000))
    res = await makeRequest()
  }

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

export async function runAnomaList(claims, specialistOutputs) {
  // Sort claims by billed amount descending - highest value claims first
  const sortedClaims = [...claims].sort((a, b) => {
    const aVal = a.billedAmount || a["Claim Billed Amount"] || 0
    const bVal = b.billedAmount || b["Claim Billed Amount"] || 0
    return bVal - aVal
  })

  // Limit to top 300 high-value claims to avoid token limits
  const top300 = sortedClaims.slice(0, 300)
  const compressed = compressClaims(top300)

  // Build covered ground summary
  const coveredGround = specialistOutputs.map(s => {
    const signals = (s.findings || []).map(f => f.signal || 'no findings').join(', ')
    return `- ${s.domain}: ${signals}`
  }).join('\n')

  const userContent = `You receive the top 300 high-value claims and all findings from 7 specialist agents. Your job is to identify what they missed.

COVERED GROUND (do not repeat these):
${coveredGround}

CLAIMS DATA (top 300 by billed amount):
${JSON.stringify(compressed)}

Look for:
- Temporal patterns the specialists missed (date clustering, seasonality)
- Entities that appear in data but not in findings (providers with zero flags, employer groups)
- Correlation residuals (two variables that should correlate but don't)
- Null findings that are themselves surprising (expected pattern absent)
- Cross-domain patterns invisible to single specialists

Return JSON with residualFindings array. Output empty array if specialists covered the ground.`

  try {
    const text = await streamCall({ system: ANOMALIST_IDENTITY, userContent, maxTokens: 2500 })
    const parsed = safeParseJSON(text)
    return {
      domain: 'The Anomalist',
      findings: parsed?.residualFindings || parsed?.findings || []
    }
  } catch (err) {
    console.error('Anomalist failed:', err)
    return { domain: 'The Anomalist', findings: [], error: err.message }
  }
}
