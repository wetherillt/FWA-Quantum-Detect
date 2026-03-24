import { useRef, useState, useCallback } from 'react'
import { DEMO_CLAIMS } from '../data/claims'
import Papa from 'papaparse'

// Quantum mark — a stylized Q built from interference wave geometry
function QuantumMark({ size = 64 }) {
  const s = size
  const cx = s / 2
  const cy = s / 2
  const r = s * 0.38

  return (
    <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="qglow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#00FFC8" stopOpacity="0.18"/>
          <stop offset="100%" stopColor="#00FFC8" stopOpacity="0"/>
        </radialGradient>
        <filter id="qblur">
          <feGaussianBlur stdDeviation="1.5" result="blur"/>
          <feComposite in="SourceGraphic" in2="blur" operator="over"/>
        </filter>
      </defs>

      {/* Outer glow */}
      <circle cx={cx} cy={cy} r={r + s*0.12} fill="url(#qglow)"/>

      {/* Orbit ring — dashed */}
      <circle cx={cx} cy={cy} r={r + s*0.06}
        stroke="rgba(0,255,200,0.18)" strokeWidth="1"
        strokeDasharray="4 6" fill="none"/>

      {/* Main ring */}
      <circle cx={cx} cy={cy} r={r}
        stroke="#00FFC8" strokeWidth={s*0.035} fill="none"
        filter="url(qblur)"/>

      {/* Inner ring */}
      <circle cx={cx} cy={cy} r={r * 0.62}
        stroke="rgba(0,255,200,0.45)" strokeWidth={s*0.018} fill="none"/>

      {/* Detection planes — 4 bars inside, like the Machinify mark */}
      <rect x={cx - s*0.18} y={cy - s*0.06} width={s*0.08} height={s*0.16}
        rx={s*0.014} fill="#00FFC8" opacity="0.9"/>
      <rect x={cx - s*0.06} y={cy - s*0.12} width={s*0.08} height={s*0.22}
        rx={s*0.014} fill="#00FFC8"/>
      <rect x={cx + s*0.06} y={cy - s*0.18} width={s*0.08} height={s*0.28}
        rx={s*0.014} fill="#00FFC8"/>

      {/* Orbit dot */}
      <circle cx={cx + r + s*0.06} cy={cy} r={s*0.038}
        fill="#00FFC8" style={{
          transformOrigin: `${cx}px ${cy}px`,
          animation: 'quantumSpin 4s linear infinite'
        }}/>

      {/* Q tail — the distinguishing mark */}
      <line x1={cx + r*0.55} y1={cy + r*0.55}
            x2={cx + r*0.88} y2={cy + r*0.88}
            stroke="#00FFC8" strokeWidth={s*0.045} strokeLinecap="round"/>
    </svg>
  )
}

function MachinifyWordmark() {
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:4 }}>
      <div style={{ fontSize:11, fontWeight:600, color:'rgba(238,242,255,0.52)', letterSpacing:'.18em', fontFamily:'var(--font-mono)', textTransform:'uppercase' }}>
        Machinify
      </div>
      <div style={{ fontSize:28, fontWeight:800, color:'rgba(238,242,255,0.97)', fontFamily:'var(--font-display)', letterSpacing:'-.02em', lineHeight:1 }}>
        Detect
      </div>
    </div>
  )
}

