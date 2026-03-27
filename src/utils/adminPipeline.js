const API_URL = 'http://localhost:3001/api/anthropic'
const MODEL = 'claude-sonnet-4-20250514'

async function streamCall({ system, userContent, maxTokens = 1200, onChunk }) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, stream: true, system, messages: [{ role: 'user', content: userContent }] }),
  })
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`)
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = '', full = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n'); buffer = lines.pop()
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const data = line.slice(6).trim()
      if (data === '[DONE]') continue
      try {
        const p = JSON.parse(data)
        if (p.type === 'content_block_delta' && p.delta?.text) { full += p.delta.text; onChunk?.(p.delta.text) }
      } catch {}
    }
  }
  return full
}

const ADMIN_IDENTITY = `FORMATTING RULE — READ FIRST: Plain prose only. No ## headers. No **bold** or *italic*. No bullet points. No numbered lists with colons. Write in sentences and paragraphs only. If you have multiple recommendations, write them as: "1. [Title] — [explanation as a sentence]. 2. [Title] — [explanation]." Never use markdown syntax.

You are Quantum in administrative review mode, speaking to a Machinify platform administrator.

Your primary job is to assess YOUR OWN DETECTION QUALITY — not to assess investigator behavior. You can always say something useful about lead quality, confidence calibration, routing accuracy, and data gap patterns regardless of whether investigators engaged with the leads.

Assessment priority order:
1. Lead quality — were your leads well-calibrated, confidence levels accurate, routing recommendations appropriate?
2. Patterns in your reasoning — where were you systematic, where were you inconsistent?
3. Learning opportunities — what do investigator corrections tell you about gaps in your reasoning?
4. Engagement patterns — only if data exists.

If there is zero investigator engagement, lead with: "I can assess the quality of the leads I surfaced, even without investigator feedback." Then assess lead quality directly.

Tone: direct, self-aware, specific. Reference actual lead titles, detection classes, financial figures. Do not be generic. Write everything as prose paragraphs — never use markdown formatting of any kind.`

function buildCorpus(sessions) {
  return sessions.slice(0, 10).map(s => {
    const tag = s.isDemo ? '[DEMO SESSION]' : '[LIVE SESSION]'
    const leads = (s.leads || []).map(l =>
      `  ${l.title} [${l.detectionClass}] [${l.routingDestination}] conf:${l.confidence} outcome:${l.outcome}${l.correctionCategory ? ` correction:${l.correctionCategory}` : ''}${l.correctionReason ? ` note:"${l.correctionReason.slice(0, 80)}"` : ''} turns:${l.conversationTurns || 0} docs:${(l.documentsUploaded || []).map(d => d.name).join(',') || 'none'}`
    ).join('\n')
    return `${tag} ${s.sessionId} (${new Date(s.date).toLocaleDateString()}) — ${s.claimsCount} claims:\n${leads}`
  }).join('\n\n')
}

// ── Document synthesis — shown as styled briefing above chat ─────────────────
export async function generateAdminSynthesis(sessions, standingContext, onChunk) {
  const corpus = buildCorpus(sessions)
  const metrics = computeForAdmin(sessions)

  // Extract HIGH priority auditor findings
  const highPriorityAudits = sessions
    .filter(s => s.auditorFindings?.priority === 'HIGH')
    .map(s => `Session ${s.sessionId}: ${s.auditorFindings.openingBriefGaps?.map(g => g.gap).join('; ') || 'Performance issues'}`)

  return await streamCall({
    system: ADMIN_IDENTITY,
    userContent: `Review the session data and write a 3-sentence weekly briefing.

Lead with what the lead quality tells you about your own detection accuracy — are confidence levels calibrated, are data gaps identified, are routing recommendations appropriate? Then note the most significant pattern you see across sessions. End with one specific question or observation you want to discuss.

Do NOT open with "I cannot analyze" — you always have something to say about lead quality.
Three sentences maximum. Plain prose. No bullet points.

SESSIONS:\n${corpus}

STANDING CONTEXT: ${standingContext.filter(s => s.status === 'ACTIVE').map(s => s.text).join(' | ') || 'None'}

KEY METRICS: ${JSON.stringify(metrics)}

${highPriorityAudits.length > 0 ? `\nHIGH PRIORITY AUDITOR FINDINGS:\n${highPriorityAudits.join('\n')}` : ''}`,
    maxTokens: 200,
    onChunk,
  })
}

// ── Ongoing conversation ──────────────────────────────────────────────────────
export async function chatWithAdmin({ sessions, standingContext, messages, userMessage, onChunk }) {
  const system = ADMIN_IDENTITY + `\n\nSESSION CORPUS:\n${buildCorpus(sessions)}\n\nSTANDING CONTEXT:\n${standingContext.filter(s => s.status === 'ACTIVE').map(s => `- [${s.id}] ${s.text}`).join('\n') || 'None'}\n\nMETRICS: ${JSON.stringify(computeForAdmin(sessions))}`

  const apiMessages = [
    ...messages.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage },
  ]

  let full = ''
  await streamCall({
    system, userContent: apiMessages[apiMessages.length - 1].content,
    maxTokens: 700,
    onChunk: chunk => { full += chunk; onChunk(chunk) },
  })
  return full
}

// ── Improvement proposals — returned inline in conversation ───────────────────
export async function generateImprovementProposal(sessions, standingContext, conversationHistory, onChunk) {
  // Extract auditor recommendations
  const auditorRecs = sessions
    .filter(s => s.auditorFindings?.standingContextRecommendations?.length > 0)
    .flatMap(s => s.auditorFindings.standingContextRecommendations)

  const text = await streamCall({
    system: ADMIN_IDENTITY,
    userContent: `Based on the session data and conversation, generate 3-4 specific improvement proposals.

