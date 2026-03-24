import { AUDITOR_IDENTITY } from './auditorIdentity'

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

export async function runAuditor(session, specialistOutputs) {
  if (!session || !session.leads) {
    console.warn('Auditor: Invalid session data')
    return null
  }

  const auditPayload = {
    sessionId: session.sessionId,
    leads: session.leads.map(l => ({
      id: l.id,
      title: l.title,
      detectionClass: l.detectionClass,
      routingDestination: l.routingDestination,
      routingConfidence: l.routingConfidence,
      openingBrief: l.openingBrief,
      openQuestion: l.openQuestion,
      outcome: l.outcome,
      routingChangedTo: l.routingChangedTo,
      correctionCategory: l.correctionCategory,
      correctionReason: l.correctionReason,
      conversationTurns: l.conversationTurns || 0,
      documentsUploaded: l.documentsUploaded || []
    })),
    specialistOutputs: specialistOutputs || [],
  }

  const userContent = `Review this Quantum session and assess performance.

SESSION DATA:
${JSON.stringify(auditPayload, null, 2)}

Assess:
1. Opening brief quality vs specialist findings
2. Position changes during investigation
3. Documents Quantum should have requested
4. Specialist performance (use investigator outcome annotations as ground truth)
5. Systemic gaps
6. Standing context recommendations per specialist

Return JSON as specified in your identity.`

  try {
    const text = await streamCall({ system: AUDITOR_IDENTITY, userContent, maxTokens: 2500 })
    const parsed = safeParseJSON(text)
    if (!parsed) {
      console.warn('Auditor: Failed to parse response')
      return null
    }
    return parsed
  } catch (err) {
    console.error('Auditor failed:', err)
    return null
  }
}
