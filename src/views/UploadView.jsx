import { useState, useRef, useCallback } from 'react'
import { DEMO_CLAIMS, DEMO_CLAIMS_CSV, CLAIM_COUNT, PROVIDER_COUNT, MEMBER_COUNT } from '../data/claims'
import Papa from 'papaparse'

function QuantumMark({ size = 48, animate = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" style={animate ? { animation:'quantumSpin 3s linear infinite' } : {}}>
      <rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/>
      <rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/>
      <rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/>
      <rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8" opacity="0.4"
        style={{ filter:'blur(4px)' }}/>
    </svg>
  )
}

export default function UploadView({ onStart }) {
  const [dragOver, setDragOver] = useState(false)
  const [file, setFile] = useState(null)
  const [parsing, setParsing] = useState(false)
  const [error, setError] = useState(null)
  const fileRef = useRef()

  const handleFile = useCallback((f) => {
    if (!f) return
    setFile(f)
    setError(null)
  }, [])

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }

  const useDemoData = () => {
    onStart(DEMO_CLAIMS)
  }

  const parseAndStart = () => {
    if (!file) return
    setParsing(true)
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.data.length === 0) { setError('No claims found in file.'); setParsing(false); return }
        onStart(results.data)
      },
      error: (err) => { setError(err.message); setParsing(false) },
    })
  }

  const downloadSample = () => {
    const blob = new Blob([DEMO_CLAIMS_CSV], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'quantum_demo_claims.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div style={{ minHeight:'100vh', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'40px 24px', position:'relative', overflow:'hidden' }}
      className="grid-bg">

      {/* Background glow */}
      <div style={{ position:'absolute', top:'20%', left:'50%', transform:'translate(-50%,-50%)', width:600, height:600, borderRadius:'50%', background:'radial-gradient(circle, rgba(0,255,200,0.04) 0%, transparent 70%)', pointerEvents:'none' }} />

      <div style={{ width:'100%', maxWidth:540, position:'relative', zIndex:1 }} className="fade-up">

        {/* Wordmark */}
        <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:48, justifyContent:'center' }}>
          <QuantumMark size={36} />
          <div>
            <div style={{ fontSize:11, fontWeight:600, color:'var(--t4)', letterSpacing:'.12em', fontFamily:'var(--font-mono)', marginBottom:2 }}>MACHINIFY</div>
            <div style={{ fontSize:22, fontWeight:800, color:'var(--t1)', letterSpacing:'-.02em', fontFamily:'var(--font-display)', lineHeight:1 }}>Detect</div>
          </div>
          <div style={{ height:32, width:1, background:'var(--border)', margin:'0 4px' }} />
          <div>
            <div style={{ fontSize:11, fontWeight:700, color:'var(--q)', letterSpacing:'.1em', fontFamily:'var(--font-mono)', marginBottom:2 }}>QUANTUM</div>
            <div style={{ fontSize:11, color:'var(--t3)', fontFamily:'var(--font-mono)' }}>v2.0 — DEMO</div>
          </div>
        </div>

        {/* Headline */}
        <div style={{ textAlign:'center', marginBottom:40 }}>
          <h1 style={{ fontSize:32, fontWeight:800, color:'var(--t1)', fontFamily:'var(--font-display)', letterSpacing:'-.03em', lineHeight:1.15, marginBottom:12 }}>
            Drop a claims file.<br/>
            <span style={{ color:'var(--q)' }}>Watch Quantum reason.</span>
          </h1>
          <p style={{ fontSize:14, color:'var(--t3)', lineHeight:1.7, maxWidth:400, margin:'0 auto' }}>
            Quantum analyzes claims across four detection planes — individually, by provider, across the network, and by member — surfacing leads that no single rule could find.
          </p>
        </div>

        {/* Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current?.click()}
          style={{
            border: `2px dashed ${dragOver ? 'var(--q)' : file ? 'var(--q-border)' : 'var(--border2)'}`,
            borderRadius: 12,
            padding: '36px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            background: dragOver ? 'var(--q-dim)' : file ? 'rgba(0,255,200,0.05)' : 'var(--bg2)',
            transition: 'all 0.2s',
            marginBottom: 12,
          }}
        >
          <input ref={fileRef} type="file" accept=".csv" style={{ display:'none' }} onChange={e => handleFile(e.target.files[0])} />
          {file ? (
            <div>
              <div style={{ fontSize:24, marginBottom:8 }}>📄</div>
              <div style={{ fontSize:13, fontWeight:600, color:'var(--q)', marginBottom:4 }}>{file.name}</div>
              <div style={{ fontSize:11, color:'var(--t3)' }}>{(file.size / 1024).toFixed(1)} KB — ready to analyze</div>
            </div>
          ) : (
            <div>
              <div style={{ fontSize:32, marginBottom:10, opacity:0.4 }}>⬡</div>
              <div style={{ fontSize:13, fontWeight:600, color:'var(--t2)', marginBottom:4 }}>Drop a claims CSV here</div>
              <div style={{ fontSize:11, color:'var(--t4)' }}>or click to browse</div>
            </div>
          )}
        </div>

        {error && <div style={{ fontSize:11, color:'var(--red)', marginBottom:12, textAlign:'center' }}>{error}</div>}

        {/* Actions */}
        <div style={{ display:'flex', gap:8, marginBottom:24 }}>
          {file ? (
            <button className="btn-primary" style={{ flex:1, justifyContent:'center', fontSize:13, padding:'11px' }} onClick={parseAndStart} disabled={parsing}>
              {parsing ? '⬡ Parsing...' : '⬡ Begin Quantum Analysis'}
            </button>
          ) : (
            <button className="btn-primary" style={{ flex:1, justifyContent:'center', fontSize:13, padding:'11px' }} onClick={useDemoData}>
              ⬡ Use Demo Dataset ({CLAIM_COUNT} claims)
            </button>
          )}
          {file && (
            <button className="btn" onClick={() => setFile(null)}>Clear</button>
          )}
        </div>

        {/* Demo dataset info */}
        <div style={{ background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:10, padding:'14px 18px', marginBottom:16 }}>
          <div style={{ fontSize:10, fontWeight:700, color:'var(--q)', letterSpacing:'.1em', marginBottom:8, fontFamily:'var(--font-mono)' }}>DEMO DATASET — FABRICATED DATA</div>
          <div style={{ display:'flex', gap:20, marginBottom:10 }}>
            {[{l:'Claims',v:CLAIM_COUNT},{l:'Providers',v:PROVIDER_COUNT},{l:'Members',v:MEMBER_COUNT},{l:'Plan Types',v:3}].map(s=>(
              <div key={s.l}>
                <div style={{ fontSize:18, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--t1)', lineHeight:1 }}>{s.v}</div>
                <div style={{ fontSize:9, color:'var(--t4)', marginTop:2, letterSpacing:'.06em' }}>{s.l.toUpperCase()}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize:11, color:'var(--t3)', lineHeight:1.6 }}>
            Includes Commercial FI, ASO (Meridian Industrial), and Medicare Advantage claims. Four embedded scenarios including one false positive that Quantum will surface and you can resolve by uploading a document.
          </div>
          <button className="btn" style={{ marginTop:10, fontSize:10 }} onClick={downloadSample}>↓ Download sample CSV</button>
        </div>

        {/* Quantum hint */}
        <div style={{ display:'flex', gap:8, padding:'12px 14px', background:'rgba(0,255,200,0.05)', border:'1px solid var(--q-border)', borderRadius:8 }}>
          <div className="q-dot" style={{ flexShrink:0, marginTop:4 }} />
          <p style={{ fontSize:11, color:'var(--t3)', lineHeight:1.65 }}>
            Quantum will analyze across four detection planes. Expect 30–90 seconds of genuine reasoning. The pause is the proof — this is real-time analysis, not a cached result.
          </p>
        </div>
      </div>
    </div>
  )
}
