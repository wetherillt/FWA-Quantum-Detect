import { useState, useEffect, useRef } from 'react'
import {
  getAllSessions, getStandingContext, saveStandingContext,
  computeMetrics, ensureDemoSessions, logLeadOutcome,
  getAssessorLogs, getRecommenderFindings, logRecommenderFinding,
  logLeadQualityRating, getLeadRating, getRatingStats,
} from '../utils/sessionLogger'
import {
  generateAdminSynthesis, chatWithAdmin, generateImprovementProposal,
  createStandingInstruction, getExpirationStatus,
} from '../utils/adminPipeline'
import { runRecommender } from '../utils/auditor/recommenderRunner'

function Logo({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/>
      <rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/>
      <rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/>
    </svg>
  )
}

const OUTCOME_META = {
  ACCEPTED:        { color:'var(--q)',    label:'Accepted'         },
  ROUTING_CHANGED: { color:'var(--amber)',label:'Routing Changed'  },
  DISMISSED:       { color:'var(--red)',  label:'Dismissed'        },
  OPEN:            { color:'rgba(238,242,255,0.65)', label:'Open'  },
}

const CORRECTION_OPTS = [
  { value:'incident-to',    label:'Incident-To Billing'  },
  { value:'aso-rule',       label:'ASO / Rider Rule'     },
  { value:'known-exception',label:'Known Business Rule'  },
  { value:'data-error',     label:'Data Error'           },
  { value:'escalation',     label:'Escalation (SIU)'     },
  { value:'other',          label:'Other'                },
]

const TYPE_META = {
  PROMPT: { color:'#FF6B35', label:'Prompt' },
  DATA:   { color:'#4D9EFF', label:'Data'   },
  UX:     { color:'#A78BFA', label:'UX'     },
}

// Group sessions by week
function groupByWeek(sessions) {
  if (!sessions || !Array.isArray(sessions)) return { thisWeek:[], lastWeek:[], older:[] }

  const now = new Date()
  const weeks = { thisWeek:[], lastWeek:[], older:[] }
  sessions.forEach(s => {
    if (!s || !s.date) {
      weeks.older.push(s)
      return
    }
    try {
      const d = new Date(s.date)
      const diff = (now - d) / 86400000
      if (diff <= 7) weeks.thisWeek.push(s)
      else if (diff <= 14) weeks.lastWeek.push(s)
      else weeks.older.push(s)
    } catch {
      weeks.older.push(s)
    }
  })
  return weeks
}

function sessionLabel(s, idx) {
  if (!s || !s.date) return `Session ${idx + 1}`
  try {
    return `Session ${idx + 1} · ${new Date(s.date).toLocaleDateString('en-US', { month:'short', day:'numeric' })}`
  } catch {
    return `Session ${idx + 1}`
  }
}

