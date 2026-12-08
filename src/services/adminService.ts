import { validateSchemeVerificationRules } from '../lib/validation';
import { getSupabaseClient } from '../lib/supabase';
import type {
  AiErrorLogEntry,
  AuditLogEntry,
  CitizenFeedbackEntry,
  KnowledgeItem,
  UserProfile,
  VerificationStatus,
} from '../types/domain';
import { getAiErrorLogs } from './assistantService';
import { saveAdminKnowledgeOverride } from './knowledgeService';

const DEV_AUDIT_KEY = 'civicassist_v2_dev_audit_logs';
const DEV_FEEDBACK_KEY = 'civicassist_v2_dev_feedback';

export async function adminUpsertKnowledgeItem(
  item: KnowledgeItem,
  actor: UserProfile
): Promise<boolean> {
  if (actor.role === 'citizen') {
    throw new Error('Unauthorized: reviewer or administrator role required.');
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    saveAdminKnowledgeOverride(item);
    appendLocalAuditLog({
      id: `audit-${Date.now()}`,
      actorName: actor.fullName || actor.role,
      actorRole: actor.role,
      action: 'KNOWLEDGE_ITEM_SAVED',
      entityType: 'knowledge_items',
      entityId: item.id,
      metadata: { slug: item.slug, verificationStatus: item.verificationStatus },
      createdAt: new Date().toISOString(),
    });
    return true;
  }

  const { error } = await supabase.functions.invoke('admin-actions', {
    body: {
      action: 'upsert_knowledge_item',
      item: {
        slug: item.slug,
        service_type: item.serviceType,
        official_scheme_name: item.officialSchemeName,
        official_scheme_name_te: item.officialSchemeNameTe,
        official_scheme_name_hi: item.officialSchemeNameHi,
        category: item.category,
        subcategory: item.subcategory,
        government_level: item.governmentLevel,
        state: item.state,
        department: item.department,
        department_te: item.departmentTe,
        description: item.description,
        description_te: item.descriptionTe,
        target_beneficiaries: item.targetBeneficiaries,
        target_beneficiaries_te: item.targetBeneficiariesTe,
        benefits: item.benefits,
        benefits_te: item.benefitsTe,
        eligibility_conditions: item.eligibilityConditions,
        eligibility_conditions_te: item.eligibilityConditionsTe,
        income_requirements: item.incomeRequirements,
        required_documents: item.requiredDocuments,
        required_documents_te: item.requiredDocumentsTe,
        application_procedure: item.applicationProcedure,
        application_procedure_te: item.applicationProcedureTe,
        application_deadline: item.applicationDeadline,
        official_application_url: item.officialApplicationUrl,
        official_source_url: item.officialSourceUrl,
        source_document: item.sourceDocument,
        verification_status: item.verificationStatus,
        last_verified_at: new Date().toISOString(),
      },
    },
  });

  return !error;
}

export async function adminSetVerificationStatus(
  item: KnowledgeItem,
  status: VerificationStatus,
  actor: UserProfile
): Promise<KnowledgeItem> {
  if (actor.role === 'citizen') {
    throw new Error('Unauthorized: reviewer or administrator role required.');
  }

  const updated: KnowledgeItem = {
    ...item,
    verificationStatus: status,
    lastVerifiedAt: new Date().toISOString().slice(0, 10),
  };

  if (status === 'verified') {
    const check = validateSchemeVerificationRules(updated);
    if (!check.valid) {
      throw new Error(check.errors.join(' '));
    }
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    saveAdminKnowledgeOverride(updated);
    appendLocalAuditLog({
      id: `audit-${Date.now()}`,
      actorName: actor.fullName || actor.role,
      actorRole: actor.role,
      action: `KNOWLEDGE_STATUS_${status.toUpperCase()}`,
      entityType: 'knowledge_items',
      entityId: item.id,
      metadata: { slug: item.slug },
      createdAt: new Date().toISOString(),
    });
    return updated;
  }

  await supabase.functions.invoke('admin-actions', {
    body: {
      action: 'verify_knowledge_item',
      itemId: item.id,
      verificationStatus: status,
    },
  });

  return updated;
}

export async function adminListFeedback(): Promise<CitizenFeedbackEntry[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    try {
      const raw = localStorage.getItem(DEV_FEEDBACK_KEY);
      return raw ? (JSON.parse(raw) as CitizenFeedbackEntry[]) : [];
    } catch {
      return [];
    }
  }

  const { data, error } = await supabase
    .from('citizen_feedback')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error || !data) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return data.map((row: any) => ({
    id: row.id,
    knowledgeItemId: row.knowledge_item_id ?? undefined,
    rating: row.rating ?? undefined,
    feedbackType: row.feedback_type,
    comment: row.comment,
    status: row.status,
    createdAt: row.created_at,
  }));
}

export async function adminListAiErrors(): Promise<AiErrorLogEntry[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return getAiErrorLogs() as AiErrorLogEntry[];
  }
  const { data, error } = await supabase
    .from('ai_error_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error || !data) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return data.map((row: any) => ({
    id: row.id,
    endpoint: row.endpoint,
    language: row.language,
    errorCode: row.error_code,
    errorMessage: row.error_message,
    createdAt: row.created_at,
  }));
}

export async function listAuditLogs(): Promise<AuditLogEntry[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    try {
      const raw = localStorage.getItem(DEV_AUDIT_KEY);
      return raw ? (JSON.parse(raw) as AuditLogEntry[]) : [];
    } catch {
      return [];
    }
  }

  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error || !data) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return data.map((row: any) => ({
    id: row.id,
    actorName: row.actor_role ?? 'Staff',
    actorRole: row.actor_role ?? 'administrator',
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id ?? undefined,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
  }));
}

function appendLocalAuditLog(entry: AuditLogEntry): void {
  try {
    const raw = localStorage.getItem(DEV_AUDIT_KEY);
    const list: AuditLogEntry[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(DEV_AUDIT_KEY, JSON.stringify([entry, ...list].slice(0, 100)));
  } catch {
    // Ignore
  }
}
