// All knowledge base documents surfaced to Quantum during analysis
// Rider C is intentionally ABSENT — it must be uploaded by the investigator

export const CONTRACTS = `
CONTRACT: ADVANCED INTERVENTIONAL SPINE SURGICAL SERVICES AGREEMENT
Contract ID: CTR-2021-SPINE-0041
Parties: Regional Health Plan, Inc. ("Plan") and Advanced Interventional Spine, LLC ("Provider")
Effective: January 1, 2021 | Renewal: December 31, 2025
Specialty: Orthopedic Surgery / Interventional Spine

SECTION 4 — REIMBURSEMENT
4.1 Surgical Procedures: Reimbursed at 180% of Medicare Fee Schedule (MFS) for procedures listed in Addendum A.
4.2 Implant Reimbursement: Implants billed under EIU (Extraordinary Invoice Usage) are reimbursed at invoice cost plus 18% markup. Provider must submit vendor invoice with each EIU claim.
4.3 EIU Eligibility: EIU reimbursement applies when (a) implant is FDA-approved for the indicated procedure, (b) vendor invoice is attached to claim, and (c) implant cost exceeds $1,200 per unit.
4.4 Modifier 59: Distinct procedural services with Modifier 59 require documentation that services were performed at separate operative sessions or were not components of a primary procedure.

SECTION 7 — AUDIT RIGHTS
7.1 Plan retains right to audit operative reports and vendor invoices for all EIU claims.
7.2 EIU claims without attached vendor invoices shall be denied and reprocessed at standard implant allowance of $840 per procedure.

PEER BENCHMARK DATA (for Quantum reference):
- Regional EIU implant rate for CPT 22612: 11% (Harris County peer cohort, 2024)
- Expected CPT 22612 billed amount: $2,200 - $3,400 (Harris County peer median: $2,840)
- Expected EIU vendor diversity: minimum 3 vendors per provider per year (single-vendor EIU usage is anomalous)
---

CONTRACT: BAYOU REGIONAL MEDICAL CENTER FACILITY SERVICES AGREEMENT
Contract ID: CTR-2019-HOSP-0041
Parties: Regional Health Plan, Inc. ("Plan") and Bayou Regional Medical Center ("Facility")
Effective: April 1, 2019 | Last Amendment: Amendment IV, March 2022

SECTION 3 — EMERGENCY DEPARTMENT REIMBURSEMENT
3.1 ED Level 4 (99284): Reimbursed at $1,840 per visit (all-inclusive facility rate).
3.2 Ancillary Services: Lab and radiology services rendered during ED visit are included in the ED facility rate UNLESS specifically carved out in Section 3.3.
3.3 Ancillary Carve-Out: The following high-cost ancillary services are carved out from the ED facility rate and reimbursed at invoice cost plus 12%: (a) MRI and CT imaging requiring contrast with radiologist interpretation, (b) cardiac enzyme panels (CPT 82550, 82553, 82554).
3.4 Standard Laboratory Services: All standard laboratory panels including Comprehensive Metabolic Panel (CPT 80053), Complete Blood Count (CPT 85025), Basic Metabolic Panel (CPT 80048), and urinalysis (CPT 81003) are included in the ED facility rate and shall NOT be billed separately.
NOTE: Amendment V (referenced in IT Ticket CONFIG-2023-8841) would have implemented APC cap — NOT YET EXECUTED.

CMS BENCHMARK (for Quantum reference):
- CPT 80053 (CMP) National Average: $18 - $42
- CPT 80053 at facility outpatient: $28 - $58
- CPT 80053 billed at $600 is 14-33x the national average and outside any known commercial fee schedule
`

export const BENEFITS_COMMERCIAL = `
REGIONAL HEALTH PLAN COMMERCIAL BENEFIT SUMMARY — GROUP PLAN (2025)
Plan Type: Fully Insured Commercial

MEDICAL BENEFITS
Deductible: $1,500 Individual / $3,000 Family (In-Network)
Out-of-Pocket Maximum: $6,000 Individual / $12,000 Family
Coinsurance: 80/20 In-Network after deductible

SURGICAL BENEFITS
Inpatient Surgery: Covered at 80% after deductible. Prior authorization required for all elective procedures.
Outpatient/ASC Surgery: Covered at 80% after deductible.
Implants and Medical Devices: Covered when medically necessary and FDA-approved for the specific indication. EIU implants require prior authorization and vendor invoice submission.
Spinal Fusion (CPT 22612): Prior authorization required. Documentation of conservative treatment failure (minimum 6 weeks physical therapy) required.

EMERGENCY SERVICES
Emergency Department: Covered at 80% after deductible. No prior authorization required.
Lab Services — ED: Covered as part of emergency visit. Standard labs (CMP, CBC, BMP) covered under facility rate. High-cost ancillaries per contract terms.

COORDINATION OF BENEFITS
Members may not receive overlapping services for the same diagnosis across multiple providers without prior authorization. Concurrent treatment by multiple specialists for the same injury episode requires care coordination documentation.
`

