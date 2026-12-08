import { getSupabaseClient } from '../lib/supabase';
import { isSafeText } from '../lib/validation';
import { getAllKnowledgeItems } from './knowledgeService';
import type {
  AssistantCitation,
  ChatMessage,
  KnowledgeItem,
  SupportedLanguage,
  UploadedDocumentContext,
} from '../types/domain';

const AI_ERRORS_KEY = 'civicassist_v2_ai_errors';

export function detectQueryLanguage(
  text: string,
  fallback: SupportedLanguage
): SupportedLanguage {
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (/[a-zA-Z]/.test(text)) return 'en';
  return fallback;
}

function logAiError(endpoint: string, language: SupportedLanguage, errorCode: string, errorMessage: string): void {
  const entry = {
    id: `aierr-${Date.now()}`,
    endpoint,
    language,
    errorCode,
    errorMessage,
    createdAt: new Date().toISOString(),
  };
  try {
    const raw = localStorage.getItem(AI_ERRORS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    localStorage.setItem(AI_ERRORS_KEY, JSON.stringify([entry, ...list].slice(0, 50)));
  } catch {
    // Ignore storage issues
  }
}

const STOP_WORDS = new Set([
  'what', 'which', 'where', 'when', 'who', 'why', 'how', 'is', 'are', 'was', 'were',
  'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'and', 'or', 'can',
  'do', 'does', 'i', 'my', 'me', 'you', 'your', 'about', 'tell', 'explain', 'give',
  'resident', 'residents', 'india', 'indian', 'citizen', 'citizens', 'scheme', 'schemes',
  'government', 'govt', 'eligible', 'eligibility', 'benefit', 'benefits', 'available',
  'details', 'apply', 'information', 'please', 'need', 'want', 'help',
]);

function hasSector(item: KnowledgeItem, sector: string): boolean {
  return Boolean(item.sectors?.includes(sector as KnowledgeItem['sectors'][number]) || item.category === sector);
}

function scoreAndRetrieve(items: KnowledgeItem[], combinedQuery: string): KnowledgeItem[] {
  const q = combinedQuery.toLowerCase();

  const scored = items.map((item) => {
    let score = 0;
    const text = [
      item.shortName,
      item.officialSchemeName,
      item.officialSchemeNameTe,
      item.officialSchemeNameHi,
      item.description,
      item.descriptionTe,
      item.category,
      ...(item.sectors ?? []),
      item.subcategory,
      item.department,
      item.responsibleMinistry,
      item.targetBeneficiaries,
      item.occupationRequirement,
      item.educationRequirement,
      item.benefits,
      item.benefitAmount,
    ]
      .join(' ')
      .toLowerCase();

    const words = q
      .replace(/[?!.,]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
    for (const w of words) {
      if (/^[a-z0-9-]+$/.test(w)) {
        const rx = new RegExp(`\\b${w}\\b`, 'i');
        if (rx.test(text)) score += 3;
      } else if (text.includes(w)) {
        score += 3;
      }
    }

    // Exact abbreviation/name boost
    if (item.shortName && q.includes(item.shortName.toLowerCase())) {
      score += 8;
    }

    // Multilingual domain matching across the 8 normalized sectors
    if (
      /(farmer|crop|kisan|rythu|annadata|agriculture|రైతు|పంట|వేరుశెనగ|వ్యవసాయ|అన్నదాత|किसान|खेती)/i.test(q) &&
      hasSector(item, 'farmers_agriculture')
    ) {
      score += 6;
    }
    if (
      /(health|hospital|medical|insurance|aarogyasri|ayushman|vaidya|ఆరోగ్య|వైద్య|ఆసుపత్రి|स्वास्थ्य|अस्पताल)/i.test(q) &&
      hasSector(item, 'healthcare_medical')
    ) {
      score += 6;
    }
    if (
      /(pension|senior|old age|widow|disability|udid|sadarem|bharosa|పెన్షన్|పింఛన్|వృద్ధ|వితంతు|దివ్యాంగ|సదరం|पेंशन|वरिष्ठ|विधवा|दिव्यांग)/i.test(q) &&
      hasSector(item, 'senior_social_security')
    ) {
      score += 6;
    }
    if (
      /(scholarship|student|study|college|school|diploma|b\.tech|degree|jnanabhumi|nsp|rtf|mtf|విద్య|స్కాలర్|ఫీజు|కళాశాల|పాఠశాల|छात्रवृत्ति|कॉलेज|स्कूल)/i.test(q) &&
      (item.serviceType === 'educational_assistance' || hasSector(item, 'education_students'))
    ) {
      score += 6;
    }
    if (
      /(women|girl|maternity|pregnant|sukanya|poshan|anganwadi|lpg|gas|deepam|మహిళ|బాలిక|గర్భిణీ|సుకన్య|అంగన్‌వాడీ|గ్యాస్|దీపం|महिला|बालिका|सुकन्या|गैस)/i.test(q) &&
      hasSector(item, 'women_child')
    ) {
      score += 6;
    }
    if (
      /(house|housing|pmay|ration|rice card|ujjwala|nfsa|ఇల్లు|గృహ|రేషన్|బియ్యం|ఆవాస్|आवास|घर|राशन)/i.test(q) &&
      hasSector(item, 'housing_household')
    ) {
      score += 6;
    }
    if (
      /(job|work|employment|skill|mgnreg|shram|vishwakarma|svanidhi|ఉపాధి|పని|నైపుణ్య|కళాకారు|रोजगार|मनरेगा|कौशल)/i.test(q) &&
      hasSector(item, 'employment_skills')
    ) {
      score += 6;
    }
    if (
      /(loan|credit|bank|jan dhan|mudra|stand.?up|atal pension|financial|రుణ|లోన్|బ్యాంకు|జన ధన్|ముద్రా|ऋण|लोन|बैंक|मुद्रा)/i.test(q) &&
      hasSector(item, 'financial_inclusion')
    ) {
      score += 6;
    }
    return { item, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((s) => s.item);
}

export async function askAssistant(params: {
  query: string;
  preferredLanguage: SupportedLanguage;
  history: ChatMessage[];
  documentContext?: UploadedDocumentContext | null;
}): Promise<{
  answer: string;
  detectedLanguage: SupportedLanguage;
  sources: AssistantCitation[];
  nextActions: ChatMessage['nextActions'];
  mode: 'grounded_ai' | 'offline_kb';
}> {
  const { query, preferredLanguage, history, documentContext } = params;

  const safeCheck = isSafeText(query, 1500);
  if (!safeCheck.isValid) {
    throw new Error(safeCheck.error ?? 'Invalid input');
  }

  const detectedLanguage = detectQueryLanguage(query, preferredLanguage);
  const allItems = await getAllKnowledgeItems();

  // Combine recent user turns + current query for multi-turn retrieval
  const recentContextText = [
    ...history.filter((m) => m.role === 'user').slice(-4).map((m) => m.content),
    query,
  ].join(' ');

  const retrieved = scoreAndRetrieve(allItems, recentContextText);
  const supabase = getSupabaseClient();

  if (supabase && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    try {
      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: {
          query: query.trim(),
          language: preferredLanguage,
          history: history.map((m) => ({ role: m.role, content: m.content })),
          documentContext: documentContext ?? null,
          context: retrieved.map((item) => ({
            title:
              preferredLanguage === 'te'
                ? item.officialSchemeNameTe
                : preferredLanguage === 'hi'
                  ? item.officialSchemeNameHi
                  : item.officialSchemeName,
            content: `${item.descriptionTe} | ${item.description} | Dept: ${item.department} | Eligibility: ${item.targetBeneficiaries} | Income: ${item.incomeRequirements} | Benefits (${item.benefitType}): ${item.benefits} | Docs: ${item.requiredDocuments.join(', ')} | Portal: ${item.officialApplicationUrl ?? item.offlineApplicationLocations}`,
            url: item.officialApplicationUrl ?? item.officialSourceUrl,
            verifiedAt: item.lastVerifiedAt,
          })),
        },
      });

      if (!error && data?.answer) {
        return {
          answer: data.answer,
          detectedLanguage,
          sources: retrieved.map((i) => ({
            title: preferredLanguage === 'te' ? i.officialSchemeNameTe : i.officialSchemeName,
            url: i.officialSourceUrl,
            verifiedAt: i.lastVerifiedAt,
          })),
          nextActions: buildNextActions(retrieved, preferredLanguage),
          mode: 'grounded_ai',
        };
      }

      if (error) {
        logAiError('ai-assistant', preferredLanguage, 'EDGE_ERROR', error.message);
      }
    } catch (err) {
      logAiError(
        'ai-assistant',
        preferredLanguage,
        'NETWORK_OR_INVOCATION_ERROR',
        err instanceof Error ? err.message : 'Unknown error'
      );
    }
  }

  return buildGroundedMultiTurnReply({
    query,
    lang: preferredLanguage,
    history,
    retrieved,
    documentContext,
  });
}

function buildGroundedMultiTurnReply(params: {
  query: string;
  lang: SupportedLanguage;
  history: ChatMessage[];
  retrieved: KnowledgeItem[];
  documentContext?: UploadedDocumentContext | null;
}) {
  const { query, lang, history, retrieved, documentContext } = params;
  const q = query.toLowerCase();
  const fullHistoryText = history.map((h) => h.content.toLowerCase()).join(' ');

  // 1. Follow-up question on an uploaded document
  if (documentContext && /(document|notice|circular|deadline|date|doc|eligible|page|పత్రం|తేదీ|అర్హత|दस्तावेज़|तिथि)/i.test(q)) {
    const about = documentContext.about;
    const dates = documentContext.importantDates.join(', ') || (lang === 'te' ? 'పత్రంలో స్పష్టంగా లేదు' : 'Not stated in document');
    const docs = documentContext.requiredDocuments.join(', ') || (lang === 'te' ? 'పత్రంలో స్పష్టంగా లేదు' : 'Not stated in document');

    const answer =
      lang === 'te'
        ? `అప్‌లోడ్ చేసిన పత్రం (${documentContext.fileName}) ఆధారంగా:\n1. సారాంశం: ${about}\n2. ముఖ్యమైన తేదీలు: ${dates}\n3. అవసరమైన పత్రాలు: ${docs}\n4. ఉల్లేఖనలు: ${documentContext.citations.join('; ') || 'అప్‌లోడ్ చేసిన పత్రం'}`
        : lang === 'hi'
          ? `अपलोड किए गए दस्तावेज़ (${documentContext.fileName}) के आधार पर:\n1. सारांश: ${about}\n2. महत्वपूर्ण तिथियां: ${dates}\n3. आवश्यक दस्तावेज़: ${docs}`
          : `Based on your uploaded document (${documentContext.fileName}):\n1. Summary: ${about}\n2. Important dates: ${dates}\n3. Required documents: ${docs}\n4. Citations: ${documentContext.citations.join('; ') || 'Uploaded document text'}`;

    return {
      answer,
      detectedLanguage: lang,
      sources: [],
      nextActions: [],
      mode: 'offline_kb' as const,
    };
  }

  // 2. Multi-turn scholarship guided clarification (matches prompt Section 3.D example!)
  const askedScholarshipBefore =
    /(scholarship|స్కాలర్|छात्रवृत्ति)/i.test(fullHistoryText) ||
    /(scholarship|స్కాలర్|छात्रवृत्ति)/i.test(q);
  const hasEduLevel =
    /(school|intermediate|inter|diploma|degree|b\.tech|btech|ug|pg|పాఠశాల|ఇంటర్|డిప్లొమా|డిగ్రీ|బీటెక్|स्कूल|डिप्लोमा|बीटेक|स्नातक)/i.test(
      `${fullHistoryText} ${q}`
    );
  const hasState =
    /(andhra|ap|telangana|india|ఆంధ్ర|ఏపీ|आंध्र)/i.test(`${fullHistoryText} ${q}`);

  if (askedScholarshipBefore && !hasEduLevel) {
    const answer =
      lang === 'te'
        ? 'మీకు సరిపోయే స్కాలర్‌షిప్‌లు చెప్పడానికి దయచేసి చెప్పండి: మీరు ప్రస్తుతం పాఠశాల, ఇంటర్, డిప్లొమా, బీటెక్ / డిగ్రీ లేదా పీజీలో ఏ స్థాయిలో చదువుతున్నారు?'
        : lang === 'hi'
          ? 'सही छात्रवृत्ति बताने के लिए कृपया बताएं: आप वर्तमान में स्कूल, इंटर, डिप्लोमा, बी.टेक/डिग्री या पीजी में से किस स्तर पर पढ़ाई कर रहे हैं?'
          : 'To find matching scholarships, are you currently studying in school, intermediate, diploma, B.Tech / undergraduate degree, or postgraduate?';

    return {
      answer,
      detectedLanguage: lang,
      sources: [],
      nextActions: [
        {
          labelTe: 'విద్యా సహాయం పేజీ చూడండి',
          labelEn: 'Open Educational Assistance',
          labelHi: 'शैक्षिक सहायता खोलें',
          route: '/education',
        },
      ],
      mode: 'offline_kb' as const,
    };
  }

  if (askedScholarshipBefore && hasEduLevel && !hasState) {
    const answer =
      lang === 'te'
        ? 'ధన్యవాదాలు! మీరు ఏ రాష్ట్రంలో (ఉదా: ఆంధ్రప్రదేశ్) చదువుతున్నారో చెబితే రాష్ట్ర మరియు కేంద్ర స్కాలర్‌షిప్‌ల వివరాలు చూపిస్తాను.'
        : lang === 'hi'
          ? 'धन्यवाद! आप किस राज्य (जैसे आंध्र प्रदेश) में पढ़ाई कर रहे हैं?'
          : 'Thank you! Which state are you studying in (for example, Andhra Pradesh) so I can list both state and central scholarships?';

    return {
      answer,
      detectedLanguage: lang,
      sources: [],
      nextActions: [],
      mode: 'offline_kb' as const,
    };
  }

  // 3. Verified Knowledge Base matches
  if (retrieved.length > 0) {
    const lines = retrieved.map((item, idx) => {
      const title =
        lang === 'te'
          ? item.officialSchemeNameTe
          : lang === 'hi'
            ? item.officialSchemeNameHi
            : item.officialSchemeName;
      const summary =
        lang === 'te' ? item.descriptionTe : lang === 'hi' ? item.descriptionHi : item.description;
      const eligSummary =
        lang === 'te'
          ? `${item.targetBeneficiariesTe} (${item.incomeRequirementsTe})`
          : lang === 'hi'
            ? `${item.targetBeneficiariesHi} (${item.incomeRequirementsHi})`
            : `${item.targetBeneficiaries} (${item.incomeRequirements})`;
      const benefits =
        lang === 'te' ? item.benefitsTe : lang === 'hi' ? item.benefitsHi : item.benefits;
      const docs = (
        lang === 'te'
          ? item.requiredDocumentsTe
          : lang === 'hi'
            ? item.requiredDocumentsHi
            : item.requiredDocuments
      ).join(', ');
      const steps = (
        lang === 'te'
          ? item.applicationProcedureTe
          : lang === 'hi'
            ? item.applicationProcedureHi
            : item.applicationProcedure
      )
        .slice(0, 3)
        .join(' → ');
      const portalInfo = item.officialApplicationUrl
        ? item.officialApplicationUrl
        : `${item.offlineApplicationLocations} (${item.officialSourceUrl})`;

      const lblElig = lang === 'te' ? 'అర్హత' : lang === 'hi' ? 'पात्रता' : 'Eligibility';
      const lblBen = lang === 'te' ? 'ప్రయోజనాలు' : lang === 'hi' ? 'लाभ' : 'Benefits';
      const lblDoc = lang === 'te' ? 'పత్రాలు' : lang === 'hi' ? 'दस्तावेज़' : 'Documents';
      const lblSteps = lang === 'te' ? 'విధానం' : lang === 'hi' ? 'प्रक्रिया' : 'Steps';
      const lblPortal = lang === 'te' ? 'పోర్టల్ / కార్యాలయం' : lang === 'hi' ? 'पोर्टल / कार्यालय' : 'Apply / Info';

      return `${idx + 1}. ${title}\n${summary}\n• ${lblElig}: ${eligSummary}\n• ${lblBen}: ${benefits}\n• ${lblDoc}: ${docs}\n• ${lblSteps}: ${steps}\n• ${lblPortal}: ${portalInfo} [${item.lastVerifiedAt}]`;
    });

    const intro =
      lang === 'te'
        ? 'ధృవీకరించబడిన ప్రభుత్వ సమాచారం ఆధారంగా సంబంధిత పథకాలు:'
        : lang === 'hi'
          ? 'सत्यापित सरकारी जानकारी के आधार पर संबंधित योजनाएं:'
          : 'Based on verified government records, here are the relevant programmes:';

    const note =
      lang === 'te'
        ? '\n\nగమనిక: ఇది సమాచార సహాయం మాత్రమే. తుది అర్హతను సంబంధిత ప్రభుత్వ శాఖ మాత్రమే నిర్ధారిస్తుంది.'
        : lang === 'hi'
          ? '\n\nनोट: यह केवल मार्गदर्शन है; अंतिम पात्रता संबंधित सरकारी विभाग द्वारा तय की जाती है।'
          : '\n\nNote: This is verified guidance only; final eligibility is determined by the official department.';

    return {
      answer: `${intro}\n\n${lines.join('\n\n')}${note}`,
      detectedLanguage: lang,
      sources: retrieved.map((i) => ({
        title: lang === 'te' ? i.officialSchemeNameTe : i.officialSchemeName,
        url: i.officialSourceUrl,
        verifiedAt: i.lastVerifiedAt,
      })),
      nextActions: buildNextActions(retrieved, lang),
      mode: 'offline_kb' as const,
    };
  }

  // 4. Honest uncertainty fallback when no reliable info exists
  const unavailable =
    lang === 'te'
      ? 'మీ ప్రశ్నకు సంబంధించిన ఖచ్చితమైన ధృవీకరించబడిన ప్రభుత్వ సమాచారం మా డేటాబేస్‌లో కనుగొనబడలేదు. దయచేసి ఊహాజనిత సమాచారం కోసం కాకుండా ప్రభుత్వ పథకాలు, విద్యా సహాయం పేజీలు లేదా మీ గ్రామ/వార్డు సచివాలయాన్ని సంప్రదించండి.'
      : lang === 'hi'
        ? 'आपके प्रश्न के लिए सटीक सत्यापित सरकारी जानकारी हमारे डेटाबेस में नहीं मिली। कृपया सरकारी योजनाएं या शैक्षिक सहायता पृष्ठ देखें।'
        : 'I could not find verified official records matching that exact question in our centralized knowledge base. Rather than guessing, please browse Government Schemes, Educational Assistance, or contact your Village/Ward Secretariat.';

  return {
    answer: unavailable,
    detectedLanguage: lang,
    sources: [],
    nextActions: [
      {
        labelTe: 'ప్రభుత్వ పథకాలు చూడండి',
        labelEn: 'Browse Government Schemes',
        labelHi: 'सरकारी योजनाएं देखें',
        route: '/schemes',
      },
      {
        labelTe: 'విద్యా సహాయం చూడండి',
        labelEn: 'Browse Educational Assistance',
        labelHi: 'शैक्षिक सहायता देखें',
        route: '/education',
      },
    ],
    mode: 'offline_kb' as const,
  };
}

function buildNextActions(items: KnowledgeItem[], _lang: SupportedLanguage): ChatMessage['nextActions'] {
  const actions: NonNullable<ChatMessage['nextActions']> = [];
  if (items.some((i) => i.serviceType === 'welfare_scheme')) {
    actions.push({
      labelTe: 'పథకాలు & అర్హత చూడండి',
      labelEn: 'Check Schemes & Eligibility',
      labelHi: 'योजनाएं और पात्रता देखें',
      route: '/schemes',
    });
  }
  if (items.some((i) => i.serviceType === 'educational_assistance')) {
    actions.push({
      labelTe: 'విద్యా సహాయం & డాక్యుమెంట్ లిస్ట్',
      labelEn: 'Open Educational Assistance',
      labelHi: 'शैक्षिक सहायता खोलें',
      route: '/education',
    });
  }
  return actions;
}

export async function processUploadedDocument(params: {
  fileName: string;
  mimeType: string;
  text?: string;
  fileBase64?: string;
  language: SupportedLanguage;
}): Promise<UploadedDocumentContext> {
  const { fileName, mimeType, text = '', fileBase64, language } = params;
  const supabase = getSupabaseClient();

  if (supabase && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    try {
      const { data, error } = await supabase.functions.invoke('document-simplifier', {
        body: { text, fileBase64, mimeType, language },
      });
      if (!error && data?.about) {
        return {
          fileName,
          mimeType,
          about: data.about,
          eligibilityConditions: Array.isArray(data.eligibilityConditions)
            ? data.eligibilityConditions
            : [],
          requiredDocuments: Array.isArray(data.requiredDocuments) ? data.requiredDocuments : [],
          importantDates: Array.isArray(data.importantDates) ? data.importantDates : [],
          applicationSteps: Array.isArray(data.applicationSteps) ? data.applicationSteps : [],
          citations: Array.isArray(data.citations) ? data.citations : [fileName],
          directExtracts: Array.isArray(data.directExtracts) ? data.directExtracts : [],
          rawExtractedText: String(data.rawExtractedText ?? text),
          sourceMode: 'ai_server',
        };
      }
      if (error) {
        logAiError('document-simplifier', language, 'EDGE_ERROR', error.message);
      }
    } catch (err) {
      logAiError(
        'document-simplifier',
        language,
        'INVOCATION_ERROR',
        err instanceof Error ? err.message : 'Unknown error'
      );
    }
  }

  return extractDocumentLocally(fileName, mimeType, text, language, Boolean(fileBase64));
}

function extractDocumentLocally(
  fileName: string,
  mimeType: string,
  rawText: string,
  language: SupportedLanguage,
  hasBinaryFile: boolean
): UploadedDocumentContext {
  const cleaned = rawText.trim();
  const notStated =
    language === 'te'
      ? 'పత్రంలో స్పష్టంగా పేర్కొనబడలేదు.'
      : language === 'hi'
        ? 'दस्तावेज़ में स्पष्ट रूप से नहीं बताया गया।'
        : 'Not stated in the provided text.';

  if (!cleaned && hasBinaryFile) {
    return {
      fileName,
      mimeType,
      about:
        language === 'te'
          ? `ఫైల్ (${fileName}) అటాచ్ చేయబడింది. PDF/ఇమేజ్ OCR కోసం సర్వర్ AI కనెక్షన్ అవసరం లేదా ముఖ్యమైన వాక్యాలను కింద పేస్ట్ చేయండి.`
          : `File (${fileName}) attached. Full PDF/image OCR requires server AI connectivity, or you may paste text lines directly.`,
      eligibilityConditions: [],
      requiredDocuments: [],
      importantDates: [],
      applicationSteps: [],
      citations: [`File: ${fileName}`],
      directExtracts: [],
      rawExtractedText: '',
      sourceMode: 'offline_extractor',
    };
  }

  const sentences = cleaned
    .split(/(?<=[.!?।\n])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 4);

  const monthsEn =
    '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
  const datePattern = new RegExp(
    `(?:\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|\\d{1,2}\\s+${monthsEn}(?:\\s+\\d{4})?|${monthsEn}\\s+\\d{1,2}(?:,?\\s*\\d{4})?|జనవరి|ఫిబ్రవరి|మార్చి|ఏప్రిల్|మే|జూన్|జూలై|ఆగస్టు|సెప్టెంబర్|అక్టోబర్|నవంబర్|డిసెంబర్)`,
    'gi'
  );
  const dateMatches = cleaned.match(datePattern) ?? [];

  const docLines = sentences.filter((s) =>
    /(aadhaar|ration|rice card|passbook|income|certificate|bonafide|marks|ఆధార్|బియ్యం కార్డు|బ్యాంకు|సర్టిఫికెట్|आधार|प्रमाण)/i.test(
      s
    )
  );
  const eligLines = sentences.filter((s) =>
    /(eligible|eligibility|income|age|student|farmer|woman|అర్హత|ఆదాయం|వయస్సు|రైతు|విద్యార్థి|पात्र|आय|आयु)/i.test(
      s
    )
  );
  const stepLines = sentences.filter((s) =>
    /(apply|submit|visit|portal|sachivalayam|rsk|దరఖాస్తు|సచివాలయం|పోర్టల్|आवेदन|पोर्टल)/i.test(
      s
    )
  );

  return {
    fileName,
    mimeType,
    about: sentences[0] ?? notStated,
    eligibilityConditions: eligLines.length > 0 ? eligLines : [notStated],
    requiredDocuments: docLines.length > 0 ? docLines : [notStated],
    importantDates: dateMatches.length > 0 ? dateMatches : [notStated],
    applicationSteps: stepLines.length > 0 ? stepLines : sentences.slice(0, 2),
    citations: sentences.slice(0, 2).map((_, idx) => `Section ${idx + 1} (${fileName})`),
    directExtracts: sentences.slice(0, 4),
    rawExtractedText: cleaned,
    sourceMode: 'offline_extractor',
  };
}

export function getAiErrorLogs() {
  try {
    const raw = localStorage.getItem(AI_ERRORS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
