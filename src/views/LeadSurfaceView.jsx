import { useState, useMemo } from 'react'
import { DETECTION_CLASSES, ROUTING_DESTINATIONS } from '../utils/quantumPipeline'

const CONF_META = {
  HIGH:               { color:'var(--q)',     label:'High Confidence' },
  BUILDING:           { color:'var(--amber)', label:'Building Signal' },
  NEEDS_CLARIFICATION:{ color:'var(--red)',   label:'Needs Clarification' },
}

const ROUTING_CONF_META = {
  HIGH:      { color:'var(--t3)', label:'Routing confirmed' },
  MODERATE:  { color:'var(--amber)', label:'Routing likely' },
  UNCERTAIN: { color:'var(--red)', label:'Routing unclear' },
}

function PlaneBar({ confidence }) {
  const [showTip, setShowTip] = useState(false)
  const planes = [
    { key:'claim',    label:'Claim',    desc:'Individual claim coding, charges, modifiers' },
    { key:'provider', label:'Provider', desc:'Billing distribution vs peer cohort' },
    { key:'network',  label:'Network',  desc:'Cross-provider correlations and behavior' },
    { key:'member',   label:'Member',   desc:'Cross-provider member utilization patterns' },
  ]
  const strengthAlpha = { STRONG:1, MODERATE:0.55, WEAK:0.2, NONE:0.08 }
  return (
    <div style={{ display:'flex', gap:4, alignItems:'center', position:'relative' }}>
      {planes.map(p => {
        const s = confidence?.[p.key] || 'NONE'
        const alpha = strengthAlpha[s] || 0.08
        return (
          <div key={p.key} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:2 }}>
            <div style={{ width:28, height:3, borderRadius:2,
              background:`rgba(0,255,200,${alpha})`,
              boxShadow: s==='STRONG'?'0 0 4px rgba(0,255,200,0.4)':'none' }} />
            <span style={{ fontSize:7, color:`rgba(238,242,255,${alpha+0.1})`, letterSpacing:'.04em', fontFamily:'var(--font-mono)' }}>
              {p.label.toUpperCase()}
            </span>
          </div>
        )
      })}
      <div onMouseEnter={()=>setShowTip(true)} onMouseLeave={()=>setShowTip(false)}
        style={{ fontSize:9, color:'rgba(238,242,255,0.65)', cursor:'help', marginLeft:2, lineHeight:1 }}>ⓘ</div>
      {showTip && (
        <div style={{ position:'absolute', bottom:'calc(100% + 8px)', left:0, background:'#1a2030', border:'1px solid rgba(255,255,255,0.12)', borderRadius:8, padding:'10px 12px', zIndex:100, width:220, boxShadow:'0 8px 24px rgba(0,0,0,0.5)' }}>
          <div style={{ fontSize:9, fontWeight:700, color:'var(--q)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:8 }}>SIGNAL STRENGTH BY DETECTION PLANE</div>
          {planes.map(p => (
            <div key={p.key} style={{ marginBottom:5 }}>
              <span style={{ fontSize:10, fontWeight:600, color:'rgba(238,242,255,0.8)' }}>{p.label}: </span>
              <span style={{ fontSize:10, color:'rgba(238,242,255,0.68)' }}>{p.desc}</span>
            </div>
          ))}
          <div style={{ marginTop:8, paddingTop:8, borderTop:'1px solid rgba(255,255,255,0.08)', fontSize:9, color:'rgba(238,242,255,0.70)' }}>
            Bright bar = strong signal at this level. Dim = weak or absent.
          </div>
        </div>
      )}
    </div>
  )
}

