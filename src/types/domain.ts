export type SupportedLanguage = 'te' | 'en' | 'hi';

export type UserRole = 'citizen' | 'reviewer' | 'administrator';

export type KnowledgeServiceType = 'welfare_scheme' | 'educational_assistance';
export type GovernmentLevel = 'central' | 'state' | 'joint';

export type VerificationStatus =
  | 'verified'
  | 'partially_verified'
  | 'pending_verification'
  | 'inactive'
  | 'temporarily_closed'
  | 'outdated';

export type SectorSlug =
  | 'farmers_agriculture'
  | 'education_students'
  | 'housing_household'
  | 'healthcare_medical'
  | 'senior_social_security'
  | 'women_child'
  | 'employment_skills'
  | 'financial_inclusion';

export type BenefitType =
  | 'direct_cash_assistance'
  | 'scholarship'
  | 'fee_reimbursement'
  | 'pension'
  | 'insurance'
  | 'subsidy'
  | 'institutional_loan'
  | 'employment_guarantee'
  | 'in_kind_benefit'
  | 'skill_training'
  | 'savings_scheme';

export type ApplicationStatus =
  | 'ongoing'
  | 'application_window_open'
  | 'application_window_closed'
  | 'seasonal_application'
  | 'institution_based'
  | 'offline_registration'
  | 'to_be_announced'
  | 'not_applicable'
  | 'requires_confirmation';

export type ApplicationMode =
  | 'online'
  | 'offline'
  | 'csc'
  | 'gram_panchayat'
  | 'village_secretariat'
  | 'educational_institution'
  | 'bank'
  | 'department_office'
  | 'multiple_channels';

export type WelfareCategory = SectorSlug;
export type EducationCategory =
  | 'school_scholarship'
  | 'intermediate_scholarship'
  | 'diploma_scholarship'
  | 'undergraduate_scholarship'
  | 'postgraduate_scholarship'
  | 'professional_course'
  | 'merit_assistance'
  | 'need_based_assistance'
  | 'fee_reimbursement'
  | 'other_education';

export type KnowledgeCategory = SectorSlug | EducationCategory | string;

export interface SchemeDocumentItem {
  documentName: string;
  documentNameTe?: string;
  documentDescription: string;
  mandatoryOrOptional: 'mandatory' | 'optional' | 'conditional';
  applicableBeneficiaryType: string;
  verificationNotes?: string;
}

export interface SchemeSourceItem {
  officialSourceName: string;
  officialSourceUrl: string;
  officialGuidelinesUrl?: string;
  officialNotificationUrl?: string;
  sourceDocumentName: string;
  sourcePublicationDate?: string | null;
  sourceLastUpdated?: string | null;
  lastVerifiedAt: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string;
}

export interface EligibilityRule {
  minAge?: number;
  maxAge?: number;
  maxAnnualIncome?: number;
  occupations: string[];
  educationLevels: string[];
  institutionTypes: string[];
  allowedStates: string[];
  requireRiceOrBplCard: boolean;
  requireLandholding: boolean;
  genderFilter: 'all' | 'female' | 'male';
  minAcademicPercentage?: number;
}

export interface KnowledgeItem {
  id: string;
  slug: string;
  shortName: string;
  serviceType: KnowledgeServiceType;
  /** Primary sector + optional secondary sectors (multi-category mapping without duplicates) */
  sectors: SectorSlug[];
  officialSchemeName: string;
  officialSchemeNameTe: string;
  officialSchemeNameHi: string;
  category: KnowledgeCategory;
  subcategory: string;
  schemeType: string;
  governmentLevel: GovernmentLevel;
  state: string;
  responsibleMinistry: string;
  department: string;
  departmentTe: string;
  departmentHi: string;
  description: string;
  descriptionTe: string;
  descriptionHi: string;
  fullDescription: string;
  targetBeneficiaries: string;
  targetBeneficiariesTe: string;
  targetBeneficiariesHi: string;