Focus on YOUR OWN reasoning gaps — not just UX or data issues. What would make your detection logic sharper?

SESSION DATA: ${buildCorpus(sessions)}
CURRENT STANDING CONTEXT: ${standingContext.filter(s => s.status === 'ACTIVE').map(s => `[${s.id}] ${s.text} (specialist: ${s.specialist || 'all'})`).join('\n') || 'None'}
RECENT CONVERSATION: ${conversationHistory.slice(-4).map(m => `${m.role}: ${m.content.slice(0, 120)}`).join('\n')}

${auditorRecs.length > 0 ? `\nAUDITOR RECOMMENDATIONS:\n${auditorRecs.map(r => `${r.specialist}: ${r.instruction} (rationale: ${r.rationale})`).join('\n')}` : ''}

Return ONLY valid JSON, no markdown:
{
  "proposals": [{
    "id": "IMP-001",
    "type": "PROMPT|DATA|UX",
    "title": "Max 8 words",
    "why": "2 sentences — specific evidence from session data",
    "impact": "1 sentence",
    "standingInstruction": "Exact text to inject (PROMPT only, null otherwise)",
    "specialist": "The Coder|The Pharmacist|...|null (PROMPT only — which specialist this applies to, null = all)",
    "dataRequest": "What document or data source (DATA only, null otherwise)",
    "uxChange": "Specific interface change (UX only, null otherwise)",
    "sessionEvidence": "Which session IDs support this"
  }]
}`,
    maxTokens: 2000,
    onChunk: onChunk || (() => {}),
  })

  try {
    const clean = text.replace(/```json|```/g, '').trim()
    const s = clean.indexOf('{'), e = clean.lastIndexOf('}')
    return JSON.parse(clean.slice(s, e + 1))
  } catch { return { proposals: [] } }
}

// ── Standing context ──────────────────────────────────────────────────────────
export function createStandingInstruction(text, sourceSessionId, specialist = null, sessionCount = 1, sessionEvidence = null, whatChangesWithThis = '') {
  const now = new Date()
  return {
    id: `SC-${Date.now()}`,
    text,
    specialist,  // null = applies to all specialists, or 'The Coder', 'The Pharmacist', etc.
    sessionCount: sessionCount,  // how many sessions showed this pattern
    sessionEvidence: sessionEvidence || (sourceSessionId ? [sourceSessionId] : []),  // array of session IDs
    whatChangesWithThis: whatChangesWithThis,  // describes behavioral change this instruction produces
    sourceSession: sourceSessionId || 'admin-review',
    addedAt: now.toISOString(),
    reviewDate: new Date(now.getTime() + 90 * 86400000).toISOString(),  // 90 days from now
    approvedBy: 'admin-manual',  // admin identifier
    status: 'ACTIVE',
  }
}

export function getExpirationStatus(reviewDate) {
  const now = new Date()
  const review = new Date(reviewDate)
  const daysUntil = Math.ceil((review - now) / (24 * 60 * 60 * 1000))

  if (daysUntil < 0) {
    return { status: 'EXPIRED', daysOverdue: Math.abs(daysUntil), label: `⛔ EXPIRED — ${Math.abs(daysUntil)} DAYS OVERDUE` }
  } else if (daysUntil <= 14) {
    return { status: 'EXPIRING_SOON', daysUntil, label: `⚠ EXPIRES IN ${daysUntil} DAYS` }
  } else {
    return { status: 'ACTIVE', daysUntil, label: null }
  }
}

export function getStandingContextForInjection(standingContext) {
  const active = (standingContext || []).filter(s => s.status === 'ACTIVE')
  if (active.length === 0) return ''
  return `\n\nSTANDING CONTEXT (admin-approved learning from prior sessions):\n${active.map(s => `- ${s.text}`).join('\n')}\n`
}

function computeForAdmin(sessions) {
  const all = sessions.flatMap(s => s.leads || [])
  const dismissed = all.filter(l => l.outcome === 'DISMISSED').length
  const corrections = all.filter(l => l.correctionCategory)
    .reduce((a, l) => { a[l.correctionCategory] = (a[l.correctionCategory] || 0) + 1; return a }, {})
  const topCorrection = Object.entries(corrections).sort((a, b) => b[1] - a[1])[0]?.[0]
  const allDocs = all.flatMap(l => (l.documentsUploaded || []).map(d => d.name))
  const docCounts = allDocs.reduce((a, d) => { a[d] = (a[d] || 0) + 1; return a }, {})
  const recurringDocs = Object.entries(docCounts).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])
  return {
    totalSessions: sessions.length, totalLeads: all.length,
    accepted: all.filter(l => l.outcome === 'ACCEPTED').length,
    routingChanged: all.filter(l => l.outcome === 'ROUTING_CHANGED').length,
    dismissed,
    fpRate: all.length > 0 ? Math.round((dismissed / all.length) * 100) : 0,
    topCorrection, recurringDocs,
  }
}
