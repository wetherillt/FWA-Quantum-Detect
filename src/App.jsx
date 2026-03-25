import { useState, useEffect } from 'react'
import UploadView from './views/UploadView'
import ReasoningView from './views/ReasoningView'
import LeadSurfaceView from './views/LeadSurfaceView'
import InvestigationView from './views/InvestigationView'
import ExecView from './views/ExecView'
import AdminView from './views/AdminView'
import { generateSessionId, logSessionStart, ensureDemoSessions } from './utils/sessionLogger'

export default function App() {
  const [screen, setScreen] = useState('upload')
  const [claims, setClaims] = useState([])
  const [leads, setLeads] = useState([])
  const [activeLead, setActiveLead] = useState(null)
  const [sessionId] = useState(() => generateSessionId())

  const go = (s) => setScreen(s)

  // Seed demo sessions on first load — separate from live sessions
  useEffect(() => { ensureDemoSessions().catch(() => {}) }, [])

  useEffect(() => {
    if (leads.length > 0 && claims.length > 0) {
      logSessionStart(sessionId, claims.length, leads).catch(() => {})
    }
  }, [leads])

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
        onBack={() => go('leads')}
      />
    )

  if (screen === 'exec')
    return <ExecView leads={leads} onBack={() => go('leads')} />

  if (screen === 'admin')
    return <AdminView onBack={() => go('leads')} />

  return null
}
