import {
  CMS_BENCHMARKS,
  PEER_BENCHMARKS,
  CONTRACT_REIMBURSEMENT,
  ASO_AGREEMENT,
  BENEFITS_COMMERCIAL,
  UM_POLICIES
} from '../data/knowledgeBase'

// Maps each specialist to their relevant knowledge base sections

export function getCoderKB() {
  return `${CMS_BENCHMARKS}\n\n${PEER_BENCHMARKS}`
}

export function getPharmacistKB() {
  // Extract only drug-related sections from CMS_BENCHMARKS
  const lines = CMS_BENCHMARKS.split('\n')
  const drugSectionStart = lines.findIndex(l => l.includes('DRUG') || l.includes('J-CODE'))
  if (drugSectionStart === -1) return CMS_BENCHMARKS // fallback to full if no drug section
  return lines.slice(0, 10).join('\n') + '\n\n' + lines.slice(drugSectionStart).join('\n')
}

export function getActuaryKB() {
  return PEER_BENCHMARKS
}

export function getContractKB() {
  return `${CONTRACT_REIMBURSEMENT}\n\n${ASO_AGREEMENT}\n\n${BENEFITS_COMMERCIAL}`
}

export function getRiskAuditorKB() {
  // Extract MA/HCC sections from UM_POLICIES
  const lines = UM_POLICIES.split('\n')
  const maSectionStart = lines.findIndex(l => l.includes('MA RISK') || l.includes('HCC'))
  if (maSectionStart === -1) return UM_POLICIES
  return lines.slice(maSectionStart).join('\n')
}

export function getNetworkKB() {
  return `${PEER_BENCHMARKS}\n\n${CONTRACT_REIMBURSEMENT}`
}

export function getMemberKB() {
  return `${UM_POLICIES}\n\n${BENEFITS_COMMERCIAL}`
}

// Full KB for synthesis calls
export function getFullKB() {
  return {
    CMS_BENCHMARKS,
    PEER_BENCHMARKS,
    CONTRACT_REIMBURSEMENT,
    ASO_AGREEMENT,
    BENEFITS_COMMERCIAL,
    UM_POLICIES
  }
}