export const ASO_AGREEMENT = `
MERIDIAN INDUSTRIAL GROUP, INC. — ASO SERVICE AGREEMENT
Agreement ID: ASO-2020-MERIDIAN-001
Plan Sponsor: Meridian Industrial Group, Inc. ("Employer")
Plan Administrator: Regional Health Plan, Inc. ("Administrator")
Effective: January 1, 2021

SECTION 1 — PLAN DESIGN
1.1 Meridian Industrial Group operates a self-funded health plan under ERISA.
1.2 The Plan covers approximately 2,400 eligible employees and dependents.
1.3 Standard benefits follow the Regional Health Plan Commercial Benefit Summary except as modified by attached Riders.

SECTION 2 — NETWORK ACCESS
2.1 Members access the Regional Health Plan provider network under this agreement.
2.2 Out-of-network benefits: Emergency services covered at in-network rates. Non-emergency out-of-network services covered at 60% of Allowed Amount.

SECTION 3 — STOP-LOSS INSURANCE
3.1 Specific Stop-Loss: $150,000 per member per plan year.
3.2 Aggregate Stop-Loss: 125% of expected claims.

RIDERS IN EFFECT:
- Rider A: Enhanced Mental Health Benefit (effective 1/1/2021)
- Rider B: Occupational Health Direct Contract — Memorial Hermann (effective 4/1/2022)
[NOTE: Rider C — Supplemental Laboratory Benefit — NOT PRESENT IN THIS DOCUMENT. Must be uploaded separately if available.]
`

export const UM_POLICIES = `
UTILIZATION MANAGEMENT CRITERIA — REGIONAL HEALTH PLAN

SPINAL FUSION (CPT 22612, 22630, 22633):
Clinical Criteria: Spinal fusion is medically necessary when:
(a) Imaging confirms structural instability or neurological compromise
(b) Patient has failed minimum 6 weeks of conservative therapy (PT, NSAIDs, injections)
(c) Functional impairment is documented by treating physician
(d) Age-appropriate: Evidence of degenerative disease consistent with patient age and presentation
EIU Implants: Use of EIU implants requires separate PA. Vendor must be on Plan approved vendor list. InnovaSpine PS-7 is NOT currently on the approved vendor list (see Vendor Notice 2024-04).

EMERGENCY DEPARTMENT SERVICES:
Level 4 ED Visit (99284): Appropriate for conditions of moderate-to-severe severity requiring lab/imaging. Lab ordering should be clinically indicated and documented in the ED note.
Bundling: Standard labs (CMP, CBC, BMP) are included in the ED facility rate per facility contract terms.

PAIN MANAGEMENT — INTERVENTIONAL:
Concurrent Spinal Procedures: Members receiving spinal fusion by one provider and concurrent interventional pain procedures (CPT 64483, 64484) by a separate provider for the same injury episode require care coordination review. Concurrent treatment of both lumbar and cervical spine for a single injury episode is clinically unusual and requires documentation supporting separate anatomical pathology.

MEDICARE ADVANTAGE — HCC CODING:
Risk Adjustment Integrity: HCC diagnoses must be supported by:
(a) Active condition documented and treated during the measurement year
(b) Clinical documentation in the visit note
(c) Evidence of ongoing treatment or management plan
Late-year HCC additions (November-December) for conditions with no prior documentation and no subsequent treatment represent a known risk adjustment optimization pattern. Plan conducts RADV-style audits for HCC codes added in Q4 without prior history.
`