export default function LeadSurfaceView({ leads, claims, onInvestigate, onExec, onAdmin }) {
  const [filterClass, setFilterClass] = useState('ALL')
  const [filterRouting, setFilterRouting] = useState('ALL')

  // Detect if real CSV data was loaded
  const isRealData = claims && claims.length > 0 && claims[0]["Claim Number"] !== undefined

  const totalExposure = useMemo(() => leads.reduce((sum, l) => {
    const raw = l.financialExposure || '$0'
    const isM = raw.includes('M')
    const isK = raw.includes('K')
    const n = parseFloat(raw.replace(/[$,\sMK]/g, '').replace('est.','').replace('annual','').trim()) || 0
    return sum + (isM ? n * 1e6 : isK ? n * 1000 : n)
  }, 0), [leads])

  const formatExp = n => n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n / 1000)}K`

  // Sort: HIGH first, then BUILDING, then exposure descending
  const confOrder = { HIGH: 0, BUILDING: 1, NEEDS_CLARIFICATION: 2 }
  const sorted = useMemo(() => [...leads].sort((a, b) => {
    const cd = (confOrder[a.confidence?.overall] || 1) - (confOrder[b.confidence?.overall] || 1)
    if (cd !== 0) return cd
    const ae = parseFloat((a.financialExposure || '$0').replace(/[$,MK]/g, '')) * (a.financialExposure?.includes('M') ? 1e6 : 1000)
    const be = parseFloat((b.financialExposure || '$0').replace(/[$,MK]/g, '')) * (b.financialExposure?.includes('M') ? 1e6 : 1000)
    return be - ae
  }), [leads])

  const filtered = useMemo(() => sorted.filter(l => {
    if (filterClass !== 'ALL' && l.detectionClass !== filterClass) return false
    if (filterRouting !== 'ALL' && l.routingDestination !== filterRouting) return false
    return true
  }), [sorted, filterClass, filterRouting])

  const detectionClasses = ['ALL', ...Object.keys(DETECTION_CLASSES)]
  const routingDests = ['ALL', ...Object.keys(ROUTING_DESTINATIONS)]

  return (
    <div style={{ minHeight:'100vh', display:'flex', flexDirection:'column', background:'var(--bg0)' }} className="grid-bg">

      {/* Top bar */}
      <div style={{ height:52, background:'var(--bg1)', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', padding:'0 28px', gap:12, flexShrink:0 }}>
        <svg width="20" height="20" viewBox="0 0 48 48" fill="none">
          <rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/>
          <rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/>
          <rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/>
        </svg>
        <span style={{ fontSize:12, fontWeight:700, color:'var(--t1)', fontFamily:'var(--font-display)', letterSpacing:'-.01em' }}>Machinify Detect</span>
        <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', background:'var(--q-dim)', border:'1px solid var(--q-border)', padding:'1px 8px', borderRadius:20, fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>QUANTUM</span>
        <div style={{ flex:1 }} />
        <div className="q-dot" />
        <span style={{ fontSize:10, color:'rgba(238,242,255,0.65)', fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>ANALYSIS COMPLETE</span>
        <div style={{ height:20, width:1, background:'var(--border)', margin:'0 8px' }} />
        <button className="btn" style={{ fontSize:10 }} onClick={onExec}>⬡ Exec View</button>
        <button className="btn" style={{ fontSize:10, color:'rgba(238,242,255,0.52)' }} onClick={onAdmin}>Admin</button>
      </div>

      <div style={{ flex:1, overflowY:'auto', padding:'28px 28px' }}>

        {/* Header row */}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end', marginBottom:24 }}>
          <div>
            <div style={{ fontSize:10, fontWeight:600, color:'var(--t4)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:6 }}>QUANTUM — SESSION LEADS</div>
            <h1 style={{ fontSize:24, fontWeight:800, fontFamily:'var(--font-display)', letterSpacing:'-.03em', color:'var(--t1)', marginBottom:4 }}>
              {leads.length} leads identified
            </h1>
            <p style={{ fontSize:12, color:'var(--t3)' }}>
              {claims?.length || 0} claims analyzed · {formatExp(totalExposure)} combined exposure
            </p>
          </div>
          <div style={{ textAlign:'right' }}>
            <div style={{ fontSize:9, color:'var(--t4)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:4 }}>TOTAL EXPOSURE</div>
            <div style={{ fontSize:30, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--red)', lineHeight:1 }}>{formatExp(totalExposure)}</div>
          </div>
        </div>

        {/* Real data warning banner */}
        {isRealData && (
          <div style={{
            background: 'rgba(255, 176, 32, 0.08)',
            border: '1px solid rgba(255, 176, 32, 0.3)',
            borderLeft: '3px solid var(--amber)',
            borderRadius: '0 8px 8px 0',
            padding: '12px 16px',
            marginBottom: 20,
            display: 'flex',
            alignItems: 'center',
            gap: 10
          }}>
            <span style={{ fontSize: 16, flexShrink: 0 }}>⚠️</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--amber)', marginBottom: 2, fontFamily: 'var(--font-mono)', letterSpacing: '.06em' }}>
                REAL CLAIMS DATA LOADED
              </div>
              <p style={{ fontSize: 11, color: 'rgba(238,242,255,0.7)', lineHeight: 1.5, margin: 0 }}>
                Leads generated from real claims data — verify claim display in investigation workspace before action.
              </p>
            </div>
          </div>
        )}

        {/* Filters */}
        <div style={{ display:'flex', gap:10, marginBottom:20, alignItems:'center' }}>
          <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
            <label style={{ fontSize:9, color:'var(--t4)', letterSpacing:'.08em', fontFamily:'var(--font-mono)' }}>DETECTION CLASS</label>
            <select value={filterClass} onChange={e => setFilterClass(e.target.value)} style={{
              background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:6,
              color:'var(--t2)', fontFamily:'var(--font-body)', fontSize:12, padding:'6px 10px',
              cursor:'pointer', outline:'none', minWidth:180,
            }}>
              {detectionClasses.map(c => <option key={c} value={c}>{c === 'ALL' ? 'All Classes' : c}</option>)}
            </select>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
            <label style={{ fontSize:9, color:'var(--t4)', letterSpacing:'.08em', fontFamily:'var(--font-mono)' }}>ROUTING DESTINATION</label>
            <select value={filterRouting} onChange={e => setFilterRouting(e.target.value)} style={{
              background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:6,
              color:'var(--t2)', fontFamily:'var(--font-body)', fontSize:12, padding:'6px 10px',
              cursor:'pointer', outline:'none', minWidth:200,
            }}>
              {routingDests.map(r => <option key={r} value={r}>{r === 'ALL' ? 'All Routing' : r}</option>)}
            </select>
          </div>
          {(filterClass !== 'ALL' || filterRouting !== 'ALL') && (
            <button className="btn" style={{ fontSize:10, marginTop:18 }} onClick={() => { setFilterClass('ALL'); setFilterRouting('ALL') }}>
              Clear filters
            </button>
          )}
          <div style={{ marginLeft:'auto', marginTop:18 }}>
            <span style={{ fontSize:11, color:'var(--t3)' }}>
              {filtered.length} of {leads.length} leads
            </span>
          </div>
        </div>

        {/* Lead list */}
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {filtered.map((lead, i) => {
            const dc = DETECTION_CLASSES[lead.detectionClass] || { color:'var(--t3)' }
            const rd = ROUTING_DESTINATIONS[lead.routingDestination] || { color:'var(--t4)' }
            const cm = CONF_META[lead.confidence?.overall] || CONF_META.BUILDING
            const rc = ROUTING_CONF_META[lead.routingConfidence] || ROUTING_CONF_META.MODERATE
            const isFirst = i === 0

            return (
              <div key={lead.id || i} className="fade-up" style={{ animationDelay:`${i * 0.06}s`,
                background:'var(--bg2)', border:`1px solid ${isFirst ? dc.color + '44' : 'var(--border)'}`,
                borderLeft:`4px solid ${dc.color}`,
                borderRadius:'0 10px 10px 0', padding: isFirst ? '20px 24px' : '16px 22px',
                transition:'all .15s', position:'relative', overflow:'hidden',
              }}>
                {/* First lead gets a subtle glow */}
                {isFirst && <div style={{ position:'absolute', top:0, left:0, right:0, height:2, background:`linear-gradient(90deg, ${dc.color}88, transparent)`, pointerEvents:'none' }} />}

                <div style={{ display:'flex', gap:16, alignItems:'center' }}>

                  {/* Left: rank + confidence */}
                  <div style={{ flexShrink:0, textAlign:'center', width:44 }}>
                    <div style={{ fontSize: isFirst ? 24 : 18, fontWeight:800, fontFamily:'var(--font-mono)', color: isFirst ? dc.color : 'var(--t3)', lineHeight:1, marginBottom:4 }}>
                      #{i + 1}
                    </div>
                    <div style={{ fontSize:8, fontWeight:700, color:cm.color, letterSpacing:'.05em', fontFamily:'var(--font-mono)' }}>
                      {lead.confidence?.overall || 'BUILDING'}
                    </div>
                  </div>

                  {/* Center: classification + title + one-liner */}
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:'flex', gap:6, alignItems:'center', marginBottom:6, flexWrap:'wrap' }}>
                      <span style={{ fontSize:9, fontWeight:700, color:dc.color, background:`${dc.color}14`, border:`1px solid ${dc.color}28`, padding:'2px 8px', borderRadius:4, fontFamily:'var(--font-mono)', letterSpacing:'.06em', whiteSpace:'nowrap' }}>
                        {lead.detectionClass}
                      </span>
                      <span style={{ fontSize:9, color:rd.color, background:`${rd.color}0d`, border:`1px solid ${rd.color}22`, padding:'2px 8px', borderRadius:4, fontFamily:'var(--font-mono)', letterSpacing:'.05em', whiteSpace:'nowrap' }}>
                        → {lead.routingDestination}
                      </span>
                      {lead.routingConfidence === 'UNCERTAIN' && (
                        <span style={{ fontSize:9, fontWeight:700, color:'var(--amber)', background:'rgba(255,176,32,0.1)', border:'1px solid rgba(255,176,32,0.28)', padding:'2px 8px', borderRadius:4, fontFamily:'var(--font-mono)', letterSpacing:'.05em' }}>
                          ⚠ ROUTING UNCLEAR
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: isFirst ? 16 : 14, fontWeight:800, color:'var(--t1)', fontFamily:'var(--font-display)', letterSpacing:'-.01em', marginBottom:4, lineHeight:1.3 }}>
                      {lead.title}
                    </div>
                    <p style={{ fontSize:12, color:'var(--t2)', lineHeight:1.6, marginBottom:8 }}>
                      {lead.headline}
                    </p>
                    <PlaneBar confidence={lead.confidence} />
                  </div>

                  {/* Right: exposure + meta + CTA */}
                  <div style={{ flexShrink:0, textAlign:'right', display:'flex', flexDirection:'column', gap:8, alignItems:'flex-end', minWidth:140 }}>
                    <div>
                      <div style={{ fontSize: isFirst ? 24 : 20, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--red)', lineHeight:1 }}>
                        {lead.financialExposure}
                      </div>
                      <div style={{ fontSize:9, color:'var(--t4)', letterSpacing:'.06em', marginTop:2, fontFamily:'var(--font-mono)' }}>EXPOSURE</div>
                    </div>
                    <div style={{ fontSize:10, color:'rgba(238,242,255,0.65)' }}>
                      {lead.claimsCount} claims · {lead.planType}
                    </div>
                    <button className="btn-q" style={{ fontSize:11, padding:'7px 16px' }}
                      onClick={() => onInvestigate(lead)}>
                      ⬡ Investigate →
                    </button>
                  </div>
                </div>

                {/* Routing rationale — shown only when uncertain */}
                {lead.routingConfidence === 'UNCERTAIN' && (
                  <div style={{ marginTop:12, borderTop:'1px solid var(--border)', paddingTop:10, display:'flex', gap:8 }}>
                    <span style={{ fontSize:10, color:'var(--amber)', flexShrink:0 }}>⚠</span>
                    <p style={{ fontSize:11, color:'var(--t3)', lineHeight:1.5 }}>
                      <span style={{ color:'var(--amber)', fontWeight:600 }}>Routing unclear: </span>
                      {lead.routingRationale}
                    </p>
                  </div>
                )}
              </div>
            )
          })}

          {filtered.length === 0 && (
            <div style={{ textAlign:'center', padding:'48px 24px', color:'var(--t4)', fontFamily:'var(--font-mono)', fontSize:12 }}>
              No leads match the current filters.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
