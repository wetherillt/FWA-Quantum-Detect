import { useState, useEffect, useRef } from 'react'
import { chatWithQuantum, extractDocumentRelevance } from '../utils/quantumPipeline'
import { logLeadOpened, logConversationTurn, logDocumentUploaded } from '../utils/sessionLogger'
import { CONTRACTS, BENEFITS_COMMERCIAL, ASO_AGREEMENT, UM_POLICIES, CMS_BENCHMARKS } from '../data/knowledgeBase'
import { DEMO_CLAIMS } from '../data/claims'

const DC_COLORS = {
  'Billing Pattern':    '#FF6B35',
  'Charge Integrity':  '#4D9EFF',
  'Clinical Coherence':'#F5A623',
  'Benefit Compliance':'#A78BFA',
  'Risk Integrity':    '#FFB020',
  'Network Behavior':  '#FF3B5C',
  'Member Utilization':'#00FFC8',
}

// ── Data helpers ──────────────────────────────────────────────────────────────

// Helper to get claim ID regardless of format (demo or CSV)
function getClaimId(claim) {
  return claim.claimId || claim["Claim Number"] || claim.id
}

function getRelevantClaims(lead, allClaims) {
  const KOWALSKI_ID = 'CLM-2022-091447'
  const ids = new Set(lead.claimIds || [])

  // Always inject Kowalski for Charge Integrity — she is the demo keystone
  if (lead.detectionClass === 'Charge Integrity') ids.add(KOWALSKI_ID)

  if (ids.size > 0) {
    // Check all possible ID fields (demo and CSV formats)
    const found = allClaims.filter(c =>
      ids.has(c.claimId) || ids.has(c["Claim Number"]) || ids.has(c.id)
    )
    if (found.length > 0) {
      // Outlier first so it is immediately visible
      return found.sort((a, b) => {
        if (getClaimId(a) === KOWALSKI_ID) return -1
        if (getClaimId(b) === KOWALSKI_ID) return 1
        return 0
      })
    }
  }
  return allClaims.filter(c => {
    const provName = c.providerName || c.prov || ''
    const provId = c.providerId || c.provId || ''
    return (
      provName.includes(lead.provider?.split(' ').slice(-1)[0] || '') ||
      (c.groupName || c.grp || '').includes((lead.entity || '').split(' ')[0]) ||
      (lead.detectionClass === 'Member Utilization' && (c.memberId || c.mem) === 'MBR-DavidR') ||
      (lead.detectionClass === 'Risk Integrity' && (c.planType || c.plan) === 'Medicare Advantage') ||
      (lead.detectionClass === 'Charge Integrity' && (c.facilityType || c.facType) === 'Hospital ED') ||
      (lead.detectionClass === 'Clinical Coherence' && provId === 'PRV-0092B') ||
      (lead.detectionClass === 'Billing Pattern' && provId === 'PRV-0155')
    )
  }).slice(0, 14)
}

