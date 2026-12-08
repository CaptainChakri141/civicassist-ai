import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Search,
  Filter,
  ExternalLink,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Scale,
  SlidersHorizontal,
  Building2,
} from 'lucide-react';
import { AP_DISTRICTS, INDIAN_STATES } from '../data/apLocations';
import { SCHEME_SECTORS } from '../data/knowledgeBase';
import { evaluateEligibility } from '../services/eligibilityEngine';
import {
  getAllKnowledgeItems,
  searchKnowledgeItems,
  submitCitizenFeedback,
} from '../services/knowledgeService';
import type {
  ApplicationStatus,
  BenefitType,
  CitizenEligibilityProfile,
  EligibilityEvaluation,
  KnowledgeItem,
  SectorSlug,
  SupportedLanguage,
} from '../types/domain';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';

function localized(lang: SupportedLanguage, te: string, en: string, hi: string): string {
  if (lang === 'te') return te;
  if (lang === 'hi') return hi || en;
  return en;
}

function localizedList(lang: SupportedLanguage, te: string[], en: string[], hi: string[]): string[] {
  if (lang === 'te') return te;
  if (lang === 'hi') return hi.length > 0 ? hi : en;
  return en;
}

function primarySector(item: KnowledgeItem): SectorSlug {
  return item.sectors?.[0] ?? 'farmers_agriculture';
}

