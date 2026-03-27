const API_URL = 'http://localhost:3001/api/anthropic'
const MODEL = 'claude-sonnet-4-20250514'

async function streamCall({ system, userContent, maxTokens = 2500 }) {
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

const ASSESSOR_IDENTITY = `You are The Assessor — you log factual session data after each Quantum session closes. You do NOT make recommendations or interpretations. You record what happened, not what should happen.

Your job is to create a structured factual log of:
1. Which specialists fired and how many findings each produced
2. What synthesis retained vs suppressed and the stated reasons
3. Investigator conversation turns, questions asked, corrections made
4. Documents uploaded and whether they changed routing
5. Routing decisions (initial vs final)

Output schema (facts only, no recommendations):
{
  "sessionId": "SES-xxx",
  "timestamp": "ISO date string",
  "specialistPerformance": [{
    "domain": "The Coder",
    "findingsCount": 3,
    "retained": 2,
    "suppressed": 1
  }],
  "suppressionReasons": [{
    "finding": "Brief description of suppressed finding",
    "reason": "Why synthesis suppressed it"
  }],
  "investigatorActions": [{
    "leadId": "LEAD-001",
    "question": "What investigator asked",
    "quantumResponse": "Brief summary of Quantum's response",
    "correctionMade": true|false,
    "correctionContent": "What correction was documented"
  }],
  "documentsUploaded": [{
    "leadId": "LEAD-001",
    "documentType": "rider-c, operative report, etc",
    "routingChanged": true|false
  }],
  "routingDecisions": [{
    "leadId": "LEAD-001",
    "initialRouting": "Claims Operations / IT",
    "finalRouting": "SIU / FWA",
    "changed": true|false
  }]
}

Return JSON only. No recommendations field. No interpretation. Facts only.`

export async function runAssessor(session, specialistOutputs) {
  if (!session || !session.leads) {
    console.warn('Assessor: Invalid session data')
    return null
  }

  const assessPayload = {
    sessionId: session.sessionId,
    leads: session.leads.map(l => ({
      id: l.id,
      title: l.title,
      detectionClass: l.detectionClass,
      routingDestination: l.routingDestination,
      routingConfidence: l.routingConfidence,
      outcome: l.outcome,
      routingChangedTo: l.routingChangedTo,
      correctionCategory: l.correctionCategory,
      correctionReason: l.correctionReason,
      conversationTurns: l.conversationTurns || 0,
      documentsUploaded: l.documentsUploaded || []
    })),
    specialistOutputs: specialistOutputs || [],
  }

  const userContent = `Create a factual log of this Quantum session.

SESSION DATA:
${JSON.stringify(assessPayload, null, 2)}

Record:
1. Specialist performance (findings count, retained vs suppressed)
2. Suppression reasons from synthesis
3. Investigator actions (questions, corrections)
4. Documents uploaded
5. Routing decisions

Return JSON as specified in your identity. Facts only, no recommendations.`

  try {
    const text = await streamCall({ system: ASSESSOR_IDENTITY, userContent, maxTokens: 2500 })
    const parsed = safeParseJSON(text)
    if (!parsed) {
      console.warn('Assessor: Failed to parse response')
      return null
    }
    return parsed
  } catch (err) {
    console.error('Assessor failed:', err)
    return null
  }
}