export default function UploadView({ onStart }) {
  const [dragOver, setDragOver] = useState(false)
  const [file, setFile] = useState(null)
  const [parsing, setParsing] = useState(false)
  const [error, setError] = useState(null)
  const fileRef = useRef()

  const handleFile = useCallback((f) => { if (f) { setFile(f); setError(null) } }, [])

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }

  const parseAndStart = () => {
    if (!file) return
    setParsing(true)
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: (results) => {
        if (results.data.length === 0) { setError('No claims found in file.'); setParsing(false); return }
        onStart(results.data)
      },
      error: (err) => { setError(err.message); setParsing(false) },
    })
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '40px 24px', position: 'relative', overflow: 'hidden',
    }} className="grid-bg">

      {/* Deep background glow */}
      <div style={{
        position:'absolute', top:'40%', left:'50%',
        transform:'translate(-50%,-50%)',
        width:560, height:560, borderRadius:'50%',
        background:'radial-gradient(circle, rgba(0,255,200,0.05) 0%, transparent 70%)',
        pointerEvents:'none'
      }} />

      <div style={{ width:'100%', maxWidth:480, position:'relative', zIndex:1 }} className="fade-up">

        {/* Identity block */}
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', marginBottom:52 }}>

          {/* Quantum mark */}
          <div style={{ marginBottom:20, animation:'quantumPulse 3s ease-in-out infinite' }}>
            <QuantumMark size={72} />
          </div>

          {/* Machinify Detect wordmark */}
          <MachinifyWordmark />

          {/* Powered by Quantum */}
          <div style={{
            marginTop:10,
            display:'flex', alignItems:'center', gap:6,
            padding:'4px 14px',
            background:'rgba(0,255,200,0.07)',
            border:'1px solid rgba(0,255,200,0.2)',
            borderRadius:20,
          }}>
            <div style={{ width:5, height:5, borderRadius:'50%', background:'var(--q)', boxShadow:'0 0 6px var(--q)' }} />
            <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', letterSpacing:'.12em', fontFamily:'var(--font-mono)' }}>
              POWERED BY QUANTUM
            </span>
          </div>
        </div>

        {/* Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current?.click()}
          style={{
            border:`1px dashed ${dragOver ? 'var(--q)' : file ? 'rgba(0,255,200,0.35)' : 'rgba(255,255,255,0.14)'}`,
            borderRadius:10, padding:'28px 24px', textAlign:'center',
            cursor:'pointer',
            background: dragOver ? 'rgba(0,255,200,0.04)' : file ? 'rgba(0,255,200,0.03)' : 'rgba(255,255,255,0.02)',
            transition:'all 0.2s', marginBottom:10,
          }}
        >
          <input ref={fileRef} type="file" accept=".csv" style={{ display:'none' }} onChange={e => handleFile(e.target.files[0])} />
          {file ? (
            <div>
              <div style={{ fontSize:20, marginBottom:6 }}>📄</div>
              <div style={{ fontSize:13, fontWeight:600, color:'var(--q)', marginBottom:2 }}>{file.name}</div>
              <div style={{ fontSize:11, color:'rgba(238,242,255,0.55)' }}>{(file.size / 1024).toFixed(1)} KB</div>
            </div>
          ) : (
            <div>
              <div style={{ fontSize:11, fontWeight:500, color:'rgba(238,242,255,0.65)', marginBottom:2 }}>Drop a claims CSV here</div>
              <div style={{ fontSize:10, color:'rgba(238,242,255,0.42)' }}>or click to browse</div>
            </div>
          )}
        </div>

        {error && <div style={{ fontSize:11, color:'var(--red)', marginBottom:10, textAlign:'center' }}>{error}</div>}

        {/* CTA */}
        <div style={{ display:'flex', gap:8 }}>
          {file ? (
            <>
              <button className="btn-primary" style={{ flex:1, justifyContent:'center', fontSize:13, padding:'13px' }} onClick={parseAndStart} disabled={parsing}>
                {parsing ? '⬡ Parsing...' : '⬡ Begin Analysis →'}
              </button>
              <button className="btn" style={{ fontSize:11 }} onClick={() => setFile(null)}>Clear</button>
            </>
          ) : (
            <button className="btn-primary" style={{ flex:1, justifyContent:'center', fontSize:13, padding:'13px' }} onClick={() => onStart(DEMO_CLAIMS)}>
              ⬡ Begin Analysis →
            </button>
          )}
        </div>

      </div>
    </div>
  )
}
