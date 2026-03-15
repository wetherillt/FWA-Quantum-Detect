import { useState, useEffect, useRef } from 'react'
import { chatWithQuantum, extractDocumentRelevance } from '../utils/quantumPipeline'

const SCENARIO_META = {
  AGGREGATE_PATTERN: { color:'#FF6B35', label:'Aggregate Pattern' },
  CHARGE_ANOMALY:    { color:'#4D9EFF', label:'Charge Anomaly'    },
  MEMBER_CROSSOVER:  { color:'#A78BFA', label:'Member Crossover'  },
  RISK_ADJUSTMENT:   { color:'#FFB020', label:'Risk Adjustment'   },
}
const STRENGTH_COLORS = { STRONG:'var(--q)', MODERATE:'var(--amber)', WEAK:'rgba(238,242,255,0.22)', NONE:'var(--border)' }

export default function InvestigationView({ lead, claims, onBack }) {
  const sm = SCENARIO_META[lead.scenario] || { color:'var(--t3)', label:'Lead' }

  // Chat state
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamBuffer, setStreamBuffer] = useState('')
  const chatEndRef = useRef()
  const inputRef = useRef()
  const initialized = useRef(false)

  // Document upload
  const [uploadedDoc, setUploadedDoc] = useState(null)
  const [processingDoc, setProcessingDoc] = useState(false)
  const docInputRef = useRef()

  // Scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior:'smooth' })
  }, [messages, streamBuffer])

  // Quantum opens first — auto-send the opening brief
  useEffect(() => {
    if (initialized.current) return
    initialized.current = true
    const openingMsg = lead.openingBrief +
      (lead.withinPatternOutlier ? `\n\nThere's something I want to flag before you ask: ${lead.withinPatternOutlier}` : '') +
      `\n\n${lead.openQuestion}`
    setMessages([{ role:'assistant', content:openingMsg, timestamp:new Date() }])
  }, [])

  const sendMessage = async (text, docText) => {
    if (streaming) return
    const userMsg = { role:'user', content:text, timestamp:new Date() }
    const newMessages = [...messages, userMsg]
    setMessages(newMessages)
    setInput('')
    setStreaming(true)
    setStreamBuffer('')

    try {
      let full = ''
      await chatWithQuantum({
        lead, claims,
        messages: newMessages.slice(0,-1), // history before this message
        userMessage: text,
        uploadedDocText: docText || null,
        onChunk: (chunk) => {
          full += chunk
          setStreamBuffer(full)
        },
      })
      setMessages(prev => [...prev, { role:'assistant', content:full, timestamp:new Date() }])
    } catch (err) {
      setMessages(prev => [...prev, { role:'assistant', content:`I encountered an error: ${err.message}. Please check your API key configuration.`, timestamp:new Date() }])
    } finally {
      setStreaming(false)
      setStreamBuffer('')
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  const handleDocUpload = async (file) => {
    if (!file) return
    setProcessingDoc(true)
    const reader = new FileReader()
    reader.onload = async (e) => {
      const rawText = e.target.result
      try {
        const excerpt = await extractDocumentRelevance(rawText, `${lead.title} — ${lead.openQuestion}`)
        setUploadedDoc({ name:file.name, excerpt })
        setProcessingDoc(false)
        // Auto-send with document context
        const msg = `I've uploaded a document that may be relevant: "${file.name}". Please review it and update your assessment.`
        await sendMessage(msg, excerpt)
      } catch (err) {
        setProcessingDoc(false)
        setMessages(prev => [...prev, { role:'assistant', content:`I couldn't process that document: ${err.message}`, timestamp:new Date() }])
      }
    }
    reader.readAsText(file)
  }

  const SUGGESTED = [
    'What is your confidence level and why?',
    'What specific data would change your assessment?',
    'What should our first action be?',
    'Walk me through the pattern across claims',
  ]

  // Relevant claims for evidence panel
  const relevantClaims = claims.filter(c =>
    c.providerName?.includes(lead.provider?.split(' ').slice(-1)[0] || 'NOMATCH') ||
    c.groupName?.includes((lead.entity || '').split(' ')[0]) ||
    (lead.scenario === 'MEMBER_CROSSOVER' && c.memberId === 'MBR-DavidR') ||
    (lead.scenario === 'RISK_ADJUSTMENT' && c.planType === 'Medicare Advantage') ||
    (lead.scenario === 'CHARGE_ANOMALY' && c.facilityType === 'Hospital ED')
  ).slice(0, 12)

  return (
    <div style={{ height:'100vh', display:'flex', flexDirection:'column', background:'var(--bg0)' }}>

      {/* Nav bar */}
      <div style={{ height:52, background:'var(--bg1)', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', padding:'0 20px', gap:10, flexShrink:0 }}>
        <button className="btn" style={{ fontSize:10 }} onClick={onBack}>← Leads</button>
        <div style={{ height:20, width:1, background:'var(--border)' }} />
        <span style={{ fontSize:10, fontWeight:700, color:sm.color, background:`${sm.color}14`, border:`1px solid ${sm.color}28`, padding:'2px 8px', borderRadius:4, fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>{sm.label}</span>
        <div>
          <span style={{ fontSize:12, fontWeight:700, color:'var(--t1)' }}>{lead.title}</span>
          <span style={{ fontSize:11, color:'var(--t3)', marginLeft:10 }}>{lead.provider} · {lead.financialExposure}</span>
        </div>
        <div style={{ flex:1 }} />
        <div className="q-dot" />
        <span style={{ fontSize:10, color:'var(--q)', fontFamily:'var(--font-mono)' }}>QUANTUM ACTIVE</span>
      </div>

      {/* Two column */}
      <div style={{ flex:1, display:'flex', overflow:'hidden' }}>

        {/* LEFT: Evidence panel */}
        <div style={{ width:380, flexShrink:0, borderRight:'1px solid var(--border)', overflowY:'auto', background:'var(--bg1)', padding:'16px' }}>

          {/* Lead summary */}
          <div style={{ background:`${sm.color}0d`, border:`1px solid ${sm.color}22`, borderRadius:8, padding:'14px 16px', marginBottom:14 }}>
            <div style={{ fontSize:9, fontWeight:700, color:sm.color, letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:8 }}>QUANTUM HYPOTHESIS</div>
            <p style={{ fontSize:11, color:'var(--t2)', lineHeight:1.65 }}>{lead.headline}</p>
          </div>

          {/* Confidence planes */}
          <div style={{ marginBottom:14 }}>
            <div style={{ fontSize:9, fontWeight:700, color:'var(--t4)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:8 }}>DETECTION PLANES</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6 }}>
              {[['claim','CLAIM'],['provider','PROVIDER'],['network','NETWORK'],['member','MEMBER']].map(([key,label]) => {
                const s = lead.confidence?.[key] || 'NONE'
                const c = STRENGTH_COLORS[s]
                return (
                  <div key={key} style={{ background:'var(--bg2)', border:`1px solid var(--border)`, borderLeft:`2px solid ${c}`, borderRadius:'0 6px 6px 0', padding:'8px 10px' }}>
                    <div style={{ fontSize:9, color:'var(--t4)', letterSpacing:'.07em', marginBottom:3, fontFamily:'var(--font-mono)' }}>{label}</div>
                    <div style={{ fontSize:11, fontWeight:700, color:c }}>{s}</div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Data gaps */}
          {lead.dataGaps?.length > 0 && (
            <div style={{ marginBottom:14 }}>
              <div style={{ fontSize:9, fontWeight:700, color:'var(--t4)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:8 }}>DATA GAPS</div>
              {lead.dataGaps.map((g,i) => (
                <div key={i} style={{ display:'flex', gap:7, marginBottom:5 }}>
                  <span style={{ color:'var(--amber)', fontSize:10, flexShrink:0 }}>◎</span>
                  <span style={{ fontSize:11, color:'var(--t3)' }}>{g}</span>
                </div>
              ))}
            </div>
          )}

          {/* Relevant claims */}
          <div style={{ marginBottom:14 }}>
            <div style={{ fontSize:9, fontWeight:700, color:'var(--t4)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:8 }}>CLAIMS IN SCOPE ({relevantClaims.length})</div>
            {relevantClaims.map((c, i) => {
              const isOutlier = c.memberId === 'MER-0042'
              return (
                <div key={i} style={{
                  background:'var(--bg2)', border:`1px solid ${isOutlier?'var(--amber)':'var(--border)'}`,
                  borderRadius:6, padding:'8px 10px', marginBottom:5,
                  borderLeft: isOutlier ? '3px solid var(--amber)' : undefined,
                }}>
                  {isOutlier && <div style={{ fontSize:9, color:'var(--amber)', fontWeight:700, marginBottom:4, fontFamily:'var(--font-mono)' }}>⚠ WITHIN-PATTERN OUTLIER</div>}
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
                    <span style={{ fontSize:10, fontFamily:'var(--font-mono)', color:'var(--t3)' }}>{c.claimId}</span>
                    <span style={{ fontSize:10, color:'var(--t3)' }}>{c.serviceDate}</span>
                  </div>
                  <div style={{ fontSize:11, color:'var(--t2)', marginBottom:2 }}>{c.memberName} · {c.memberAge}{c.memberSex}</div>
                  <div style={{ display:'flex', gap:10 }}>
                    <span style={{ fontSize:10, fontFamily:'var(--font-mono)', color:isOutlier?'var(--amber)':'var(--t1)', fontWeight:600 }}>Billed: ${c.billedAmount?.toLocaleString()}</span>
                    {c.labBilled && <span style={{ fontSize:10, fontFamily:'var(--font-mono)', color:'var(--red)' }}>Lab: ${c.labBilled} (CMS: $18-42)</span>}
                    {isOutlier && <span style={{ fontSize:10, fontFamily:'var(--font-mono)', color:'var(--amber)' }}>Lab paid: ${c.labPaid}</span>}
                  </div>
                  {c.implantVendor && <div style={{ fontSize:10, color:'var(--t3)', marginTop:2 }}>Vendor: {c.implantVendor}</div>}
                </div>
              )
            })}
          </div>

          {/* Recommended action */}
          <div style={{ background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:8, padding:'12px 14px' }}>
            <div style={{ fontSize:9, fontWeight:700, color:'var(--t4)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:6 }}>RECOMMENDED ACTION</div>
            <p style={{ fontSize:11, color:'var(--t2)', lineHeight:1.6 }}>{lead.recommendedAction}</p>
          </div>
        </div>

        {/* RIGHT: Quantum chat */}
        <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>

          {/* Messages */}
          <div style={{ flex:1, overflowY:'auto', padding:'20px 24px' }}>
            {messages.map((msg, i) => (
              <div key={i} style={{ marginBottom:18, display:'flex', flexDirection:'column', alignItems: msg.role==='user'?'flex-end':'flex-start' }}
                className="fade-in">
                {msg.role === 'assistant' && (
                  <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:6 }}>
                    <div style={{ width:20, height:20, borderRadius:4, background:'var(--q-dim)', border:'1px solid var(--q-border)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <svg width="10" height="10" viewBox="0 0 48 48" fill="none">
                        <rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/>
                        <rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/>
                        <rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/>
                      </svg>
                    </div>
                    <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>QUANTUM</span>
                    <span style={{ fontSize:9, color:'var(--t4)' }}>{msg.timestamp?.toLocaleTimeString()}</span>
                  </div>
                )}
                <div style={{
                  maxWidth:'82%', padding:'13px 16px', borderRadius: msg.role==='user' ? '12px 4px 12px 12px' : '4px 12px 12px 12px',
                  background: msg.role==='user' ? 'var(--bg3)' : 'var(--bg2)',
                  border:`1px solid ${msg.role==='user' ? 'var(--border2)' : 'var(--border)'}`,
                  borderLeft: msg.role==='assistant' ? '2px solid var(--q-border)' : undefined,
                }}>
                  <p style={{ fontSize:12, color:'var(--t2)', lineHeight:1.75, whiteSpace:'pre-wrap' }}>{msg.content}</p>
                </div>
              </div>
            ))}

            {/* Streaming */}
            {streaming && streamBuffer && (
              <div style={{ marginBottom:18, display:'flex', flexDirection:'column', alignItems:'flex-start' }} className="fade-in">
                <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:6 }}>
                  <div style={{ width:20, height:20, borderRadius:4, background:'var(--q-dim)', border:'1px solid var(--q-border)', display:'flex', alignItems:'center', justifyContent:'center', animation:'quantumPulse 1s ease-in-out infinite' }}>
                    <svg width="10" height="10" viewBox="0 0 48 48" fill="none">
                      <rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/>
                      <rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/>
                      <rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/>
                    </svg>
                  </div>
                  <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', fontFamily:'var(--font-mono)' }}>QUANTUM</span>
                </div>
                <div style={{ maxWidth:'82%', padding:'13px 16px', borderRadius:'4px 12px 12px 12px', background:'var(--bg2)', border:'1px solid var(--border)', borderLeft:'2px solid var(--q-border)' }}>
                  <p style={{ fontSize:12, color:'var(--t2)', lineHeight:1.75, whiteSpace:'pre-wrap' }}>
                    {streamBuffer}
                    <span style={{ display:'inline-block', width:6, height:12, background:'var(--q)', marginLeft:2, animation:'pulse 1s ease-in-out infinite', verticalAlign:'middle' }} />
                  </p>
                </div>
              </div>
            )}

            {/* Thinking indicator (no output yet) */}
            {streaming && !streamBuffer && (
              <div style={{ display:'flex', gap:6, alignItems:'center', marginBottom:16 }}>
                <div style={{ width:20, height:20, borderRadius:4, background:'var(--q-dim)', border:'1px solid var(--q-border)', display:'flex', alignItems:'center', justifyContent:'center', animation:'quantumPulse 1s ease-in-out infinite' }}>
                  <svg width="10" height="10" viewBox="0 0 48 48" fill="none">
                    <rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/>
                    <rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/>
                    <rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/>
                  </svg>
                </div>
                <span style={{ fontSize:10, color:'var(--t3)', fontFamily:'var(--font-mono)' }}>Quantum is reasoning...</span>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Uploaded doc indicator */}
          {uploadedDoc && (
            <div style={{ margin:'0 24px 8px', padding:'8px 12px', background:'var(--q-dim)', border:'1px solid var(--q-border)', borderRadius:6, display:'flex', gap:8, alignItems:'center' }}>
              <span style={{ fontSize:10, color:'var(--q)', fontWeight:600 }}>📄 {uploadedDoc.name}</span>
              <span style={{ fontSize:10, color:'var(--t3)' }}>— incorporated into Quantum's context</span>
            </div>
          )}

          {processingDoc && (
            <div style={{ margin:'0 24px 8px', padding:'8px 12px', background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:6, display:'flex', gap:8, alignItems:'center' }}>
              <div className="q-dot" />
              <span style={{ fontSize:10, color:'var(--t3)', fontFamily:'var(--font-mono)' }}>Quantum is reading document...</span>
            </div>
          )}

          {/* Suggested questions */}
          {messages.length <= 1 && !streaming && (
            <div style={{ padding:'0 24px 10px', display:'flex', gap:6, flexWrap:'wrap' }}>
              {SUGGESTED.map((q, i) => (
                <button key={i} className="btn" style={{ fontSize:10, padding:'5px 12px' }} onClick={() => sendMessage(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input bar */}
          <div style={{ padding:'12px 24px 16px', borderTop:'1px solid var(--border)', background:'var(--bg1)', flexShrink:0 }}>
            <div style={{ display:'flex', gap:8 }}>
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key==='Enter' && !e.shiftKey && input.trim()) { e.preventDefault(); sendMessage(input.trim()) } }}
                placeholder="Ask Quantum about this lead..."
                disabled={streaming}
                style={{
                  flex:1, background:'var(--bg2)', border:'1px solid var(--border2)',
                  borderRadius:8, padding:'10px 14px', color:'var(--t1)',
                  fontFamily:'var(--font-body)', fontSize:12, outline:'none',
                  transition:'border-color .15s',
                }}
                onFocus={e => e.target.style.borderColor = 'var(--q-border)'}
                onBlur={e => e.target.style.borderColor = 'var(--border2)'}
              />
              <button className="btn-q" style={{ padding:'10px 16px' }}
                onClick={() => input.trim() && sendMessage(input.trim())}
                disabled={streaming || !input.trim()}>
                →
              </button>
              <div style={{ position:'relative' }}>
                <button className="btn" style={{ padding:'10px 12px', fontSize:11 }}
                  onClick={() => docInputRef.current?.click()}
                  disabled={streaming || processingDoc}
                  title="Upload a document (Rider C, contract amendment, etc.)">
                  📄 Upload
                </button>
                <input ref={docInputRef} type="file" accept=".txt,.csv" style={{ display:'none' }}
                  onChange={e => e.target.files[0] && handleDocUpload(e.target.files[0])} />
              </div>
            </div>
            <div style={{ fontSize:9, color:'var(--t4)', marginTop:6, fontFamily:'var(--font-mono)' }}>
              Upload a document (contract rider, amendment, benefit book) to update Quantum's assessment
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const SUGGESTED = [
  'What is your confidence level and why?',
  'What specific data would change your assessment?',
  'What should our first action be?',
  'Walk me through the pattern across claims',
]
