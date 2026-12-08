import type {
  CitizenEligibilityProfile,
  EligibilityEvaluation,
  KnowledgeItem,
  SupportedLanguage,
} from '../types/domain';

function tText(
  lang: SupportedLanguage,
  te: string,
  en: string,
  hi: string
): string {
  if (lang === 'te') return te;
  if (lang === 'hi') return hi;
  return en;
}

/**
 * Evaluates a citizen or student profile against a KnowledgeItem's verified rules.
 * Explicitly separates satisfied conditions, unsatisfied conditions, and missing information.
 * Never claims an official government eligibility decision.
 */
export function evaluateEligibility(
  item: KnowledgeItem,
  profile: CitizenEligibilityProfile,
  lang: SupportedLanguage = 'te'
): EligibilityEvaluation {
  const r = item.rules;
  const satisfied: string[] = [];
  const unsatisfied: string[] = [];
  const missing: string[] = [];

  // 1. State check
  if (r.allowedStates.length > 0) {
    if (!profile.state) {
      missing.push(
        tText(
          lang,
          'నివాస రాష్ట్రం వివరాలు అవసరం',
          'State of residence not provided',
          'निवास राज्य की जानकारी आवश्यक है'
        )
      );
    } else if (
      r.allowedStates.some((s) => s.toLowerCase() === profile.state!.toLowerCase())
    ) {
      satisfied.push(
        tText(
          lang,
          `రాష్ట్ర నియమం సరిపోయింది (${profile.state})`,
          `Residency matches (${profile.state})`,
          `राज्य पात्रता मेल खाती है (${profile.state})`
        )
      );
    } else {
      unsatisfied.push(
        tText(
          lang,
          `ఈ పథకం ${r.allowedStates.join(', ')} నివాసులకు మాత్రమే`,
          `Restricted to residents of ${r.allowedStates.join(', ')}`,
          `यह योजना केवल ${r.allowedStates.join(', ')} के निवासियों के लिए है`
        )
      );
    }
  }

  // 2. Age check
  if (r.minAge !== undefined || r.maxAge !== undefined) {
    if (profile.age === undefined || profile.age === '') {
      missing.push(
        tText(lang, 'వయస్సు వివరాలు అవసరం', 'Age not provided', 'आयु की जानकारी आवश्यक है')
      );
    } else {
      const ageNum = Number(profile.age);
      const minOk = r.minAge === undefined || ageNum >= r.minAge;
      const maxOk = r.maxAge === undefined || ageNum <= r.maxAge;
      if (minOk && maxOk) {
        satisfied.push(
          tText(
            lang,
            `వయస్సు (${ageNum}) నిబంధనకు సరిపోయింది`,
            `Age (${ageNum}) meets requirement`,
            `आयु (${ageNum}) पात्रता मानदंड के अनुरूप है`
          )
        );
      } else {
        unsatisfied.push(
          tText(
            lang,
            `వయస్సు ${r.minAge ?? 0}–${r.maxAge ?? '100+'} మధ్య ఉండాలి`,
            `Age must be between ${r.minAge ?? 0} and ${r.maxAge ?? '100+'}`,
            `आयु ${r.minAge ?? 0} से ${r.maxAge ?? '100+'} के बीच होनी चाहिए`
          )
        );
      }
    }
  }

  // 3. Income check
  if (r.maxAnnualIncome !== undefined) {
    if (profile.annualIncome === undefined || profile.annualIncome === '') {
      missing.push(
        tText(
          lang,
          'కుటుంబ వార్షిక ఆదాయం వివరాలు అవసరం',
          'Annual household income not provided',
          'वार्षिक पारिवारिक आय की जानकारी आवश्यक है'
        )
      );
    } else {
      const inc = Number(profile.annualIncome);
      if (inc <= r.maxAnnualIncome) {
        satisfied.push(
          tText(
            lang,
            `వార్షిక ఆదాయం ₹${r.maxAnnualIncome.toLocaleString('en-IN')} పరిమితిలో ఉంది`,
            `Annual income is within ₹${r.maxAnnualIncome.toLocaleString('en-IN')} limit`,
            `वार्षिक आय ₹${r.maxAnnualIncome.toLocaleString('en-IN')} सीमा के भीतर है`
          )
        );
      } else {
        unsatisfied.push(
          tText(
            lang,
            `వార్షిక ఆదాయం ₹${r.maxAnnualIncome.toLocaleString('en-IN')} పరిమితిని మించింది`,
            `Annual income exceeds ₹${r.maxAnnualIncome.toLocaleString('en-IN')} ceiling`,
            `वार्षिक आय ₹${r.maxAnnualIncome.toLocaleString('en-IN')} सीमा से अधिक है`
          )
        );
      }
    }
  }

  // 4. Occupation check
  if (r.occupations.length > 0) {
    if (!profile.occupation) {
      missing.push(
        tText(lang, 'వృత్తి వివరాలు అవసరం', 'Occupation not provided', 'व्यवसाय की जानकारी आवश्यक है')
      );
    } else if (r.occupations.includes(profile.occupation)) {
      satisfied.push(
        tText(
          lang,
          `వృత్తి (${profile.occupation}) అర్హత వర్గానికి సరిపోయింది`,
          `Occupation (${profile.occupation}) matches target group`,
          `व्यवसाय (${profile.occupation}) लक्षित वर्ग से मेल खाता है`
        )
      );
    } else {
      unsatisfied.push(
        tText(
          lang,
          `ఈ పథకం నిర్దేశిత వృత్తి (${r.occupations.join(', ')}) కోసం`,
          `Intended for occupations: ${r.occupations.join(', ')}`,
          `यह योजना केवल निर्धारित व्यवसाय (${r.occupations.join(', ')}) के लिए है`
        )
      );
    }
  }

  // 5. Education level & institution type (for scholarships)
  if (r.educationLevels.length > 0) {
    if (!profile.educationLevel) {
      missing.push(
        tText(
          lang,
          'విద్యార్థి చదువుతున్న స్థాయి అవసరం',
          'Current education level not provided',
          'वर्तमान शिक्षा स्तर की जानकारी आवश्यक है'
        )
      );
    } else if (r.educationLevels.includes(profile.educationLevel)) {
      satisfied.push(
        tText(
          lang,
          `విద్యా స్థాయి (${profile.educationLevel}) సరిపోయింది`,
          `Education level (${profile.educationLevel}) matches`,
          `शिक्षा स्तर (${profile.educationLevel}) मेल खाता है`
        )
      );
    } else {
      unsatisfied.push(
        tText(
          lang,
          `అర్హత గల విద్యా స్థాయిలు: ${r.educationLevels.join(', ')}`,
          `Requires education level: ${r.educationLevels.join(', ')}`,
          `आवश्यक शिक्षा स्तर: ${r.educationLevels.join(', ')}`
        )
      );
    }
  }

  if (r.institutionTypes.length > 0 && profile.institutionType) {
    if (r.institutionTypes.includes(profile.institutionType)) {
      satisfied.push(
        tText(
          lang,
          `సంస్థ రకం (${profile.institutionType}) సరిపోయింది`,
          `Institution type (${profile.institutionType}) eligible`,
          `संस्थान प्रकार (${profile.institutionType}) पात्र है`
        )
      );
    } else {
      unsatisfied.push(
        tText(
          lang,
          `కేవలం ${r.institutionTypes.join(' / ')} సంస్థల విద్యార్థులకు మాత్రమే`,
          `Limited to ${r.institutionTypes.join(' / ')} institutions`,
          `केवल ${r.institutionTypes.join(' / ')} संस्थानों के लिए`
        )
      );
    }
  }

  if (r.minAcademicPercentage !== undefined) {
    if (profile.academicPercentage === undefined || profile.academicPercentage === '') {
      missing.push(
        tText(
          lang,
          'గత పరీక్ష మార్కుల శాతం అవసరం',
          'Previous exam percentage not provided',
          'पिछली परीक्षा के अंकों का प्रतिशत आवश्यक है'
        )
      );
    } else if (Number(profile.academicPercentage) >= r.minAcademicPercentage) {
      satisfied.push(
        tText(
          lang,
          `మార్కుల శాతం (${profile.academicPercentage}%) కనీస అర్హతను మించింది`,
          `Academic score (${profile.academicPercentage}%) meets minimum ${r.minAcademicPercentage}%`,
          `अंक (${profile.academicPercentage}%) न्यूनतम ${r.minAcademicPercentage}% मानदंड को पूरा करते हैं`
        )
      );
    } else {
      unsatisfied.push(
        tText(
          lang,
          `కనీసం ${r.minAcademicPercentage}% మార్కులు అవసరం`,
          `Minimum ${r.minAcademicPercentage}% academic score required`,
          `न्यूनतम ${r.minAcademicPercentage}% अंक आवश्यक हैं`
        )
      );
    }
  }

  // 6. Gender filter
  if (r.genderFilter !== 'all') {
    if (!profile.gender) {
      missing.push(
        tText(lang, 'లింగ వివరాలు అవసరం', 'Gender not provided', 'लिंग की जानकारी आवश्यक है')
      );
    } else if (profile.gender === r.genderFilter) {
      satisfied.push(
        tText(
          lang,
          'లబ్ధిదారు వర్గ నియమం సరిపోయింది',
          'Beneficiary gender criteria matched',
          'लाभार्थी वर्ग मानदंड मेल खाता है'
        )
      );
    } else {
      unsatisfied.push(
        tText(
          lang,
          'ఈ పథకం మహిళా లబ్ధిదారులకు మాత్రమే',
          'Restricted to female beneficiaries',
          'यह योजना केवल महिला लाभार्थियों के लिए है'
        )
      );
    }
  }

  // 7. Landholding & Rice Card
  if (r.requireLandholding) {
    if (profile.hasLandholding === null || profile.hasLandholding === undefined) {
      missing.push(
        tText(
          lang,
          'వ్యవసాయ భూమి / కౌలు వివరాలు అవసరం',
          'Agricultural landholding status not provided',
          'कृषि भूमि स्वामित्व की जानकारी आवश्यक है'
        )
      );
    } else if (profile.hasLandholding) {
      satisfied.push(
        tText(lang, 'వ్యవసాయ భూమి నిబంధన సరిపోయింది', 'Landholding requirement met', 'भूमि धारिता मानदंड पूरा')
      );
    } else {
      unsatisfied.push(
        tText(
          lang,
          'వ్యవసాయ భూమి / కౌలు పత్రాలు అవసరం',
          'Requires cultivable landholding or verified cultivator record',
          'कृषि भूमि स्वामित्व अभिलेख आवश्यक है'
        )
      );
    }
  }

  if (r.requireRiceOrBplCard) {
    if (profile.hasRiceOrBplCard === null || profile.hasRiceOrBplCard === undefined) {
      missing.push(
        tText(
          lang,
          'బియ్యం / BPL కార్డు వివరాలు అవసరం',
          'Rice / BPL Card status not provided',
          'राइस / बीपीएल कार्ड की स्थिति आवश्यक है'
        )
      );
    } else if (profile.hasRiceOrBplCard) {
      satisfied.push(
        tText(lang, 'బియ్యం / BPL కార్డు ఉంది', 'Rice / BPL Card requirement met', 'राइस/बीपीएल कार्ड मानदंड पूरा')
      );
    } else {
      unsatisfied.push(
        tText(
          lang,
          'అర్హమైన బియ్యం / BPL కార్డు అవసరం',
          'Requires an eligible Rice / BPL Card',
          'पात्र राइस / बीपीएल कार्ड आवश्यक है'
        )
      );
    }
  }

  const outcome =
    unsatisfied.length > 0
      ? 'potentially_not_eligible'
      : missing.length > 0
        ? 'more_info_required'
        : 'potentially_eligible';

  return {
    item,
    outcome,
    satisfiedConditions: satisfied,
    unsatisfiedConditions: unsatisfied,
    missingInformation: missing,
  };
}