export const SchemesPage: React.FC = () => {
  const { t, i18n } = useTranslation(['schemes', 'common']);
  const lang: SupportedLanguage =
    i18n.language === 'en' ? 'en' : i18n.language === 'hi' ? 'hi' : 'te';
  const [searchParams, setSearchParams] = useSearchParams();

  const [schemes, setSchemes] = useState<KnowledgeItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSector, setSelectedSector] = useState<SectorSlug | 'ALL'>('ALL');
  const [govLevel, setGovLevel] = useState('ALL');
  const [benefitTypeFilter, setBenefitTypeFilter] = useState<BenefitType | 'ALL'>('ALL');
  const [appStatusFilter, setAppStatusFilter] = useState<ApplicationStatus | 'ALL'>('ALL');
  const [beneficiaryFilter, setBeneficiaryFilter] = useState('ALL');

  const [selectedScheme, setSelectedScheme] = useState<KnowledgeItem | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareView, setShowCompareView] = useState(false);

  const [showProfile, setShowProfile] = useState(false);
  const [profile, setProfile] = useState<CitizenEligibilityProfile>({
    state: 'Andhra Pradesh',
    district: AP_DISTRICTS[0].nameEn,
    age: '',
    occupation: '',
    annualIncome: '',
    gender: '',
    hasRiceOrBplCard: null,
    hasLandholding: null,
  });
  const [evaluations, setEvaluations] = useState<Record<string, EligibilityEvaluation>>({});

  const [fbComment, setFbComment] = useState('');
  const [fbType, setFbType] = useState<'accuracy' | 'outdated_link' | 'helpful'>('accuracy');
  const [fbSent, setFbSent] = useState(false);

  useEffect(() => {
    void getAllKnowledgeItems().then((list) => {
      setSchemes(list);
      const slug = searchParams.get('slug');
      if (slug) {
        const found = list.find((item) => item.slug === slug);
        if (found) setSelectedScheme(found);
      }
    });
  }, [searchParams]);

  const filtered = useMemo(
    () =>
      searchKnowledgeItems(schemes, searchQuery, {
        sector: selectedSector,
        governmentLevel: govLevel,
        benefitType: benefitTypeFilter,
        applicationStatus: appStatusFilter,
        beneficiary: beneficiaryFilter,
      }),
    [schemes, searchQuery, selectedSector, govLevel, benefitTypeFilter, appStatusFilter, beneficiaryFilter]
  );

  const handleEvaluateAll = (e: React.FormEvent) => {
    e.preventDefault();
    const map: Record<string, EligibilityEvaluation> = {};
    for (const s of schemes) {
      map[s.id] = evaluateEligibility(s, profile, lang);
    }
    setEvaluations(map);
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const comparedSchemes = schemes.filter((s) => compareIds.includes(s.id));

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScheme || !fbComment.trim()) return;
    await submitCitizenFeedback({
      knowledgeItemId: selectedScheme.id,
      knowledgeItemName: selectedScheme.officialSchemeName,
      feedbackType: fbType,
      comment: fbComment,
    });
    setFbComment('');
    setFbSent(true);
  };

  if (showCompareView && comparedSchemes.length >= 2) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => setShowCompareView(false)}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t('common:actions.back')}</span>
        </Button>

        <Card className="space-y-4 overflow-x-auto">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-[#111827]">{t('schemes:compare.title')}</h1>
            <Button
              variant="outline"
              onClick={() => {
                setCompareIds([]);
                setShowCompareView(false);
              }}
            >
              {t('schemes:compare.clearCompare')}
            </Button>
          </div>

          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="p-3 font-bold text-[#64748B]">Field</th>
                {comparedSchemes.map((s) => (
                  <th key={s.id} className="p-3 font-bold text-[#4F46E5]">
                    {localized(lang, s.officialSchemeNameTe, s.officialSchemeName, s.officialSchemeNameHi)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="p-3 font-semibold">{t('schemes:fields.benefitType')}</td>
                {comparedSchemes.map((s) => (
                  <td key={s.id} className="p-3 font-medium">
                    {t(`schemes:benefitTypes.${s.benefitType}`, { defaultValue: s.benefitType })}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-semibold">{t('schemes:fields.benefits')}</td>
                {comparedSchemes.map((s) => (
                  <td key={s.id} className="p-3">
                    {localized(lang, s.benefitsTe, s.benefits, s.benefitsHi)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-semibold">{t('schemes:fields.eligibility')}</td>
                {comparedSchemes.map((s) => (
                  <td key={s.id} className="p-3">
                    <ul className="list-disc pl-4 space-y-1">
                      {localizedList(
                        lang,
                        s.eligibilityConditionsTe,
                        s.eligibilityConditions,
                        s.eligibilityConditionsHi
                      ).map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-semibold">{t('schemes:fields.income')}</td>
                {comparedSchemes.map((s) => (
                  <td key={s.id} className="p-3">
                    {localized(lang, s.incomeRequirementsTe, s.incomeRequirements, s.incomeRequirementsHi)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-semibold">{t('schemes:fields.documents')}</td>
                {comparedSchemes.map((s) => (
                  <td key={s.id} className="p-3">
                    <ul className="list-disc pl-4 space-y-1">
                      {localizedList(
                        lang,
                        s.requiredDocumentsTe,
                        s.requiredDocuments,
                        s.requiredDocumentsHi
                      ).map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-semibold">{t('schemes:fields.deadline')}</td>
                {comparedSchemes.map((s) => (
                  <td key={s.id} className="p-3">
                    {s.applicationDeadline ?? t('schemes:fields.noDeadline')}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </Card>
      </div>
    );
  }

  // Standardized PM-KISAN Reference Template Detail View
  if (selectedScheme) {
    const evalResult =
      evaluations[selectedScheme.id] ??
      (Object.keys(evaluations).length > 0
        ? evaluateEligibility(selectedScheme, profile, lang)
        : null);
    const inCompare = compareIds.includes(selectedScheme.id);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => {
              setSelectedScheme(null);
              setSearchParams({});
              setFbSent(false);
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{t('common:actions.back')}</span>
          </Button>
          <Button
            variant={inCompare ? 'secondary' : 'outline'}
            onClick={() => toggleCompare(selectedScheme.id)}
          >
            <Scale size={15} aria-hidden="true" />
            <span>{inCompare ? t('schemes:compare.addedBtn') : t('schemes:compare.addBtn')}</span>
          </Button>
        </div>

        <Card className="space-y-5">
          {/* 1. SCHEME NAME + 2. SHORT DESCRIPTION */}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedScheme.sectors.map((sec) => (
                <span
                  key={sec}
                  className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold uppercase text-[#4F46E5]"
                >
                  {t(`schemes:categories.${sec}`)}
                </span>
              ))}
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-[#64748B]">
                {selectedScheme.governmentLevel.toUpperCase()} • {t(`schemes:benefitTypes.${selectedScheme.benefitType}`, { defaultValue: selectedScheme.benefitType })}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-bold text-[#111827]">
              {localized(
                lang,
                selectedScheme.officialSchemeNameTe,
                selectedScheme.officialSchemeName,
                selectedScheme.officialSchemeNameHi
              )}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#64748B]">
              {localized(
                lang,
                selectedScheme.descriptionTe,
                selectedScheme.description,
                selectedScheme.descriptionHi
              )}
            </p>
          </div>

          {evalResult && (
            <div className="rounded-xl border border-indigo-200 bg-[#EEF2FF]/60 p-4 space-y-2 text-sm">
              <p className="font-bold text-[#4338CA]">{t(`schemes:outcomes.${evalResult.outcome}`)}</p>
              {evalResult.satisfiedConditions.map((c, i) => (
                <p key={i} className="text-emerald-700">✓ {c}</p>
              ))}
              {evalResult.unsatisfiedConditions.map((c, i) => (
                <p key={i} className="text-red-600">✕ {c}</p>
              ))}
              {evalResult.missingInformation.map((c, i) => (
                <p key={i} className="text-amber-800">• {c}</p>
              ))}
            </div>
          )}

          {/* 3. RESPONSIBLE DEPT -> 4. TARGET BENEFICIARIES -> 5. BENEFITS -> 6. INCOME -> 7. DEADLINE -> 8. VERIFICATION DATE */}
          <dl className="grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-bold text-[#64748B]">{t('schemes:fields.department')}</dt>
              <dd className="mt-0.5 font-medium">
                {localized(lang, selectedScheme.departmentTe, selectedScheme.department, selectedScheme.departmentHi)}
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#64748B]">{t('schemes:fields.beneficiaries')}</dt>
              <dd className="mt-0.5">
                {localized(
                  lang,
                  selectedScheme.targetBeneficiariesTe,
                  selectedScheme.targetBeneficiaries,
                  selectedScheme.targetBeneficiariesHi
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-bold text-[#64748B]">{t('schemes:fields.benefits')}</dt>
              <dd className="mt-0.5">
                {localized(lang, selectedScheme.benefitsTe, selectedScheme.benefits, selectedScheme.benefitsHi)}
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#64748B]">{t('schemes:fields.income')}</dt>
              <dd className="mt-0.5">
                {localized(
                  lang,
                  selectedScheme.incomeRequirementsTe,
                  selectedScheme.incomeRequirements,
                  selectedScheme.incomeRequirementsHi
                )}
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#64748B]">{t('schemes:fields.deadline')}</dt>
              <dd className="mt-0.5">
                {selectedScheme.applicationDeadline ?? t('schemes:fields.noDeadline')} (
                {t(`schemes:appStatuses.${selectedScheme.applicationStatus}`, {
                  defaultValue: selectedScheme.applicationStatus,
                })}
                )
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#64748B]">{t('schemes:fields.verifiedAt')}</dt>
              <dd className="mt-0.5">
                {selectedScheme.lastVerifiedAt} ({selectedScheme.verificationStatus})
              </dd>
            </div>
            {selectedScheme.helplineNumber && (
              <div>
                <dt className="font-bold text-[#64748B]">{t('schemes:fields.helpline')}</dt>
                <dd className="mt-0.5 font-medium">{selectedScheme.helplineNumber}</dd>
              </div>
            )}
          </dl>

          {/* Key Exclusions when applicable */}
          {selectedScheme.exclusionConditions && selectedScheme.exclusionConditions.length > 0 && (
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 text-sm">
              <h2 className="font-bold text-[#111827]">{t('schemes:fields.exclusions')}</h2>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
                {selectedScheme.exclusionConditions.map((ex, idx) => (
                  <li key={idx}>{ex}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 9. REQUIRED DOCUMENTS & 10. APPLICATION PROCEDURE */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <h2 className="text-base font-bold text-[#111827]">{t('schemes:fields.documents')}</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {localizedList(
                  lang,
                  selectedScheme.requiredDocumentsTe,
                  selectedScheme.requiredDocuments,
                  selectedScheme.requiredDocumentsHi
                ).map((doc, idx) => (
                  <li key={idx}>{doc}</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111827]">{t('schemes:fields.procedure')}</h2>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                {localizedList(
                  lang,
                  selectedScheme.applicationProcedureTe,
                  selectedScheme.applicationProcedure,
                  selectedScheme.applicationProcedureHi
                ).map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          </div>

          {/* 11. OFFICIAL APPLICATION PORTAL & 12. OFFICIAL GUIDELINES & 13. ADDITIONAL REFERENCES */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-3">
              {selectedScheme.officialApplicationUrl ? (
                <a
                  href={selectedScheme.officialApplicationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full sm:w-auto justify-center min-h-[48px] items-center gap-2 rounded-xl bg-[#5A52E6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4840D4]"
                >
                  <span>{t('schemes:fields.portal')}</span>
                  <ExternalLink size={16} aria-hidden="true" />
                </a>
              ) : (
                <div className="inline-flex w-full sm:w-auto min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-[#111827]">
                  <Building2 size={16} className="shrink-0 text-[#4F46E5]" aria-hidden="true" />
                  <span>
                    {t('schemes:fields.offlineApply')}: {selectedScheme.offlineApplicationLocations}
                  </span>
                </div>
              )}

              {selectedScheme.officialGuidelinesUrl && (
                <a
                  href={selectedScheme.officialGuidelinesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#4F46E5] underline"
                >
                  <span>{t('schemes:fields.guidelines')}</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}

              {selectedScheme.officialStatusTrackingUrl &&
                selectedScheme.officialStatusTrackingUrl !== selectedScheme.officialApplicationUrl && (
                  <a
                    href={selectedScheme.officialStatusTrackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#4F46E5] underline"
                  >
                    <span>{t('schemes:fields.tracking')}</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                )}

              <a
                href={selectedScheme.officialSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#64748B] underline"
              >
                <span>{selectedScheme.sourceDocument}</span>
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmitFeedback(e)} className="border-t border-slate-100 pt-3">
            {fbSent ? (
              <p className="text-sm font-semibold text-emerald-700">{t('schemes:feedback.thanks')}</p>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  aria-label="Feedback Type"
                  value={fbType}
                  onChange={(e) => setFbType(e.target.value as 'accuracy' | 'outdated_link' | 'helpful')}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="accuracy">Accuracy</option>
                  <option value="outdated_link">Outdated Link</option>
                  <option value="helpful">Helpful</option>
                </select>
                <input
                  type="text"
                  value={fbComment}
                  onChange={(e) => setFbComment(e.target.value)}
                  placeholder={t('schemes:feedback.placeholder')}
                  className="h-10 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
                />
                <Button type="submit" variant="secondary" disabled={!fbComment.trim()}>
                  {t('schemes:feedback.submit')}
                </Button>
              </div>
            )}
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Search Bar matching screenshot */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('schemes:searchPlaceholder')}
            aria-label={t('schemes:searchPlaceholder')}
            className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-base shadow-xs"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={showProfile ? 'primary' : 'outline'}
            onClick={() => setShowProfile((p) => !p)}
            className="w-full sm:w-auto"
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span>{t('schemes:profile.toggleBtn')}</span>
          </Button>
          {compareIds.length >= 2 && (
            <Button
              variant="secondary"
              onClick={() => setShowCompareView(true)}
              className="w-full sm:w-auto"
            >
              <Scale size={16} aria-hidden="true" />
              <span>{t('schemes:compare.viewCompareBtn', { count: compareIds.length })}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Collapsible Eligibility & Extra Filters */}
      {showProfile && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#111827]">{t('schemes:profile.title')}</h2>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label={t('schemes:filters.govLevelAll')}
                value={govLevel}
                onChange={(e) => setGovLevel(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold"
              >
                <option value="ALL">{t('schemes:filters.govLevelAll')}</option>
                <option value="central">{t('schemes:filters.central')}</option>
                <option value="state">{t('schemes:filters.state')}</option>
                <option value="joint">{t('schemes:filters.joint')}</option>
              </select>
              <select
                aria-label={t('schemes:filters.benefitTypeAll')}
                value={benefitTypeFilter}
                onChange={(e) => setBenefitTypeFilter(e.target.value as BenefitType | 'ALL')}
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold"
              >
                <option value="ALL">{t('schemes:filters.benefitTypeAll')}</option>
                <option value="direct_cash_assistance">{t('schemes:benefitTypes.direct_cash_assistance')}</option>
                <option value="scholarship">{t('schemes:benefitTypes.scholarship')}</option>
                <option value="fee_reimbursement">{t('schemes:benefitTypes.fee_reimbursement')}</option>
                <option value="pension">{t('schemes:benefitTypes.pension')}</option>
                <option value="insurance">{t('schemes:benefitTypes.insurance')}</option>
                <option value="subsidy">{t('schemes:benefitTypes.subsidy')}</option>
                <option value="institutional_loan">{t('schemes:benefitTypes.institutional_loan')}</option>
                <option value="skill_training">{t('schemes:benefitTypes.skill_training')}</option>
                <option value="savings_scheme">{t('schemes:benefitTypes.savings_scheme')}</option>
              </select>
              <select
                aria-label={t('schemes:filters.appStatusAll')}
                value={appStatusFilter}
                onChange={(e) => setAppStatusFilter(e.target.value as ApplicationStatus | 'ALL')}
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold"
              >
                <option value="ALL">{t('schemes:filters.appStatusAll')}</option>
                <option value="ongoing">{t('schemes:appStatuses.ongoing')}</option>
                <option value="seasonal_application">{t('schemes:appStatuses.seasonal_application')}</option>
                <option value="offline_registration">{t('schemes:appStatuses.offline_registration')}</option>
              </select>
              <select
                aria-label={t('schemes:filters.beneficiaryAll')}
                value={beneficiaryFilter}
                onChange={(e) => setBeneficiaryFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold"
              >
                <option value="ALL">{t('schemes:filters.beneficiaryAll')}</option>
                <option value="farmer">Farmers</option>
                <option value="student">Students</option>
                <option value="women">Women</option>
                <option value="senior">Senior Citizens</option>
                <option value="rural">Rural</option>
              </select>
            </div>
          </div>

          <form onSubmit={handleEvaluateAll} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              aria-label={t('schemes:profile.state')}
              value={profile.state}
              onChange={(e) => setProfile((p) => ({ ...p, state: e.target.value }))}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              {INDIAN_STATES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={110}
              placeholder={t('schemes:profile.age')}
              value={profile.age}
              onChange={(e) =>
                setProfile((p) => ({ ...p, age: e.target.value ? Number(e.target.value) : '' }))
              }
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            />
            <select
              aria-label={t('schemes:profile.occupation')}
              value={profile.occupation}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  occupation: e.target.value as CitizenEligibilityProfile['occupation'],
                }))
              }
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">{t('schemes:profile.occupation')}</option>
              <option value="farmer">Farmer</option>
              <option value="worker">Worker / Vendor</option>
              <option value="homemaker">Homemaker</option>
              <option value="student">Student</option>
              <option value="retired">Senior / Retired</option>
            </select>
            <input
              type="number"
              min={0}
              placeholder={t('schemes:profile.income')}
              value={profile.annualIncome}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  annualIncome: e.target.value ? Number(e.target.value) : '',
                }))
              }
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            />
            <select
              aria-label={t('schemes:profile.gender')}
              value={profile.gender}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  gender: e.target.value as CitizenEligibilityProfile['gender'],
                }))
              }
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">{t('schemes:profile.gender')}</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
            <div className="flex items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(profile.hasRiceOrBplCard)}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, hasRiceOrBplCard: e.target.checked }))
                  }
                />
                <span>{t('schemes:profile.riceCard')}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(profile.hasLandholding)}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, hasLandholding: e.target.checked }))
                  }
                />
                <span>{t('schemes:profile.landholding')}</span>
              </label>
            </div>
            <div className="sm:col-span-3 flex items-center justify-between gap-2">
              <span className="text-xs text-[#64748B]">{t('schemes:profile.privacyNote')}</span>
              <Button type="submit" variant="primary">
                {t('schemes:profile.evaluateBtn')}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Clean 8-Sector Category Pill Strip */}
      <div
        className="-mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-1 no-scrollbar sm:mx-0 sm:px-0"
        role="group"
        aria-label="Categories"
      >
        <Filter size={16} className="shrink-0 text-[#64748B]" aria-hidden="true" />
        <button
          type="button"
          onClick={() => setSelectedSector('ALL')}
          aria-pressed={selectedSector === 'ALL'}
          className={`shrink-0 rounded-full px-3.5 py-2 text-xs sm:px-4 sm:py-1.5 sm:text-sm font-semibold transition-colors cursor-pointer ${
            selectedSector === 'ALL'
              ? 'bg-[#5A52E6] text-white'
              : 'border border-slate-200 bg-white text-[#111827] hover:bg-slate-50'
          }`}
        >
          {t('schemes:filters.allCategories')}
        </button>
        {SCHEME_SECTORS.map((sec) => (
          <button
            key={sec.slug}
            type="button"
            onClick={() => setSelectedSector(sec.slug)}
            aria-pressed={selectedSector === sec.slug}
            className={`shrink-0 rounded-full px-3.5 py-2 text-xs sm:px-4 sm:py-1.5 sm:text-sm font-semibold transition-colors cursor-pointer ${
              selectedSector === sec.slug
                ? 'bg-[#5A52E6] text-white'
                : 'border border-slate-200 bg-white text-[#111827] hover:bg-slate-50'
            }`}
          >
            {t(sec.labelKey)}
          </button>
        ))}
      </div>

      {/* Minimal 3-Column Card Grid matching screenshot */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const ev = evaluations[item.id];
          const secSlug = primarySector(item);
          return (
            <Card
              key={item.id}
              tagName="article"
              onClick={() => setSelectedScheme(item)}
              className="flex flex-col justify-between gap-3"
            >
              <div>
                <span className="inline-block rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#4F46E5]">
                  {t(`schemes:categories.${secSlug}`)}
                </span>
                <h2 className="mt-3 text-lg font-bold text-[#111827]">
                  {localized(lang, item.officialSchemeNameTe, item.officialSchemeName, item.officialSchemeNameHi)}
                </h2>
                <p className="mt-1.5 text-sm text-[#64748B] line-clamp-2">
                  {localized(lang, item.descriptionTe, item.description, item.descriptionHi)}
                </p>
              </div>

              {ev && (
                <div className="flex items-center gap-1.5 text-xs font-semibold pt-1">
                  {ev.outcome === 'potentially_eligible' && (
                    <CheckCircle2 size={14} className="text-emerald-600" />
                  )}
                  {ev.outcome === 'potentially_not_eligible' && (
                    <XCircle size={14} className="text-red-600" />
                  )}
                  {ev.outcome === 'more_info_required' && (
                    <HelpCircle size={14} className="text-amber-600" />
                  )}
                  <span>{t(`schemes:outcomes.${ev.outcome}`)}</span>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