function getContractSections(lead) {
  const sections = []
  const clauses = lead.relevantContractClauses || []
  const dc = lead.detectionClass

  if (dc === 'Charge Integrity' || clauses.some(c => c.includes('§3'))) {
    sections.push({
      source: 'Bayou Regional Facility Agreement — CTR-2019-HOSP-0041',
      excerpt: `SECTION 3 — EMERGENCY DEPARTMENT REIMBURSEMENT
3.1 ED Level 4 (99284): Reimbursed at $1,840 per visit (all-inclusive facility rate).
3.2 Ancillary Services: Lab and radiology services rendered during ED visit are INCLUDED in the ED facility rate UNLESS specifically carved out in Section 3.3.
3.3 Ancillary Carve-Out: High-cost ancillary services carved out: (a) MRI and CT imaging requiring contrast, (b) cardiac enzyme panels (CPT 82550, 82553, 82554).
3.4 Standard Laboratory Services: ALL standard laboratory panels including Comprehensive Metabolic Panel (CPT 80053), CBC (CPT 85025), BMP (CPT 80048), and urinalysis (CPT 81003) are INCLUDED in the ED facility rate and SHALL NOT be billed separately.`,
      highlights: ['SHALL NOT be billed separately', 'CPT 80053', 'INCLUDED in the ED facility rate', 'ALL standard laboratory panels'],
      quantumAnnotation: 'Section 3.4 is unambiguous — CPT 80053 is explicitly listed as bundled into the ED facility rate and not separately billable. The $600 charge has no contractual basis unless a plan-specific rider modifies this provision for a specific employer group.',
      isContested: !!lead.withinPatternOutlier,
    })
  }

  if (dc === 'Billing Pattern' || clauses.some(c => c.includes('§4'))) {
    sections.push({
      source: 'Advanced Interventional Spine Agreement — CTR-2021-SPINE-0041',
      excerpt: `SECTION 4 — REIMBURSEMENT
4.2 Implant Reimbursement: Implants billed under EIU (Extraordinary Invoice Usage) are reimbursed at invoice cost plus 18% markup. Provider MUST submit vendor invoice with each EIU claim.
4.3 EIU Eligibility: EIU reimbursement applies when (a) implant is FDA-approved for indicated procedure, (b) vendor invoice is attached to claim, and (c) implant cost exceeds $1,200 per unit.
4.4 Modifier 59: Distinct procedural services with Modifier 59 require documentation that services were performed at separate operative sessions.

SECTION 7 — AUDIT RIGHTS
7.2 EIU claims without attached vendor invoices shall be DENIED and reprocessed at standard implant allowance of $840 per procedure.`,
      highlights: ['MUST submit vendor invoice', 'shall be DENIED', 'reprocessed at standard implant allowance of $840'],
      quantumAnnotation: 'Every EIU claim requires a vendor invoice under §4.2. If invoices are absent, §7.2 mandates denial and reprocessing at $840 — the delta from EIU billing rates is recoverable. Additionally, InnovaSpine PS-7 is not on the approved vendor list per UM Vendor Notice 2024-04.',
      isContested: false,
    })
  }

  if (dc === 'Benefit Compliance' || lead.planType?.includes('ASO')) {
    sections.push({
      source: 'Meridian Industrial ASO Agreement — ASO-2020-MERIDIAN-001',
      excerpt: `SECTION 1 — PLAN DESIGN
1.3 Standard benefits follow the Regional Health Plan Commercial Benefit Summary EXCEPT AS MODIFIED BY ATTACHED RIDERS.

RIDERS IN EFFECT:
- Rider A: Enhanced Mental Health Benefit (effective 1/1/2021)
- Rider B: Occupational Health Direct Contract — Memorial Hermann (effective 4/1/2022)
[Rider C — Supplemental Laboratory Benefit — NOT PRESENT IN THIS DOCUMENT]`,
      highlights: ['EXCEPT AS MODIFIED BY ATTACHED RIDERS', 'NOT PRESENT IN THIS DOCUMENT'],
      quantumAnnotation: "The ASO agreement references riders but Rider C is absent. The payment divergence — Sarah Kowalski paid $42 in Dec 2022, all post-Jan 2023 Meridian members paid $600 — is consistent with a rider effective January 1, 2023. Upload Rider C to resolve.",
      isContested: true,
    })
  }

  if (dc === 'Risk Integrity') {
    sections.push({
      source: 'UM Policies — Medicare Advantage Risk Adjustment',
      excerpt: `MEDICARE ADVANTAGE — HCC CODING REQUIREMENTS:
HCC diagnoses must be supported by:
(a) Active condition documented and treated during the measurement year
(b) Clinical documentation in the visit note
(c) Evidence of ongoing treatment or management plan

Late-year HCC additions (November-December) for conditions with no prior documentation and no subsequent treatment represent a known risk adjustment optimization pattern. Plan conducts RADV-style audits for HCC codes added in Q4 without prior history.`,
      highlights: ['Late-year HCC additions', 'no subsequent treatment', 'RADV-style audits'],
      quantumAnnotation: "All four HCC codes added in December fail criterion (c) — no evidence of ongoing treatment in 6 months following. None of the conditions appear in visits from earlier in the same year. This satisfies the trigger criteria for a RADV-style audit.",
      isContested: false,
    })
  }

  if (dc === 'Member Utilization') {
    sections.push({
      source: 'UM Policies — Concurrent Spinal Procedures',
      excerpt: `PAIN MANAGEMENT — INTERVENTIONAL:
Members receiving spinal fusion by one provider and concurrent interventional pain procedures (CPT 64483, 64484) by a separate provider for the same injury episode require care coordination review.

Concurrent treatment of both lumbar and cervical spine for a single injury episode is clinically unusual and requires documentation supporting separate anatomical pathology.`,
      highlights: ['care coordination review', 'clinically unusual', 'same injury episode'],
      quantumAnnotation: "David Rousseau's claims show exactly this pattern — lumbar fusion by Dr. Hoffman and concurrent cervical injections by Dr. Okonkwo, with the same date of injury documented at both facilities. UM policy requires care coordination documentation before these claims are separately payable.",
      isContested: false,
    })
  }

  return sections
}

