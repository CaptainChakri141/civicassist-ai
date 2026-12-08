import { CENTRALIZED_KNOWLEDGE_BASE } from '../data/knowledgeBase';
import { getSupabaseClient } from '../lib/supabase';
import type {
  ApplicationStatus,
  BenefitType,
  CitizenFeedbackEntry,
  KnowledgeItem,
  KnowledgeServiceType,
  SectorSlug,
} from '../types/domain';

const KB_CACHE_KEY = 'civicassist_v2_kb_cache';
const ADMIN_OVERRIDES_KEY = 'civicassist_v2_kb_admin_overrides';
const DEV_FEEDBACK_KEY = 'civicassist_v2_dev_feedback';

export interface KnowledgeSearchFilters {
  category?: string;
  sector?: SectorSlug | 'ALL';
  governmentLevel?: string;
  beneficiary?: string;
  applicationStatus?: ApplicationStatus | 'ALL';
  benefitType?: BenefitType | 'ALL';
  state?: string;
  occupation?: string;
  educationLevel?: string;
  department?: string;
}

export async function getAllKnowledgeItems(
  serviceType?: KnowledgeServiceType,
  options?: { includeInactive?: boolean }
): Promise<KnowledgeItem[]> {
  const localOverrides = loadAdminOverrides();
  const baseMerged = mergeKnowledgeItems(CENTRALIZED_KNOWLEDGE_BASE, localOverrides);

  const supabase = getSupabaseClient();
  let items = baseMerged;

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('knowledge_items')
        .select(
          '*, eligibility_rules(*), scheme_category_mapping(scheme_categories(slug)), scheme_eligibility(*), scheme_benefits(*), scheme_documents(*), scheme_application_steps(*), scheme_sources(*)'
        )
        .order('is_popular', { ascending: false });

      if (!error && data && data.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const dbItems = data.map((row: any) => mapDbRowToKnowledgeItem(row));
        // Preserve static structured seed items not yet pushed to DB, prioritizing DB + local admin overrides
        items = mergeKnowledgeItems(CENTRALIZED_KNOWLEDGE_BASE, [...dbItems, ...localOverrides]);
        cacheKnowledgeItems(items);
      } else {
        const cached = loadCachedKnowledgeItems();
        items = cached ? mergeKnowledgeItems(CENTRALIZED_KNOWLEDGE_BASE, cached) : baseMerged;
      }
    } catch {
      const cached = loadCachedKnowledgeItems();
      items = cached ? mergeKnowledgeItems(CENTRALIZED_KNOWLEDGE_BASE, cached) : baseMerged;
    }
  } else {
    cacheKnowledgeItems(baseMerged);
  }

  const visibleItems = options?.includeInactive
    ? items
    : items.filter((item) => item.verificationStatus !== 'inactive');

  return serviceType ? visibleItems.filter((i) => i.serviceType === serviceType) : visibleItems;
}

