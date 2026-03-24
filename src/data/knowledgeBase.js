// Knowledge base staged by relevance to each pipeline call
// Call 1 (claim level): CMS_BENCHMARKS only
// Call 2 (provider): CMS_BENCHMARKS + CONTRACT_REIMBURSEMENT
// Call 3 (network/member): UM_POLICIES
// Call 4 (synthesis): everything

export const PEER_BENCHMARKS = `
PEER BENCHMARK REFERENCE TABLE — HARRIS COUNTY MSA, 2024-2025
All benchmarks represent the 50th percentile of claims volume for the stated specialty and geography.
Deviations >2 standard deviations above peer median are flagged as anomalous.

ORTHOPEDIC SURGERY — SPINAL:
- CPT 22612 (lumbar fusion): peer median billed $2,840 | implant billing rate: 34% of procedures | peer median implant cost: $980/procedure
- Revenue code 0278 (implant supplies) concentration >60% for single provider: anomalous | 100% concentration: outside known legitimate patterns
- Average implant cost $3,200 with 94% implant billing rate: 3.3x peer median cost AND 2.8x peer billing rate simultaneously — three-signal interference pattern
- CPT 22630 (posterior interbody): peer median billed $2,620 | implant rate 28% | Modifier 59 rate: 8%
- Modifier 59 on spinal fusion: peer rate 8% | rate >50% anomalous | rate 100% incompatible with legitimate practice

ORTHOPEDIC SURGERY — ARTHROSCOPIC:
- CPT 29881 (knee arthroscopy w/meniscectomy): peer median billed $3,200 | Modifier 22 rate: 4% Commercial-FI | Modifier 22 rate: 3% Medicare Advantage
- CPT 29882 (knee arthroscopy w/meniscus repair): peer median billed $3,800 | Modifier 22 rate: 4% Commercial-FI | Modifier 22 rate: 4% Medicare Advantage
- Expected Modifier 22 Commercial-FI vs MA variance: <2 percentage points. Variance >15 points is anomalous and suggests payer-selective billing optimization.

EMERGENCY MEDICINE — FACILITY:
- CPT 99284 (ED Level 4): all-inclusive facility rate per contract | CMP (CPT 80053) national average $18.42 | facility outpatient range $28-$58
- CPT 80053 billed at $600 = 32.6x Medicare allowable — outside any known fee schedule

PAIN MANAGEMENT — E/M:
- CPT 99213 (Level 3): expected 38% of E/M visits for pain management specialty, Harris County
- CPT 99214 (Level 4): expected 44% of E/M visits
- CPT 99215 (Level 5): expected 11% of E/M visits
- Combined Level 4+5 rate: peer median 55% | rate >85% is anomalous | rate >95% is outside any known legitimate distribution
- Same-day high-dose opioid + Level 5 E/M: peer rate 3% | rate >40% suggests upcoding to justify controlled substance prescribing

INTERNAL MEDICINE — MA:
- HCC code additions in Q4 (Oct-Dec): 22% of annual HCC additions occur in Q4 in legitimate practice
- Q4 HCC additions with no prior documentation AND no subsequent treatment: <0.5% in legitimate practice
- Multiple new HCC additions (3+) in a single December visit, same provider, same patient cohort: flagged for RADV audit

IMPLANT VENDORS:
- InnovaSpine PS-7: NOT on Regional Health Plan approved vendor list per UM Vendor Notice 2024-04
- Single-vendor EIU concentration (100% of EIU claims using one vendor): outside any known legitimate practice pattern
`

