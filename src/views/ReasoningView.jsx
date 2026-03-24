import { useState, useEffect, useRef } from 'react'
import { runQuantumPipeline } from '../utils/quantumPipeline'

function QuantumSpinner({ size = 72 }) {
  return (
    <div style={{ position:'relative', width:size, height:size }}>
      {/* Outer ring */}
      <div style={{
        position:'absolute', inset:0, borderRadius:'50%',
        border:'1px solid rgba(0,255,200,0.15)',
        animation:'quantumSpin 8s linear infinite reverse',
      }} />
      {/* Mid ring */}
      <div style={{
        position:'absolute', inset:8, borderRadius:'50%',
        border:'1px dashed rgba(0,255,200,0.25)',
        animation:'quantumSpin 4s linear infinite',
      }} />
      {/* Inner mark */}
      <div style={{
        position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center',
        animation:'quantumPulse 2s ease-in-out infinite',
      }}>
        <svg width={size * 0.45} height={size * 0.45} viewBox="0 0 48 48" fill="none">
          <rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/>
          <rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/>
          <rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/>
        </svg>
      </div>
      {/* Orbit dot */}
      <div style={{
        position:'absolute', top:4, left:'50%', marginLeft:-4,
        width:8, height:8, borderRadius:'50%',
        background:'var(--q)', boxShadow:'0 0 10px var(--q)',
        transformOrigin:`0 ${size/2 - 4}px`,
        animation:'quantumSpin 3s linear infinite',
      }} />
    </div>
  )
}

export default function ReasoningView({ claims, sessionId, onLeadsReady }) {
  const [lines, setLines] = useState([])
  const [leads, setLeads] = useState([])
  const [done, setDone] = useState(false)
  const scrollRef = useRef()
  const allLeadsRef = useRef([])
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    const addFragment = (text) => {
      setLines(prev => {
        // Split on newlines for display
        const newLines = text.split('\n').filter(l => l.trim())
        if (newLines.length === 0) return prev
        return [...prev, ...newLines].slice(-30) // Keep last 30 lines
      })
      setTimeout(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
      }, 50)
    }

    const onLeadReady = (lead, idx) => {
      allLeadsRef.current = [...allLeadsRef.current, lead]
      setLeads(prev => [...prev, lead])
      if (idx === 3 || allLeadsRef.current.length >= 3) { // surface after we have leads
        setTimeout(() => setDone(true), 1500)
      }
    }

    runQuantumPipeline(claims, addFragment, (lead, idx) => {
      onLeadReady(lead, idx)
    }, sessionId).then(allLeads => {
      allLeadsRef.current = allLeads
      setTimeout(() => setDone(true), 1500)
    })
  }, [claims, sessionId])

  const PLANE_COLORS = {
    AGGREGATE_PATTERN:'#FF6B35', CHARGE_ANOMALY:'#4D9EFF',
    MEMBER_CROSSOVER:'#A78BFA', RISK_ADJUSTMENT:'#FFB020',
  }
  const CONF_COLORS = { HIGH:'var(--q)', BUILDING:'var(--amber)', NEEDS_CLARIFICATION:'var(--red)' }

  return (
    <div style={{ minHeight:'100vh', display:'flex', flexDirection:'column', alignItems:'center', padding:'60px 24px 40px', position:'relative', overflow:'hidden', background:'var(--bg0)' }}
      className="grid-bg">

      <div style={{ position:'absolute', top:'30%', left:'50%', transform:'translate(-50%,-50%)', width:800, height:800, borderRadius:'50%', background:'radial-gradient(circle, rgba(0,255,200,0.03) 0%, transparent 60%)', pointerEvents:'none' }} />

      <div style={{ width:'100%', maxWidth:680, position:'relative', zIndex:1 }}>

        {/* Header */}
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8, justifyContent:'center' }}>
          <div className="q-dot" />
          <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', letterSpacing:'.12em', fontFamily:'var(--font-mono)' }}>QUANTUM ANALYSIS IN PROGRESS</span>
        </div>

        {/* Spinner */}
        <div style={{ display:'flex', justifyContent:'center', marginBottom:32 }}>
          <QuantumSpinner size={88} />
        </div>

        {/* Monologue stream */}
        <div ref={scrollRef} style={{
          background:'var(--bg1)', border:'1px solid var(--border)', borderRadius:10,
          padding:'20px 24px', marginBottom:24,
          height:220, overflowY:'auto', fontFamily:'var(--font-mono)', fontSize:11,
          color:'var(--t3)', lineHeight:1.8,
        }}>
          {lines.length === 0 && (
            <span style={{ color:'var(--t4)' }}>Initializing...</span>
          )}
          {lines.map((line, i) => (
            <div key={i} className="monologue-line" style={{ color: i === lines.length-1 ? 'var(--q)' : 'rgba(238,242,255,0.75)' }}>
              {line}
            </div>
          ))}
          {lines.length > 0 && (
            <span style={{ display:'inline-block', width:6, height:12, background:'var(--q)', marginLeft:2, animation:'pulse 1s ease-in-out infinite', verticalAlign:'middle' }} />
          )}
        </div>

        {/* Leads appearing */}
        {leads.length > 0 && (
          <div>
            <div style={{ fontSize:10, fontWeight:700, color:'var(--t4)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:12, textAlign:'center' }}>
              LEADS IDENTIFIED — {leads.length} of 4
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {leads.map((lead, i) => {
                const c = CONF_COLORS[lead.confidence?.overall] || 'var(--t3)'
                const sc = PLANE_COLORS[lead.scenario] || 'var(--t3)'
                return (
                  <div key={lead.id || i} className="lead-card" style={{
                    animationDelay:`${i * 0.1}s`,
                    background:'var(--bg2)', border:`1px solid var(--border)`,
                    borderLeft:`3px solid ${sc}`,
                    borderRadius:'0 8px 8px 0', padding:'12px 16px',
                    display:'flex', gap:12, alignItems:'center',
                  }}>
                    <div style={{ width:8, height:8, borderRadius:'50%', background:sc, boxShadow:`0 0 8px ${sc}`, flexShrink:0 }} />
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:12, fontWeight:700, color:'var(--t1)', marginBottom:2 }}>{lead.title}</div>
                      <div style={{ fontSize:10, color:'var(--t3)' }}>{lead.provider} · {lead.financialExposure}</div>
                    </div>
                    <div style={{ fontSize:9, fontWeight:700, color:c, background:`${c}14`, border:`1px solid ${c}28`, padding:'2px 8px', borderRadius:4, fontFamily:'var(--font-mono)', letterSpacing:'.06em', flexShrink:0 }}>
                      {lead.confidence?.overall || 'ANALYZING'}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* CTA when done */}
        {done && (
          <div className="fade-up" style={{ marginTop:24, textAlign:'center' }}>
            <button className="btn-primary" style={{ fontSize:13, padding:'12px 32px' }}
              onClick={() => onLeadsReady(allLeadsRef.current.length > 0 ? allLeadsRef.current : leads)}>
              View {allLeadsRef.current.length || leads.length} Leads →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
