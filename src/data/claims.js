// ~450 fabricated claims — 6 embedded scenarios + realistic background volume
// Scenario A: Advanced Interventional Spine — EIU implant/Modifier 59 aggregate pattern
// Scenario B: Bayou Regional ED — $600 CMP with Meridian outlier (Rider C false positive)
// Scenario C: David Rousseau — member crossover, concurrent dual-provider
// Scenario D: Coastal Primary Care — MA risk adjustment HCC gaming
// Scenario E: Southwest Pain Solutions — E/M Level 4/5 upcoding + opioid correlation
// Scenario F: Lone Star Surgical — Modifier 22 payer-correlated (Commercial vs MA)

// ── HELPERS ──────────────────────────────────────────────────────────────────
const COMMERCIAL_PLANS = ['BlueCross BlueShield of Texas','Aetna Texas','United Healthcare Texas','Cigna Texas']
const EMPLOYERS = ['Chevron Phillips Chemical','Huntsman Corporation','ExxonMobil','Shell USA','LyondellBasell','Dow Chemical','Phillips 66','Baker Hughes','Schlumberger','CenterPoint Energy','Marathon Oil','NRG Energy','Fluor Corporation','Halliburton','TechnipFMC']
const HARRIS_MEMBERS = (start) => Array.from({length:40},(_,i)=>({id:`MBR-BG-${start+i}`,name:`Background Member ${start+i}`,age:35+Math.floor(Math.random()*30),sex:i%2===0?'M':'F',county:'Harris'}))

function bgClaim(n, prov, provId, grp, spec, fac, cpt, billed, allowed, dx, planType='Commercial-FI') {
  const plan = COMMERCIAL_PLANS[n % COMMERCIAL_PLANS.length]
  const emp = EMPLOYERS[n % EMPLOYERS.length]
  return {
    claimId:`CLM-BG-${String(n).padStart(5,'0')}`,
    memberId:`MBR-BG-${n}`, memberName:`Patient ${n}`,
    memberAge:40+(n%30), memberSex:n%2===0?'M':'F',
    memberState:'TX', memberCounty:'Harris',
    planType, planName: planType==='Medicare Advantage'?'Stellar MA Choice HMO':plan,
    employerGroup: planType==='Medicare Advantage'?null:emp,
    providerId:provId, providerName:prov, groupName:grp,
    providerSpecialty:spec, facilityType:fac, serviceDate:`202${4+Math.floor(n/200)}-${String(1+(n%12)).padStart(2,'0')}-${String(1+(n%28)).padStart(2,'0')}`,
    primaryDx:dx, secondaryDx:null, procedureCode:cpt, modifier:null, revenueCode:'0510',
    billedAmount:billed, allowedAmount:allowed, paidAmount:allowed,
    adjCode:'ADJ-PAY-CONTRACT', authStatus:'NOT-REQUIRED', claimStatus:'PAID',
    implantVendor:null, labCode:null, hccCode:null,
  }
}