export const CMS_BENCHMARKS = `
CMS FEE SCHEDULE REFERENCE — QUANTUM KNOWLEDGE BASE

LABORATORY:
CPT 80053 Comprehensive Metabolic Panel: Medicare allowable $18.42 | Commercial range $18-$58 | $600 = 32.6x Medicare allowable
CPT 85025 CBC with differential: Medicare allowable $9.84 | Commercial range $9-$32
CPT 80048 Basic Metabolic Panel: Medicare allowable $14.88 | Commercial range $14-$46

SPINAL SURGERY:
CPT 22612 Lumbar fusion posterior + instrumentation: Medicare allowable $2,447 | Commercial typical $2,200-$3,800 | Contract rate 180% MFS = $4,405
CPT 22630 Lumbar fusion posterior interbody: Medicare allowable $2,318 | Commercial typical $2,100-$3,600
CPT 22633 Combined PLIF: Medicare allowable $3,241 | Commercial typical $2,900-$4,800
EIU implants: reimbursed at invoice cost + 18% per contract | Industry average PS-7 equivalent invoice $1,800-$2,400

ARTHROSCOPIC SURGERY:
CPT 29881 Knee arthroscopy w/meniscectomy: Medicare allowable $891 | Commercial typical $2,800-$3,800
CPT 29882 Knee arthroscopy w/meniscus repair: Medicare allowable $1,203 | Commercial typical $3,200-$4,200
Modifier 22 (Increased Complexity): adds 20-30% to base reimbursement | requires operative documentation of unusual complexity

EMERGENCY MEDICINE:
CPT 99284 ED Level 4: Medicare facility $384 | Commercial facility $1,200-$2,400 all-inclusive

PAIN MANAGEMENT E/M:
CPT 99213 Level 3: Medicare allowable $93 | Commercial typical $110-$145
CPT 99214 Level 4: Medicare allowable $134 | Commercial typical $160-$210
CPT 99215 Level 5: Medicare allowable $192 | Commercial typical $225-$295

MA RISK ADJUSTMENT:
HCC085 CHF: RAF weight 0.368 | Annual capitation impact ~$1,840/member
HCC111 COPD: RAF weight 0.335 | Annual capitation impact ~$1,675/member
HCC096 AFib: RAF weight 0.271 | Annual capitation impact ~$1,355/member
HCC136 CKD Stage 3-5: RAF weight 0.289 | Annual capitation impact ~$1,445/member
`

export const CONTRACT_REIMBURSEMENT = `
CONTRACT REIMBURSEMENT SECTIONS — RELEVANT CLAUSES ONLY

ADVANCED INTERVENTIONAL SPINE — CTR-2021-SPINE-0041:
§4.2 EIU Reimbursement: invoice cost + 18% markup. Provider MUST submit vendor invoice with each EIU claim.
§4.3 EIU Eligibility: (a) FDA-approved for indication, (b) vendor invoice attached, (c) implant cost >$1,200/unit.
§4.4 Modifier 59: requires documentation of separate operative sessions — not a blanket billing modifier.
§7.2 EIU claims without invoices: DENIED, reprocessed at standard implant allowance $840/procedure.
Peer benchmark: EIU implant usage rate 11% for CPT 22612, Harris County peer cohort 2024.

BAYOU REGIONAL MEDICAL CENTER — CTR-2019-HOSP-0041:
§3.1 ED Level 4 (99284): $1,840 all-inclusive facility rate.
§3.2 Ancillary services: INCLUDED in ED rate unless carved out in §3.3.
§3.3 Carve-outs: MRI/CT with contrast, cardiac enzyme panels (CPT 82550/82553/82554) ONLY.
§3.4 Standard labs: CPT 80053, 85025, 80048, 81003 INCLUDED in ED rate — SHALL NOT be billed separately.
Note: Amendment V (APC cap) referenced in IT Ticket CONFIG-2023-8841 — NOT YET EXECUTED.

LONE STAR SURGICAL ASSOCIATES — CTR-2022-SURG-0088:
§5.1 Modifier 22 (Increased Complexity): reimbursed at base rate + 25% when operative report documents unusual complexity.
§5.2 Modifier 22 audit rights: Plan may request operative reports for any Modifier 22 claim. Rate >20% of procedures triggers automatic audit.
§7.3 Payer-differential billing: Provider agrees not to apply modifiers selectively based on payer type. Evidence of payer-correlated modifier application constitutes a material contract breach.

MERIDIAN INDUSTRIAL ASO — ASO-2020-MERIDIAN-001:
§1.3 Standard benefits apply EXCEPT AS MODIFIED BY ATTACHED RIDERS.
Rider C (Supplemental Lab Benefit): NOT PRESENT — must be uploaded if available.
`

export const CONTRACTS = CONTRACT_REIMBURSEMENT

