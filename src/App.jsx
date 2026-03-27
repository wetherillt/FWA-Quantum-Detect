import { useState, useEffect, useRef } from 'react'
import UploadView from './views/UploadView'
import ReasoningView from './views/ReasoningView'
import LeadSurfaceView from './views/LeadSurfaceView'
import InvestigationView from './views/InvestigationView'
import ExecView from './views/ExecView'
import AdminView from './views/AdminView'
import { generateSessionId, logSessionStart, ensureDemoSessions, getSessionById, getSpecialistOutputs, logAssessorOutput } from './utils/sessionLogger'
import { runAssessor } from './utils/auditor/assessorRunner'

export default function App() {
  const [screen, setScreen] = useState('upload')
  const [claims, setClaims] = useState([])
  const [leads, setLeads] = useState([])
  const [activeLead, setActiveLead] = useState(null)
  const [sessionId] = useState(() => generateSessionId())
  const assessorRan = useRef(false)
  const assessorTimer = useRef(null)

  const go = (s) => setScreen(s)

  // Seed demo sessions on first load — separate from live sessions
  useEffect(() => { ensureDemoSessions().catch(() => {}) }, [])

  useEffect(() => {
    if (leads.length > 0 && claims.length > 0) {
      logSessionStart(sessionId, claims.length, leads).catch(() => {})

      // Set 5-second timer to run assessor if user doesn't investigate any leads
      assessorTimer.current = setTimeout(() => {
        runAssessorIfNeeded()
      }, 5000)
    }
  }, [leads])

  // Run assessor once per session
  const runAssessorIfNeeded = async () => {
    if (assessorRan.current) return
    assessorRan.current = true

    try {
      const session = await getSessionById(sessionId)
      const specialistOutputs = await getSpecialistOutputs(sessionId)
      if (session && !session.isDemo && specialistOutputs) {
        const findings = await runAssessor(session, specialistOutputs)
        if (findings) {
          await logAssessorOutput(sessionId, findings)
        }
      }
    } catch (err) {
      console.error('Assessor error:', err)
    }
  }

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (assessorTimer.current) clearTimeout(assessorTimer.current)
    }
  }, [])

  if (screen === 'upload')
    return <UploadView onStart={(c) => { setClaims(c); go('reasoning') }} />

  if (screen === 'reasoning')
    return <ReasoningView claims={claims} sessionId={sessionId} onLeadsReady={(l) => { setLeads(l); go('leads') }} />

  if (screen === 'leads')
    return (
      <LeadSurfaceView
        leads={leads}
        claims={claims}
        onInvestigate={(lead) => { setActiveLead(lead); go('investigation') }}
        onExec={() => go('exec')}
        onAdmin={() => go('admin')}
      />
    )

  if (screen === 'investigation')
    return (
      <InvestigationView
        lead={activeLead}
        claims={claims}
        sessionId={sessionId}
        onBack={() => {
          // Clear 5-second timer if it's still pending
          if (assessorTimer.current) {
            clearTimeout(assessorTimer.current)
            assessorTimer.current = null
          }
          // Run assessor before navigating back
          runAssessorIfNeeded()
          go('leads')
        }}
      />
    )

  if (screen === 'exec')
    return <ExecView leads={leads} onBack={() => go('leads')} />

  if (screen === 'admin')
    return <AdminView onBack={() => go('leads')} />

  return null
}