// ── Claim card ────────────────────────────────────────────────────────────────
function ClaimCard({ claim, lead, isOutlier }) {
  const [expanded, setExpanded] = useState(false)
  const dc = DC_COLORS[lead.detectionClass] || 'var(--t3)'

  // Handle both demo and CSV formats for amounts
  const labBilledAmount = claim.labBilled || claim.lab?.billed || 0
  const billedAmount = claim.billedAmount || claim.billed || parseFloat(claim["Claim Billed Amount"]) || 0
  const allowedAmount = claim.allowedAmount || claim.allowed || parseFloat(claim["Claim Allowed Amount"]) || 0
  const paidAmount = claim.paidAmount || claim.paid || parseFloat(claim["Claim Paid Amount"]) || 0

  const flags = []
  if (labBilledAmount > 100) flags.push({ label:`CPT ${claim.labCode || claim.lab?.code} billed`, value:`$${labBilledAmount}`, issue:'CMS benchmark: $18–$42' })
  if (claim.implantVendor || claim.vendor) flags.push({ label:'EIU Vendor', value:claim.implantVendor || claim.vendor, issue:'Single vendor — 100% of claims' })
  if (claim.modifier || claim.mod) flags.push({ label:`Modifier ${claim.modifier || claim.mod}`, value:`CPT ${claim.procedureCode || claim.cpt}-${claim.modifier || claim.mod}`, issue:'Applied universally across all claims' })
  if (claim.hccCode || claim.hcc?.code) flags.push({ label:'HCC Added', value:`${claim.hccCode || claim.hcc?.code} — ${claim.hccDesc || claim.hcc?.desc}`, issue:`RAF $${Math.round(((claim.rafImpact || claim.hcc?.raf) || 0)*5000)}/yr — no prior documentation` })

  return (
    <div style={{
      background: isOutlier ? 'rgba(255,176,32,0.08)' : 'rgba(255,255,255,0.05)',
      border:`1px solid ${isOutlier?'rgba(255,176,32,0.45)':'rgba(255,255,255,0.12)'}`,
      borderLeft:`3px solid ${isOutlier?'var(--amber)':dc}`,
      borderRadius:'0 6px 6px 0', marginBottom:5,
    }}>
      <div style={{ padding:'10px 12px', cursor:'pointer' }} onClick={() => setExpanded(e=>!e)}>
        {isOutlier && <div style={{ fontSize:8, fontWeight:700, color:'var(--amber)', letterSpacing:'.08em', marginBottom:4, fontFamily:'var(--font-mono)' }}>⚠ OUTLIER WITHIN CLUSTER</div>}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:9, fontFamily:'var(--font-mono)', color:'rgba(238,242,255,0.65)', marginBottom:2 }}>{getClaimId(claim)}</div>
            <div style={{ fontSize:12, fontWeight:600, color:'rgba(238,242,255,0.9)', marginBottom:1 }}>{claim.memberName || claim.name || `Member-${claim["Member Key"]}`} · {claim.memberAge || claim.age || ''}{claim.memberSex || claim.sex || ''} · {claim.serviceDate || claim.dt || claim["Service From Date Set"]}</div>
            <div style={{ fontSize:11, color:'rgba(238,242,255,0.70)' }}>{claim.providerName || claim.prov || claim["Provider Name"]} · CPT {claim.procedureCode || claim.cpt || (claim["Health Service Code Set"] ? String(claim["Health Service Code Set"]).split(',')[0].trim() : '')}{(claim.modifier || claim.mod || (claim["Modifier 1 Set"] ? String(claim["Modifier 1 Set"]).split(',')[0].trim() : ''))?`-${claim.modifier || claim.mod || String(claim["Modifier 1 Set"] || '').split(',')[0].trim()}`:''}</div>
          </div>
          <div style={{ textAlign:'right', flexShrink:0, marginLeft:12 }}>
            <div style={{ fontSize:14, fontWeight:800, fontFamily:'var(--font-mono)', color:flags.length>0?'var(--red)':'rgba(238,242,255,0.7)', lineHeight:1 }}>${billedAmount?.toLocaleString()}</div>
            {labBilledAmount > 0 && <div style={{ fontSize:10, fontFamily:'var(--font-mono)', color:'var(--red)', marginTop:2 }}>Lab: ${labBilledAmount}</div>}
            <div style={{ fontSize:8, color:(claim.adjCode || claim.adj)?.includes('FULL')?'rgba(255,64,96,0.7)':'rgba(238,242,255,0.65)', marginTop:2, fontFamily:'var(--font-mono)' }}>{claim.adjCode || claim.adj}</div>
          </div>
        </div>
        {flags.length>0 && (
          <div style={{ marginTop:6, display:'flex', gap:4, flexWrap:'wrap', alignItems:'center' }}>
            {flags.slice(0,2).map((f,i)=>(
              <span key={i} style={{ fontSize:9, color:dc, background:`${dc}12`, border:`1px solid ${dc}28`, padding:'1px 7px', borderRadius:4, fontFamily:'var(--font-mono)' }}>⚑ {f.label}</span>
            ))}
            <span style={{ fontSize:9, color:'rgba(238,242,255,0.65)' }}>{expanded?'▲':'▼'}</span>
          </div>
        )}
      </div>

      {expanded && (
        <div style={{ borderTop:'1px solid rgba(255,255,255,0.06)', padding:'10px 12px' }}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6, marginBottom:8 }}>
            {[
              {l:'Primary Dx',v:claim.primaryDx || claim.dx1 || (claim["Claim Diagnosis Codes"] ? String(claim["Claim Diagnosis Codes"]).split(',')[0].trim() : '—')},
              {l:'Secondary Dx',v:claim.secondaryDx || claim.dx2 || (claim["Claim Diagnosis Codes"] ? String(claim["Claim Diagnosis Codes"]).split(',')[1]?.trim() : '') || '—'},
              {l:'Revenue Code',v:claim.revenueCode || claim.rev || (claim["Revenue Code Set"] ? String(claim["Revenue Code Set"]).split(',')[0].trim() : '—')},
              {l:'Plan Type',v:claim.planType || claim.plan || claim["Fund Type"] || '—'},
              {l:'Employer',v:claim.employerGroup || claim.employer || '—'},
              {l:'Auth Status',v:claim.authStatus || '—'},
              {l:'Allowed',v:`$${allowedAmount?.toLocaleString()}`},
              {l:'Paid',v:`$${paidAmount?.toLocaleString()}`}
            ].map(f=>(
              <div key={f.l}>
                <div style={{ fontSize:8, color:'rgba(238,242,255,0.65)', letterSpacing:'.06em', fontFamily:'var(--font-mono)', marginBottom:1 }}>{f.l.toUpperCase()}</div>
                <div style={{ fontSize:11, color:'rgba(238,242,255,0.65)', fontFamily:'var(--font-mono)' }}>{f.v}</div>
              </div>
            ))}
          </div>
          {flags.map((f,i)=>(
            <div key={i} style={{ background:`${DC_COLORS[lead.detectionClass]||'var(--t3)'}0a`, border:`1px solid ${DC_COLORS[lead.detectionClass]||'var(--t3)'}22`, borderRadius:6, padding:'7px 10px', marginBottom:5 }}>
              <div style={{ fontSize:10, fontWeight:700, color:DC_COLORS[lead.detectionClass]||'var(--t3)', marginBottom:2 }}>{f.label}: {f.value}</div>
              <div style={{ fontSize:11, color:'rgba(238,242,255,0.6)' }}>{f.issue}</div>
            </div>
          ))}
          {(claim.note) && (
            <div style={{ marginTop:6, background:'rgba(255,176,32,0.07)', border:'1px solid rgba(255,176,32,0.2)', borderRadius:6, padding:'7px 10px' }}>
              <div style={{ fontSize:9, color:'var(--amber)', fontWeight:700, marginBottom:2, fontFamily:'var(--font-mono)' }}>NOTE</div>
              <div style={{ fontSize:11, color:'rgba(238,242,255,0.7)' }}>{claim.note}</div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── CMS Rule card — expandable ────────────────────────────────────────────────
function CMSRuleCard({ rule, dc }) {
  const [expanded, setExpanded] = useState(false)

  // Handle both structured objects and legacy strings
  if (typeof rule === 'string') {
    return (
      <div style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:8, padding:'11px 14px', marginBottom:8 }}>
        <div style={{ fontSize:11, fontWeight:600, color:'rgba(238,242,255,0.8)', fontFamily:'var(--font-mono)', marginBottom:6 }}>{rule}</div>
        <div style={{ background:'rgba(0,255,200,0.05)', border:'1px solid rgba(0,255,200,0.15)', borderRadius:6, padding:'7px 10px' }}>
          <div style={{ fontSize:9, fontWeight:700, color:'var(--q)', letterSpacing:'.07em', marginBottom:3, fontFamily:'var(--font-mono)' }}>⬡ QUANTUM</div>
          <p style={{ fontSize:11, color:'rgba(238,242,255,0.6)', lineHeight:1.6 }}>See CMS documentation for full details and current allowable rates.</p>
        </div>
      </div>
    )
  }

  return (
    <div style={{
      background: expanded ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.02)',
      border:`1px solid ${expanded ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.07)'}`,
      borderLeft:`3px solid ${dc}`,
      borderRadius:'0 8px 8px 0', marginBottom:8, transition:'all .15s',
    }}>
      {/* Collapsed header */}
      <div style={{ padding:'12px 14px', cursor:'pointer', display:'flex', gap:10, alignItems:'flex-start' }} onClick={()=>setExpanded(e=>!e)}>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:12, fontWeight:700, color:'rgba(238,242,255,0.9)', marginBottom:3, lineHeight:1.3 }}>{rule.name}</div>
          <div style={{ fontSize:10, color:'rgba(238,242,255,0.65)', fontFamily:'var(--font-mono)' }}>{rule.source} · {rule.effectiveDate}</div>
          {!expanded && rule.claimComparison && (
            <div style={{ marginTop:6, fontSize:11, color:'var(--red)', lineHeight:1.4 }}>{rule.claimComparison}</div>
          )}
        </div>
        <span style={{ fontSize:10, color:'rgba(238,242,255,0.65)', flexShrink:0, transition:'transform .15s', transform:expanded?'rotate(180deg)':'none' }}>▼</span>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div style={{ borderTop:'1px solid rgba(255,255,255,0.06)', padding:'12px 14px' }}>
          {/* Rule text */}
          <div style={{ marginBottom:10 }}>
            <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:6 }}>RULE / STANDARD</div>
            <div style={{ background:'rgba(0,0,0,0.3)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:6, padding:'10px 12px', fontFamily:'Georgia,serif', fontSize:11, lineHeight:1.85, color:'rgba(238,242,255,0.80)', whiteSpace:'pre-wrap' }}>
              {rule.ruleText}
            </div>
          </div>

          {/* Claim comparison — highlighted */}
          <div style={{ marginBottom:10 }}>
            <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:6 }}>CLAIM vs. STANDARD</div>
            <div style={{ background:'rgba(255,64,96,0.07)', border:'1px solid rgba(255,64,96,0.22)', borderRadius:6, padding:'10px 12px' }}>
              <p style={{ fontSize:12, fontWeight:600, color:'rgba(255,130,130,0.9)', lineHeight:1.6 }}>{rule.claimComparison}</p>
            </div>
          </div>

          {/* Quantum annotation */}
          <div style={{ marginBottom:10 }}>
            <div style={{ background:'rgba(0,255,200,0.05)', border:'1px solid rgba(0,255,200,0.15)', borderRadius:6, padding:'9px 12px' }}>
              <div style={{ fontSize:9, fontWeight:700, color:'var(--q)', letterSpacing:'.08em', marginBottom:5, fontFamily:'var(--font-mono)' }}>⬡ QUANTUM ANNOTATION</div>
              <p style={{ fontSize:11, color:'rgba(238,242,255,0.7)', lineHeight:1.65 }}>
                {rule.name.includes('80053') ? 'No standard fee schedule — commercial, Medicare, or otherwise — produces a $600 CMP rate. This charge can only be justified by a plan-specific contractual provision explicitly authorizing it.' :
                 rule.name.includes('Modifier 59') ? 'Universal application of Modifier 59 is the billing signature of systematic unbundling. Legitimate clinical practice does not produce 100% modifier rates — this warrants direct audit of operative reports.' :
                 rule.name.includes('HCC') ? 'Late-year HCC additions without prior documentation or subsequent treatment are the primary trigger for CMS RADV audits. The combined RAF uplift here is clawback-eligible if documentation is insufficient.' :
                 rule.name.includes('Concurrent') ? 'UM policy requires independent clinical justification for concurrent treatment across anatomic levels. Overlapping injury attribution is the key red flag here.' :
                 'Quantum has applied this standard in assessing the flagged claims. See claim comparison above for the specific deviation identified.'}
              </p>
            </div>
          </div>

          {/* Citation */}
          <div style={{ fontSize:10, color:'rgba(238,242,255,0.65)', fontFamily:'var(--font-mono)', padding:'4px 2px' }}>
            📎 {rule.citation}
          </div>
        </div>
      )}
    </div>
  )
}