// ── Outcome annotation modal ──────────────────────────────────────────────────
function OutcomeModal({ lead, onSave, onClose }) {
  const [outcome, setOutcome] = useState(lead?.outcome || 'OPEN')
  const [routingChangedTo, setRoutingChangedTo] = useState(lead?.routingChangedTo || '')
  const [correctionCategory, setCorrectionCategory] = useState(lead?.correctionCategory || '')
  const [correctionReason, setCorrectionReason] = useState(lead?.correctionReason || '')

  if (!lead) return null

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.72)', zIndex:300, display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div style={{ background:'#0e1420', border:'1px solid rgba(255,255,255,0.14)', borderRadius:12, padding:'24px', width:460, boxShadow:'0 20px 60px rgba(0,0,0,0.6)' }}>
        <div style={{ fontSize:14, fontWeight:700, color:'rgba(238,242,255,0.97)', marginBottom:4 }}>Annotate Lead Outcome</div>
        <div style={{ fontSize:12, color:'rgba(238,242,255,0.65)', marginBottom:18 }}>{lead.title || 'Untitled Lead'}</div>

        <div style={{ marginBottom:14 }}>
          <label style={{ fontSize:10, fontWeight:600, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', display:'block', marginBottom:6, textTransform:'uppercase' }}>Outcome</label>
          <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
            {Object.entries(OUTCOME_META).map(([val, meta]) => (
              <button key={val} onClick={() => setOutcome(val)} style={{
                padding:'5px 12px', borderRadius:6, fontSize:11, fontWeight:600, cursor:'pointer',
                border:`1px solid ${outcome===val ? meta.color : 'rgba(255,255,255,0.1)'}`,
                background: outcome===val ? `${meta.color}18` : 'transparent',
                color: outcome===val ? meta.color : 'rgba(238,242,255,0.55)',
              }}>{meta.label}</button>
            ))}
          </div>
        </div>

        {outcome === 'ROUTING_CHANGED' && (
          <div style={{ marginBottom:14 }}>
            <label style={{ fontSize:10, fontWeight:600, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', display:'block', marginBottom:6, textTransform:'uppercase' }}>Routed To</label>
            <input value={routingChangedTo} onChange={e => setRoutingChangedTo(e.target.value)} placeholder="e.g. SIU / FWA"
              style={{ width:'100%', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:6, padding:'8px 12px', color:'rgba(238,242,255,0.9)', fontSize:12, outline:'none', boxSizing:'border-box' }} />
          </div>
        )}

        {(outcome === 'DISMISSED' || outcome === 'ROUTING_CHANGED') && (
          <>
            <div style={{ marginBottom:12 }}>
              <label style={{ fontSize:10, fontWeight:600, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', display:'block', marginBottom:6, textTransform:'uppercase' }}>Reason Category</label>
              <select value={correctionCategory} onChange={e => setCorrectionCategory(e.target.value)}
                style={{ width:'100%', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:6, padding:'8px 12px', color:'rgba(238,242,255,0.9)', fontSize:12, outline:'none' }}>
                <option value="">Select...</option>
                {CORRECTION_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div style={{ marginBottom:18 }}>
              <label style={{ fontSize:10, fontWeight:600, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', display:'block', marginBottom:6, textTransform:'uppercase' }}>Note for Quantum</label>
              <textarea value={correctionReason} onChange={e => setCorrectionReason(e.target.value)}
                placeholder="Brief explanation — Quantum will learn from this..."
                rows={2} style={{ width:'100%', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:6, padding:'8px 12px', color:'rgba(238,242,255,0.9)', fontSize:12, outline:'none', resize:'vertical', fontFamily:'inherit', boxSizing:'border-box' }} />
            </div>
          </>
        )}

        <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
          <button className="btn" style={{ fontSize:11 }} onClick={onClose}>Cancel</button>
          <button className="btn-q" style={{ fontSize:11 }} onClick={() => onSave(outcome, routingChangedTo, correctionCategory, correctionReason)}>Save</button>
        </div>
      </div>
    </div>
  )
}

// ── Inline proposal card ──────────────────────────────────────────────────────
function ProposalCard({ proposal, onApprove, onDismiss }) {
  if (!proposal) return null

  const tm = TYPE_META[proposal.type] || TYPE_META.UX
  const isApproved = proposal.status === 'APPROVED'
  const isDismissed = proposal.status === 'DISMISSED'

  return (
    <div style={{
      background: isApproved ? 'rgba(0,255,200,0.06)' : isDismissed ? 'rgba(255,255,255,0.01)' : 'rgba(255,255,255,0.04)',
      border: `1px solid ${isApproved ? 'rgba(0,255,200,0.3)' : isDismissed ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)'}`,
      borderLeft: `3px solid ${isApproved ? 'var(--q)' : tm.color}`,
      borderRadius:'0 8px 8px 0', padding:'12px 14px', marginBottom:8,
      opacity: isDismissed ? 0.45 : 1, transition:'all .15s',
    }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:6 }}>
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          <span style={{ fontSize:9, fontWeight:700, color:tm.color, background:`${tm.color}14`, border:`1px solid ${tm.color}28`, padding:'1px 7px', borderRadius:4, fontFamily:'var(--font-mono)' }}>{proposal.type}</span>
          <span style={{ fontSize:13, fontWeight:700, color:'rgba(238,242,255,0.95)' }}>{proposal.title}</span>
        </div>
        {!isApproved && !isDismissed && (
          <div style={{ display:'flex', gap:6, flexShrink:0 }}>
            <button className="btn-q" style={{ fontSize:10, padding:'4px 10px' }} onClick={onApprove}>Approve</button>
            <button className="btn" style={{ fontSize:10, padding:'4px 10px' }} onClick={onDismiss}>Dismiss</button>
          </div>
        )}
        {isApproved && <span style={{ fontSize:10, color:'var(--q)', fontFamily:'var(--font-mono)', fontWeight:700, flexShrink:0 }}>✓ APPROVED</span>}
      </div>
      <p style={{ fontSize:12, color:'rgba(238,242,255,0.78)', lineHeight:1.6, marginBottom: proposal.standingInstruction ? 8 : 0 }}>{proposal.why}</p>
      {proposal.standingInstruction && (
        <div style={{ background:'rgba(0,0,0,0.3)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:6, padding:'8px 10px', fontSize:11, fontFamily:'var(--font-mono)', color:'rgba(238,242,255,0.82)', marginBottom:6, lineHeight:1.6 }}>
          → {proposal.standingInstruction}
        </div>
      )}
      {proposal.dataRequest && (
        <div style={{ fontSize:11, color:'rgba(77,158,255,0.9)', marginBottom:4 }}>📂 {proposal.dataRequest}</div>
      )}
      {proposal.uxChange && (
        <div style={{ fontSize:11, color:'rgba(167,139,250,0.9)', marginBottom:4 }}>🖥 {proposal.uxChange}</div>
      )}
      <div style={{ fontSize:10, color:'rgba(238,242,255,0.48)' }}>Impact: {proposal.impact}</div>
    </div>
  )
}

// ── Lead Card with Rating ─────────────────────────────────────────────────────
function LeadCard({ lead, sessionId, isDemo, onRefreshStats }) {
  const [existingRating, setExistingRating] = useState(null)
  const [showRating, setShowRating] = useState(false)

  const dcColors = {
    'Billing Pattern':'#FF6B35',
    'Charge Integrity':'#4D9EFF',
    'Clinical Coherence':'#F5A623',
    'Risk Integrity':'#FFB020',
    'Network Behavior':'#FF3B5C',
    'Member Utilization':'#00FFC8',
    'Benefit Compliance':'#A78BFA'
  }
  const dc = dcColors[lead?.detectionClass] || 'rgba(238,242,255,0.65)'
  const om = OUTCOME_META[lead?.outcome] || OUTCOME_META.OPEN

  useEffect(() => {
    if (sessionId && lead?.id) {
      getLeadRating(sessionId, lead.id).then(r => setExistingRating(r)).catch(() => setExistingRating(null))
    }
  }, [sessionId, lead?.id])

  if (!lead) return null

  return (
    <div
      style={{
        background:'#0e1420',
        border:'1px solid rgba(255,255,255,0.08)',
        borderLeft:`3px solid ${dc}`,
        borderRadius:'0 8px 8px 0',
        padding:'14px 18px',
        marginBottom:6,
        transition:'border-color .12s'
      }}
    >
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div style={{ flex:1 }}>
          <div style={{ display:'flex', gap:7, alignItems:'center', marginBottom:5, flexWrap:'wrap' }}>
            <span style={{ fontSize:9, color:dc, background:`${dc}14`, border:`1px solid ${dc}28`, padding:'1px 7px', borderRadius:4, fontFamily:'var(--font-mono)', fontWeight:700 }}>{lead.detectionClass || 'Unknown'}</span>
            <span style={{ fontSize:9, fontWeight:700, color:om.color, background:`${om.color}14`, border:`1px solid ${om.color}28`, padding:'1px 7px', borderRadius:4, fontFamily:'var(--font-mono)' }}>{om.label}</span>
            {lead.correctionCategory && <span style={{ fontSize:9, color:'rgba(238,242,255,0.65)', background:'rgba(255,255,255,0.06)', padding:'1px 7px', borderRadius:4 }}>{lead.correctionCategory}</span>}
            {existingRating && <span style={{ fontSize:9, color:existingRating.overallRating==='ACCURATE'?'var(--q)':existingRating.overallRating==='INACCURATE'?'var(--red)':'var(--amber)', background:'rgba(255,255,255,0.05)', padding:'1px 7px', borderRadius:4, fontFamily:'var(--font-mono)' }}>★ {existingRating.overallRating.replace('_',' ')}</span>}
          </div>
          <div style={{ fontSize:13, fontWeight:700, color:'rgba(238,242,255,0.97)', marginBottom:3 }}>{lead.title || 'Untitled Lead'}</div>
          {lead.correctionReason && <div style={{ fontSize:11, color:'rgba(238,242,255,0.65)', fontStyle:'italic' }}>"{lead.correctionReason}"</div>}
        </div>
        <div style={{ flexShrink:0, textAlign:'right', marginLeft:16 }}>
          <div style={{ fontSize:13, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--red)', lineHeight:1 }}>{lead.financialExposure || '$0'}</div>
          <div style={{ fontSize:10, color:'rgba(238,242,255,0.55)', marginTop:3 }}>{lead.conversationTurns||0} turns · {(lead.documentsUploaded||[]).length} docs</div>
          {!isDemo && (
            <button className="btn" style={{ fontSize:9, marginTop:6, padding:'2px 8px' }} onClick={(e) => { e.stopPropagation(); setShowRating(!showRating) }}>
              {existingRating ? 'Update Rating' : '★ Rate Lead'}
            </button>
          )}
        </div>
      </div>

      {showRating && (
        <LeadRatingForm
          sessionId={sessionId}
          leadId={lead.id}
          existingRating={existingRating}
          onSave={async (rating) => {
            await logLeadQualityRating(sessionId, lead.id, rating)
            const updated = await getLeadRating(sessionId, lead.id)
            setExistingRating(updated)
            setShowRating(false)
            if (onRefreshStats) {
              const stats = await getRatingStats()
              onRefreshStats(stats)
            }
          }}
          onCancel={() => setShowRating(false)}
        />
      )}
    </div>
  )
}

// ── Lead Rating Form ──────────────────────────────────────────────────────────
function LeadRatingForm({ sessionId, leadId, existingRating, onSave, onCancel }) {
  const [openingBriefAccurate, setOpeningBriefAccurate] = useState(existingRating?.openingBriefAccurate ?? true)
  const [routingAppropriate, setRoutingAppropriate] = useState(existingRating?.routingAppropriate ?? true)
  const [confidenceCalibrated, setConfidenceCalibrated] = useState(existingRating?.confidenceCalibrated ?? true)
  const [overallRating, setOverallRating] = useState(existingRating?.overallRating || 'ACCURATE')
  const [notes, setNotes] = useState(existingRating?.notes || '')

  if (!sessionId || !leadId) return null

  return (
    <div style={{ marginTop:12, padding:'12px 14px', background:'rgba(0,255,200,0.03)', border:'1px solid rgba(0,255,200,0.15)', borderRadius:6 }} onClick={(e) => e.stopPropagation()}>
      <div style={{ fontSize:9, fontWeight:700, color:'var(--q)', letterSpacing:'.08em', marginBottom:10, fontFamily:'var(--font-mono)' }}>LEAD QUALITY RATING</div>

      <div style={{ display:'flex', gap:8, marginBottom:10 }}>
        {['ACCURATE', 'PARTIALLY_ACCURATE', 'INACCURATE'].map(r => (
          <button key={r} onClick={() => setOverallRating(r)}
            className="btn"
            style={{
              fontSize:10, padding:'6px 12px',
              background: overallRating === r ? (r === 'ACCURATE' ? 'rgba(0,255,200,0.15)' : r === 'INACCURATE' ? 'rgba(255,64,96,0.15)' : 'rgba(255,176,32,0.15)') : 'transparent',
              border: overallRating === r ? `1px solid ${r === 'ACCURATE' ? 'var(--q)' : r === 'INACCURATE' ? 'var(--red)' : 'var(--amber)'}` : '1px solid rgba(255,255,255,0.1)',
              color: overallRating === r ? (r === 'ACCURATE' ? 'var(--q)' : r === 'INACCURATE' ? 'var(--red)' : 'var(--amber)') : 'rgba(238,242,255,0.65)'
            }}
          >{r.replace('_', ' ')}</button>
        ))}
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr', gap:6, marginBottom:10 }}>
        {[
          { label:'Opening brief accurate', value:openingBriefAccurate, set:setOpeningBriefAccurate },
          { label:'Routing appropriate', value:routingAppropriate, set:setRoutingAppropriate },
          { label:'Confidence calibrated', value:confidenceCalibrated, set:setConfidenceCalibrated }
        ].map(item => (
          <label key={item.label} style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer' }}>
            <input type="checkbox" checked={item.value} onChange={(e) => item.set(e.target.checked)}
              style={{ width:14, height:14, cursor:'pointer' }} />
            <span style={{ fontSize:11, color:'rgba(238,242,255,0.82)' }}>{item.label}</span>
          </label>
        ))}
      </div>

      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notes (optional)"
        style={{
          width:'100%', minHeight:60, padding:'8px 10px', background:'rgba(0,0,0,0.3)',
          border:'1px solid rgba(255,255,255,0.1)', borderRadius:6, color:'rgba(238,242,255,0.9)',
          fontFamily:'var(--font-body)', fontSize:11, resize:'vertical'
        }}
      />

      <div style={{ display:'flex', gap:8, marginTop:10 }}>
        <button className="btn-q" style={{ fontSize:10, padding:'6px 14px' }} onClick={() => {
          onSave({ openingBriefAccurate, routingAppropriate, confidenceCalibrated, overallRating, notes })
        }}>
          Save Rating
        </button>
        <button className="btn" style={{ fontSize:10, padding:'6px 14px' }} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

// ── Main AdminView ────────────────────────────────────────────────────────────
export default function AdminView({ onBack }) {
  const [view, setView] = useState('activity') // activity | session | chat | patterns
  const [sessions, setSessions] = useState([])
  const [standingContext, setStandingContext] = useState([])
  const [metrics, setMetrics] = useState(null)
  const [selectedSession, setSelectedSession] = useState(null)
  const [annotatingLead, setAnnotatingLead] = useState(null)
  const [chatTab, setChatTab] = useState('chat') // chat | standing
  const [assessorLogs, setAssessorLogs] = useState([])
  const [recommenderFindings, setRecommenderFindings] = useState([])
  const [runningRecommender, setRunningRecommender] = useState(false)
  const [ratingLead, setRatingLead] = useState(null)
  const [ratingStats, setRatingStats] = useState(null)

  // Synthesis state — shown as document above chat
  const [synthesis, setSynthesis] = useState('')
  const [loadingSynthesis, setLoadingSynthesis] = useState(false)
  const synthDone = useRef(false)

  // Chat state
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamBuffer, setStreamBuffer] = useState('')

  // Inline proposals state
  const [generatingProposals, setGeneratingProposals] = useState(false)

  const chatEndRef = useRef()
  const inputRef = useRef()

  useEffect(() => {
    ensureDemoSessions().then(async () => {
      const [all, sc, assessor, recommender, stats] = await Promise.all([
        getAllSessions(),
        getStandingContext(),
        getAssessorLogs(),
        getRecommenderFindings(),
        getRatingStats()
      ])
      setSessions(all)
      setStandingContext(sc)
      setAssessorLogs(assessor)
      setRecommenderFindings(recommender)
      setRatingStats(stats)
      setMetrics(computeMetrics(all))
    })
  }, [])

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior:'smooth' }) }, [messages, streamBuffer])

  const refreshSessions = async () => {
    try {
      const [all, sc, stats] = await Promise.all([
        getAllSessions(),
        getStandingContext(),
        getRatingStats()
      ])
      setSessions(all || [])
      setStandingContext(sc || [])
      setRatingStats(stats)
      setMetrics(computeMetrics(all || []))
    } catch (err) {
      console.error('Failed to refresh sessions:', err)
    }
  }

  const openChat = async () => {
    setView('chat')
    if (synthDone.current) return
    synthDone.current = true
    setLoadingSynthesis(true)
    let full = ''
    try {
      await generateAdminSynthesis(sessions, standingContext, chunk => {
        full += chunk
        setSynthesis(full)
      })
    } catch (err) {
      setSynthesis(`Unable to generate synthesis: ${err.message}`)
    } finally {
      setLoadingSynthesis(false)
    }
  }

  const sendMessage = async (text) => {
    if (streaming || !text.trim()) return
    const newMessages = [...messages, { role:'user', content:text, ts:new Date(), type:'text' }]
    setMessages(newMessages)
    setInput('')
    setStreaming(true)
    setStreamBuffer('')

    try {
      let full = ''
      await chatWithAdmin({
        sessions, standingContext,
        messages: newMessages.filter(m => m.type === 'text').slice(0, -1),
        userMessage: text,
        onChunk: chunk => { full += chunk; setStreamBuffer(full) },
      })
      setMessages(prev => [...prev, { role:'assistant', content:full, ts:new Date(), type:'text' }])
    } catch (err) {
      setMessages(prev => [...prev, { role:'assistant', content:`Error: ${err.message}`, ts:new Date(), type:'text' }])
    } finally {
      setStreaming(false)
      setStreamBuffer('')
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  // Generate proposals inline as a special message type
  const generateProposals = async () => {
    if (generatingProposals) return
    setGeneratingProposals(true)
    const pendingMsg = { role:'assistant', content:'', ts:new Date(), type:'proposals', proposals:[], generating:true }
    setMessages(prev => [...prev, pendingMsg])

    try {
      const result = await generateImprovementProposal(sessions, standingContext, messages)
      setMessages(prev => prev.map((m, i) =>
        i === prev.length - 1 && m.type === 'proposals'
          ? { ...m, proposals: result.proposals || [], generating: false }
          : m
      ))
    } catch {
      setMessages(prev => prev.filter((m, i) => !(i === prev.length - 1 && m.type === 'proposals')))
    } finally {
      setGeneratingProposals(false)
    }
  }

  const approveProposal = async (msgIdx, proposalId) => {
    const msg = messages[msgIdx]
    const proposal = msg.proposals.find(p => p.id === proposalId)
    if (!proposal) return

    if (proposal.type === 'PROMPT' && proposal.standingInstruction) {
      const newSC = createStandingInstruction(
        proposal.standingInstruction,
        selectedSession?.sessionId,
        proposal.specialist || null  // specialist field for per-domain standing context
      )
      const updated = [...standingContext, newSC]
      setStandingContext(updated)
      await saveStandingContext(updated)
    }

    setMessages(prev => prev.map((m, i) =>
      i === msgIdx ? { ...m, proposals: m.proposals.map(p => p.id === proposalId ? { ...p, status:'APPROVED' } : p) } : m
    ))
  }

  const dismissProposal = (msgIdx, proposalId) => {
    setMessages(prev => prev.map((m, i) =>
      i === msgIdx ? { ...m, proposals: m.proposals.map(p => p.id === proposalId ? { ...p, status:'DISMISSED' } : p) } : m
    ))
  }

  const handleAnnotationSave = async (outcome, routingChangedTo, correctionCategory, correctionReason) => {
    if (selectedSession && !selectedSession.isDemo) {
      await logLeadOutcome(selectedSession.sessionId, annotatingLead.id, outcome, routingChangedTo, correctionCategory, correctionReason)
      await refreshSessions()
    }
    setAnnotatingLead(null)
  }

  const revokeStanding = async (id) => {
    const updated = standingContext.map(s => s.id === id ? { ...s, status:'REVOKED' } : s)
    setStandingContext(updated)
    await saveStandingContext(updated)
  }

  const activeStanding = standingContext.filter(s => s.status === 'ACTIVE')

  // Run recommender on all assessor logs
  const runPatternAnalysis = async () => {
    const logsCount = (assessorLogs || []).length
    if (logsCount < 5) {
      alert(`Need at least 5 sessions for pattern analysis. Currently have ${logsCount} assessed sessions.`)
      return
    }
    setRunningRecommender(true)
    try {
      const findings = await runRecommender(assessorLogs || [])
      if (findings && Array.isArray(findings)) {
        for (const finding of findings) {
          await logRecommenderFinding(finding)
        }
      }
      const updated = await getRecommenderFindings()
      setRecommenderFindings(updated || [])
      setView('patterns')
    } catch (err) {
      console.error('Pattern analysis failed:', err)
      alert('Pattern analysis failed. See console for details.')
    } finally {
      setRunningRecommender(false)
    }
  }

  // Get assessor log for selected session
  const selectedAssessorLog = selectedSession
    ? assessorLogs.find(log => log.sessionId === selectedSession.sessionId)
    : null

  // ── ACTIVITY VIEW ───────────────────────────────────────────────────────────
  if (view === 'activity') {
    const weeks = groupByWeek(sessions || [])

    return (
      <div style={{ minHeight:'100vh', background:'#0B0F18', display:'flex', flexDirection:'column' }}>
        <div style={{ height:52, background:'#0e1420', borderBottom:'1px solid rgba(255,255,255,0.08)', display:'flex', alignItems:'center', padding:'0 24px', gap:10, flexShrink:0 }}>
          <button className="btn" style={{ fontSize:10 }} onClick={onBack}>← Back</button>
          <div style={{ height:20, width:1, background:'rgba(255,255,255,0.08)' }} />
          <Logo /><span style={{ fontSize:12, fontWeight:700, color:'rgba(238,242,255,0.97)', fontFamily:'var(--font-display)' }}>Quantum Admin</span>
          <div style={{ flex:1 }} />
          {recommenderFindings && recommenderFindings.length > 0 && (
            <button className="btn" style={{ fontSize:10, marginRight:8 }} onClick={() => setView('patterns')}>
              📊 Patterns ({recommenderFindings.length})
            </button>
          )}
          <button className="btn" style={{ fontSize:10, marginRight:8 }} onClick={runPatternAnalysis} disabled={runningRecommender || (assessorLogs || []).length < 5}>
            {runningRecommender ? '⬡ Analyzing...' : `Run Pattern Analysis ${(assessorLogs || []).length >= 5 ? `(${(assessorLogs || []).length} sessions)` : `(need ${5 - (assessorLogs || []).length} more)`}`}
          </button>
          <button className="btn-q" style={{ fontSize:11 }} onClick={openChat}>⬡ Open Quantum Review →</button>
        </div>

        <div style={{ flex:1, overflowY:'auto', padding:'28px' }} className="fade-up">

          {/* Metrics */}
          {metrics && (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(6,1fr)', gap:8, marginBottom:28 }}>
              {[
                { label:'Sessions', value:metrics.total, color:'rgba(238,242,255,0.97)' },
                { label:'Leads Surfaced', value:metrics.surfaced, color:'rgba(238,242,255,0.97)' },
                { label:'Accepted', value:metrics.accepted, color:'var(--q)' },
                { label:'Routing Changed', value:metrics.routingChanged, color:'var(--amber)' },
                { label:'Dismissed', value:metrics.dismissed, color:'var(--red)' },
                { label:'False Positive Rate', value:`${metrics.fpRate}%`, color: metrics.fpRate > 20 ? 'var(--red)' : metrics.fpRate > 10 ? 'var(--amber)' : 'var(--q)' },
              ].map(m => (
                <div key={m.label} style={{ background:'#0e1420', border:'1px solid rgba(255,255,255,0.08)', borderRadius:8, padding:'14px 16px' }}>
                  <div style={{ fontSize:9, color:'rgba(238,242,255,0.55)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:6, textTransform:'uppercase' }}>{m.label}</div>
                  <div style={{ fontSize:22, fontWeight:800, fontFamily:'var(--font-mono)', color:m.color, lineHeight:1 }}>{m.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* Lead Quality Ratings */}
          {ratingStats && ratingStats.total > 0 && (
            <div style={{ background:'rgba(0,255,200,0.03)', border:'1px solid rgba(0,255,200,0.15)', borderRadius:8, padding:'16px 18px', marginBottom:24 }}>
              <div style={{ fontSize:10, fontWeight:700, color:'var(--q)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:12 }}>LEAD QUALITY RATINGS</div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10 }}>
                <div>
                  <div style={{ fontSize:9, color:'rgba(238,242,255,0.55)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:4, textTransform:'uppercase' }}>Total Rated</div>
                  <div style={{ fontSize:18, fontWeight:800, fontFamily:'var(--font-mono)', color:'rgba(238,242,255,0.97)', lineHeight:1 }}>{ratingStats.total}</div>
                </div>
                <div>
                  <div style={{ fontSize:9, color:'rgba(238,242,255,0.55)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:4, textTransform:'uppercase' }}>Accurate</div>
                  <div style={{ fontSize:18, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--q)', lineHeight:1 }}>{ratingStats.accurate}</div>
                </div>
                <div>
                  <div style={{ fontSize:9, color:'rgba(238,242,255,0.55)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:4, textTransform:'uppercase' }}>Partial</div>
                  <div style={{ fontSize:18, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--amber)', lineHeight:1 }}>{ratingStats.partial}</div>
                </div>
                <div>
                  <div style={{ fontSize:9, color:'rgba(238,242,255,0.55)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:4, textTransform:'uppercase' }}>Inaccurate</div>
                  <div style={{ fontSize:18, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--red)', lineHeight:1 }}>{ratingStats.inaccurate}</div>
                </div>
              </div>
              <div style={{ marginTop:10, fontSize:12, color:'rgba(238,242,255,0.75)' }}>
                Accuracy rate: <span style={{ fontWeight:700, color:ratingStats.accuracyRate >= 80 ? 'var(--q)' : ratingStats.accuracyRate >= 60 ? 'var(--amber)' : 'var(--red)' }}>{ratingStats.accuracyRate}%</span>
              </div>
            </div>
          )}

          {/* Patterns strip */}
          {metrics && (metrics.recurringDocs.length > 0 || Object.keys(metrics.corrections).length > 0) && (
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:24 }}>
              {metrics.recurringDocs.length > 0 && (
                <div style={{ background:'#0e1420', border:'1px solid rgba(255,176,32,0.28)', borderRadius:8, padding:'14px 16px' }}>
                  <div style={{ fontSize:9, fontWeight:700, color:'var(--amber)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:10 }}>⚠ RECURRING DATA GAPS</div>
                  {metrics.recurringDocs.map(([name, count]) => (
                    <div key={name} style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                      <span style={{ fontSize:12, color:'rgba(238,242,255,0.82)' }}>{name}</span>
                      <span style={{ fontSize:11, fontFamily:'var(--font-mono)', color:'var(--amber)' }}>{count}x</span>
                    </div>
                  ))}
                </div>
              )}
              {Object.keys(metrics.corrections).length > 0 && (
                <div style={{ background:'#0e1420', border:'1px solid rgba(255,255,255,0.08)', borderRadius:8, padding:'14px 16px' }}>
                  <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:10 }}>CORRECTION PATTERNS</div>
                  {Object.entries(metrics.corrections).sort((a,b)=>b[1]-a[1]).map(([cat, count]) => (
                    <div key={cat} style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                      <span style={{ fontSize:12, color:'rgba(238,242,255,0.82)' }}>{cat}</span>
                      <span style={{ fontSize:11, fontFamily:'var(--font-mono)', color:'rgba(238,242,255,0.65)' }}>{count}×</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sessions grouped by week */}
          {[
            { label:'This Week', items: weeks.thisWeek },
            { label:'Last Week', items: weeks.lastWeek },
            { label:'Earlier',   items: weeks.older   },
          ].filter(g => g.items.length > 0).map(group => (
            <div key={group.label} style={{ marginBottom:24 }}>
              <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.55)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:10, textTransform:'uppercase' }}>{group.label}</div>
              {group.items.map((s, idx) => {
                if (!s) return null
                const leads = s.leads || []
                const accepted = leads.filter(l => l && l.outcome === 'ACCEPTED').length
                const changed = leads.filter(l => l && l.outcome === 'ROUTING_CHANGED').length
                const dismissed = leads.filter(l => l && l.outcome === 'DISMISSED').length
                const open = leads.filter(l => l && l.outcome === 'OPEN').length
                return (
                  <div key={s.sessionId || Math.random()}
                    onClick={() => { setSelectedSession(s); setView('session') }}
                    style={{ background:'#0e1420', border:'1px solid rgba(255,255,255,0.08)', borderRadius:8, padding:'12px 18px', marginBottom:6, cursor:'pointer', transition:'border-color .12s' }}
                    onMouseEnter={e => e.currentTarget.style.borderColor='rgba(255,255,255,0.18)'}
                    onMouseLeave={e => e.currentTarget.style.borderColor='rgba(255,255,255,0.08)'}
                  >
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                      <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                        <span style={{ fontSize:13, fontWeight:600, color:'rgba(238,242,255,0.95)' }}>{sessionLabel(s, idx)}</span>
                        {s.isDemo && (
                          <span style={{ fontSize:8, fontWeight:700, color:'rgba(238,242,255,0.65)', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', padding:'1px 6px', borderRadius:4, letterSpacing:'.07em' }}>DEMO</span>
                        )}
                      </div>
                      <span style={{ fontSize:11, color:'rgba(238,242,255,0.55)' }}>{s.claimsCount || 0} claims · {leads.length} leads</span>
                    </div>
                    <div style={{ display:'flex', height:3, borderRadius:2, overflow:'hidden', gap:1, marginBottom:6 }}>
                      {accepted > 0 && <div style={{ flex:accepted, background:'var(--q)' }} />}
                      {changed > 0 && <div style={{ flex:changed, background:'var(--amber)' }} />}
                      {dismissed > 0 && <div style={{ flex:dismissed, background:'var(--red)' }} />}
                      {open > 0 && <div style={{ flex:open, background:'rgba(255,255,255,0.12)' }} />}
                    </div>
                    <div style={{ display:'flex', gap:12 }}>
                      {accepted>0 && <span style={{ fontSize:10, color:'var(--q)' }}>✓ {accepted}</span>}
                      {changed>0 && <span style={{ fontSize:10, color:'var(--amber)' }}>⟳ {changed}</span>}
                      {dismissed>0 && <span style={{ fontSize:10, color:'var(--red)' }}>✗ {dismissed}</span>}
                      {open>0 && <span style={{ fontSize:10, color:'rgba(238,242,255,0.65)' }}>○ {open} open</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}

          {(!sessions || sessions.length === 0) && (
            <div style={{ textAlign:'center', padding:'48px', color:'rgba(238,242,255,0.65)', fontSize:12 }}>No sessions yet.</div>
          )}
        </div>

        {annotatingLead && <OutcomeModal lead={annotatingLead} onSave={handleAnnotationSave} onClose={() => setAnnotatingLead(null)} />}
      </div>
    )
  }

  // ── SESSION DETAIL ──────────────────────────────────────────────────────────
  if (view === 'session' && selectedSession) {
    const leads = selectedSession?.leads || []
    const sessionIdSafe = selectedSession?.sessionId || ''
    const claimsCount = selectedSession?.claimsCount || 0
    const isDemo = selectedSession?.isDemo || false

    return (
      <div style={{ minHeight:'100vh', background:'#0B0F18', display:'flex', flexDirection:'column' }}>
        <div style={{ height:52, background:'#0e1420', borderBottom:'1px solid rgba(255,255,255,0.08)', display:'flex', alignItems:'center', padding:'0 24px', gap:10, flexShrink:0 }}>
          <button className="btn" style={{ fontSize:10 }} onClick={() => setView('activity')}>← Sessions</button>
          <div style={{ height:20, width:1, background:'rgba(255,255,255,0.08)' }} />
          <span style={{ fontSize:12, color:'rgba(238,242,255,0.82)' }}>{sessionLabel(selectedSession, 0)}</span>
          {isDemo && <span style={{ fontSize:8, fontWeight:700, color:'rgba(238,242,255,0.65)', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', padding:'1px 6px', borderRadius:4, letterSpacing:'.07em' }}>DEMO</span>}
          <span style={{ fontSize:11, color:'rgba(238,242,255,0.55)' }}>· {claimsCount} claims</span>
          <div style={{ flex:1 }} />
          <button className="btn-q" style={{ fontSize:11 }} onClick={openChat}>⬡ Discuss with Quantum →</button>
        </div>

        <div style={{ flex:1, overflowY:'auto', padding:'24px 28px' }} className="fade-up">

          {/* Assessor factual log (new architecture) */}
          {selectedAssessorLog && selectedAssessorLog.specialistPerformance && (
            <div style={{
              background:'rgba(0,255,200,0.03)', border:'1px solid rgba(0,255,200,0.15)',
              borderRadius:8, padding:'14px 18px', marginBottom:16
            }}>
              <div style={{ fontSize:9, fontWeight:700, color:'var(--q)', letterSpacing:'.1em',
                marginBottom:10, fontFamily:'var(--font-mono)' }}>ASSESSOR — SESSION FACTS</div>
              {selectedAssessorLog.specialistPerformance.length > 0 && (
                <div style={{ marginBottom:10 }}>
                  <div style={{ fontSize:10, fontWeight:600, color:'rgba(238,242,255,0.75)', marginBottom:6 }}>Specialist Performance</div>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6 }}>
                    {selectedAssessorLog.specialistPerformance.map((sp, i) => (
                      <div key={i} style={{ fontSize:11, color:'rgba(238,242,255,0.65)' }}>
                        {sp.domain || 'Unknown'}: {sp.findingsCount || 0} findings ({sp.retained || 0} retained, {sp.suppressed || 0} suppressed)
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {selectedAssessorLog.suppressionReasons && selectedAssessorLog.suppressionReasons.length > 0 && (
                <div>
                  <div style={{ fontSize:10, fontWeight:600, color:'rgba(238,242,255,0.75)', marginBottom:6 }}>Key Suppressions</div>
                  <ul style={{ margin:0, paddingLeft:20 }}>
                    {selectedAssessorLog.suppressionReasons.slice(0, 3).map((sr, i) => (
                      <li key={i} style={{ fontSize:11, color:'rgba(238,242,255,0.65)', marginBottom:4 }}>
                        {sr.reason || 'No reason provided'}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* OLD auditor findings (backwards compatibility) */}
          {!selectedAssessorLog && selectedSession?.auditorFindings?.priority === 'HIGH' &&
           selectedSession.auditorFindings.openingBriefGaps?.length > 0 && (
            <div style={{
              background:'rgba(255,64,96,0.08)', border:'1px solid rgba(255,64,96,0.3)',
              borderRadius:8, padding:'14px 18px', marginBottom:16
            }}>
              <div style={{ fontSize:9, fontWeight:700, color:'var(--red)', letterSpacing:'.1em',
                marginBottom:6 }}>⚠ AUDITOR — HIGH PRIORITY</div>
              <ul style={{ margin:0, paddingLeft:20 }}>
                {selectedSession.auditorFindings.openingBriefGaps.map((g, i) => (
                  <li key={i} style={{ fontSize:12, color:'rgba(238,242,255,0.82)',
                    marginBottom:4 }}>{g?.gap || 'No details'}</li>
                ))}
              </ul>
            </div>
          )}

          <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:14 }}>
            LEADS
          </div>
          {leads && leads.length > 0 ? (
            leads.map(lead => (
              <LeadCard
                key={lead?.id || Math.random()}
                lead={lead}
                sessionId={sessionIdSafe}
                isDemo={isDemo}
                onRefreshStats={(stats) => setRatingStats(stats)}
              />
            ))
          ) : (
            <div style={{ textAlign:'center', padding:'40px 20px', color:'rgba(238,242,255,0.55)', fontSize:11 }}>
              No leads in this session
            </div>
          )}
        </div>

        {annotatingLead && <OutcomeModal lead={annotatingLead} onSave={handleAnnotationSave} onClose={() => setAnnotatingLead(null)} />}
      </div>
    )
  }

  // ── ADMIN CHAT ──────────────────────────────────────────────────────────────
  if (view === 'chat') {
    return (
      <div style={{ height:'100vh', background:'#0B0F18', display:'flex', flexDirection:'column' }}>
        <div style={{ height:52, background:'#0e1420', borderBottom:'1px solid rgba(255,255,255,0.08)', display:'flex', alignItems:'center', padding:'0 24px', gap:10, flexShrink:0 }}>
          <button className="btn" style={{ fontSize:10 }} onClick={() => setView('activity')}>← Activity</button>
          <div style={{ height:20, width:1, background:'rgba(255,255,255,0.08)' }} />
          <div className="q-dot" />
          <span style={{ fontSize:11, fontWeight:700, color:'var(--q)', fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>QUANTUM — ADMIN REVIEW</span>
          <span style={{ fontSize:11, color:'rgba(238,242,255,0.55)' }}>{sessions.length} sessions · {sessions.flatMap(s=>s.leads||[]).length} leads</span>
          <div style={{ flex:1 }} />
          <div style={{ display:'flex', gap:3 }}>
            {['chat','standing'].map(t => (
              <button key={t} onClick={() => setChatTab(t)} style={{
                padding:'4px 12px', borderRadius:6, border:'none', cursor:'pointer', transition:'all .12s',
                background: chatTab===t ? 'rgba(255,255,255,0.1)' : 'transparent',
                color: chatTab===t ? 'rgba(238,242,255,0.97)' : 'rgba(238,242,255,0.55)',
                fontSize:11, fontWeight: chatTab===t ? 600 : 400,
              }}>{t === 'chat' ? 'Review Chat' : `Standing Context (${activeStanding.length})`}</button>
            ))}
          </div>
        </div>

        <div style={{ flex:1, display:'flex', overflow:'hidden' }}>

          {/* REVIEW CHAT */}
          {chatTab === 'chat' && (
            <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>

              {/* Synthesis briefing — document block, always at top */}
              {(synthesis || loadingSynthesis) && (
                <div style={{ padding:'16px 28px', borderBottom:'1px solid rgba(255,255,255,0.07)', background:'rgba(0,255,200,0.03)', flexShrink:0 }}>
                  <div style={{ fontSize:9, fontWeight:700, color:'var(--q)', letterSpacing:'.12em', fontFamily:'var(--font-mono)', marginBottom:8 }}>⬡ QUANTUM — WEEKLY SYNTHESIS</div>
                  <p style={{ fontSize:13, color:'rgba(238,242,255,0.88)', lineHeight:1.75 }}>
                    {synthesis || ''}
                    {loadingSynthesis && <span style={{ display:'inline-block', width:6, height:13, background:'var(--q)', marginLeft:4, animation:'pulse 1s infinite', verticalAlign:'middle' }} />}
                  </p>
                </div>
              )}

              {/* Message thread */}
              <div style={{ flex:1, overflowY:'auto', padding:'20px 28px' }}>

                {/* Suggested prompts if no messages yet */}
                {messages.length === 0 && !loadingSynthesis && (
                  <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:16 }}>
                    {['Go deeper on the E/M false positives', 'What standing instructions do you recommend?', 'Which detection class has the weakest calibration?'].map((q, i) => (
                      <button key={i} className="btn" style={{ fontSize:11 }} onClick={() => sendMessage(q)}>{q}</button>
                    ))}
                  </div>
                )}

                {messages.map((msg, i) => {
                  if (msg.type === 'proposals') {
                    return (
                      <div key={i} style={{ marginBottom:16 }} className="fade-in">
                        <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:10 }}>
                          {msg.generating ? '⬡ GENERATING PROPOSALS...' : `IMPROVEMENT PROPOSALS (${msg.proposals.length})`}
                        </div>
                        {msg.generating && (
                          <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                            <div className="q-dot" style={{ animation:'pulse 1s infinite' }} />
                            <span style={{ fontSize:11, color:'rgba(238,242,255,0.65)', fontFamily:'var(--font-mono)' }}>Quantum reviewing session patterns...</span>
                          </div>
                        )}
                        {msg.proposals.map(p => (
                          <ProposalCard key={p.id} proposal={p}
                            onApprove={() => approveProposal(i, p.id)}
                            onDismiss={() => dismissProposal(i, p.id)}
                          />
                        ))}
                      </div>
                    )
                  }

                  return (
                    <div key={i} style={{ marginBottom:16, display:'flex', flexDirection:'column', alignItems: msg.role==='user'?'flex-end':'flex-start' }} className="fade-in">
                      {msg.role === 'assistant' && (
                        <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:5 }}>
                          <div style={{ width:20, height:20, borderRadius:4, background:'rgba(0,255,200,0.1)', border:'1px solid rgba(0,255,200,0.25)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                            <Logo size={10} />
                          </div>
                          <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>QUANTUM</span>
                        </div>
                      )}
                      <div style={{
                        maxWidth:'80%', padding:'12px 16px',
                        borderRadius: msg.role==='user' ? '12px 4px 12px 12px' : '4px 12px 12px 12px',
                        background: msg.role==='user' ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.04)',
                        border:`1px solid ${msg.role==='user'?'rgba(255,255,255,0.12)':'rgba(255,255,255,0.08)'}`,
                        borderLeft: msg.role==='assistant' ? '2px solid rgba(0,255,200,0.3)' : undefined,
                      }}>
                        <p style={{ fontSize:13, color:'rgba(238,242,255,0.9)', lineHeight:1.75, whiteSpace:'pre-wrap' }}>{msg.content}</p>
                      </div>
                    </div>
                  )
                })}

                {streaming && streamBuffer && (
                  <div style={{ marginBottom:16 }} className="fade-in">
                    <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:5 }}>
                      <div style={{ width:20, height:20, borderRadius:4, background:'rgba(0,255,200,0.1)', border:'1px solid rgba(0,255,200,0.25)', display:'flex', alignItems:'center', justifyContent:'center', animation:'quantumPulse 1s infinite' }}>
                        <Logo size={10} />
                      </div>
                      <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', fontFamily:'var(--font-mono)' }}>QUANTUM</span>
                    </div>
                    <div style={{ maxWidth:'80%', padding:'12px 16px', borderRadius:'4px 12px 12px 12px', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderLeft:'2px solid rgba(0,255,200,0.3)' }}>
                      <p style={{ fontSize:13, color:'rgba(238,242,255,0.9)', lineHeight:1.75, whiteSpace:'pre-wrap' }}>
                        {streamBuffer}<span style={{ display:'inline-block', width:6, height:13, background:'var(--q)', marginLeft:2, animation:'pulse 1s infinite', verticalAlign:'middle' }} />
                      </p>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {/* Input row */}
              <div style={{ padding:'10px 28px 16px', borderTop:'1px solid rgba(255,255,255,0.07)', background:'#0e1420', flexShrink:0 }}>
                <div style={{ display:'flex', gap:8 }}>
                  <input ref={inputRef} value={input} onChange={e => setInput(e.target.value)}
                    onKeyDown={e => { if (e.key==='Enter'&&!e.shiftKey&&input.trim()) { e.preventDefault(); sendMessage(input.trim()) } }}
                    placeholder="Ask Quantum about platform performance..."
                    disabled={streaming || loadingSynthesis}
                    style={{ flex:1, background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:8, padding:'10px 14px', color:'rgba(238,242,255,0.97)', fontFamily:'var(--font-body)', fontSize:12, outline:'none', transition:'border-color .15s' }}
                    onFocus={e => e.target.style.borderColor='rgba(0,255,200,0.4)'}
                    onBlur={e => e.target.style.borderColor='rgba(255,255,255,0.1)'}
                  />
                  <button className="btn-q" style={{ padding:'10px 16px' }} onClick={() => sendMessage(input.trim())} disabled={streaming||loadingSynthesis||!input.trim()}>→</button>
                  <button className="btn" style={{ fontSize:11, padding:'10px 14px', whiteSpace:'nowrap' }} onClick={generateProposals} disabled={generatingProposals}>
                    ⬡ Proposals
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STANDING CONTEXT */}
          {chatTab === 'standing' && (
            <div style={{ flex:1, overflowY:'auto', padding:'24px 28px' }}>
              <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:6 }}>ACTIVE STANDING INSTRUCTIONS</div>
              <p style={{ fontSize:12, color:'rgba(238,242,255,0.65)', marginBottom:18, lineHeight:1.6 }}>
                Injected into every Quantum session. Approved learning from investigator corrections.
              </p>

              {activeStanding.length === 0 && (
                <div style={{ textAlign:'center', padding:'48px', color:'rgba(238,242,255,0.65)', fontSize:12 }}>
                  No standing instructions yet. Approve a Prompt proposal in Review Chat to add one.
                </div>
              )}

              {activeStanding.map(sc => {
                const expStatus = getExpirationStatus(sc.reviewDate || sc.reviewBy) // fallback to old field for backwards compat
                const isExpired = expStatus.status === 'EXPIRED'
                const isExpiring = expStatus.status === 'EXPIRING_SOON'
                return (
                  <div key={sc.id} style={{ background:'#0e1420', border:`1px solid ${isExpired?'rgba(255,64,96,0.3)':isExpiring?'rgba(255,176,32,0.3)':'rgba(255,255,255,0.08)'}`, borderLeft:`3px solid ${isExpired?'var(--red)':isExpiring?'var(--amber)':'var(--q)'}`, borderRadius:'0 8px 8px 0', padding:'14px 18px', marginBottom:8 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                      <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                        <span style={{ fontSize:9, fontFamily:'var(--font-mono)', color:'rgba(238,242,255,0.55)' }}>{sc.id} · Added {new Date(sc.addedAt).toLocaleDateString()}</span>
                        {sc.specialist && (
                          <span style={{ fontSize:8, fontWeight:700, color:'var(--q)', background:'rgba(0,255,200,0.1)', border:'1px solid rgba(0,255,200,0.25)', padding:'1px 6px', borderRadius:3 }}>{sc.specialist}</span>
                        )}
                        {sc.sessionCount && sc.sessionCount > 1 && (
                          <span style={{ fontSize:8, fontWeight:700, color:'rgba(238,242,255,0.65)', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', padding:'1px 6px', borderRadius:3 }}>{sc.sessionCount} sessions</span>
                        )}
                      </div>
                      <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                        {expStatus.label && <span style={{ fontSize:9, color:isExpired?'var(--red)':'var(--amber)', fontFamily:'var(--font-mono)', fontWeight:700 }}>{expStatus.label}</span>}
                        <span style={{ fontSize:9, color:'rgba(238,242,255,0.65)' }}>Review {new Date(sc.reviewDate || sc.reviewBy).toLocaleDateString()}</span>
                        <button className="btn" style={{ fontSize:9, padding:'2px 8px', color:'var(--red)' }} onClick={() => revokeStanding(sc.id)}>Revoke</button>
                      </div>
                    </div>
                    <div style={{ fontSize:13, color:'rgba(238,242,255,0.9)', lineHeight:1.65, marginBottom:sc.whatChangesWithThis?8:0 }}>{sc.text}</div>
                    {sc.whatChangesWithThis && (
                      <div style={{ fontSize:11, color:'rgba(238,242,255,0.65)', background:'rgba(0,255,200,0.03)', borderLeft:'2px solid rgba(0,255,200,0.2)', paddingLeft:10, marginTop:6 }}>
                        Behavioral change: {sc.whatChangesWithThis}
                      </div>
                    )}
                  </div>
                )
              })}

              {standingContext.filter(s => s.status === 'REVOKED').length > 0 && (
                <div style={{ marginTop:24 }}>
                  <div style={{ fontSize:9, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:8 }}>REVOKED</div>
                  {standingContext.filter(s => s.status === 'REVOKED').map(sc => (
                    <div key={sc.id} style={{ opacity:0.4, background:'#0e1420', border:'1px solid rgba(255,255,255,0.06)', borderRadius:8, padding:'10px 14px', marginBottom:6 }}>
                      <div style={{ fontSize:11, color:'rgba(238,242,255,0.65)', textDecoration:'line-through' }}>{sc.text}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  // ── PATTERNS VIEW ────────────────────────────────────────────────────────────
  if (view === 'patterns') {
    return (
      <div style={{ minHeight:'100vh', background:'#0B0F18', display:'flex', flexDirection:'column' }}>
        <div style={{ height:52, background:'#0e1420', borderBottom:'1px solid rgba(255,255,255,0.08)', display:'flex', alignItems:'center', padding:'0 24px', gap:10, flexShrink:0 }}>
          <button className="btn" style={{ fontSize:10 }} onClick={() => setView('activity')}>← Back to Activity</button>
          <div style={{ height:20, width:1, background:'rgba(255,255,255,0.08)' }} />
          <Logo /><span style={{ fontSize:12, fontWeight:700, color:'rgba(238,242,255,0.97)', fontFamily:'var(--font-display)' }}>Pattern Analysis</span>
          <div style={{ flex:1 }} />
          <span style={{ fontSize:10, color:'rgba(238,242,255,0.65)', fontFamily:'var(--font-mono)' }}>
            {(recommenderFindings || []).length} pattern{(recommenderFindings || []).length !== 1 ? 's' : ''} · {(assessorLogs || []).length} session{(assessorLogs || []).length !== 1 ? 's' : ''} analyzed
          </span>
        </div>

        <div style={{ flex:1, overflowY:'auto', padding:'28px' }} className="fade-up">
          {!recommenderFindings || recommenderFindings.length === 0 ? (
            <div style={{ textAlign:'center', padding:'60px 24px', color:'rgba(238,242,255,0.65)' }}>
              <div style={{ fontSize:48, marginBottom:16, opacity:0.3 }}>📊</div>
              <div style={{ fontSize:14, fontWeight:600, marginBottom:8, color:'rgba(238,242,255,0.9)' }}>No patterns detected yet</div>
              <div style={{ fontSize:12, lineHeight:1.6, maxWidth:420, margin:'0 auto' }}>
                Pattern analysis requires at least 5 sessions and looks for issues that appear in 3+ sessions. Run the pattern analysis once you have enough sessions.
              </div>
            </div>
          ) : (
            recommenderFindings.filter(f => f && f.pattern).map((finding, i) => (
              <div key={i} style={{ background:'#0e1420', border:'1px solid rgba(0,255,200,0.15)', borderLeft:'3px solid var(--q)', borderRadius:'0 8px 8px 0', padding:'18px 22px', marginBottom:14 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:14, fontWeight:700, color:'rgba(238,242,255,0.95)', marginBottom:4 }}>{finding.pattern || 'Unknown Pattern'}</div>
                    <div style={{ display:'flex', gap:8, alignItems:'center', marginTop:6 }}>
                      {finding.targetSpecialist && (
                        <span style={{ fontSize:9, fontWeight:700, color:'var(--q)', background:'rgba(0,255,200,0.1)', border:'1px solid rgba(0,255,200,0.25)', padding:'2px 8px', borderRadius:4, fontFamily:'var(--font-mono)' }}>{finding.targetSpecialist}</span>
                      )}
                      <span style={{ fontSize:9, fontFamily:'var(--font-mono)', color:'rgba(238,242,255,0.65)' }}>{finding.sessionCount || 0} session{(finding.sessionCount || 0) !== 1 ? 's' : ''}</span>
                      <span style={{ fontSize:9, fontFamily:'var(--font-mono)', color:(finding.confidence || '') === 'HIGH' ? 'var(--q)' : (finding.confidence || '') === 'MODERATE' ? 'var(--amber)' : 'rgba(238,242,255,0.65)' }}>{finding.confidence || 'UNKNOWN'}</span>
                    </div>
                  </div>
                  {finding.reviewDate && (
                    <div style={{ fontSize:10, color:'rgba(238,242,255,0.55)', fontFamily:'var(--font-mono)' }}>
                      Review {new Date(finding.reviewDate).toLocaleDateString()}
                    </div>
                  )}
                </div>

                {finding.proposedStandingContext && (
                  <div style={{ background:'rgba(0,0,0,0.3)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:6, padding:'12px 14px', marginBottom:10, fontFamily:'Georgia,serif', fontSize:12, lineHeight:1.75, color:'rgba(238,242,255,0.82)' }}>
                    {finding.proposedStandingContext}
                  </div>
                )}

                {(finding.whatChangesWithThis || finding.whatChangesWithout) && (
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:10 }}>
                    {finding.whatChangesWithThis && (
                      <div style={{ background:'rgba(0,255,200,0.03)', border:'1px solid rgba(0,255,200,0.12)', borderRadius:6, padding:'10px 12px' }}>
                        <div style={{ fontSize:9, fontWeight:700, color:'var(--q)', letterSpacing:'.08em', marginBottom:4, fontFamily:'var(--font-mono)' }}>WITH THIS</div>
                        <div style={{ fontSize:11, color:'rgba(238,242,255,0.75)', lineHeight:1.5 }}>{finding.whatChangesWithThis}</div>
                      </div>
                    )}
                    {finding.whatChangesWithout && (
                      <div style={{ background:'rgba(255,64,96,0.03)', border:'1px solid rgba(255,64,96,0.12)', borderRadius:6, padding:'10px 12px' }}>
                        <div style={{ fontSize:9, fontWeight:700, color:'var(--red)', letterSpacing:'.08em', marginBottom:4, fontFamily:'var(--font-mono)' }}>WITHOUT THIS</div>
                        <div style={{ fontSize:11, color:'rgba(238,242,255,0.75)', lineHeight:1.5 }}>{finding.whatChangesWithout}</div>
                      </div>
                    )}
                  </div>
                )}

                {finding.sessionEvidence && Array.isArray(finding.sessionEvidence) && finding.sessionEvidence.length > 0 && (
                  <div style={{ marginTop:10 }}>
                    <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', marginBottom:6, fontFamily:'var(--font-mono)' }}>SESSION EVIDENCE</div>
                    {finding.sessionEvidence.filter(ev => ev && ev.sessionId).map((ev, ei) => (
                      <div key={ei} style={{ background:'rgba(255,255,255,0.02)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:4, padding:'8px 10px', marginBottom:4 }}>
                        <div style={{ fontSize:10, fontFamily:'var(--font-mono)', color:'rgba(238,242,255,0.55)', marginBottom:2 }}>{ev.sessionId || 'Unknown Session'}</div>
                        <div style={{ fontSize:11, color:'rgba(238,242,255,0.75)' }}>{ev.what || 'No details'}{ev.correction ? ` · Correction: ${ev.correction}` : ''}</div>
                      </div>
                    ))}
                  </div>
                )}

                {finding.proposedStandingContext && (
                  <button className="btn-q" style={{ fontSize:10, marginTop:12 }} onClick={async () => {
                    try {
                      const evidenceIds = (finding.sessionEvidence || []).filter(e => e && e.sessionId).map(e => e.sessionId)
                      const newSC = createStandingInstruction(
                        finding.proposedStandingContext || '',
                        evidenceIds[0] || null,
                        finding.targetSpecialist || null,
                        finding.sessionCount || 1,
                        evidenceIds,
                        finding.whatChangesWithThis || ''
                      )
                      const updated = [...(standingContext || []), newSC]
                      setStandingContext(updated)
                      await saveStandingContext(updated)
                      setView('chat')
                      setChatTab('standing')
                    } catch (err) {
                      console.error('Failed to accept pattern:', err)
                      alert('Failed to add standing context. See console for details.')
                    }
                  }}>
                    Accept & Add to Standing Context
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    )
  }

  return null
}
