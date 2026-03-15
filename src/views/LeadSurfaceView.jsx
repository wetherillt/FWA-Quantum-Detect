import { useState } from 'react'

const SCENARIO_META = {
  AGGREGATE_PATTERN: { color:'#FF6B35', label:'Aggregate Pattern', icon:'⬡' },
  CHARGE_ANOMALY:    { color:'#4D9EFF', label:'Charge Anomaly',    icon:'◎' },
  MEMBER_CROSSOVER:  { color:'#A78BFA', label:'Member Crossover',  icon:'◈' },
  RISK_ADJUSTMENT:   { color:'#FFB020', label:'MA Risk Adjustment', icon:'◉' },
}

const PLANE_META = { claim:'CLAIM', provider:'PROVIDER', network:'NETWORK', member:'MEMBER' }
const STRENGTH_COLORS = { STRONG:'var(--q)', MODERATE:'var(--amber)', WEAK:'var(--t4)', NONE:'var(--border2)' }

function PlaneIndicator({ label, strength }) {
  const c = STRENGTH_COLORS[strength] || 'var(--border2)'
  const active = strength === 'STRONG' || strength === 'MODERATE'
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:4 }}>
      <div style={{ width:28, height:28, borderRadius:6, background: active ? `${c}18` : 'var(--bg1)',
        border:`1px solid ${active ? c : 'var(--border)'}`, display:'flex', alignItems:'center', justifyContent:'center' }}>
        <div style={{ width:8, height:8, borderRadius:'50%', background: active ? c : 'var(--border2)',
          boxShadow: active ? `0 0 6px ${c}` : 'none', transition:'all .2s' }} />
      </div>
      <div style={{ fontSize:8, fontWeight:600, color: active ? c : 'var(--t4)', letterSpacing:'.06em', fontFamily:'var(--font-mono)' }}>{label}</div>
    </div>
  )
}

