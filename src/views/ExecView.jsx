import { useState, useEffect, useRef } from 'react'
import { askExec, generateExecBrief } from '../utils/quantumPipeline'

export default function ExecView({ leads, onBack }) {
  const [brief, setBrief] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [loadingBrief, setLoadingBrief] = useState(true)
  const briefLoaded = useRef(false)

  const totalExposure = leads.reduce((sum, l) => {
    const raw = (l.financialExposure || '$0').replace(/[$,]/g,'')
    const isM = l.financialExposure?.includes('M')
    const isK = l.financialExposure?.includes('K')
    const n = parseFloat(raw.replace(/[MK]/g,''))
    return sum + (isM ? n*1e6 : isK ? n*1000 : n)
  }, 0)

  useEffect(() => {
    if (briefLoaded.current) return
    briefLoaded.current = true
    generateExecBrief(leads).then(text => {
      setBrief(text)
      setLoadingBrief(false)
    }).catch(() => {
      setBrief('Quantum identified ' + leads.length + ' investigative leads totaling ' +
        (totalExposure >= 1e6 ? '$' + (totalExposure/1e6).toFixed(1) + 'M' : '$' + Math.round(totalExposure/1000) + 'K') +
        ' in combined exposure across Commercial, ASO, and Medicare Advantage populations. ' +
        'Leads include a provider-level aggregate fraud pattern, a charge inflation anomaly with a partial ASO explanation, ' +
        'a member crossover requiring care coordination review, and a Medicare Advantage risk adjustment audit indicator. ' +
        'Recommended immediate actions are in progress.')
      setLoadingBrief(false)
    })
  }, [])

  const ask = async () => {
    if (!question.trim() || streaming) return
    setStreaming(true)
    setAnswer('')
    try {
      let full = ''
      await askExec({
        leads,
        question: question.trim(),
        onChunk: (chunk) => { full += chunk; setAnswer(full) },
      })
    } catch {
      setAnswer('I encountered an error. Please check your API configuration.')
    } finally {
      setStreaming(false)
    }
  }

  const QUICK = [
    'What is our biggest financial exposure?',
    'What action should leadership take now?',
    'Are any of these findings urgent?',
    'Give me a one-line summary of each lead',
  ]

  const SCENARIO_COLORS = {
    AGGREGATE_PATTERN:'#FF6B35', CHARGE_ANOMALY:'#4D9EFF',
    MEMBER_CROSSOVER:'#A78BFA', RISK_ADJUSTMENT:'#FFB020',
  }

  return (
    <div style={{ minHeight:'100vh', background:'var(--bg0)', display:'flex', flexDirection:'column' }} className="grid-bg">

      {/* Minimal nav */}
      <div style={{ height:52, background:'var(--bg1)', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', padding:'0 28px', gap:10 }}>
        <button className="btn" style={{ fontSize:10 }} onClick={onBack}>← Leads</button>
        <div style={{ height:20, width:1, background:'var(--border)' }} />
        <span style={{ fontSize:11, fontWeight:700, color:'var(--t3)', fontFamily:'var(--font-display)', letterSpacing:'.04em' }}>MACHINIFY DETECT</span>
        <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', fontFamily:'var(--font-mono)', letterSpacing:'.08em' }}>· EXECUTIVE</span>
      </div>

      <div style={{ flex:1, display:'flex', alignItems:'flex-start', justifyContent:'center', padding:'48px 24px' }}>
        <div style={{ width:'100%', maxWidth:640 }} className="fade-up">

          {/* Session brief */}
          <div style={{ marginBottom:36 }}>
            <div style={{ fontSize:9, fontWeight:700, color:'var(--q)', letterSpacing:'.14em', fontFamily:'var(--font-mono)', marginBottom:10 }}>
              QUANTUM — SESSION BRIEF
            </div>
            {loadingBrief ? (
              <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                <div className="q-dot" />
                <span style={{ fontSize:12, color:'var(--t3)', fontFamily:'var(--font-mono)' }}>Quantum is preparing brief...</span>
              </div>
            ) : (
              <p style={{ fontSize:15, color:'var(--t2)', lineHeight:1.8, borderLeft:'3px solid var(--q-border)', paddingLeft:18 }}>{brief}</p>
            )}
          </div>

          {/* Lead tiles — minimal */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:36 }}>
            {leads.map((lead, i) => {
              const c = SCENARIO_COLORS[lead.scenario] || 'var(--t3)'
              const confColors = { HIGH:'var(--q)', BUILDING:'var(--amber)', NEEDS_CLARIFICATION:'var(--red)' }
              const cc = confColors[lead.confidence?.overall] || 'var(--t3)'
              return (
                <div key={i} style={{ background:'var(--bg2)', border:'1px solid var(--border)', borderTop:`2px solid ${c}`, borderRadius:'0 0 10px 10px', padding:'14px 16px' }}>
                  <div style={{ fontSize:10, fontWeight:700, color:c, marginBottom:6, fontFamily:'var(--font-mono)', letterSpacing:'.04em' }}>
                    {lead.planType}
                  </div>
                  <div style={{ fontSize:14, fontWeight:700, color:'var(--t1)', fontFamily:'var(--font-display)', marginBottom:4, lineHeight:1.3 }}>{lead.title}</div>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                    <div style={{ fontSize:18, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--red)' }}>{lead.financialExposure}</div>
                    <span style={{ fontSize:9, color:cc, background:`${cc}14`, border:`1px solid ${cc}28`, padding:'2px 8px', borderRadius:20, fontFamily:'var(--font-mono)', fontWeight:700 }}>{lead.confidence?.overall}</span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Divider */}
          <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:24 }}>
            <div style={{ flex:1, height:1, background:'var(--border)' }} />
            <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', letterSpacing:'.1em', fontFamily:'var(--font-mono)' }}>ASK QUANTUM</span>
            <div style={{ flex:1, height:1, background:'var(--border)' }} />
          </div>

          {/* Quick questions */}
          <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:14 }}>
            {QUICK.map((q, i) => (
              <button key={i} className="btn" style={{ fontSize:10 }} onClick={() => { setQuestion(q); setAnswer('') }}>
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <div style={{ display:'flex', gap:8, marginBottom: answer ? 16 : 0 }}>
            <input
              value={question}
              onChange={e => setQuestion(e.target.value)}
              onKeyDown={e => { if(e.key==='Enter' && question.trim()) ask() }}
              placeholder="Ask about this session..."
              style={{ flex:1, background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:8, padding:'11px 14px', color:'var(--t1)', fontFamily:'var(--font-body)', fontSize:13, outline:'none' }}
              onFocus={e=>e.target.style.borderColor='var(--q-border)'}
              onBlur={e=>e.target.style.borderColor='var(--border2)'}
            />
            <button className="btn-q" style={{ padding:'11px 18px' }} onClick={ask} disabled={streaming || !question.trim()}>
              {streaming ? '...' : '→'}
            </button>
          </div>

          {/* Answer */}
          {(answer || streaming) && (
            <div style={{ background:'var(--bg2)', border:'1px solid var(--q-border)', borderRadius:10, padding:'18px 20px', borderLeft:'3px solid var(--q-border)' }} className="fade-in">
              {streaming && !answer && <div style={{ display:'flex', gap:8, alignItems:'center' }}><div className="q-dot" /><span style={{ fontSize:11, color:'var(--t3)', fontFamily:'var(--font-mono)' }}>Quantum is responding...</span></div>}
              {answer && <p style={{ fontSize:14, color:'var(--t2)', lineHeight:1.8 }}>
                {answer}
                {streaming && <span style={{ display:'inline-block', width:6, height:13, background:'var(--q)', marginLeft:2, animation:'pulse 1s ease-in-out infinite', verticalAlign:'middle' }} />}
              </p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