  // Structured Eligibility
  eligibleAgeMinimum: number | null;
  eligibleAgeMaximum: number | null;
  genderRequirement: string;
  occupationRequirement: string;
  educationRequirement: string;
  incomeRequirements: string;
  incomeRequirementsTe: string;
  incomeRequirementsHi: string;
  residenceRequirement: string;
  categoryRequirement: string;
  landholdingRequirement: string;
  eligibilityConditions: string[];
  eligibilityConditionsTe: string[];
  eligibilityConditionsHi: string[];
  exclusionConditions: string[];

  // Structured Benefits
  benefitType: BenefitType;
  benefitAmount: string;
  benefitFrequency: string;
  benefitDuration: string;
  paymentMethod: string;
  benefits: string;
  benefitsTe: string;
  benefitsHi: string;
  additionalBenefits?: string;
  benefitConditions?: string;

  // Structured Application Info
  applicationStatus: ApplicationStatus;
  applicationDeadline: string | null;
  applicationMode: ApplicationMode;
  registrationMethod: string;
  applicationProcedure: string[];
  applicationProcedureTe: string[];
  applicationProcedureHi: string[];
  officialApplicationUrl: string | null;
  officialStatusTrackingUrl?: string | null;
  officialGuidelinesUrl?: string | null;
  officialSourceUrl: string;
  offlineApplicationLocations: string;
  responsibleAuthority: string;
  helplineNumber?: string;

  // Structured Documents & Sources
  documentsDetailed: SchemeDocumentItem[];
  requiredDocuments: string[];
  requiredDocumentsTe: string[];
  requiredDocumentsHi: string[];
  sourcesDetailed: SchemeSourceItem[];
  sourceDocument: string;
  lastVerifiedAt: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string;
  isPopular: boolean;
  rules: EligibilityRule;
}

export type EligibilityOutcome =
  | 'potentially_eligible'
  | 'potentially_not_eligible'
  | 'more_info_required';

export interface CitizenEligibilityProfile {
  state?: string;
  district?: string;
  age?: number | '';
  occupation?: 'farmer' | 'student' | 'homemaker' | 'worker' | 'unemployed' | 'retired' | 'other' | '';
  educationLevel?: 'school' | 'intermediate' | 'diploma' | 'ug' | 'pg' | 'professional' | 'none' | '';
  course?: string;
  academicYear?: string;
  institutionType?: 'government' | 'aided' | 'private' | '';
  annualIncome?: number | '';
  academicPercentage?: number | '';
  gender?: 'female' | 'male' | 'other' | '';
  hasRiceOrBplCard?: boolean | null;
  hasLandholding?: boolean | null;
  hasDisability?: boolean | null;
}

export interface EligibilityEvaluation {
  item: KnowledgeItem;
  outcome: EligibilityOutcome;
  satisfiedConditions: string[];
  unsatisfiedConditions: string[];
  missingInformation: string[];
}

export interface AssistantCitation {
  title: string;
  url: string;
  verifiedAt?: string;
}

export interface UploadedDocumentContext {
  fileName: string;
  mimeType: string;
  about: string;
  eligibilityConditions: string[];
  requiredDocuments: string[];
  importantDates: string[];
  applicationSteps: string[];
  citations: string[];
  directExtracts: string[];
  rawExtractedText: string;
  conflictWarning?: string;
  sourceMode: 'ai_server' | 'offline_extractor';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  detectedLanguage?: SupportedLanguage;
  sources?: AssistantCitation[];
  nextActions?: {
    labelTe: string;
    labelEn: string;
    labelHi: string;
    route: string;
  }[];
  mode?: 'grounded_ai' | 'offline_kb';
  isError?: boolean;
}

export interface UserProfile {
  id: string;
  role: UserRole;
  fullName: string;
  preferredLanguage: SupportedLanguage;
  isSuspended: boolean;
}

export interface CitizenFeedbackEntry {
  id: string;
  knowledgeItemId?: string;
  knowledgeItemName?: string;
  rating?: number;
  feedbackType: 'accuracy' | 'outdated_link' | 'helpful' | 'ai_quality';
  comment: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

export interface AiErrorLogEntry {
  id: string;
  endpoint: string;
  language: SupportedLanguage;
  errorCode: string;
  errorMessage: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface DistrictOption {
  code: string;
  nameEn: string;
  nameTe: string;
}
