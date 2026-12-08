import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Landmark, MessageSquareWarning, AlertOctagon, History, PlusCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { knowledgeItemInputSchema } from '../lib/validation';
import {
  adminListAiErrors,
  adminListFeedback,
  adminSetVerificationStatus,
  adminUpsertKnowledgeItem,
  listAuditLogs,
} from '../services/adminService';
import { getAllKnowledgeItems } from '../services/knowledgeService';
import type {
  AiErrorLogEntry,
  AuditLogEntry,
  CitizenFeedbackEntry,
  GovernmentLevel,
  KnowledgeItem,
  KnowledgeServiceType,
  SectorSlug,
  VerificationStatus,
} from '../types/domain';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';

type AdminTab = 'knowledge' | 'feedback' | 'aiErrors' | 'audit';

export const AdminDashboardPage: React.FC = () => {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const lang = i18n.language === 'en' ? 'en' : i18n.language === 'hi' ? 'hi' : 'te';
  const {
    userProfile,
    loading: authLoading,
    isConfigured,
    signInStaffEmail,
    enableLocalDevStaffPreview,
    signOut,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('knowledge');
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [feedbackList, setFeedbackList] = useState<CitizenFeedbackEntry[]>([]);
  const [aiErrors, setAiErrors] = useState<AiErrorLogEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Add new knowledge item form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitleEn, setNewTitleEn] = useState('');
  const [newTitleTe, setNewTitleTe] = useState('');
  const [newServiceType, setNewServiceType] = useState<KnowledgeServiceType>('welfare_scheme');
  const [newCategory, setNewCategory] = useState('farmers_agriculture');
  const [newGovLevel, setNewGovLevel] = useState<GovernmentLevel>('state');
  const [newDept, setNewDept] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newBenefits, setNewBenefits] = useState('');
  const [newPortalUrl, setNewPortalUrl] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);

  const isStaff = Boolean(
    userProfile && !userProfile.isSuspended && ['reviewer', 'administrator'].includes(userProfile.role)
  );

  const loadWorkspace = useCallback(async () => {
    if (!isStaff) return;
    const [kList, fList, eList, aList] = await Promise.all([
      getAllKnowledgeItems(undefined, { includeInactive: true }),
      adminListFeedback(),
      adminListAiErrors(),
      listAuditLogs(),
    ]);
    setItems(kList);
    setFeedbackList(fList);
    setAiErrors(eList);
    setAuditLogs(aList);
  }, [isStaff]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await signInStaffEmail(email, password);
    if (res.error) setAuthError(res.error);
  };

  const handleSetVerification = async (
    item: KnowledgeItem,
    status: VerificationStatus
  ) => {
    if (!userProfile) return;
    try {
      await adminSetVerificationStatus(item, status, userProfile);
      setStatusMsg(`${item.officialSchemeName} marked as ${status}`);
      await loadWorkspace();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Verification update blocked by validation rules.');
    }
  };

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    setFormErr(null);

    const parsed = knowledgeItemInputSchema.safeParse({
      officialSchemeName: newTitleEn,
      officialSchemeNameTe: newTitleTe,
      serviceType: newServiceType,
      category: newCategory,
      governmentLevel: newGovLevel,
      state: 'Andhra Pradesh',
      department: newDept,
      description: newDesc,
      benefits: newBenefits,
      officialApplicationUrl: newPortalUrl,
      officialSourceUrl: newSourceUrl,
    });

    if (!parsed.success) {
      setFormErr(parsed.error.issues[0]?.message ?? 'Invalid scheme record fields.');
      return;
    }

    const slug = newTitleEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const sectorSlug: SectorSlug =
      newServiceType === 'educational_assistance'
        ? 'education_students'
        : ([
            'farmers_agriculture',
            'education_students',
            'housing_household',
            'healthcare_medical',
            'senior_social_security',
            'women_child',
            'employment_skills',
            'financial_inclusion',
          ].includes(newCategory)
            ? (newCategory as SectorSlug)
            : 'farmers_agriculture');
    const todayIso = new Date().toISOString().slice(0, 10);
    const record: KnowledgeItem = {
      id: `kb-${Date.now()}`,
      slug,
      shortName: newTitleEn.trim().slice(0, 40),
      serviceType: newServiceType,
      sectors: [sectorSlug],
      officialSchemeName: newTitleEn.trim(),
      officialSchemeNameTe: newTitleTe.trim(),
      officialSchemeNameHi: newTitleEn.trim(),
      category: newCategory as KnowledgeItem['category'],
      subcategory: '',
      schemeType: newGovLevel === 'central' ? 'Central Scheme' : 'State Welfare Scheme',
      governmentLevel: newGovLevel,
      state: 'Andhra Pradesh',
      responsibleMinistry: newDept.trim(),
      department: newDept.trim(),
      departmentTe: newDept.trim(),
      departmentHi: newDept.trim(),
      description: newDesc.trim(),
      descriptionTe: newDesc.trim(),
      descriptionHi: newDesc.trim(),
      fullDescription: newDesc.trim(),
      targetBeneficiaries: 'Verified eligible citizens',
      targetBeneficiariesTe: 'అర్హులైన పౌరులు',
      targetBeneficiariesHi: 'पात्र नागरिक',
      eligibleAgeMinimum: null,
      eligibleAgeMaximum: null,
      genderRequirement: 'All genders',
      occupationRequirement: 'Not restricted',
      educationRequirement: 'Not applicable',
      incomeRequirements: 'As notified',
      incomeRequirementsTe: 'ప్రభుత్వ నిబంధనల ప్రకారం',
      incomeRequirementsHi: 'अधिसूचित मानदंड के अनुसार',
      residenceRequirement: 'Andhra Pradesh / India',
      categoryRequirement: 'Eligible categories',
      landholdingRequirement: 'Not applicable',
      eligibilityConditions: ['Verify official circular criteria'],
      eligibilityConditionsTe: ['అధికారిక నిబంధనలను పరిశీలించండి'],
      eligibilityConditionsHi: ['आधिकारिक दिशानिर्देश सत्यापित करें'],
      exclusionConditions: [],
      benefitType: newServiceType === 'educational_assistance' ? 'scholarship' : 'direct_cash_assistance',
      benefitAmount: newBenefits.trim(),
      benefitFrequency: 'Per scheme cycle',
      benefitDuration: 'Ongoing',
      paymentMethod: 'Official portal DBT',
      benefits: newBenefits.trim(),
      benefitsTe: newBenefits.trim(),
      benefitsHi: newBenefits.trim(),
      applicationStatus: 'ongoing',
      applicationDeadline: null,
      applicationMode: 'online',
      registrationMethod: 'Official portal',
      applicationProcedure: ['Apply through official portal'],
      applicationProcedureTe: ['అధికారిక పోర్టల్ ద్వారా దరఖాస్తు చేయండి'],
      applicationProcedureHi: ['आधिकारिक पोर्टल से आवेदन करें'],
      officialApplicationUrl: newPortalUrl.trim(),
      officialStatusTrackingUrl: newPortalUrl.trim(),
      officialGuidelinesUrl: newSourceUrl.trim(),
      officialSourceUrl: newSourceUrl.trim(),
      offlineApplicationLocations: 'Authorized CSC / Secretariat',
      responsibleAuthority: newDept.trim(),
      documentsDetailed: [
        {
          documentName: 'Aadhaar Card',
          documentDescription: 'Identity & KYC proof',
          mandatoryOrOptional: 'mandatory',
          applicableBeneficiaryType: 'All applicants',
        },
      ],
      requiredDocuments: ['Aadhaar Card', 'Relevant Proof'],
      requiredDocumentsTe: ['ఆధార్ కార్డు', 'సంబంధిత పత్రాలు'],
      requiredDocumentsHi: ['आधार कार्ड'],
      sourcesDetailed: [
        {
          officialSourceName: newDept.trim(),
          officialSourceUrl: newSourceUrl.trim(),
          officialGuidelinesUrl: newSourceUrl.trim(),
          sourceDocumentName: 'Admin Verified Portal Record',
          lastVerifiedAt: todayIso,
          verificationStatus: 'verified',
        },
      ],
      sourceDocument: 'Admin Verified Portal Record',
      lastVerifiedAt: todayIso,
      verificationStatus: 'verified',
      isPopular: false,
      rules: {
        occupations: [],
        educationLevels: [],
        institutionTypes: [],
        allowedStates: ['Andhra Pradesh'],
        requireRiceOrBplCard: false,
        requireLandholding: false,
        genderFilter: 'all',
      },
    };

    await adminUpsertKnowledgeItem(record, userProfile);
    setShowAddForm(false);
    setNewTitleEn('');
    setNewTitleTe('');
    setNewDept('');
    setNewDesc('');
    setNewBenefits('');
    setNewPortalUrl('');
    setNewSourceUrl('');
    setStatusMsg(`Added record: ${record.officialSchemeName}`);
    await loadWorkspace();
  };

  if (authLoading) return <Card className="p-8 text-center">Loading...</Card>;

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-lg">
        <Card className="space-y-4">
          <h1 className="text-2xl font-bold text-[#172033]">{t('admin:title')}</h1>
          <p className="text-base text-[#64748B]">{t('admin:authRequired')}</p>
          <form onSubmit={(e) => void handleLogin(e)} className="space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('admin:login.emailLabel')}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('admin:login.passwordLabel')}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
            />
            {authError && <p className="text-sm font-semibold text-[#DC2626]">{authError}</p>}
            <Button type="submit" variant="primary" fullWidth disabled={!isConfigured}>
              {t('admin:login.signInBtn')}
            </Button>
          </form>

          {!isConfigured && (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => enableLocalDevStaffPreview('administrator')}
            >
              {t('admin:login.devPreviewBtn')}
            </Button>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">{t('admin:title')}</h1>
          <p className="text-sm text-[#64748B]">
            {userProfile?.fullName} ({userProfile?.role})
          </p>
        </div>
        <Button variant="outline" onClick={() => void signOut()}>
          Sign Out
        </Button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist">
        {(
          [
            { id: 'knowledge', label: t('admin:tabs.knowledge'), icon: Landmark },
            { id: 'feedback', label: t('admin:tabs.feedback'), icon: MessageSquareWarning },
            { id: 'aiErrors', label: t('admin:tabs.aiErrors'), icon: AlertOctagon },
            { id: 'audit', label: t('admin:tabs.audit'), icon: History },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl border px-4 font-semibold cursor-pointer ${
                active
                  ? 'border-[#15803D] bg-[#15803D] text-white'
                  : 'border-slate-200 bg-white text-[#172033]'
              }`}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div role="status" className="flex items-center gap-2 rounded-xl bg-[#DCFCE7] p-3 text-sm font-bold text-[#166534]">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {activeTab === 'knowledge' && (
        <div className="space-y-4">
          <Button variant="primary" onClick={() => setShowAddForm((p) => !p)}>
            <PlusCircle size={18} aria-hidden="true" />
            <span>Add Scheme or Scholarship</span>
          </Button>

          {showAddForm && (
            <Card>
              <form onSubmit={(e) => void handleAddRecord(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={newTitleEn}
                  onChange={(e) => setNewTitleEn(e.target.value)}
                  placeholder="Official Scheme Name (English)"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
                <input
                  type="text"
                  required
                  value={newTitleTe}
                  onChange={(e) => setNewTitleTe(e.target.value)}
                  placeholder="Official Scheme Name (Telugu)"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
                <select
                  value={newServiceType}
                  onChange={(e) => {
                    const st = e.target.value as KnowledgeServiceType;
                    setNewServiceType(st);
                    setNewCategory(st === 'welfare_scheme' ? 'farmers_agriculture' : 'school_scholarship');
                  }}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="welfare_scheme">Welfare Scheme</option>
                  <option value="educational_assistance">Educational Assistance</option>
                </select>
                <select
                  value={newGovLevel}
                  onChange={(e) => setNewGovLevel(e.target.value as GovernmentLevel)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="state">State Government</option>
                  <option value="central">Central Government</option>
                  <option value="joint">Joint</option>
                </select>
                <input
                  type="text"
                  required
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                  placeholder="Responsible Department"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
                <input
                  type="text"
                  required
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="Category slug"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
                <input
                  type="url"
                  required
                  value={newPortalUrl}
                  onChange={(e) => setNewPortalUrl(e.target.value)}
                  placeholder="Official Application URL (https://...)"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
                <input
                  type="url"
                  required
                  value={newSourceUrl}
                  onChange={(e) => setNewSourceUrl(e.target.value)}
                  placeholder="Official Source URL (https://...)"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
                <textarea
                  required
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Overview description"
                  className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <textarea
                  required
                  rows={2}
                  value={newBenefits}
                  onChange={(e) => setNewBenefits(e.target.value)}
                  placeholder="Verified benefits"
                  className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                {formErr && <p className="sm:col-span-2 text-sm font-semibold text-[#DC2626]">{formErr}</p>}
                <Button type="submit" variant="primary">
                  Save Record
                </Button>
              </form>
            </Card>
          )}

          <div className="space-y-3">
            {items.map((item) => (
              <Card key={item.id} className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <span className="text-xs font-bold uppercase text-[#15803D]">
                    {item.serviceType} • {item.verificationStatus}
                  </span>
                  <h2 className="text-base font-bold text-[#172033]">
                    {lang === 'te' ? item.officialSchemeNameTe : item.officialSchemeName}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Verified: {item.lastVerifiedAt} • {item.officialSourceUrl}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => void handleSetVerification(item, 'verified')}
                  >
                    Mark Verified
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => void handleSetVerification(item, 'outdated')}
                  >
                    Mark Outdated
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => void handleSetVerification(item, 'inactive')}
                  >
                    Mark Inactive
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'feedback' && (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">{t('admin:tabs.feedback')}</h2>
          {feedbackList.length === 0 ? (
            <p className="text-sm text-[#64748B]">No citizen feedback submitted yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {feedbackList.map((fb) => (
                <li key={fb.id} className="rounded-xl border border-slate-200 p-3">
                  <p className="font-bold">
                    {fb.feedbackType} — {fb.knowledgeItemName ?? 'General'} ({fb.status})
                  </p>
                  <p className="mt-0.5">{fb.comment}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {activeTab === 'aiErrors' && (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">{t('admin:tabs.aiErrors')}</h2>
          {aiErrors.length === 0 ? (
            <p className="text-sm text-[#64748B]">No AI errors logged.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {aiErrors.map((err) => (
                <li key={err.id} className="rounded-xl border border-red-200 bg-red-50 p-3">
                  <p className="font-bold text-[#DC2626]">
                    {err.endpoint} ({err.errorCode}) — {err.language}
                  </p>
                  <p>{err.errorMessage}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {activeTab === 'audit' && (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">{t('admin:tabs.audit')}</h2>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-[#64748B]">No audit entries recorded yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {auditLogs.map((log) => (
                <li key={log.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex justify-between font-bold">
                    <span>{log.action} ({log.actorRole})</span>
                    <span className="text-xs text-[#64748B]">{new Date(log.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-xs text-[#64748B]">{log.entityType}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
};
