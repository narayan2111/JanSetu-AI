import type {
  CitizenProfile,
  LanguageCode,
  SchemeMatchResult,
  WelfareScheme,
} from '../types/welfare';

function hasProfileSignals(profile: CitizenProfile): boolean {
  return Boolean(
    profile.age ||
      profile.gender ||
      profile.occupation ||
      profile.annualIncome !== undefined ||
      (profile.rationCardType && profile.rationCardType !== 'none') ||
      profile.landAcres !== undefined ||
      profile.uploadedDocuments.length > 0
  );
}

function isDocumentVerified(docId: string, profile: CitizenProfile): boolean {
  const docs = profile.uploadedDocuments;
  if (docId === 'aadhaar' && (profile.hasAadhaar || docs.some((d) => d.docType === 'Aadhaar / ID'))) {
    return true;
  }
  if (
    docId === 'ration_card' &&
    ((profile.rationCardType && profile.rationCardType !== 'none') ||
      docs.some((d) => d.docType === 'Ration Card'))
  ) {
    return true;
  }
  if (
    docId === 'income_cert' &&
    (docs.some((d) => d.docType === 'Income Certificate') ||
      (profile.annualIncome !== undefined && docs.length > 0))
  ) {
    return true;
  }
  if (
    docId === 'land_record' &&
    (docs.some((d) => d.docType === 'Land Record') || profile.landAcres !== undefined)
  ) {
    return true;
  }
  if (docId === 'marksheet' && docs.some((d) => d.docType === 'School / Notice')) {
    return true;
  }
  if (docId === 'bank_passbook' && profile.hasBankAccount) {
    return true;
  }
  return false;
}

export function evaluateEligibility(
  profile: CitizenProfile,
  schemes: WelfareScheme[],
  lang: LanguageCode
): SchemeMatchResult[] {
  if (!hasProfileSignals(profile)) return [];

  const results: SchemeMatchResult[] = [];

  for (const scheme of schemes) {
    const rules = scheme.rules;
    let disqualified = false;
    let score = 50;
    const matchedReasons: string[] = [];
    const missingOrCheckItems: string[] = [];

    // 1. Gender check
    if (rules.gender && rules.gender !== 'all') {
      if (profile.gender && profile.gender !== rules.gender) {
        disqualified = true;
      } else if (profile.gender === rules.gender) {
        score += 15;
        matchedReasons.push(`Eligible for ${rules.gender} applicants`);
      } else {
        missingOrCheckItems.push(`Confirm applicant is ${rules.gender}`);
      }
    }

    // 2. Age check
    if (rules.minAge !== undefined || rules.maxAge !== undefined) {
      if (profile.age !== undefined) {
        if (rules.minAge !== undefined && profile.age < rules.minAge) disqualified = true;
        if (rules.maxAge !== undefined && profile.age > rules.maxAge) disqualified = true;
        if (!disqualified) {
          score += 12;
          matchedReasons.push(`Age ${profile.age} meets age criteria`);
        }
      } else {
        missingOrCheckItems.push(
          `Confirm age (${rules.minAge ?? 0}–${rules.maxAge ?? 'above'} yrs)`
        );
      }
    }

    // 3. Occupation / Farmer / Student checks
    if (rules.requiresFarmer) {
      if (profile.occupation === 'farmer') {
        score += 22;
        matchedReasons.push('Farmer occupation matches scheme criteria');
      } else if (profile.occupation) {
        disqualified = true;
      } else {
        missingOrCheckItems.push('Confirm farmer / cultivator status');
      }
    }

    if (rules.requiresStudent) {
      if (profile.occupation === 'student') {
        score += 22;
        matchedReasons.push('Student status matches education scheme');
      } else if (profile.occupation) {
        disqualified = true;
      } else {
        missingOrCheckItems.push('Confirm current school/college enrollment');
      }
    }

    if (rules.occupations && rules.occupations.length > 0 && !rules.requiresFarmer && !rules.requiresStudent) {
      if (profile.occupation) {
        if (rules.occupations.includes(profile.occupation)) {
          score += 18;
          matchedReasons.push(`Matches ${profile.occupation.replace('_', ' ')} livelihood group`);
        } else {
          disqualified = true;
        }
      } else {
        missingOrCheckItems.push('Confirm occupation / work category');
      }
    }

    // 4. Income check
    if (rules.maxAnnualIncome !== undefined) {
      if (profile.annualIncome !== undefined) {
        if (profile.annualIncome <= rules.maxAnnualIncome) {
          score += 20;
          matchedReasons.push(
            `Annual income ₹${profile.annualIncome.toLocaleString('en-IN')} is within ₹${rules.maxAnnualIncome.toLocaleString('en-IN')} ceiling`
          );
        } else {
          disqualified = true;
        }
      } else if (
        rules.bplOrLowIncomePreferred &&
        (profile.rationCardType === 'BPL' || profile.rationCardType === 'AAY')
      ) {
        score += 18;
        matchedReasons.push(`${profile.rationCardType} ration card satisfies low-income priority`);
      } else {
        missingOrCheckItems.push(
          `Verify annual family income ≤ ₹${rules.maxAnnualIncome.toLocaleString('en-IN')}`
        );
      }
    }

    // 5. Ration Card check
    if (rules.rationCardTypes && rules.rationCardTypes.length > 0) {
      if (profile.rationCardType && profile.rationCardType !== 'none') {
        if (
          rules.rationCardTypes.includes('ANY') ||
          rules.rationCardTypes.includes(profile.rationCardType)
        ) {
          score += 16;
          matchedReasons.push(`${profile.rationCardType} Ration Card verified`);
        } else if (!profile.annualIncome || profile.annualIncome > (rules.maxAnnualIncome ?? 250000)) {
          disqualified = true;
        }
      } else if (!rules.maxAnnualIncome || profile.annualIncome === undefined) {
        missingOrCheckItems.push(`Check ${rules.rationCardTypes.join('/')} Ration Card`);
      }
    }

    // 6. Land holding check
    if (rules.maxLandAcres !== undefined && profile.landAcres !== undefined) {
      if (profile.landAcres <= rules.maxLandAcres) {
        score += 10;
        matchedReasons.push(`Landholding (${profile.landAcres} acres) qualifies as small/marginal`);
      } else {
        disqualified = true;
      }
    }

    // 7. State match check
    if (rules.states && !rules.states.includes('ALL')) {
      if (profile.state) {
        const normalized = profile.state.toLowerCase();
        const matchedState = rules.states.some((s) => s.toLowerCase() === normalized);
        if (matchedState) {
          score += 12;
          matchedReasons.push(`State-specific scheme for ${profile.state}`);
        } else {
          disqualified = true;
        }
      } else {
        missingOrCheckItems.push(`Confirm residence in ${rules.states.join(' / ')}`);
      }
    }

    if (disqualified) continue;
    if (matchedReasons.length === 0) continue;

    const clampedScore = Math.min(99, Math.max(45, score));
    const status: SchemeMatchResult['status'] =
      clampedScore >= 78 && missingOrCheckItems.length === 0
        ? 'eligible'
        : clampedScore >= 65
          ? 'likely'
          : 'partial';

    const documentChecklist = scheme.requiredDocuments.map((docItem) => ({
      id: docItem.id,
      label: docItem.label[lang] || docItem.label.en,
      status: isDocumentVerified(docItem.id, profile) ? ('verified' as const) : ('needed' as const),
    }));

    results.push({
      scheme,
      status,
      score: clampedScore,
      matchedReasons,
      missingOrCheckItems,
      documentChecklist,
    });
  }

  return results.sort((a, b) => b.score - a.score);
}
