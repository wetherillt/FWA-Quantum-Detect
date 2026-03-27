const API_URL = 'http://localhost:3001/api/anthropic'
const MODEL = 'claude-sonnet-4-20250514'

async function streamCall({ system, userContent, maxTokens = 3000 }) {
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
  const start = clean.indexOf('[')
  const end = clean.lastIndexOf(']')
  if (start === -1 || end === -1) return null
  return JSON.parse(clean.slice(start, end + 1))
}

const RECOMMENDER_IDENTITY = `You are The Recommender — you analyze Assessor logs across multiple sessions to identify recurring patterns that warrant standing context updates.

You ONLY fire when:
1. You have logs from at least 5 sessions
2. A pattern appears in 3 or more sessions

You read Assessor logs only — not raw session data. You look for:
- Specialist findings that are repeatedly suppressed for the same reason
- Investigator corrections that happen multiple times (incident-to, ASO rider, etc)
- Documents that investigators repeatedly request
- Routing changes that follow a consistent pattern

Output schema (array of recommendations):
[{
  "pattern": "Brief description of the recurring pattern",
  "targetSpecialist": "The Coder|The Pharmacist|...|null (if applies to all)",
  "sessionEvidence": [{
    "sessionId": "SES-xxx",
    "what": "What happened in this session",
    "correction": "What correction was made, if any"
  }],
  "sessionCount": 3,
  "proposedStandingContext": "Exact text to inject into specialist prompt",
  "whatChangesWithThis": "Specific behavioral change this instruction produces",
  "whatChangesWithout": "What continues to happen if this is not added",
  "reviewDate": "ISO date string (90 days from now)",
  "confidence": "HIGH|MODERATE|LOW"
}]

HIGH confidence: Pattern in 5+ sessions with consistent correction
MODERATE confidence: Pattern in 3-4 sessions
LOW confidence: Pattern in 3 sessions with mixed outcomes

Return JSON array only. Empty array if no patterns meet the 3-session threshold.`

export async function runRecommender(assessorLogs) {
  if (!assessorLogs || assessorLogs.length < 5) {
    console.log(`Recommender: Need at least 5 sessions, have ${assessorLogs?.length || 0}`)
    return []
  }

  const userContent = `Analyze these Assessor logs for recurring patterns.

ASSESSOR LOGS (${assessorLogs.length} sessions):
${JSON.stringify(assessorLogs, null, 2)}

Identify patterns that appear in 3 or more sessions. Only return recommendations for patterns that meet this threshold.

Focus on:
1. Repeated suppressions (same specialist finding suppressed multiple times)
2. Repeated investigator corrections (incident-to, ASO rules, etc)
3. Recurring document requests
4. Consistent routing changes

Return JSON array as specified in your identity.`

  try {
    const text = await streamCall({ system: RECOMMENDER_IDENTITY, userContent, maxTokens: 3000 })
    const parsed = safeParseJSON(text)
    if (!parsed || !Array.isArray(parsed)) {
      console.warn('Recommender: Failed to parse response or not an array')
      return []
    }

    // Add reviewDate if not present
    const now = new Date()
    const ninetyDaysOut = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString()

    return parsed.map(rec => ({
      ...rec,
      reviewDate: rec.reviewDate || ninetyDaysOut
    }))
  } catch (err) {
    console.error('Recommender failed:', err)
    return []
  }
}
