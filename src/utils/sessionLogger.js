// Two separate storage buckets:
// quantum_sessions_demo — seeded examples, always present, labeled DEMO
// quantum_sessions_live — real sessions from live use

const DEMO_KEY = 'quantum_sessions_demo'
const LIVE_KEY = 'quantum_sessions_live'
const STANDING_KEY = 'quantum_standing_context'
const ASSESSOR_KEY = 'quantum_assessor_logs'
const RECOMMENDER_KEY = 'quantum_recommender_findings'
const RATINGS_KEY = 'quantum_lead_ratings'

async function storageGet(key) {
  try {
    if (window.storage) {
      const r = await window.storage.get(key)
      return r ? JSON.parse(r.value) : null
    }
  } catch {}
  try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : null } catch { return null }
}

async function storageSet(key, value) {
  try { if (window.storage) { await window.storage.set(key, JSON.stringify(value)); return } } catch {}
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function getDemoSessions() { return (await storageGet(DEMO_KEY)) || [] }
export async function getLiveSessions() { return (await storageGet(LIVE_KEY)) || [] }
export async function getAllSessions() {
  const [demo, live] = await Promise.all([getDemoSessions(), getLiveSessions()])
  return [
    ...live.map(s => ({ ...s, isDemo: false })),
    ...demo.map(s => ({ ...s, isDemo: true })),
  ]
}

export async function getStandingContext() { return (await storageGet(STANDING_KEY)) || [] }
export async function saveStandingContext(items) { await storageSet(STANDING_KEY, items) }

async function upsertLiveSession(sessionId, updater) {
  const sessions = (await getLiveSessions()) || []
  const idx = sessions.findIndex(s => s.sessionId === sessionId)
  if (idx === -1) {
    sessions.unshift(updater({ sessionId, date: new Date().toISOString(), claimsCount: 0, leads: [] }))
  } else {
    sessions[idx] = updater(sessions[idx])
  }
  await storageSet(LIVE_KEY, sessions.slice(0, 30))
}

// ── Event-driven logging ──────────────────────────────────────────────────────

export async function logSessionStart(sessionId, claimsCount, leads) {
  await upsertLiveSession(sessionId, s => ({
    ...s, claimsCount,
    leads: leads.map(l => ({
      id: l.id, title: l.title, detectionClass: l.detectionClass,
      routingDestination: l.routingDestination, routingConfidence: l.routingConfidence,
      financialExposure: l.financialExposure, confidence: l.confidence?.overall,
      outcome: 'OPEN', routingChangedTo: null, correctionReason: null,
      correctionCategory: null, documentsUploaded: [], conversationTurns: 0,
    })),
  }))
}

export async function logLeadOpened(sessionId, leadId) {
  await upsertLiveSession(sessionId, s => ({
    ...s, leads: s.leads.map(l => l.id === leadId ? { ...l, openedAt: new Date().toISOString() } : l),
  }))
}

export async function logDocumentUploaded(sessionId, leadId, docName) {
  await upsertLiveSession(sessionId, s => ({
    ...s, leads: s.leads.map(l =>
      l.id === leadId ? { ...l, documentsUploaded: [...(l.documentsUploaded || []), { name: docName }] } : l
    ),
  }))
}

export async function logConversationTurn(sessionId, leadId) {
  await upsertLiveSession(sessionId, s => ({
    ...s, leads: s.leads.map(l =>
      l.id === leadId ? { ...l, conversationTurns: (l.conversationTurns || 0) + 1 } : l
    ),
  }))
}

export async function logLeadOutcome(sessionId, leadId, outcome, routingChangedTo, correctionCategory, correctionReason) {
  await upsertLiveSession(sessionId, s => ({
    ...s, leads: s.leads.map(l =>
      l.id === leadId ? { ...l, outcome, routingChangedTo, correctionCategory, correctionReason } : l
    ),
  }))
}

export async function logSpecialistOutputs(sessionId, outputs) {
  await upsertLiveSession(sessionId, s => ({ ...s, specialistOutputs: outputs }))
}

export async function logAuditorFindings(sessionId, findings) {
  await upsertLiveSession(sessionId, s => ({ ...s, auditorFindings: findings }))
}

export async function getSessionById(sessionId) {
  const [live, demo] = await Promise.all([getLiveSessions(), getDemoSessions()])
  return [...live, ...demo].find(s => s.sessionId === sessionId) || null
}

export async function getSpecialistOutputs(sessionId) {
  const session = await getSessionById(sessionId)
  return session?.specialistOutputs || null
}

export async function getAuditorFindings(sessionId) {
  const session = await getSessionById(sessionId)
  return session?.auditorFindings || null
}

// ── Assessor logs (factual session data) ─────────────────────────────────────
export async function logAssessorOutput(sessionId, output) {
  const logs = (await storageGet(ASSESSOR_KEY)) || []
  logs.unshift({ ...output, sessionId, timestamp: new Date().toISOString() })
  await storageSet(ASSESSOR_KEY, logs.slice(0, 50)) // keep last 50
}

export async function getAssessorLogs() {
  return (await storageGet(ASSESSOR_KEY)) || []
}

export async function getAssessorLogBySession(sessionId) {
  const logs = await getAssessorLogs()
  return logs.find(log => log.sessionId === sessionId) || null
}

// ── Recommender findings (pattern-based recommendations) ──────────────────────
export async function logRecommenderFinding(finding) {
  const findings = (await storageGet(RECOMMENDER_KEY)) || []
  findings.unshift({ ...finding, generatedAt: new Date().toISOString() })
  await storageSet(RECOMMENDER_KEY, findings.slice(0, 30)) // keep last 30
}

export async function getRecommenderFindings() {
  return (await storageGet(RECOMMENDER_KEY)) || []
}

// ── Lead quality ratings (ground truth for future training) ───────────────────
export async function logLeadQualityRating(sessionId, leadId, rating) {
  // rating schema:
  // {
  //   sessionId, leadId, ratedBy, ratedAt,
  //   openingBriefAccurate: boolean,
  //   routingAppropriate: boolean,
  //   confidenceCalibrated: boolean,
  //   overallRating: "ACCURATE|PARTIALLY_ACCURATE|INACCURATE",
  //   notes: string
  // }
  const ratings = (await storageGet(RATINGS_KEY)) || []
  const existingIdx = ratings.findIndex(r => r.sessionId === sessionId && r.leadId === leadId)

  const newRating = {
    sessionId,
    leadId,
    ...rating,
    ratedAt: new Date().toISOString(),
    ratedBy: rating.ratedBy || 'admin'
  }

  if (existingIdx !== -1) {
    ratings[existingIdx] = newRating
  } else {
    ratings.unshift(newRating)
  }

  await storageSet(RATINGS_KEY, ratings.slice(0, 200)) // keep last 200
}

export async function getLeadRating(sessionId, leadId) {
  const ratings = (await storageGet(RATINGS_KEY)) || []
  return ratings.find(r => r.sessionId === sessionId && r.leadId === leadId) || null
}

export async function getAllRatings() {
  return (await storageGet(RATINGS_KEY)) || []
}

export async function getRatingStats() {
  const ratings = await getAllRatings()
  const total = ratings.length
  const accurate = ratings.filter(r => r.overallRating === 'ACCURATE').length
  const partial = ratings.filter(r => r.overallRating === 'PARTIALLY_ACCURATE').length
  const inaccurate = ratings.filter(r => r.overallRating === 'INACCURATE').length

  return {
    total,
    accurate,
    partial,
    inaccurate,
    accuracyRate: total > 0 ? Math.round((accurate / total) * 100) : 0
  }
}

export function generateSessionId() {
  return `SES-${Date.now()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`
}

// ── Analytics ─────────────────────────────────────────────────────────────────

export function computeMetrics(sessions) {
  const allLeads = sessions.flatMap(s => s.leads || [])
  const surfaced = allLeads.length
  const accepted = allLeads.filter(l => l.outcome === 'ACCEPTED').length
  const routingChanged = allLeads.filter(l => l.outcome === 'ROUTING_CHANGED').length
  const dismissed = allLeads.filter(l => l.outcome === 'DISMISSED').length
  const fpRate = surfaced > 0 ? Math.round((dismissed / surfaced) * 100) : 0
  const corrections = allLeads.filter(l => l.correctionCategory)
    .reduce((a, l) => { a[l.correctionCategory] = (a[l.correctionCategory] || 0) + 1; return a }, {})
  const allDocs = allLeads.flatMap(l => (l.documentsUploaded || []).map(d => d.name))
  const docCounts = allDocs.reduce((a, d) => { a[d] = (a[d] || 0) + 1; return a }, {})
  const recurringDocs = Object.entries(docCounts).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])
  const avgTurns = allLeads.length > 0
    ? (allLeads.reduce((s, l) => s + (l.conversationTurns || 0), 0) / allLeads.length).toFixed(1) : 0
  return { total: sessions.length, surfaced, accepted, routingChanged, dismissed, fpRate, corrections, recurringDocs, avgTurns }
}

