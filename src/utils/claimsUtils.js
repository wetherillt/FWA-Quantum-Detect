// Shared utility: Claims compression for both CSV and demo formats
// Used by quantumPipeline.js, specialistRunner.js, and anomalistRunner.js

export function compressClaims(claims) {
  console.log('First claim in compressClaims:', claims[0])

  return claims.map(c => {
    // Detect format: internal (demo) vs CSV
    const isCSV = c["Claim Number"] !== undefined

    if (isCSV) {
      // Real CSV format - map to internal schema with PII stripped
      // Handle sets - split on comma, take first as primary
      const dxCodes = c["Claim Diagnosis Codes"] ? String(c["Claim Diagnosis Codes"]).split(',').map(x => x.trim()) : []
      const cptCodes = c["Health Service Code Set"] ? String(c["Health Service Code Set"]).split(',').map(x => x.trim()) : []
      const revCodes = c["Revenue Code Set"] ? String(c["Revenue Code Set"]).split(',').map(x => x.trim()) : []
      const modifiers = c["Modifier 1 Set"] ? String(c["Modifier 1 Set"]).split(',').map(x => x.trim()) : []

      return {
        id: c["Claim Number"],
        mem: c["Member Key"],
        name: `Member-${c["Member Key"]}`, // PII stripped - anonymized
        // memberZip removed for PII protection
        plan: c["Fund Type"],
        employer: null, // not in CSV

        prov: c["Provider Name"],
        provId: c["Billing NPI"],
        grp: c["Rendering Provider Name Set"],
        spec: c["Rendering Taxonomy Code Set"],
        provState: c["Provider State"],

        facType: c["Bill Type Code"],
        pos: c["Place of Service Code Set"],
        dt: c["Service From Date Set"],

        // Diagnosis - primary + preserve full set
        dx1: dxCodes[0] || null,
        dx2: dxCodes[1] || null,
        dxAll: dxCodes.length > 2 ? dxCodes : null, // full set if >2 codes

        // Procedures - primary + preserve full set
        cpt: cptCodes[0] || null,
        cptAll: cptCodes.length > 1 ? cptCodes : null, // full set if multiple

        mod: modifiers[0] || null,
        modAll: modifiers.length > 1 ? modifiers : null,

        rev: revCodes[0] || null,
        revAll: revCodes.length > 1 ? revCodes : null,

        billed: parseFloat(c["Claim Billed Amount"]) || 0,
        allowed: parseFloat(c["Claim Allowed Amount"]) || 0,
        paid: parseFloat(c["Claim Paid Amount"]) || 0,
        units: c["Health Service Code Units"],

        adj: c["Discharge Status Code"],
        drg: c["DRG Code"],

        hasRecoup: c["Claim has Recoupment"],
        refNpi: c["Referring Provider NPI"],

        // CSV doesn't have these demo-specific fields
        vendor: null,
        lab: null,
        hcc: null,
        note: null,
      }
    } else {
      // Internal format (demo claims) - unchanged
      return {
        id: c.claimId,
        mem: c.memberId,
        name: c.memberName,
        age: c.memberAge,
        sex: c.memberSex,
        plan: c.planType,
        employer: c.employerGroup || null,

        prov: c.providerName,
        provId: c.providerId,
        grp: c.groupName,
        spec: c.providerSpecialty,

        facType: c.facilityType,
        dt: c.serviceDate,

        dx1: c.primaryDx,
        dx2: c.secondaryDx,

        cpt: c.procedureCode,
        mod: c.modifier || null,
        rev: c.revenueCode,

        vendor: c.implantVendor || null,

        billed: c.billedAmount,
        allowed: c.allowedAmount,
        paid: c.paidAmount,

        adj: c.adjCode,

        lab: c.labCode ? {
          code: c.labCode,
          desc: c.labDesc,
          billed: c.labBilled,
          paid: c.labPaid
        } : null,

        hcc: c.hccCode ? {
          code: c.hccCode,
          desc: c.hccDesc,
          raf: c.rafImpact,
          txAfter: c.subsequentTreatment
        } : null,

        note: c.note || c.crossoverNote || c.maNote || null,
      }
    }
  })
}