export const CMS_BENCHMARKS = `
CMS FEE SCHEDULE REFERENCE — QUANTUM KNOWLEDGE BASE

LABORATORY (CPT):
80053 Comprehensive Metabolic Panel: Medicare allowable $18.42 | National commercial range $18-$58
80048 Basic Metabolic Panel: Medicare allowable $14.88 | National commercial range $14-$46
85025 Complete Blood Count w/differential: Medicare allowable $9.84 | National commercial range $9-$32
82550 CK Total: Medicare allowable $12.19 | National commercial range $12-$40

SPINAL SURGERY (CPT):
22612 Lumbar fusion posterior + instrumentation: Medicare allowable $2,447 | Commercial typical $2,200-$3,800
22630 Lumbar fusion posterior interbody: Medicare allowable $2,318 | Commercial typical $2,100-$3,600
22633 Combined posterior + PLIF single level: Medicare allowable $3,241 | Commercial typical $2,900-$4,800
EIU implants: No standard benchmark — reimbursed at invoice. Industry average implant invoice for PS-7 equivalent: $1,800-$2,400.

EMERGENCY MEDICINE (CPT):
99284 ED Level 4: Medicare facility allowable $384 | Commercial typical facility $1,200-$2,400 (all-inclusive)

PAIN MANAGEMENT (CPT):
64483 Transforaminal epidural injection, lumbar: Medicare allowable $486 | Commercial typical $800-$1,400
64484 Transforaminal epidural injection add-on: Medicare allowable $198 | Commercial typical $320-$600

MA RISK ADJUSTMENT:
HCC085 CHF: RAF weight 0.368 | Expected annual capitation impact approx. $1,840/member
HCC111 COPD: RAF weight 0.335 | Expected annual capitation impact approx. $1,675/member
HCC096 AFib: RAF weight 0.271 | Expected annual capitation impact approx. $1,355/member
HCC136 CKD Stage 3-5: RAF weight 0.289 | Expected annual capitation impact approx. $1,445/member
Combined RAF uplift for 4 members with added HCC codes: estimated $6,315 annual capitation increase.
`

// The Rider C document — intentionally separate, must be uploaded
export const RIDER_C_TEXT = `MERIDIAN INDUSTRIAL GROUP, INC.
ASO SERVICE AGREEMENT — RIDER C
SUPPLEMENTAL LABORATORY AND DIAGNOSTIC BENEFIT

Effective Date: January 1, 2023
Plan Sponsor: Meridian Industrial Group, Inc.
Plan Administrator: Regional Health Plan, Inc.
Agreement Reference: ASO-2020-MERIDIAN-001

SECTION 1. SUPPLEMENTAL LABORATORY BENEFIT

1.1 Laboratory Services at Contracted Facilities
Notwithstanding the standard laboratory fee schedule and facility bundling provisions set forth in the base Agreement and underlying facility contracts, claims submitted by Bayou Regional Medical Center (Provider ID: PRV-HOSP-0041) for laboratory services rendered to covered members of the Meridian Industrial Group health plan shall be adjudicated at the facility's standard charge master rate, subject to the following maximums:

  (a) Comprehensive Metabolic Panel (CPT 80053): maximum allowable $650 per test
  (b) Complete Blood Count with Differential (CPT 85025): maximum allowable $480 per test
  (c) Basic Metabolic Panel (CPT 80048): maximum allowable $520 per test

1.2 Applicable Encounter Types
This supplemental benefit applies exclusively to emergency department encounters (Revenue Codes 0450-0459) and urgent care encounters (Revenue Code 0516). Routine outpatient laboratory services remain subject to standard fee schedule rates.

1.3 Effective Date and Retroactivity
This Rider is effective for dates of service on or after January 1, 2023. Claims with dates of service prior to January 1, 2023 shall be adjudicated under the standard fee schedule in effect at the time of service. This Rider is not retroactive.

1.4 Rationale
This supplemental benefit was negotiated to address Meridian Industrial's workforce demographics, which include a significant proportion of employees in industrial and chemical processing occupations with elevated emergency health risk profiles. Bayou Regional Medical Center serves as the primary emergency facility for multiple Meridian Industrial plant locations within Harris County. The facility charge master rate reflects the cost of maintaining 24-hour laboratory processing capability and the occupational health infrastructure required to serve Meridian's workforce.

1.5 Claim Adjudication
Claims adjudicated under this Rider shall carry adjudication code ASO-LAB-RIDER-C in the remittance advice. Standard network adjudication codes (ADJ-PAY-CONTRACT, ADJ-PAY-FULL) shall not be applied to claims falling under this Rider.

SECTION 2. AUDIT RIGHTS
The Plan Administrator retains the right to audit laboratory utilization under this Rider on a quarterly basis. Claims exceeding the maximums set forth in Section 1.1 shall be denied and reprocessed.

Executed: November 14, 2022
Meridian Industrial Group, Inc. — VP Benefits
Regional Health Plan, Inc. — VP Network Contracts`