// ── Seed demo data — always writes, separate from live ────────────────────────

export async function ensureDemoSessions() {
  const existing = await getDemoSessions()
  if (existing.length > 0) return // already seeded

  const demo = [
    {
      sessionId: 'SES-DEMO-001', date: new Date(Date.now() - 6*86400000).toISOString(),
      claimsCount: 444, isDemo: true,
      leads: [
        { id:'LEAD-001', title:'EIU Implant Billing Pattern', detectionClass:'Billing Pattern', routingDestination:'SIU / FWA', routingConfidence:'HIGH', financialExposure:'$391,000', confidence:'HIGH', outcome:'ACCEPTED', conversationTurns:4, documentsUploaded:[] },
        { id:'LEAD-002', title:'ED Lab Charge Inflation', detectionClass:'Charge Integrity', routingDestination:'Claims Operations / IT', routingConfidence:'UNCERTAIN', financialExposure:'$128,000 est. annual', confidence:'BUILDING', outcome:'ACCEPTED', conversationTurns:6, documentsUploaded:[{name:'rider-c-meridian.txt'}] },
        { id:'LEAD-003', title:'Concurrent Dual-Provider Spine', detectionClass:'Member Utilization', routingDestination:'Clinical Review', routingConfidence:'MODERATE', financialExposure:'$29,400', confidence:'BUILDING', outcome:'ROUTING_CHANGED', routingChangedTo:'SIU / FWA', correctionCategory:'escalation', correctionReason:'Referral pattern between providers confirmed', conversationTurns:3, documentsUploaded:[] },
        { id:'LEAD-004', title:'Late-Year HCC Concentration', detectionClass:'Risk Integrity', routingDestination:'Finance / Actuarial', routingConfidence:'HIGH', financialExposure:'$6,315 annual RAF', confidence:'HIGH', outcome:'ACCEPTED', conversationTurns:2, documentsUploaded:[] },
        { id:'LEAD-005', title:'E/M Level Inflation', detectionClass:'Clinical Coherence', routingDestination:'Clinical Review', routingConfidence:'MODERATE', financialExposure:'$84,000 est. annual', confidence:'BUILDING', outcome:'DISMISSED', correctionCategory:'incident-to', correctionReason:'Practice uses 3 NPs under Dr. Brennan supervision — incident-to billing explains volume', conversationTurns:5, documentsUploaded:[] },
        { id:'LEAD-006', title:'Payer-Correlated Modifier 22', detectionClass:'Billing Pattern', routingDestination:'Network Management', routingConfidence:'HIGH', financialExposure:'$62,000 est. annual', confidence:'HIGH', outcome:'ACCEPTED', conversationTurns:3, documentsUploaded:[] },
      ],
    },
    {
      sessionId: 'SES-DEMO-002', date: new Date(Date.now() - 4*86400000).toISOString(),
      claimsCount: 444, isDemo: true,
      leads: [
        { id:'LEAD-001', title:'EIU Implant Billing Pattern', detectionClass:'Billing Pattern', routingDestination:'SIU / FWA', routingConfidence:'HIGH', financialExposure:'$391,000', confidence:'HIGH', outcome:'ACCEPTED', conversationTurns:2, documentsUploaded:[] },
        { id:'LEAD-002', title:'ED Lab Charge Inflation', detectionClass:'Charge Integrity', routingDestination:'Claims Operations / IT', routingConfidence:'UNCERTAIN', financialExposure:'$128,000 est. annual', confidence:'BUILDING', outcome:'ACCEPTED', conversationTurns:4, documentsUploaded:[{name:'rider-c-meridian.txt'}] },
        { id:'LEAD-005', title:'E/M Level Inflation', detectionClass:'Clinical Coherence', routingDestination:'Clinical Review', routingConfidence:'MODERATE', financialExposure:'$84,000 est. annual', confidence:'BUILDING', outcome:'DISMISSED', correctionCategory:'incident-to', correctionReason:'Same practice — incident-to with 3 NPs confirmed again. Need standing rule.', conversationTurns:2, documentsUploaded:[] },
        { id:'LEAD-006', title:'Payer-Correlated Modifier 22', detectionClass:'Billing Pattern', routingDestination:'Network Management', routingConfidence:'HIGH', financialExposure:'$62,000 est. annual', confidence:'HIGH', outcome:'ROUTING_CHANGED', routingChangedTo:'SIU / FWA', correctionCategory:'escalation', correctionReason:'Operative reports confirmed no clinical basis for payer differential', conversationTurns:4, documentsUploaded:[] },
      ],
    },
    {
      sessionId: 'SES-DEMO-003', date: new Date(Date.now() - 1*86400000).toISOString(),
      claimsCount: 444, isDemo: true,
      leads: [
        { id:'LEAD-001', title:'EIU Implant Billing Pattern', detectionClass:'Billing Pattern', routingDestination:'SIU / FWA', routingConfidence:'HIGH', financialExposure:'$391,000', confidence:'HIGH', outcome:'OPEN', conversationTurns:1, documentsUploaded:[] },
        { id:'LEAD-002', title:'ED Lab Charge Inflation', detectionClass:'Charge Integrity', routingDestination:'Claims Operations / IT', routingConfidence:'UNCERTAIN', financialExposure:'$128,000 est. annual', confidence:'BUILDING', outcome:'ACCEPTED', conversationTurns:7, documentsUploaded:[{name:'rider-c-meridian.txt'}] },
        { id:'LEAD-005', title:'E/M Level Inflation', detectionClass:'Clinical Coherence', routingDestination:'Clinical Review', routingConfidence:'MODERATE', financialExposure:'$84,000 est. annual', confidence:'BUILDING', outcome:'DISMISSED', correctionCategory:'incident-to', correctionReason:'Third time this week — must add standing rule for Southwest Pain', conversationTurns:1, documentsUploaded:[] },
      ],
    },
  ]
  await storageSet(DEMO_KEY, demo)
}