export function searchKnowledgeItems(
  items: KnowledgeItem[],
  query: string,
  filters?: KnowledgeSearchFilters
): KnowledgeItem[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  return items.filter((item) => {
    const activeSector = filters?.sector ?? filters?.category;
    if (activeSector && activeSector !== 'ALL') {
      const matchesSector =
        item.sectors?.includes(activeSector as SectorSlug) || item.category === activeSector;
      if (!matchesSector) {
        return false;
      }
    }
    if (
      filters?.governmentLevel &&
      filters.governmentLevel !== 'ALL' &&
      item.governmentLevel !== filters.governmentLevel
    ) {
      return false;
    }
    if (
      filters?.applicationStatus &&
      filters.applicationStatus !== 'ALL' &&
      item.applicationStatus !== filters.applicationStatus
    ) {
      return false;
    }
    if (
      filters?.benefitType &&
      filters.benefitType !== 'ALL' &&
      item.benefitType !== filters.benefitType
    ) {
      return false;
    }
    if (filters?.state && filters.state !== 'ALL') {
      const s = filters.state.toLowerCase();
      const itemState = item.state.toLowerCase();
      if (s === 'andhra pradesh') {
        if (!itemState.includes('andhra') && !itemState.includes('all india')) {
          return false;
        }
      } else if (!itemState.includes(s)) {
        return false;
      }
    }
    if (filters?.occupation && filters.occupation !== 'ALL') {
      const occ = filters.occupation.toLowerCase();
      const occMatch =
        item.rules.occupations.length === 0 ||
        item.rules.occupations.some((o) => o.toLowerCase() === occ) ||
        item.occupationRequirement.toLowerCase().includes(occ);
      if (!occMatch) return false;
    }
    if (filters?.educationLevel && filters.educationLevel !== 'ALL') {
      const edu = filters.educationLevel.toLowerCase();
      const eduMatch =
        item.rules.educationLevels.length === 0 ||
        item.rules.educationLevels.some((e) => e.toLowerCase() === edu) ||
        item.educationRequirement.toLowerCase().includes(edu);
      if (!eduMatch) return false;
    }
    if (filters?.department && filters.department !== 'ALL') {
      const dept = filters.department.toLowerCase();
      if (
        !item.department.toLowerCase().includes(dept) &&
        !item.responsibleMinistry.toLowerCase().includes(dept)
      ) {
        return false;
      }
    }
    if (filters?.beneficiary && filters.beneficiary !== 'ALL') {
      const bText =
        `${item.targetBeneficiaries} ${item.targetBeneficiariesTe} ${item.category} ${item.sectors.join(' ')}`.toLowerCase();
      if (!bText.includes(filters.beneficiary.toLowerCase())) {
        return false;
      }
    }

    if (tokens.length === 0) return true;

    const haystack = [
      item.shortName,
      item.officialSchemeName,
      item.officialSchemeNameTe,
      item.officialSchemeNameHi,
      item.description,
      item.descriptionTe,
      item.descriptionHi,
      item.fullDescription,
      item.category,
      ...(item.sectors ?? []),
      item.subcategory,
      item.department,
      item.responsibleMinistry,
      item.targetBeneficiaries,
      item.targetBeneficiariesTe,
      item.occupationRequirement,
      item.educationRequirement,
      item.benefits,
      item.benefitsTe,
      item.benefitAmount,
    ]
      .join(' ')
      .toLowerCase();

    return tokens.some((tok) => haystack.includes(tok));
  });
}

export function saveAdminKnowledgeOverride(item: KnowledgeItem): void {
  const existing = loadAdminOverrides().filter((i) => i.id !== item.id);
  try {
    localStorage.setItem(ADMIN_OVERRIDES_KEY, JSON.stringify([item, ...existing]));
  } catch {
    // Ignore quota errors
  }
}

export async function submitCitizenFeedback(params: {
  knowledgeItemId?: string;
  knowledgeItemName?: string;
  rating?: number;
  feedbackType: CitizenFeedbackEntry['feedbackType'];
  comment: string;
}): Promise<CitizenFeedbackEntry> {
  const entry: CitizenFeedbackEntry = {
    id: `fb-${Date.now()}`,
    knowledgeItemId: params.knowledgeItemId,
    knowledgeItemName: params.knowledgeItemName,
    rating: params.rating,
    feedbackType: params.feedbackType,
    comment: params.comment.trim(),
    status: 'open',
    createdAt: new Date().toISOString(),
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('citizen_feedback').insert({
        knowledge_item_id: params.knowledgeItemId ?? null,
        rating: params.rating ?? null,
        feedback_type: params.feedbackType,
        comment: entry.comment,
      });
    } catch {
      // Also preserve locally if offline
    }
  }

  try {
    const raw = localStorage.getItem(DEV_FEEDBACK_KEY);
    const list: CitizenFeedbackEntry[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(DEV_FEEDBACK_KEY, JSON.stringify([entry, ...list].slice(0, 100)));
  } catch {
    // Ignore
  }

  return entry;
}

function loadAdminOverrides(): KnowledgeItem[] {
  try {
    const raw = localStorage.getItem(ADMIN_OVERRIDES_KEY);
    return raw ? (JSON.parse(raw) as KnowledgeItem[]) : [];
  } catch {
    return [];
  }
}

function mergeKnowledgeItems(base: KnowledgeItem[], overrides: KnowledgeItem[]): KnowledgeItem[] {
  const map = new Map<string, KnowledgeItem>();
  base.forEach((item) => map.set(item.slug || item.id, item));
  overrides.forEach((item) => map.set(item.slug || item.id, item));
  return Array.from(map.values());
}

function cacheKnowledgeItems(items: KnowledgeItem[]): void {
  try {
    localStorage.setItem(KB_CACHE_KEY, JSON.stringify(items));
  } catch {
    // Ignore
  }
}

