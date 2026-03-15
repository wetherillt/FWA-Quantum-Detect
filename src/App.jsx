import { useState } from 'react'
import UploadView from './views/UploadView'
import ReasoningView from './views/ReasoningView'
import LeadSurfaceView from './views/LeadSurfaceView'
import InvestigationView from './views/InvestigationView'
import ExecView from './views/ExecView'

// App state machine: upload → reasoning → leads → investigation | exec
export default function App() {
  const [screen, setScreen] = useState('upload') // upload | reasoning | leads | investigation | exec
  const [claims, setClaims] = useState([])
  const [leads, setLeads] = useState([])
  const [activeLead, setActiveLead] = useState(null)

  const go = (s) => setScreen(s)

  if (screen === 'upload')
    return <UploadView onStart={(c) => { setClaims(c); go('reasoning') }} />

  if (screen === 'reasoning')
    return <ReasoningView
      claims={claims}
      onLeadsReady={(l) => { setLeads(l); go('leads') }}
    />

  if (screen === 'leads')
    return <LeadSurfaceView
      leads={leads}
      onInvestigate={(lead) => { setActiveLead(lead); go('investigation') }}
      onExec={() => go('exec')}
    />

  if (screen === 'investigation')
    return <InvestigationView
      lead={activeLead}
      claims={claims}
      onBack={() => go('leads')}
    />

  if (screen === 'exec')
    return <ExecView
      leads={leads}
      onBack={() => go('leads')}
    />

  return null
}