export const UM_POLICIES = `
UTILIZATION MANAGEMENT CRITERIA

SPINAL FUSION (CPT 22612/22630):
Medical necessity: imaging confirms instability, 6+ weeks conservative therapy failed, functional impairment documented.
EIU implants: require PA. InnovaSpine PS-7 NOT on approved vendor list per UM Vendor Notice 2024-04.
Modifier 59 universal application: not clinically supportable — triggers operative report audit.

CONCURRENT SPINAL PROCEDURES:
Members receiving spinal fusion + concurrent interventional pain (CPT 64483/64484) from separate providers for same injury episode require care coordination review.
Concurrent lumbar + cervical treatment for single injury: clinically unusual — requires separate pathology documentation.

E/M UPCODING — PAIN MANAGEMENT:
Level 4/5 combined rate >85% for pain management specialty: triggers 50-claim documentation review.
Same-day Level 5 E/M + Schedule II opioid prescription: requires MDM complexity documentation.
Copy-paste templating rate >40%: triggers clinical reviewer assignment.

ARTHROSCOPIC MODIFIER 22:
Modifier 22 on CPT 29881/29882 requires operative report documenting unexpected complexity — adhesions, unusual anatomy, extended surgical time with specific notation.
Payer-correlated Modifier 22 rates (commercial vs MA variance >15 points): triggers contract compliance review under §7.3.

MA RISK ADJUSTMENT:
HCC diagnoses must show: (a) active condition documented, (b) clinical documentation in visit note, (c) ongoing treatment or management plan.
Q4 HCC additions without prior history + no subsequent treatment: RADV audit trigger.
Multiple new HCC codes (3+) in single December encounter: automatic audit referral.
`

export const BENEFITS_COMMERCIAL = `
COMMERCIAL BENEFIT SUMMARY — GROUP PLAN 2025:
Deductible: $1,500 individual | OOP max: $6,000
Spinal fusion: 80% after deductible, PA required, 6-week conservative therapy documentation required.
EIU implants: covered if FDA-approved and on approved vendor list. Separate PA required.
ED services: 80% after deductible. Standard labs included in facility rate per contract.
Concurrent specialist treatment: care coordination documentation required for same-injury, multi-provider treatment.
`

export const ASO_AGREEMENT = `
MERIDIAN INDUSTRIAL GROUP ASO — ASO-2020-MERIDIAN-001:
Self-funded ERISA plan, ~2,400 members.
Standard benefits per Regional Health Plan Commercial Benefit Summary EXCEPT AS MODIFIED BY ATTACHED RIDERS.
Riders in effect: Rider A (Mental Health), Rider B (Occupational Health — Memorial Hermann).
Rider C (Supplemental Laboratory Benefit): NOT PRESENT IN THIS DOCUMENT.
Stop-loss: $150,000 specific, 125% aggregate.
`

// Rider C — intentionally separate, must be uploaded by investigator
export const RIDER_C_TEXT = `MERIDIAN INDUSTRIAL GROUP — RIDER C — SUPPLEMENTAL LABORATORY BENEFIT
Effective: January 1, 2023
Agreement: ASO-2020-MERIDIAN-001

1.1 Laboratory services at Bayou Regional Medical Center (PRV-HOSP-0041) for covered Meridian members shall be adjudicated at facility standard charge master rate, subject to:
(a) CPT 80053 Comprehensive Metabolic Panel: maximum allowable $650/test
(b) CPT 85025 CBC with Differential: maximum allowable $480/test
(c) CPT 80048 Basic Metabolic Panel: maximum allowable $520/test

1.2 Applies to ED encounters (Revenue Codes 0450-0459) and urgent care (Revenue Code 0516) only.
1.3 Effective January 1, 2023. NOT retroactive. Pre-2023 claims adjudicated at standard fee schedule.
1.4 Rationale: Bayou Regional serves as primary ED for multiple Meridian plant locations in Harris County.
1.5 Adjudication code: ASO-LAB-RIDER-C (not ADJ-PAY-FULL or ADJ-PAY-CONTRACT).

Executed: November 14, 2022
Meridian Industrial Group VP Benefits / Regional Health Plan VP Network Contracts`