function ConfidenceBadge({ conf }) {
  const colors = { HIGH:'var(--q)', BUILDING:'var(--amber)', NEEDS_CLARIFICATION:'var(--red)' }
  const c = colors[conf] || 'var(--t3)'
  return (
    <span style={{ fontSize:9, fontWeight:700, color:c, background:`${c}14`, border:`1px solid ${c}28`,
      padding:'2px 10px', borderRadius:20, fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>
      {conf?.replace('_',' ')}
    </span>
  )
}

export default function LeadSurfaceView({ leads, onInvestigate, onExec }) {
  const [hovered, setHovered] = useState(null)

  const totalExposure = leads.reduce((sum, l) => {
    const n = parseFloat((l.financialExposure || '$0').replace(/[$,M]/g, ''))
    const isM = l.financialExposure?.includes('M')
    return sum + (isM ? n * 1000000 : n * 1000)
  }, 0)

  const formatExposure = (n) => n >= 1000000 ? `$${(n/1000000).toFixed(1)}M` : `$${Math.round(n/1000)}K`

  return (
    <div style={{ minHeight:'100vh', display:'flex', flexDirection:'column', background:'var(--bg0)', padding:'0' }} className="grid-bg">

      {/* Top bar */}
      <div style={{ height:52, background:'var(--bg1)', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', padding:'0 28px', gap:12, flexShrink:0 }}>
        <svg width="22" height="22" viewBox="0 0 48 48" fill="none">
          <rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/>
          <rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/>
          <rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/>
        </svg>
        <span style={{ fontSize:12, fontWeight:700, color:'var(--t1)', fontFamily:'var(--font-display)', letterSpacing:'-.01em' }}>Machinify Detect</span>
        <span style={{ fontSize:10, fontWeight:600, color:'var(--q)', background:'var(--q-dim)', border:'1px solid var(--q-border)', padding:'1px 8px', borderRadius:20, fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>QUANTUM</span>
        <div style={{ flex:1 }} />
        <div className="q-dot" />
        <span style={{ fontSize:10, color:'var(--t3)', fontFamily:'var(--font-mono)' }}>ANALYSIS COMPLETE</span>
        <div style={{ height:24, width:1, background:'var(--border)', margin:'0 8px' }} />
        <button className="btn" style={{ fontSize:10 }} onClick={onExec}>
          ◈ Exec View
        </button>
      </div>

      <div style={{ flex:1, overflowY:'auto', padding:'32px 28px' }}>

        {/* Session summary */}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end', marginBottom:28 }}>
          <div>
            <div style={{ fontSize:11, fontWeight:600, color:'var(--t4)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:6 }}>QUANTUM — SESSION LEADS</div>
            <h1 style={{ fontSize:26, fontWeight:800, fontFamily:'var(--font-display)', letterSpacing:'-.03em', color:'var(--t1)', marginBottom:4 }}>
              {leads.length} leads identified
            </h1>
            <p style={{ fontSize:12, color:'var(--t3)' }}>Aggregated across {leads.reduce((s,l)=>s+(l.claimsCount||0),0)} claims · {formatExposure(totalExposure)} combined exposure</p>
          </div>
          <div style={{ textAlign:'right' }}>
            <div style={{ fontSize:9, color:'var(--t4)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:4 }}>TOTAL EXPOSURE IDENTIFIED</div>
            <div style={{ fontSize:28, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--red)' }}>{formatExposure(totalExposure)}</div>
          </div>
        </div>

        {/* Lead cards */}
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          {leads.map((lead, i) => {
            const sm = SCENARIO_META[lead.scenario] || { color:'var(--t3)', label:'Unknown', icon:'◇' }
            const isHov = hovered === i
            return (
              <div key={lead.id || i}
                className="lead-card"
                style={{ animationDelay:`${i*0.12}s`, cursor:'pointer', position:'relative', overflow:'hidden',
                  background: isHov ? 'var(--bg3)' : 'var(--bg2)',
                  border:`1px solid ${isHov ? sm.color+'44' : 'var(--border)'}`,
                  borderTop:`2px solid ${sm.color}`,
                  borderRadius:'0 0 12px 12px', padding:'20px 22px',
                  transition:'all .2s',
                }}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
              >
                {/* Glow on hover */}
                {isHov && <div style={{ position:'absolute', top:0, left:0, right:0, height:60, background:`linear-gradient(180deg, ${sm.color}0a, transparent)`, pointerEvents:'none' }} />}

                {/* Header */}
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                  <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                    <span style={{ fontSize:14, color:sm.color }}>{sm.icon}</span>
                    <span style={{ fontSize:10, fontWeight:700, color:sm.color, background:`${sm.color}14`, border:`1px solid ${sm.color}28`, padding:'2px 8px', borderRadius:4, fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>{sm.label}</span>
                  </div>
                  <ConfidenceBadge conf={lead.confidence?.overall} />
                </div>

                {/* Title & headline */}
                <div style={{ fontSize:15, fontWeight:800, color:'var(--t1)', fontFamily:'var(--font-display)', letterSpacing:'-.01em', marginBottom:6, lineHeight:1.3 }}>{lead.title}</div>
                <p style={{ fontSize:11, color:'var(--t2)', lineHeight:1.65, marginBottom:14 }}>{lead.headline}</p>

                {/* Detection planes */}
                <div style={{ display:'flex', gap:10, marginBottom:16 }}>
                  {Object.entries(PLANE_META).map(([key, label]) => (
                    <PlaneIndicator key={key} label={label} strength={lead.confidence?.[key]} />
                  ))}
                </div>

                {/* Stats row */}
                <div style={{ display:'flex', gap:16, marginBottom:14 }}>
                  <div>
                    <div style={{ fontSize:16, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--red)', lineHeight:1 }}>{lead.financialExposure}</div>
                    <div style={{ fontSize:9, color:'var(--t4)', marginTop:2, letterSpacing:'.06em' }}>EXPOSURE</div>
                  </div>
                  <div>
                    <div style={{ fontSize:16, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--t1)', lineHeight:1 }}>{lead.claimsCount}</div>
                    <div style={{ fontSize:9, color:'var(--t4)', marginTop:2, letterSpacing:'.06em' }}>CLAIMS</div>
                  </div>
                  <div>
                    <div style={{ fontSize:11, fontWeight:600, color:'var(--t2)', lineHeight:1.3 }}>{lead.planType}</div>
                    <div style={{ fontSize:9, color:'var(--t4)', marginTop:2, letterSpacing:'.06em' }}>PLAN TYPE</div>
                  </div>
                </div>

                {/* Open question */}
                {lead.openQuestion && (
                  <div style={{ background:'rgba(0,255,200,0.05)', border:'1px solid var(--q-border)', borderRadius:6, padding:'8px 12px', marginBottom:14 }}>
                    <div style={{ fontSize:9, fontWeight:700, color:'var(--q)', letterSpacing:'.08em', marginBottom:4, fontFamily:'var(--font-mono)' }}>QUANTUM OPEN QUESTION</div>
                    <p style={{ fontSize:11, color:'var(--t2)', lineHeight:1.55 }}>{lead.openQuestion}</p>
                  </div>
                )}

                {/* CTA */}
                <button className="btn-q" style={{ width:'100%', justifyContent:'center', fontSize:11 }}
                  onClick={() => onInvestigate(lead)}>
                  ⬡ Investigate with Quantum →
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