// ── Main view ─────────────────────────────────────────────────────────────────
export default function InvestigationView({ lead, claims, sessionId, onBack }) {
  const dc = DC_COLORS[lead.detectionClass] || 'var(--t3)'
  const [refTab, setRefTab] = useState('Claims')
  const [gapsOpen, setGapsOpen] = useState(true)
  // Reset gaps open when lead changes
  useEffect(() => setGapsOpen(true), [lead.id])
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamBuffer, setStreamBuffer] = useState('')
  const [uploadedDocs, setUploadedDocs] = useState([])
  const [processingDoc, setProcessingDoc] = useState(false)
  const chatEndRef = useRef()
  const inputRef = useRef()
  const docInputRef = useRef()
  const initialized = useRef(false)

  const allClaims = claims.length > 0 ? claims : DEMO_CLAIMS
  const relevantClaims = getRelevantClaims(lead, allClaims)
  const contractSections = getContractSections(lead)
  const cmsRules = lead.relevantCMSRules || []
  const outlierClaimId = 'CLM-2022-091447'

  // Normalize dataGaps
  const dataGaps = (lead.dataGaps || []).map(g =>
    typeof g === 'string'
      ? { gap: g, whyItMatters: 'This information would materially change Quantum\'s assessment.', action: 'Consult with your team to locate this data source.' }
      : g
  )

  const RC_CONF = { HIGH:'rgba(238,242,255,0.65)', MODERATE:'var(--amber)', UNCERTAIN:'var(--red)' }

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior:'smooth' }) }, [messages, streamBuffer])

  useEffect(() => {
    if (initialized.current) return
    initialized.current = true
    if (sessionId) logLeadOpened(sessionId, lead.id).catch(() => {})
    const opening = lead.openingBrief +
      (lead.withinPatternOutlier ? `\n\nThere is something I want to flag before you ask: ${lead.withinPatternOutlier}` : '') +
      `\n\n${lead.openQuestion}`
    setMessages([{ role:'assistant', content:opening, ts:new Date() }])
  }, [])

  const sendMessage = async (text, docText) => {
    if (streaming || !text.trim()) return
    const newMessages = [...messages, { role:'user', content:text, ts:new Date() }]
    setMessages(newMessages)
    setInput('')
    setStreaming(true)
    setStreamBuffer('')
    try {
      let full = ''
      await chatWithQuantum({
        lead, claims: allClaims,
        messages: newMessages.slice(0, -1),
        userMessage: text,
        uploadedDocText: docText || null,
        onChunk: chunk => { full += chunk; setStreamBuffer(full) },
      })
      setMessages(prev => [...prev, { role:'assistant', content:full, ts:new Date() }])
      if (sessionId) logConversationTurn(sessionId, lead.id).catch(() => {})
    } catch (err) {
      setMessages(prev => [...prev, { role:'assistant', content:`Error: ${err.message}`, ts:new Date() }])
    } finally {
      setStreaming(false)
      setStreamBuffer('')
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  const handleDoc = async file => {
    if (!file) return
    setProcessingDoc(true)
    const reader = new FileReader()
    reader.onload = async e => {
      try {
        const raw = e.target.result
        const excerpt = await extractDocumentRelevance(raw, `${lead.title} — ${lead.openQuestion}`)
        setUploadedDocs(prev => [...prev, { name:file.name, excerpt }])
        setRefTab('Documents')
        if (sessionId) logDocumentUploaded(sessionId, lead.id, file.name).catch(() => {})
        setProcessingDoc(false)
        await sendMessage(`I've uploaded "${file.name}". Please review it and update your assessment.`, excerpt)
      } catch (err) {
        setProcessingDoc(false)
        setMessages(prev => [...prev, { role:'assistant', content:`Could not process document: ${err.message}`, ts:new Date() }])
      }
    }
    reader.readAsText(file)
  }

  const REF_TABS = ['Claims', 'Contract / Benefit', 'CMS Rules', `Documents${uploadedDocs.length>0?` (${uploadedDocs.length})`:''}` ]

  return (
    <div style={{ height:'100vh', display:'flex', flexDirection:'column', background:'#0B0F18' }}>

      {/* Nav */}
      <div style={{ height:52, background:'#0e1420', borderBottom:'1px solid rgba(255,255,255,0.07)', display:'flex', alignItems:'center', padding:'0 20px', gap:10, flexShrink:0, position:'relative' }}>
        <button className="btn" style={{ fontSize:10 }} onClick={onBack}>← Leads</button>
        <div style={{ height:20, width:1, background:'rgba(255,255,255,0.08)' }} />
        <span style={{ fontSize:9, fontWeight:700, color:dc, background:`${dc}14`, border:`1px solid ${dc}28`, padding:'2px 8px', borderRadius:4, fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>{lead.detectionClass}</span>
        <span style={{ fontSize:9, color:RC_CONF[lead.routingConfidence]||'rgba(238,242,255,0.65)', padding:'2px 8px', borderRadius:4, fontFamily:'var(--font-mono)', border:`1px solid ${RC_CONF[lead.routingConfidence]||'rgba(255,255,255,0.1)'}22` }}>
          → {lead.routingDestination}{lead.routingConfidence==='UNCERTAIN'?' ⚠':''}
        </span>
        <div style={{ flex:1, minWidth:0 }}>
          <span style={{ fontSize:12, fontWeight:700, color:'rgba(238,242,255,0.95)', marginLeft:4 }}>{lead.title}</span>
          <span style={{ fontSize:11, color:'rgba(238,242,255,0.65)', marginLeft:10 }}>{lead.financialExposure}</span>
        </div>
        <div className="q-dot" />
        <span style={{ fontSize:10, color:'var(--q)', fontFamily:'var(--font-mono)' }}>QUANTUM ACTIVE</span>

      </div>

      <div style={{ flex:1, display:'flex', overflow:'hidden' }}>

        {/* LEFT: Reference pane — slightly lighter */}
        <div style={{ width:420, flexShrink:0, borderRight:'1px solid rgba(255,255,255,0.07)', display:'flex', flexDirection:'column', background:'#0e1420' }}>

          {/* Tab bar */}
          <div style={{ padding:'8px 12px 0', borderBottom:'1px solid rgba(255,255,255,0.07)', flexShrink:0 }}>
            <div style={{ display:'flex', gap:2 }}>
              {REF_TABS.map(t => {
                const base = t.replace(/ \(\d+\)$/, '')
                const isActive = refTab === base
                return (
                  <button key={t} onClick={() => setRefTab(base)} style={{
                    padding:'6px 12px', borderRadius:'6px 6px 0 0', border:'none',
                    background: isActive ? '#131926' : 'transparent',
                    color: isActive ? 'rgba(238,242,255,0.9)' : 'rgba(238,242,255,0.70)',
                    fontFamily:'var(--font-body)', fontSize:11, fontWeight:isActive?600:400,
                    cursor:'pointer', transition:'all .12s',
                    borderBottom: isActive ? `2px solid ${dc}` : '2px solid transparent',
                  }}>{t}</button>
                )
              })}
            </div>
          </div>

          {/* Content */}
          <div style={{ flex:1, overflowY:'auto', padding:'14px' }}>

            {/* CLAIMS */}
            {refTab === 'Claims' && (
              <div>
                <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:10 }}>
                  {relevantClaims.length} CLAIMS IN SCOPE — click to expand
                </div>
                {relevantClaims.length === 0 && (
                  <div style={{ textAlign:'center', padding:'24px 16px', color:'rgba(238,242,255,0.65)', fontSize:11 }}>
                    No claims found. Try rerunning analysis with the demo dataset.
                  </div>
                )}
                {relevantClaims.map((c,i) => (
                  <ClaimCard key={getClaimId(c)||i} claim={c} lead={lead} isOutlier={getClaimId(c)===outlierClaimId} />
                ))}
              </div>
            )}

            {/* CONTRACT */}
            {refTab === 'Contract / Benefit' && (
              <div>
                {contractSections.length === 0 && <div style={{ fontSize:11, color:'rgba(238,242,255,0.65)', textAlign:'center', padding:'24px' }}>No contract sections identified.</div>}
                {contractSections.map((s,i) => (
                  <div key={i} style={{ marginBottom:18 }}>
                    <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:8 }}>{s.source}</div>
                    <div style={{ background:'rgba(0,0,0,0.35)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:8, padding:'14px 16px', fontFamily:'Georgia,serif', fontSize:11, lineHeight:1.9, color:'rgba(238,242,255,0.78)', whiteSpace:'pre-wrap', marginBottom:8 }}>
                      {s.excerpt.split('\n').map((line,li) => {
                        const hi = s.highlights?.some(h => line.includes(h))
                        return (
                          <div key={li} style={hi ? { background:'rgba(0,255,200,0.08)', borderLeft:'2px solid rgba(0,255,200,0.5)', paddingLeft:8, marginLeft:-8, color:'rgba(238,242,255,0.88)' } : {}}>
                            {line||'\u00A0'}
                          </div>
                        )
                      })}
                    </div>
                    <div style={{ background:s.isContested?'rgba(255,176,32,0.07)':'rgba(0,255,200,0.05)', border:`1px solid ${s.isContested?'rgba(255,176,32,0.25)':'rgba(0,255,200,0.15)'}`, borderRadius:6, padding:'10px 12px' }}>
                      <div style={{ fontSize:9, fontWeight:700, color:s.isContested?'var(--amber)':'var(--q)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:5 }}>
                        {s.isContested ? '⚠ QUANTUM — CONTESTED' : '⬡ QUANTUM ANNOTATION'}
                      </div>
                      <p style={{ fontSize:12, color:'rgba(238,242,255,0.75)', lineHeight:1.7, fontWeight:500 }}>{s.quantumAnnotation}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* CMS RULES */}
            {refTab === 'CMS Rules' && (
              <div>
                <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:10 }}>
                  CMS STANDARDS — CLICK TO EXPAND EACH RULE
                </div>
                {cmsRules.length === 0 && <div style={{ fontSize:11, color:'rgba(238,242,255,0.65)', textAlign:'center', padding:'24px' }}>No CMS rules identified for this lead.</div>}
                {cmsRules.map((rule, i) => <CMSRuleCard key={i} rule={rule} dc={dc} />)}
              </div>
            )}

            {/* DOCUMENTS */}
            {refTab === 'Documents' && (
              <div>
                <div style={{ fontSize:9, fontWeight:700, color:'rgba(238,242,255,0.65)', letterSpacing:'.08em', fontFamily:'var(--font-mono)', marginBottom:10 }}>UPLOADED REFERENCE DOCUMENTS</div>
                {uploadedDocs.length === 0 && (
                  <div style={{ background:'rgba(0,255,200,0.03)', border:'1px dashed rgba(0,255,200,0.2)', borderRadius:8, padding:'24px', textAlign:'center' }}>
                    <div style={{ fontSize:24, marginBottom:8, opacity:0.4 }}>📄</div>
                    <div style={{ fontSize:12, fontWeight:600, color:'rgba(238,242,255,0.68)', marginBottom:6 }}>No documents uploaded yet</div>
                    <p style={{ fontSize:11, color:'rgba(238,242,255,0.65)', lineHeight:1.6, maxWidth:280, margin:'0 auto 16px' }}>
                      Upload a contract rider, benefit amendment, or policy document. Quantum will read it and update its assessment.
                    </p>
                    {lead.routingConfidence === 'UNCERTAIN' && (
                      <div style={{ background:'rgba(255,176,32,0.07)', border:'1px solid rgba(255,176,32,0.25)', borderRadius:6, padding:'10px 12px', marginBottom:14, textAlign:'left' }}>
                        <div style={{ fontSize:9, fontWeight:700, color:'var(--amber)', letterSpacing:'.08em', marginBottom:4, fontFamily:'var(--font-mono)' }}>⚠ QUANTUM WAITING FOR</div>
                        <p style={{ fontSize:11, color:'rgba(238,242,255,0.7)', lineHeight:1.5 }}>
                          A Meridian Industrial benefit rider (Rider C) effective January 1, 2023. This would explain why post-2023 Meridian claims paid at $600 while the December 2022 claim paid at $42.
                        </p>
                      </div>
                    )}
                    <button className="btn-q" style={{ fontSize:11 }} onClick={() => docInputRef.current?.click()}>📄 Upload Document</button>
                  </div>
                )}
                {uploadedDocs.map((doc,i) => (
                  <div key={i} style={{ marginBottom:14 }}>
                    <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:8 }}>
                      <span style={{ fontSize:16 }}>📄</span>
                      <div>
                        <div style={{ fontSize:12, fontWeight:600, color:'var(--q)' }}>{doc.name}</div>
                        <div style={{ fontSize:10, color:'rgba(238,242,255,0.65)' }}>Incorporated into Quantum's context</div>
                      </div>
                    </div>
                    <div style={{ background:'rgba(0,0,0,0.35)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:8, padding:'14px 16px', fontFamily:'Georgia,serif', fontSize:11, lineHeight:1.8, color:'rgba(238,242,255,0.78)', whiteSpace:'pre-wrap', marginBottom:8 }}>{doc.excerpt}</div>
                    <div style={{ background:'rgba(0,255,200,0.05)', border:'1px solid rgba(0,255,200,0.15)', borderRadius:6, padding:'8px 10px' }}>
                      <div style={{ fontSize:9, fontWeight:700, color:'var(--q)', letterSpacing:'.08em', marginBottom:4, fontFamily:'var(--font-mono)' }}>⬡ QUANTUM — DOCUMENT PROCESSED</div>
                      <p style={{ fontSize:11, color:'rgba(238,242,255,0.65)', lineHeight:1.6 }}>Document incorporated. See conversation for updated assessment.</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Data gaps — collapsible, Claims tab only */}
          {refTab === 'Claims' && dataGaps.length > 0 && (
            <div style={{ borderTop:'1px solid rgba(255,255,255,0.06)', flexShrink:0, background:'#0B0F18' }}>
              <button
                onClick={() => setGapsOpen(o => !o)}
                style={{ width:'100%', display:'flex', alignItems:'center', justifyContent:'space-between', padding:'8px 14px', background:'none', border:'none', cursor:'pointer' }}
              >
                <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                  <span style={{ fontSize:10, color:'var(--amber)' }}>◎</span>
                  <span style={{ fontSize:9, fontWeight:700, color:'var(--amber)', letterSpacing:'.09em', fontFamily:'var(--font-mono)' }}>DATA GAPS ({dataGaps.length})</span>
                </div>
                <span style={{ fontSize:10, color:'rgba(238,242,255,0.42)', display:'inline-block', transform: gapsOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition:'transform .15s' }}>▼</span>
              </button>
              {gapsOpen && (
                <div style={{ padding:'0 14px 12px' }}>
                  {dataGaps.map((g, i) => (
                    <div key={i} style={{ marginBottom: i < dataGaps.length-1 ? 12 : 0 }}>
                      <div style={{ fontSize:11, fontWeight:700, color:'rgba(238,242,255,0.88)', marginBottom:3, lineHeight:1.35 }}>{g.gap}</div>
                      <div style={{ fontSize:10, color:'rgba(238,242,255,0.65)', lineHeight:1.55, marginBottom:3 }}>{g.whyItMatters}</div>
                      <div style={{ fontSize:10, fontWeight:600, color:'var(--q)' }}>→ {g.action}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Upload pinned to bottom */}
          <div style={{ padding:'10px 14px', borderTop:'1px solid rgba(255,255,255,0.06)', flexShrink:0, background:'#0e1420' }}>
            <button className="btn" style={{ width:'100%', justifyContent:'center', fontSize:11 }}
              onClick={() => docInputRef.current?.click()} disabled={processingDoc}>
              {processingDoc ? '⬡ Processing...' : '📄 Upload document — rider, amendment, policy'}
            </button>
            <input ref={docInputRef} type="file" accept=".txt,.csv,.md" style={{ display:'none' }}
              onChange={e => e.target.files[0] && handleDoc(e.target.files[0])} />
          </div>
        </div>

        {/* RIGHT: Quantum conversation */}
        <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden', background:'#0B0F18' }}>

          {/* Lead summary + data gaps */}
          <div style={{ padding:'12px 20px', borderBottom:'1px solid rgba(255,255,255,0.07)', flexShrink:0, background:'#0e1420' }}>
            <div style={{ display:'flex', gap:16, alignItems:'center' }}>
              <p style={{ flex:1, fontSize:12, color:'rgba(238,242,255,0.65)', lineHeight:1.55 }}>{lead.headline}</p>
              <div style={{ flexShrink:0, display:'flex', gap:10, alignItems:'center' }}>
{dataGaps.length > 0 && (
                  <span style={{ fontSize:10, color:'var(--amber)', fontFamily:'var(--font-mono)', fontWeight:600 }}>
                    ◎ {dataGaps.length} gap{dataGaps.length!==1?'s':''}
                  </span>
                )}
                <div style={{ fontSize:22, fontWeight:800, fontFamily:'var(--font-mono)', color:'var(--red)' }}>{lead.financialExposure}</div>
              </div>
            </div>
          </div>

          {/* Messages */}
          <div style={{ flex:1, overflowY:'auto', padding:'20px 22px' }}>
            {messages.map((msg, i) => (
              <div key={i} style={{ marginBottom:18, display:'flex', flexDirection:'column', alignItems:msg.role==='user'?'flex-end':'flex-start' }} className="fade-in">
                {msg.role==='assistant' && (
                  <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:6 }}>
                    <div style={{ width:22, height:22, borderRadius:5, background:'rgba(0,255,200,0.1)', border:'1px solid rgba(0,255,200,0.25)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <svg width="11" height="11" viewBox="0 0 48 48" fill="none"><rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/><rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/><rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/></svg>
                    </div>
                    <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', fontFamily:'var(--font-mono)', letterSpacing:'.06em' }}>QUANTUM</span>
                    <span style={{ fontSize:9, color:'rgba(238,242,255,0.65)' }}>{msg.ts?.toLocaleTimeString()}</span>
                  </div>
                )}
                <div style={{
                  maxWidth:'84%', padding:'13px 16px',
                  borderRadius:msg.role==='user'?'12px 4px 12px 12px':'4px 12px 12px 12px',
                  background:msg.role==='user'?'rgba(255,255,255,0.06)':'rgba(255,255,255,0.04)',
                  border:`1px solid ${msg.role==='user'?'rgba(255,255,255,0.1)':'rgba(255,255,255,0.07)'}`,
                  borderLeft:msg.role==='assistant'?'2px solid rgba(0,255,200,0.3)':undefined,
                }}>
                  <p style={{ fontSize:13, color:'rgba(238,242,255,0.92)', lineHeight:1.75, whiteSpace:'pre-wrap' }}>{msg.content}</p>
                </div>
              </div>
            ))}

            {streaming && streamBuffer && (
              <div style={{ marginBottom:18, display:'flex', flexDirection:'column', alignItems:'flex-start' }} className="fade-in">
                <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:6 }}>
                  <div style={{ width:22, height:22, borderRadius:5, background:'rgba(0,255,200,0.1)', border:'1px solid rgba(0,255,200,0.25)', display:'flex', alignItems:'center', justifyContent:'center', animation:'quantumPulse 1s infinite' }}>
                    <svg width="11" height="11" viewBox="0 0 48 48" fill="none"><rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/><rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/><rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/></svg>
                  </div>
                  <span style={{ fontSize:10, fontWeight:700, color:'var(--q)', fontFamily:'var(--font-mono)' }}>QUANTUM</span>
                </div>
                <div style={{ maxWidth:'84%', padding:'13px 16px', borderRadius:'4px 12px 12px 12px', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.07)', borderLeft:'2px solid rgba(0,255,200,0.3)' }}>
                  <p style={{ fontSize:13, color:'rgba(238,242,255,0.92)', lineHeight:1.75, whiteSpace:'pre-wrap' }}>
                    {streamBuffer}<span style={{ display:'inline-block', width:6, height:13, background:'var(--q)', marginLeft:2, animation:'pulse 1s infinite', verticalAlign:'middle' }}/>
                  </p>
                </div>
              </div>
            )}

            {streaming && !streamBuffer && (
              <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:16 }}>
                <div style={{ width:22, height:22, borderRadius:5, background:'rgba(0,255,200,0.1)', border:'1px solid rgba(0,255,200,0.25)', display:'flex', alignItems:'center', justifyContent:'center', animation:'quantumPulse 1s infinite' }}>
                  <svg width="11" height="11" viewBox="0 0 48 48" fill="none"><rect x="4" y="28" width="9" height="16" rx="2" fill="#00FFC8"/><rect x="19.5" y="16" width="9" height="28" rx="2" fill="#00FFC8"/><rect x="35" y="4" width="9" height="40" rx="2" fill="#00FFC8"/></svg>
                </div>
                <span style={{ fontSize:10, color:'rgba(238,242,255,0.65)', fontFamily:'var(--font-mono)' }}>Quantum is reasoning...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Suggested questions */}
          {messages.length<=1 && !streaming && (
            <div style={{ padding:'0 22px 10px', display:'flex', gap:6, flexWrap:'wrap' }}>
              {['What would change your confidence?','Walk me through the pattern','What is the first action?','How confident on routing?'].map((q,i)=>(
                <button key={i} className="btn" style={{ fontSize:10 }} onClick={()=>sendMessage(q)}>{q}</button>
              ))}
            </div>
          )}

          {/* Input */}
          <div style={{ padding:'10px 22px 14px', borderTop:'1px solid rgba(255,255,255,0.07)', background:'#0e1420', flexShrink:0 }}>
            <div style={{ display:'flex', gap:8 }}>
              <input ref={inputRef} value={input} onChange={e=>setInput(e.target.value)}
                onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&input.trim()){e.preventDefault();sendMessage(input.trim())}}}
                placeholder="Ask Quantum about this lead..."
                disabled={streaming}
                style={{ flex:1, background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:8, padding:'10px 14px', color:'rgba(238,242,255,0.9)', fontFamily:'var(--font-body)', fontSize:12, outline:'none', transition:'border-color .15s' }}
                onFocus={e=>e.target.style.borderColor='rgba(0,255,200,0.4)'}
                onBlur={e=>e.target.style.borderColor='rgba(255,255,255,0.1)'}
              />
              <button className="btn-q" style={{ padding:'10px 16px' }} onClick={()=>sendMessage(input.trim())} disabled={streaming||!input.trim()}>→</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