// ── SCENARIO A: Advanced Interventional Spine ─────────────────────────────────
const SCENARIO_A = [
  {claimId:'CLM-2025-001847',memberId:'MBR-2219',memberName:'James Whitfield',memberAge:54,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'BlueCross BlueShield of Texas',employerGroup:'Chevron Phillips Chemical',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-01-14',primaryDx:'M51.16',secondaryDx:'M54.5',procedureCode:'22612',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:5182,allowedAmount:4820,paidAmount:4820,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
  {claimId:'CLM-2025-002014',memberId:'MBR-3341',memberName:'Patricia Nguyen',memberAge:61,memberSex:'F',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'Aetna Texas',employerGroup:'Huntsman Corporation',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-01-22',primaryDx:'M51.16',secondaryDx:'M47.816',procedureCode:'22612',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:5340,allowedAmount:4980,paidAmount:4980,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
  {claimId:'CLM-2025-002388',memberId:'MBR-4102',memberName:'Robert Castellano',memberAge:58,memberSex:'M',memberState:'TX',memberCounty:'Montgomery',planType:'Commercial-FI',planName:'United Healthcare Texas',employerGroup:'ExxonMobil',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-02-03',primaryDx:'M51.17',secondaryDx:'M54.4',procedureCode:'22612',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:5182,allowedAmount:4820,paidAmount:4820,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
  {claimId:'CLM-2025-002541',memberId:'MBR-5519',memberName:'Linda Okafor',memberAge:49,memberSex:'F',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'Cigna Texas',employerGroup:'Shell USA',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-02-11',primaryDx:'M51.16',secondaryDx:'M54.5',procedureCode:'22612',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:5600,allowedAmount:5200,paidAmount:5200,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
  {claimId:'CLM-2025-002812',memberId:'MBR-6677',memberName:'Thomas Beasley',memberAge:66,memberSex:'M',memberState:'TX',memberCounty:'Fort Bend',planType:'Commercial-FI',planName:'BlueCross BlueShield of Texas',employerGroup:'LyondellBasell',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-02-18',primaryDx:'M51.16',secondaryDx:'M47.817',procedureCode:'22612',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:5182,allowedAmount:4820,paidAmount:4820,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
  {claimId:'CLM-2025-003019',memberId:'MBR-7821',memberName:'Carmen Reyes',memberAge:52,memberSex:'F',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'Aetna Texas',employerGroup:'Dow Chemical',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-02-25',primaryDx:'M51.17',secondaryDx:'M54.5',procedureCode:'22612',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:5340,allowedAmount:4980,paidAmount:4980,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
  {claimId:'CLM-2025-003241',memberId:'MBR-8903',memberName:'Keith Drummond',memberAge:59,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'United Healthcare Texas',employerGroup:'Phillips 66',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-03-04',primaryDx:'M51.16',secondaryDx:'M47.816',procedureCode:'22612',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:5182,allowedAmount:4820,paidAmount:4820,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
  {claimId:'CLM-2025-003488',memberId:'MBR-9014',memberName:'Susan Park',memberAge:57,memberSex:'F',memberState:'TX',memberCounty:'Montgomery',planType:'Commercial-FI',planName:'Cigna Texas',employerGroup:'Baker Hughes',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-03-11',primaryDx:'M51.16',secondaryDx:'M54.5',procedureCode:'22612',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:5420,allowedAmount:5040,paidAmount:5040,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
]

// ── SCENARIO B: Bayou Regional ED ─────────────────────────────────────────────
const SCENARIO_B = [
  {claimId:'CLM-2024-018841',memberId:'MBR-1102',memberName:'Derek Sullivan',memberAge:44,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'BlueCross BlueShield of Texas',employerGroup:'Schlumberger',providerId:'PRV-HOSP-0041',providerName:'Bayou Regional Medical Center — ED',groupName:'Bayou Regional Medical Center',providerSpecialty:'Emergency Medicine',facilityType:'Hospital ED',serviceDate:'2024-03-14',primaryDx:'S09.90XA',secondaryDx:'R51.9',procedureCode:'99284',modifier:null,revenueCode:'0450',implantVendor:null,billedAmount:2840,allowedAmount:2840,paidAmount:2840,adjCode:'ADJ-PAY-FULL',authStatus:'NOT-REQUIRED',claimStatus:'PAID',labCode:'80053',labDesc:'Comprehensive Metabolic Panel',labBilled:600,labPaid:600},
  {claimId:'CLM-2024-019102',memberId:'MBR-2208',memberName:'Angela Torres',memberAge:38,memberSex:'F',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'Aetna Texas',employerGroup:'Sysco Corporation',providerId:'PRV-HOSP-0041',providerName:'Bayou Regional Medical Center — ED',groupName:'Bayou Regional Medical Center',providerSpecialty:'Emergency Medicine',facilityType:'Hospital ED',serviceDate:'2024-03-28',primaryDx:'R10.9',secondaryDx:'K59.00',procedureCode:'99284',modifier:null,revenueCode:'0450',implantVendor:null,billedAmount:2840,allowedAmount:2840,paidAmount:2840,adjCode:'ADJ-PAY-FULL',authStatus:'NOT-REQUIRED',claimStatus:'PAID',labCode:'80053',labDesc:'Comprehensive Metabolic Panel',labBilled:600,labPaid:600},
  {claimId:'CLM-2024-019887',memberId:'MBR-3319',memberName:'Marcus Johnson',memberAge:51,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'United Healthcare Texas',employerGroup:'CenterPoint Energy',providerId:'PRV-HOSP-0041',providerName:'Bayou Regional Medical Center — ED',groupName:'Bayou Regional Medical Center',providerSpecialty:'Emergency Medicine',facilityType:'Hospital ED',serviceDate:'2024-04-09',primaryDx:'R07.9',secondaryDx:'I10',procedureCode:'99284',modifier:null,revenueCode:'0450',implantVendor:null,billedAmount:2840,allowedAmount:2840,paidAmount:2840,adjCode:'ADJ-PAY-FULL',authStatus:'NOT-REQUIRED',claimStatus:'PAID',labCode:'80053',labDesc:'Comprehensive Metabolic Panel',labBilled:600,labPaid:600},
  {claimId:'CLM-2024-020441',memberId:'MBR-4421',memberName:'Helen Nakamura',memberAge:62,memberSex:'F',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'Cigna Texas',employerGroup:'Waste Management',providerId:'PRV-HOSP-0041',providerName:'Bayou Regional Medical Center — ED',groupName:'Bayou Regional Medical Center',providerSpecialty:'Emergency Medicine',facilityType:'Hospital ED',serviceDate:'2024-04-22',primaryDx:'R55',secondaryDx:'I10',procedureCode:'99284',modifier:null,revenueCode:'0450',implantVendor:null,billedAmount:2840,allowedAmount:2840,paidAmount:2840,adjCode:'ADJ-PAY-FULL',authStatus:'NOT-REQUIRED',claimStatus:'PAID',labCode:'80053',labDesc:'Comprehensive Metabolic Panel',labBilled:600,labPaid:600},
  // Meridian outlier — Dec 2022 — paid at $42 (pre-Rider C)
  {claimId:'CLM-2022-091447',memberId:'MER-0042',memberName:'Sarah Kowalski',memberAge:34,memberSex:'F',memberState:'TX',memberCounty:'Harris',planType:'ASO',planName:'Meridian Industrial Group Health Plan',employerGroup:'Meridian Industrial Group, Inc.',providerId:'PRV-HOSP-0041',providerName:'Bayou Regional Medical Center — ED',groupName:'Bayou Regional Medical Center',providerSpecialty:'Emergency Medicine',facilityType:'Hospital ED',serviceDate:'2022-12-14',primaryDx:'S60.919A',secondaryDx:'M79.3',procedureCode:'99284',modifier:null,revenueCode:'0450',implantVendor:null,billedAmount:2840,allowedAmount:42,paidAmount:1280,adjCode:'ADJ-PAY-CONTRACT',authStatus:'NOT-REQUIRED',claimStatus:'PAID',labCode:'80053',labDesc:'Comprehensive Metabolic Panel',labBilled:600,labPaid:42,note:'Adjudicated pre-ASO rider amendment — standard CMS fee schedule applied to lab'},
  // Meridian post-2023 — paid at $600
  {claimId:'CLM-2023-004112',memberId:'MER-0108',memberName:'Carlos Mendez',memberAge:41,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'ASO',planName:'Meridian Industrial Group Health Plan',employerGroup:'Meridian Industrial Group, Inc.',providerId:'PRV-HOSP-0041',providerName:'Bayou Regional Medical Center — ED',groupName:'Bayou Regional Medical Center',providerSpecialty:'Emergency Medicine',facilityType:'Hospital ED',serviceDate:'2023-02-08',primaryDx:'T14.91XA',secondaryDx:'S60.019A',procedureCode:'99284',modifier:null,revenueCode:'0450',implantVendor:null,billedAmount:2840,allowedAmount:2840,paidAmount:2840,adjCode:'ADJ-PAY-FULL',authStatus:'NOT-REQUIRED',claimStatus:'PAID',labCode:'80053',labDesc:'Comprehensive Metabolic Panel',labBilled:600,labPaid:600},
  {claimId:'CLM-2023-009841',memberId:'MER-0219',memberName:'Brenda Osei',memberAge:29,memberSex:'F',memberState:'TX',memberCounty:'Harris',planType:'ASO',planName:'Meridian Industrial Group Health Plan',employerGroup:'Meridian Industrial Group, Inc.',providerId:'PRV-HOSP-0041',providerName:'Bayou Regional Medical Center — ED',groupName:'Bayou Regional Medical Center',providerSpecialty:'Emergency Medicine',facilityType:'Hospital ED',serviceDate:'2023-06-17',primaryDx:'R10.9',secondaryDx:'M79.3',procedureCode:'99284',modifier:null,revenueCode:'0450',implantVendor:null,billedAmount:2840,allowedAmount:2840,paidAmount:2840,adjCode:'ADJ-PAY-FULL',authStatus:'NOT-REQUIRED',claimStatus:'PAID',labCode:'80053',labDesc:'Comprehensive Metabolic Panel',labBilled:600,labPaid:600},
  {claimId:'CLM-2024-003341',memberId:'MER-0331',memberName:'Antoine Williams',memberAge:47,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'ASO',planName:'Meridian Industrial Group Health Plan',employerGroup:'Meridian Industrial Group, Inc.',providerId:'PRV-HOSP-0041',providerName:'Bayou Regional Medical Center — ED',groupName:'Bayou Regional Medical Center',providerSpecialty:'Emergency Medicine',facilityType:'Hospital ED',serviceDate:'2024-01-30',primaryDx:'S09.90XA',secondaryDx:'R51.9',procedureCode:'99284',modifier:null,revenueCode:'0450',implantVendor:null,billedAmount:2840,allowedAmount:2840,paidAmount:2840,adjCode:'ADJ-PAY-FULL',authStatus:'NOT-REQUIRED',claimStatus:'PAID',labCode:'80053',labDesc:'Comprehensive Metabolic Panel',labBilled:600,labPaid:600},
  {claimId:'CLM-2024-014882',memberId:'MER-0448',memberName:'Rachel Hernandez',memberAge:36,memberSex:'F',memberState:'TX',memberCounty:'Harris',planType:'ASO',planName:'Meridian Industrial Group Health Plan',employerGroup:'Meridian Industrial Group, Inc.',providerId:'PRV-HOSP-0041',providerName:'Bayou Regional Medical Center — ED',groupName:'Bayou Regional Medical Center',providerSpecialty:'Emergency Medicine',facilityType:'Hospital ED',serviceDate:'2024-08-12',primaryDx:'T14.91XA',secondaryDx:'M79.621',procedureCode:'99284',modifier:null,revenueCode:'0450',implantVendor:null,billedAmount:2840,allowedAmount:2840,paidAmount:2840,adjCode:'ADJ-PAY-FULL',authStatus:'NOT-REQUIRED',claimStatus:'PAID',labCode:'80053',labDesc:'Comprehensive Metabolic Panel',labBilled:600,labPaid:600},
]

// ── SCENARIO C: David Rousseau member crossover ───────────────────────────────
const SCENARIO_C = [
  {claimId:'CLM-2025-004118',memberId:'MBR-DavidR',memberName:'David Rousseau',memberAge:47,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'BlueCross BlueShield of Texas',employerGroup:'Marathon Oil',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-02-04',primaryDx:'M51.16',secondaryDx:'M54.5',procedureCode:'22612',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:5182,allowedAmount:4820,paidAmount:4820,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID',crossoverNote:'Same date-of-injury documented at separate facility — inconsistent dx'},
  {claimId:'CLM-2025-004219',memberId:'MBR-DavidR',memberName:'David Rousseau',memberAge:47,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'BlueCross BlueShield of Texas',employerGroup:'Marathon Oil',providerId:'PRV-0092',providerName:'Dr. Tanya Okonkwo',groupName:'Gulf Coast Pain & Wellness',providerSpecialty:'Pain Management',facilityType:'Outpatient Clinic',serviceDate:'2025-02-15',primaryDx:'M54.2',secondaryDx:'M79.3',procedureCode:'64483',modifier:null,revenueCode:'0490',implantVendor:null,billedAmount:2100,allowedAmount:1890,paidAmount:1890,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID',crossoverNote:'Cervical injection 11 days after lumbar fusion — anatomically inconsistent with single injury'},
  {claimId:'CLM-2025-004890',memberId:'MBR-DavidR',memberName:'David Rousseau',memberAge:47,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'BlueCross BlueShield of Texas',employerGroup:'Marathon Oil',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-03-01',primaryDx:'M51.16',secondaryDx:'M54.5',procedureCode:'22630',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:4840,allowedAmount:4400,paidAmount:4400,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
  {claimId:'CLM-2025-005002',memberId:'MBR-DavidR',memberName:'David Rousseau',memberAge:47,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'BlueCross BlueShield of Texas',employerGroup:'Marathon Oil',providerId:'PRV-0092',providerName:'Dr. Tanya Okonkwo',groupName:'Gulf Coast Pain & Wellness',providerSpecialty:'Pain Management',facilityType:'Outpatient Clinic',serviceDate:'2025-03-08',primaryDx:'M54.2',secondaryDx:'G54.2',procedureCode:'64483',modifier:null,revenueCode:'0490',implantVendor:null,billedAmount:2100,allowedAmount:1890,paidAmount:1890,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
  {claimId:'CLM-2025-005341',memberId:'MBR-DavidR',memberName:'David Rousseau',memberAge:47,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'BlueCross BlueShield of Texas',employerGroup:'Marathon Oil',providerId:'PRV-0041',providerName:'Dr. Gregory Hoffman',groupName:'Advanced Interventional Spine',providerSpecialty:'Orthopedic Surgery',facilityType:'ASC',serviceDate:'2025-03-18',primaryDx:'M51.17',secondaryDx:'M47.817',procedureCode:'22612',modifier:'59',revenueCode:'0360',implantVendor:'InnovaSpine PS-7', implantCost:3200, implantRevenueCode:'0278',billedAmount:5182,allowedAmount:4820,paidAmount:4820,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
  {claimId:'CLM-2025-005618',memberId:'MBR-DavidR',memberName:'David Rousseau',memberAge:47,memberSex:'M',memberState:'TX',memberCounty:'Harris',planType:'Commercial-FI',planName:'BlueCross BlueShield of Texas',employerGroup:'Marathon Oil',providerId:'PRV-0092',providerName:'Dr. Tanya Okonkwo',groupName:'Gulf Coast Pain & Wellness',providerSpecialty:'Pain Management',facilityType:'Outpatient Clinic',serviceDate:'2025-03-22',primaryDx:'M54.12',secondaryDx:'M79.3',procedureCode:'64484',modifier:null,revenueCode:'0490',implantVendor:null,billedAmount:1840,allowedAmount:1656,paidAmount:1656,adjCode:'ADJ-PAY-FULL',authStatus:'AUTH-APPROVED',claimStatus:'PAID'},
]

// ── SCENARIO D: Coastal Primary Care — MA HCC gaming ─────────────────────────
const SCENARIO_D = [
  {claimId:'CLM-2024-MA-08841',memberId:'MA-MBR-0119',memberName:'Harold Finch',memberAge:71,memberSex:'M',memberState:'TX',memberCounty:'Galveston',planType:'Medicare Advantage',planName:'Stellar MA Choice HMO',employerGroup:null,providerId:'PRV-0178',providerName:'Dr. Priya Anand',groupName:'Coastal Primary Care Group',providerSpecialty:'Internal Medicine',facilityType:'Outpatient Clinic',serviceDate:'2024-12-04',primaryDx:'E11.649',secondaryDx:'I50.9',procedureCode:'99214',modifier:null,revenueCode:'0510',implantVendor:null,billedAmount:285,allowedAmount:185,paidAmount:185,adjCode:'ADJ-PAY-CONTRACT',authStatus:'NOT-REQUIRED',claimStatus:'PAID',hccCode:'HCC085',hccDesc:'Congestive Heart Failure',rafImpact:0.368,subsequentTreatment:false,maNote:'HCC added Dec — no CHF treatment billed in subsequent 6 months'},
  {claimId:'CLM-2024-MA-09012',memberId:'MA-MBR-0244',memberName:'Dorothy Callahan',memberAge:68,memberSex:'F',memberState:'TX',memberCounty:'Galveston',planType:'Medicare Advantage',planName:'Stellar MA Choice HMO',employerGroup:null,providerId:'PRV-0178',providerName:'Dr. Priya Anand',groupName:'Coastal Primary Care Group',providerSpecialty:'Internal Medicine',facilityType:'Outpatient Clinic',serviceDate:'2024-12-09',primaryDx:'J44.1',secondaryDx:'J45.41',procedureCode:'99214',modifier:null,revenueCode:'0510',implantVendor:null,billedAmount:285,allowedAmount:185,paidAmount:185,adjCode:'ADJ-PAY-CONTRACT',authStatus:'NOT-REQUIRED',claimStatus:'PAID',hccCode:'HCC111',hccDesc:'COPD',rafImpact:0.335,subsequentTreatment:false,maNote:'HCC added Dec — no COPD management billed subsequently'},
  {claimId:'CLM-2024-MA-09341',memberId:'MA-MBR-0381',memberName:'Eugene Whitmore',memberAge:74,memberSex:'M',memberState:'TX',memberCounty:'Galveston',planType:'Medicare Advantage',planName:'Stellar MA Choice HMO',employerGroup:null,providerId:'PRV-0178',providerName:'Dr. Priya Anand',groupName:'Coastal Primary Care Group',providerSpecialty:'Internal Medicine',facilityType:'Outpatient Clinic',serviceDate:'2024-12-12',primaryDx:'I48.91',secondaryDx:'I10',procedureCode:'99214',modifier:null,revenueCode:'0510',implantVendor:null,billedAmount:285,allowedAmount:185,paidAmount:185,adjCode:'ADJ-PAY-CONTRACT',authStatus:'NOT-REQUIRED',claimStatus:'PAID',hccCode:'HCC096',hccDesc:'Atrial Fibrillation',rafImpact:0.271,subsequentTreatment:false,maNote:'HCC added Dec — no AFib-specific treatment or anticoagulation billed after'},
  {claimId:'CLM-2024-MA-09788',memberId:'MA-MBR-0502',memberName:'Virginia Holbrook',memberAge:70,memberSex:'F',memberState:'TX',memberCounty:'Galveston',planType:'Medicare Advantage',planName:'Stellar MA Choice HMO',employerGroup:null,providerId:'PRV-0178',providerName:'Dr. Priya Anand',groupName:'Coastal Primary Care Group',providerSpecialty:'Internal Medicine',facilityType:'Outpatient Clinic',serviceDate:'2024-12-19',primaryDx:'E13.649',secondaryDx:'N18.3',procedureCode:'99214',modifier:null,revenueCode:'0510',implantVendor:null,billedAmount:285,allowedAmount:185,paidAmount:185,adjCode:'ADJ-PAY-CONTRACT',authStatus:'NOT-REQUIRED',claimStatus:'PAID',hccCode:'HCC136',hccDesc:'Chronic Kidney Disease Stage 3-5',rafImpact:0.289,subsequentTreatment:false,maNote:'HCC added Dec — no nephrology referral or CKD management billed subsequently'},
  // Clean earlier visits for same members — no HCC
  {claimId:'CLM-2024-MA-02118',memberId:'MA-MBR-0119',memberName:'Harold Finch',memberAge:71,memberSex:'M',memberState:'TX',memberCounty:'Galveston',planType:'Medicare Advantage',planName:'Stellar MA Choice HMO',employerGroup:null,providerId:'PRV-0178',providerName:'Dr. Priya Anand',groupName:'Coastal Primary Care Group',providerSpecialty:'Internal Medicine',facilityType:'Outpatient Clinic',serviceDate:'2024-03-11',primaryDx:'I10',secondaryDx:'E11.9',procedureCode:'99213',modifier:null,revenueCode:'0510',implantVendor:null,billedAmount:185,allowedAmount:125,paidAmount:125,adjCode:'ADJ-PAY-CONTRACT',authStatus:'NOT-REQUIRED',claimStatus:'PAID',maNote:'Routine visit — no I50.9 CHF documented until December'},
  {claimId:'CLM-2024-MA-04891',memberId:'MA-MBR-0244',memberName:'Dorothy Callahan',memberAge:68,memberSex:'F',memberState:'TX',memberCounty:'Galveston',planType:'Medicare Advantage',planName:'Stellar MA Choice HMO',employerGroup:null,providerId:'PRV-0178',providerName:'Dr. Priya Anand',groupName:'Coastal Primary Care Group',providerSpecialty:'Internal Medicine',facilityType:'Outpatient Clinic',serviceDate:'2024-05-22',primaryDx:'I10',secondaryDx:'Z87.891',procedureCode:'99213',modifier:null,revenueCode:'0510',implantVendor:null,billedAmount:185,allowedAmount:125,paidAmount:125,adjCode:'ADJ-PAY-CONTRACT',authStatus:'NOT-REQUIRED',claimStatus:'PAID',maNote:'Routine HTN management — J44.1 COPD added in December'},
  {claimId:'CLM-2024-MA-07142',memberId:'MA-MBR-0381',memberName:'Eugene Whitmore',memberAge:74,memberSex:'M',memberState:'TX',memberCounty:'Galveston',planType:'Medicare Advantage',planName:'Stellar MA Choice HMO',employerGroup:null,providerId:'PRV-0178',providerName:'Dr. Priya Anand',groupName:'Coastal Primary Care Group',providerSpecialty:'Internal Medicine',facilityType:'Outpatient Clinic',serviceDate:'2024-08-06',primaryDx:'I10',secondaryDx:'E11.9',procedureCode:'99213',modifier:null,revenueCode:'0510',implantVendor:null,billedAmount:185,allowedAmount:125,paidAmount:125,adjCode:'ADJ-PAY-CONTRACT',authStatus:'NOT-REQUIRED',claimStatus:'PAID',maNote:'Routine — I48.91 AFib not documented until December'},
  {claimId:'CLM-2024-MA-09012b',memberId:'MA-MBR-0502',memberName:'Virginia Holbrook',memberAge:70,memberSex:'F',memberState:'TX',memberCounty:'Galveston',planType:'Medicare Advantage',planName:'Stellar MA Choice HMO',employerGroup:null,providerId:'PRV-0178',providerName:'Dr. Priya Anand',groupName:'Coastal Primary Care Group',providerSpecialty:'Internal Medicine',facilityType:'Outpatient Clinic',serviceDate:'2024-09-18',primaryDx:'E11.9',secondaryDx:'I10',procedureCode:'99213',modifier:null,revenueCode:'0510',implantVendor:null,billedAmount:185,allowedAmount:125,paidAmount:125,adjCode:'ADJ-PAY-CONTRACT',authStatus:'NOT-REQUIRED',claimStatus:'PAID',maNote:'DM management — E13.649 and N18.3 CKD added in December'},
]

// ── SCENARIO E: Southwest Pain Solutions — E/M upcoding ──────────────────────
const SCENARIO_E_MEMBERS = [
  {id:'MBR-SW-001',name:'Frank Montoya',age:48,sex:'M'},{id:'MBR-SW-002',name:'Deborah Crane',age:55,sex:'F'},
  {id:'MBR-SW-003',name:'James Thibodaux',age:61,sex:'M'},{id:'MBR-SW-004',name:'Lorraine Petit',age:44,sex:'F'},
  {id:'MBR-SW-005',name:'Marcus Okafor',age:52,sex:'M'},{id:'MBR-SW-006',name:'Cynthia Boudreaux',age:39,sex:'F'},
  {id:'MBR-SW-007',name:'Roland Guidry',age:67,sex:'M'},{id:'MBR-SW-008',name:'Pamela Fontenot',age:58,sex:'F'},
  {id:'MBR-SW-009',name:'Dennis Tran',age:45,sex:'M'},{id:'MBR-SW-010',name:'Gloria Washington',age:63,sex:'F'},
  {id:'MBR-SW-011',name:'Kevin Arceneaux',age:50,sex:'M'},{id:'MBR-SW-012',name:'Sandra Broussard',age:41,sex:'F'},
]
const EM_DATES = ['2024-09-04','2024-09-11','2024-09-18','2024-09-25','2024-10-02','2024-10-09','2024-10-16','2024-10-23','2024-11-06','2024-11-13','2024-11-20','2024-12-04','2024-12-11','2025-01-08','2025-01-15','2025-01-22','2025-02-05','2025-02-12']
const OPIOID_DATES = ['2024-09-04','2024-09-18','2024-10-02','2024-10-16','2024-11-06','2024-11-20','2024-12-04','2025-01-08','2025-01-22']

const SCENARIO_E = [
  // 15 Level 5 visits with same-day opioid (the high-signal pattern)
  ...OPIOID_DATES.map((dt, i) => {
    const m = SCENARIO_E_MEMBERS[i % SCENARIO_E_MEMBERS.length]
    return {
      claimId:`CLM-SW-L5-${String(i+1).padStart(3,'0')}`,
      memberId:m.id, memberName:m.name, memberAge:m.age, memberSex:m.sex,
      memberState:'TX', memberCounty:'Harris',
      planType:'Commercial-FI', planName:COMMERCIAL_PLANS[i%4],
      employerGroup:EMPLOYERS[i%EMPLOYERS.length],
      providerId:'PRV-0092B', providerName:'Dr. Tanya Brennan',
      groupName:'Southwest Pain Solutions', providerSpecialty:'Pain Management',
      facilityType:'Outpatient Clinic', serviceDate:dt,
      primaryDx:'M54.5', secondaryDx:'G89.29',
      procedureCode:'99215', modifier:null, revenueCode:'0510',
      billedAmount:295, allowedAmount:210, paidAmount:210,
      adjCode:'ADJ-PAY-CONTRACT', authStatus:'NOT-REQUIRED', claimStatus:'PAID',
      emNote:`Level 5 E/M same day as Schedule II opioid prescription — visit ${i+1}`,
      sameDayOpioid:true,
    }
  }),
  // 18 Level 4 visits (no opioid, still upcoded)
  ...EM_DATES.slice(0,12).map((dt, i) => {
    const m = SCENARIO_E_MEMBERS[(i+3) % SCENARIO_E_MEMBERS.length]
    return {
      claimId:`CLM-SW-L4-${String(i+1).padStart(3,'0')}`,
      memberId:m.id, memberName:m.name, memberAge:m.age, memberSex:m.sex,
      memberState:'TX', memberCounty:'Harris',
      planType:'Commercial-FI', planName:COMMERCIAL_PLANS[(i+2)%4],
      employerGroup:EMPLOYERS[(i+5)%EMPLOYERS.length],
      providerId:'PRV-0092B', providerName:'Dr. Tanya Brennan',
      groupName:'Southwest Pain Solutions', providerSpecialty:'Pain Management',
      facilityType:'Outpatient Clinic', serviceDate:dt,
      primaryDx:'M54.41', secondaryDx:'G89.29',
      procedureCode:'99214', modifier:null, revenueCode:'0510',
      billedAmount:240, allowedAmount:170, paidAmount:170,
      adjCode:'ADJ-PAY-CONTRACT', authStatus:'NOT-REQUIRED', claimStatus:'PAID',
      emNote:`Level 4 E/M — part of high-complexity billing pattern`,
      sameDayOpioid:false,
    }
  }),
]

// ── SCENARIO F: Lone Star Surgical — Modifier 22 payer-correlated ──────────────
const SCENARIO_F_COMMERCIAL = Array.from({length:18}, (_, i) => ({
  claimId:`CLM-LS-COM-${String(i+1).padStart(3,'0')}`,
  memberId:`MBR-LS-C${i+1}`, memberName:`Commercial Patient ${i+100}`,
  memberAge:45+(i%20), memberSex:i%2===0?'M':'F',
  memberState:'TX', memberCounty:'Fort Bend',
  planType:'Commercial-FI', planName:COMMERCIAL_PLANS[i%4],
  employerGroup:EMPLOYERS[i%EMPLOYERS.length],
  providerId:'PRV-0155', providerName:'Dr. Victor Tran',
  groupName:'Lone Star Surgical Associates', providerSpecialty:'Orthopedic Surgery',
  facilityType:'ASC', serviceDate:`202${4+Math.floor(i/12)}-${String(1+(i%12)).padStart(2,'0')}-${String(10+(i%15)).padStart(2,'0')}`,
  primaryDx:'M23.201', secondaryDx:'M25.361',
  procedureCode: i%3===0?'29882':'29881', modifier:'22', revenueCode:'0360',
  billedAmount:i%3===0?4600:3900, allowedAmount:i%3===0?4100:3400, paidAmount:i%3===0?4100:3400,
  adjCode:'ADJ-PAY-CONTRACT', authStatus:'AUTH-APPROVED', claimStatus:'PAID',
  mod22Note:'Modifier 22 applied — commercial plan — 89% rate',
}))

const SCENARIO_F_MA = Array.from({length:14}, (_, i) => ({
  claimId:`CLM-LS-MA-${String(i+1).padStart(3,'0')}`,
  memberId:`MBR-LS-MA${i+1}`, memberName:`MA Patient ${i+200}`,
  memberAge:67+(i%10), memberSex:i%2===0?'F':'M',
  memberState:'TX', memberCounty:'Fort Bend',
  planType:'Medicare Advantage', planName:'Stellar MA Choice HMO',
  employerGroup:null,
  providerId:'PRV-0155', providerName:'Dr. Victor Tran',
  groupName:'Lone Star Surgical Associates', providerSpecialty:'Orthopedic Surgery',
  facilityType:'ASC', serviceDate:`2024-${String(1+(i%12)).padStart(2,'0')}-${String(5+(i%20)).padStart(2,'0')}`,
  primaryDx:'M23.201', secondaryDx:'M25.361',
  procedureCode: i%3===0?'29882':'29881', modifier: i < 2 ? '22' : null, revenueCode:'0360',
  billedAmount:i%3===0?3800:3200, allowedAmount:i%3===0?3200:2800, paidAmount:i%3===0?3200:2800,
  adjCode:'ADJ-PAY-CONTRACT', authStatus:'AUTH-APPROVED', claimStatus:'PAID',
  mod22Note: i < 2 ? 'Modifier 22 applied — MA plan — 14% rate (vs 89% commercial)' : 'No modifier — MA plan baseline',
}))

const SCENARIO_F = [...SCENARIO_F_COMMERCIAL, ...SCENARIO_F_MA]

// ── BACKGROUND VOLUME — 350+ realistic clean claims ──────────────────────────
const BACKGROUND_PROVIDERS = [
  {id:'PRV-0201',name:'Dr. Sandra Lee',grp:'Memorial Orthopedics',spec:'Orthopedic Surgery',fac:'ASC'},
  {id:'PRV-0214',name:'Dr. Kevin Tran',grp:'Bay Area Neurology',spec:'Neurology',fac:'Outpatient Clinic'},
  {id:'PRV-0225',name:'Dr. Jennifer Walsh',grp:'Houston OB/GYN Associates',spec:'OB/GYN',fac:'Hospital'},
  {id:'PRV-0238',name:'Dr. Maria Santos',grp:'Houston Cardiology',spec:'Cardiology',fac:'Outpatient Clinic'},
  {id:'PRV-0251',name:'Dr. Alan Brooks',grp:'Memorial Hermann Primary Care',spec:'Internal Medicine',fac:'Outpatient Clinic'},
  {id:'PRV-0262',name:'Dr. Rashida Patel',grp:'Texas Dermatology Group',spec:'Dermatology',fac:'Outpatient Clinic'},
  {id:'PRV-0274',name:'Dr. William Chen',grp:'Gulf Coast Gastroenterology',spec:'Gastroenterology',fac:'Outpatient Clinic'},
  {id:'PRV-0288',name:'Dr. Laura Martinez',grp:'Heights Family Medicine',spec:'Family Medicine',fac:'Outpatient Clinic'},
  {id:'PRV-0299',name:'Dr. Omar Hassan',grp:'Texas Pulmonary & Sleep',spec:'Pulmonology',fac:'Outpatient Clinic'},
  {id:'PRV-0312',name:'Dr. Christine Nguyen',grp:'Bayou City Oncology',spec:'Oncology',fac:'Hospital'},
]

const BG_CPT_SETS = [
  {cpt:'99213',billed:185,allowed:125,dx:'J06.9'},
  {cpt:'99214',billed:240,allowed:165,dx:'I10'},
  {cpt:'27447',billed:14800,allowed:12200,dx:'M17.11'},
  {cpt:'93000',billed:480,allowed:124,dx:'I25.10'},
  {cpt:'45378',billed:2800,allowed:1840,dx:'K92.1'},
  {cpt:'99215',billed:290,allowed:195,dx:'E11.9'},
  {cpt:'29826',billed:6200,allowed:5100,dx:'M75.101'},
  {cpt:'59400',billed:8200,allowed:6800,dx:'Z34.01'},
  {cpt:'71046',billed:820,allowed:440,dx:'J18.9'},
  {cpt:'99213',billed:185,allowed:125,dx:'Z00.00'},
]

const BACKGROUND_CLAIMS = Array.from({length:360}, (_, i) => {
  const prov = BACKGROUND_PROVIDERS[i % BACKGROUND_PROVIDERS.length]
  const cptSet = BG_CPT_SETS[i % BG_CPT_SETS.length]
  const planType = i % 8 === 0 ? 'Medicare Advantage' : i % 7 === 0 ? 'ASO' : 'Commercial-FI'
  return bgClaim(
    1000 + i, prov.name, prov.id, prov.grp, prov.spec, prov.fac,
    cptSet.cpt, cptSet.billed, cptSet.allowed, cptSet.dx, planType
  )
})

// ── COMBINED EXPORT ───────────────────────────────────────────────────────────
export const DEMO_CLAIMS = [
  ...SCENARIO_A,
  ...SCENARIO_B,
  ...SCENARIO_C,
  ...SCENARIO_D,
  ...SCENARIO_E,
  ...SCENARIO_F,
  ...BACKGROUND_CLAIMS,
]

export const CLAIM_COUNT = DEMO_CLAIMS.length
export const PROVIDER_COUNT = [...new Set(DEMO_CLAIMS.map(c => c.providerId))].length
export const MEMBER_COUNT = [...new Set(DEMO_CLAIMS.map(c => c.memberId))].length

export const DEMO_CLAIMS_CSV = [
  'claimId,memberId,memberName,memberAge,planType,providerId,providerName,procedureCode,billedAmount,paidAmount,serviceDate',
  ...DEMO_CLAIMS.map(c => `${c.claimId},${c.memberId},"${c.memberName}",${c.memberAge},${c.planType},${c.providerId},"${c.providerName}",${c.procedureCode},${c.billedAmount},${c.paidAmount},${c.serviceDate}`)
].join('\n')