function loadCachedKnowledgeItems(): KnowledgeItem[] | null {
  try {
    const raw = localStorage.getItem(KB_CACHE_KEY);
    return raw ? (JSON.parse(raw) as KnowledgeItem[]) : null;
  } catch {
    return null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbRowToKnowledgeItem(row: any): KnowledgeItem {
  const r = Array.isArray(row.eligibility_rules) ? row.eligibility_rules[0] : row.eligibility_rules;
  const elig = Array.isArray(row.scheme_eligibility)
    ? row.scheme_eligibility[0]
    : row.scheme_eligibility;
  const ben = Array.isArray(row.scheme_benefits) ? row.scheme_benefits[0] : row.scheme_benefits;
  const mappedSectors: SectorSlug[] = Array.isArray(row.scheme_category_mapping)
    ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
      row.scheme_category_mapping
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((m: any) => m?.scheme_categories?.slug)
        .filter(Boolean)
    : [];

  const fallbackSector: SectorSlug = (
    [
      'farmers_agriculture',
      'education_students',
      'housing_household',
      'healthcare_medical',
      'senior_social_security',
      'women_child',
      'employment_skills',
      'financial_inclusion',
    ].includes(row.category)
      ? row.category
      : row.service_type === 'educational_assistance'
        ? 'education_students'
        : 'farmers_agriculture'
  ) as SectorSlug;

  const docsDetailed = Array.isArray(row.scheme_documents)
    ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
      row.scheme_documents.map((d: any) => ({
        documentName: d.document_name,
        documentNameTe: d.document_name_te ?? '',
        documentDescription: d.document_description ?? '',
        mandatoryOrOptional: d.mandatory_or_optional ?? 'mandatory',
        applicableBeneficiaryType: d.applicable_beneficiary_type ?? 'All applicants',
        verificationNotes: d.verification_notes ?? '',
      }))
    : [];

  const sourcesDetailed = Array.isArray(row.scheme_sources)
    ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
      row.scheme_sources.map((s: any) => ({
        officialSourceName: s.official_source_name,
        officialSourceUrl: s.official_source_url,
        officialGuidelinesUrl: s.official_guidelines_url ?? undefined,
        officialNotificationUrl: s.official_notification_url ?? undefined,
        sourceDocumentName: s.source_document_name ?? '',
        sourcePublicationDate: s.source_publication_date ?? null,
        sourceLastUpdated: s.source_last_updated ?? null,
        lastVerifiedAt: String(s.last_verified_at ?? row.last_verified_at ?? '').slice(0, 10),
        verificationStatus: s.verification_status ?? row.verification_status ?? 'verified',
        verificationNotes: s.verification_notes ?? '',
      }))
    : [];

  return {
    id: row.id,
    slug: row.slug,
    shortName: row.short_name || row.official_scheme_name,
    serviceType: row.service_type,
    sectors: mappedSectors.length > 0 ? mappedSectors : [fallbackSector],
    officialSchemeName: row.official_scheme_name,
    officialSchemeNameTe: row.official_scheme_name_te,
    officialSchemeNameHi: row.official_scheme_name_hi ?? row.official_scheme_name,
    category: row.category,
    subcategory: row.subcategory ?? '',
    schemeType: row.scheme_type ?? 'Welfare Scheme',
    governmentLevel: row.government_level ?? 'state',
    state: row.state ?? 'Andhra Pradesh',
    responsibleMinistry: row.responsible_ministry || row.department || '',
    department: row.department ?? '',
    departmentTe: row.department_te ?? '',
    departmentHi: row.department ?? '',
    description: row.description ?? '',
    descriptionTe: row.description_te ?? '',
    descriptionHi: row.description_hi ?? row.description ?? '',
    fullDescription: row.description ?? '',
    targetBeneficiaries: row.target_beneficiaries ?? '',
    targetBeneficiariesTe: row.target_beneficiaries_te ?? '',
    targetBeneficiariesHi: row.target_beneficiaries ?? '',

    eligibleAgeMinimum: elig?.eligible_age_minimum ?? r?.min_age ?? null,
    eligibleAgeMaximum: elig?.eligible_age_maximum ?? r?.max_age ?? null,
    genderRequirement: elig?.gender_requirement ?? 'All genders',
    occupationRequirement: elig?.occupation_requirement ?? 'Not restricted',
    educationRequirement: elig?.education_requirement ?? 'Not applicable',
    incomeRequirements: elig?.income_requirement ?? row.income_requirements ?? '',
    incomeRequirementsTe: row.income_requirements_te ?? '',
    incomeRequirementsHi: row.income_requirements ?? '',
    residenceRequirement: elig?.residence_requirement ?? row.state ?? 'India',
    categoryRequirement: elig?.category_requirement ?? 'All eligible categories',
    landholdingRequirement: elig?.landholding_requirement ?? 'Not applicable',
    eligibilityConditions: Array.isArray(row.eligibility_conditions) ? row.eligibility_conditions : [],
    eligibilityConditionsTe: Array.isArray(row.eligibility_conditions_te)
      ? row.eligibility_conditions_te
      : [],
    eligibilityConditionsHi: Array.isArray(row.eligibility_conditions) ? row.eligibility_conditions : [],
    exclusionConditions: Array.isArray(elig?.exclusion_conditions) ? elig.exclusion_conditions : [],

    benefitType: ben?.benefit_type ?? row.benefit_type ?? 'direct_cash_assistance',
    benefitAmount: ben?.benefit_amount ?? row.benefit_amount ?? row.benefits ?? '',
    benefitFrequency: ben?.benefit_frequency ?? row.benefit_frequency ?? 'Per scheme cycle',
    benefitDuration: ben?.benefit_duration ?? row.benefit_duration ?? 'Ongoing',
    paymentMethod: ben?.payment_method ?? row.payment_method ?? 'Direct Benefit Transfer (DBT)',
    benefits: row.benefits ?? '',
    benefitsTe: row.benefits_te ?? '',
    benefitsHi: row.benefits_hi ?? row.benefits ?? '',
    additionalBenefits: ben?.additional_benefits ?? '',
    benefitConditions: ben?.benefit_conditions ?? '',

    applicationStatus: row.application_status ?? 'ongoing',
    applicationDeadline: row.application_deadline ?? null,
    applicationMode: row.application_mode ?? 'multiple_channels',
    registrationMethod: 'Official portal or authorized local office',
    applicationProcedure: Array.isArray(row.application_procedure) ? row.application_procedure : [],
    applicationProcedureTe: Array.isArray(row.application_procedure_te)
      ? row.application_procedure_te
      : [],
    applicationProcedureHi: Array.isArray(row.application_procedure) ? row.application_procedure : [],
    officialApplicationUrl: row.official_application_url ?? null,
    officialStatusTrackingUrl: row.official_status_tracking_url ?? null,
    officialGuidelinesUrl: row.official_guidelines_url ?? null,
    officialSourceUrl: row.official_source_url ?? '',
    offlineApplicationLocations: row.offline_application_locations ?? 'CSC / Village Secretariat',
    responsibleAuthority: row.responsible_authority ?? row.department ?? '',
    helplineNumber: row.helpline_number ?? undefined,

    documentsDetailed: docsDetailed,
    requiredDocuments: Array.isArray(row.required_documents) ? row.required_documents : [],
    requiredDocumentsTe: Array.isArray(row.required_documents_te) ? row.required_documents_te : [],
    requiredDocumentsHi: Array.isArray(row.required_documents) ? row.required_documents : [],

    sourcesDetailed,
    sourceDocument: row.source_document ?? '',
    lastVerifiedAt: String(row.last_verified_at ?? '').slice(0, 10),
    verificationStatus: row.verification_status ?? 'verified',
    isPopular: Boolean(row.is_popular),
    rules: r
      ? {
          minAge: r.min_age ?? undefined,
          maxAge: r.max_age ?? undefined,
          maxAnnualIncome: r.max_annual_income ?? undefined,
          occupations: r.occupations ?? [],
          educationLevels: r.education_levels ?? [],
          institutionTypes: r.institution_types ?? [],
          allowedStates: r.allowed_states ?? [],
          requireRiceOrBplCard: Boolean(r.require_rice_or_bpl_card),
          requireLandholding: Boolean(r.require_landholding),
          genderFilter: r.gender_filter ?? 'all',
          minAcademicPercentage: r.min_academic_percentage ?? undefined,
        }
      : {
          occupations: [],
          educationLevels: [],
          institutionTypes: [],
          allowedStates: [],
          requireRiceOrBplCard: false,
          requireLandholding: false,
          genderFilter: 'all',
        },
  };
}
