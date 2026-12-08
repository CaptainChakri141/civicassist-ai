import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Search,
  Filter,
  ArrowLeft,
  ExternalLink,
  CheckCircle2,
  XCircle,
  HelpCircle,
  SlidersHorizontal,
  FileCheck2,
} from 'lucide-react';
import { INDIAN_STATES } from '../data/apLocations';
import { evaluateEligibility } from '../services/eligibilityEngine';
import { getAllKnowledgeItems, searchKnowledgeItems } from '../services/knowledgeService';
import type {
  CitizenEligibilityProfile,
  EducationCategory,
  EligibilityEvaluation,
  KnowledgeItem,
  SupportedLanguage,
} from '../types/domain';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';

const EDU_CATEGORIES: EducationCategory[] = [
  'school_scholarship',
  'intermediate_scholarship',
  'diploma_scholarship',
  'undergraduate_scholarship',
  'postgraduate_scholarship',
  'professional_course',
  'merit_assistance',
  'need_based_assistance',
  'fee_reimbursement',
  'other_education',
];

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

export const EducationPage: React.FC = () => {
  const { t, i18n } = useTranslation(['education', 'schemes', 'common']);
  const lang: SupportedLanguage =
    i18n.language === 'en' ? 'en' : i18n.language === 'hi' ? 'hi' : 'te';
  const [searchParams, setSearchParams] = useSearchParams();

  const [scholarships, setScholarships] = useState<KnowledgeItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedItem, setSelectedItem] = useState<KnowledgeItem | null>(null);
  const [showProfile, setShowProfile] = useState(false);

  const [studentProfile, setStudentProfile] = useState<CitizenEligibilityProfile>({
    state: 'Andhra Pradesh',
    occupation: 'student',
    educationLevel: '',
    institutionType: '',
    annualIncome: '',
    academicPercentage: '',
    gender: '',
  });
  const [evaluations, setEvaluations] = useState<Record<string, EligibilityEvaluation>>({});
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    void getAllKnowledgeItems('educational_assistance').then((list) => {
      setScholarships(list);
      const slug = searchParams.get('slug');
      if (slug) {
        const match = list.find((s) => s.slug === slug);
        if (match) setSelectedItem(match);
      }
    });
  }, [searchParams]);

  const filtered = useMemo(
    () =>
      searchKnowledgeItems(scholarships, searchQuery, {
        category: selectedCategory,
      }),
    [scholarships, searchQuery, selectedCategory]
  );

  const handleEvaluateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const map: Record<string, EligibilityEvaluation> = {};
    for (const s of scholarships) {
      map[s.id] = evaluateEligibility(s, { ...studentProfile, occupation: 'student' }, lang);
    }
    setEvaluations(map);
  };

  if (selectedItem) {
    const docs = localizedList(
      lang,
      selectedItem.requiredDocumentsTe,
      selectedItem.requiredDocuments,
      selectedItem.requiredDocumentsHi
    );
    const ev =
      evaluations[selectedItem.id] ??
      evaluateEligibility(selectedItem, { ...studentProfile, occupation: 'student' }, lang);

    return (
      <div className="space-y-4">
        <Button
          variant="ghost"
          onClick={() => {
            setSelectedItem(null);
            setSearchParams({});
          }}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t('common:actions.back')}</span>
        </Button>

        <Card className="space-y-5">
          <div>
            <span className="inline-block rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold uppercase text-[#4F46E5]">
              {t(`education:categories.${selectedItem.category}`)}
            </span>
            <h1 className="mt-3 text-2xl font-bold text-[#111827]">
              {localized(
                lang,
                selectedItem.officialSchemeNameTe,
                selectedItem.officialSchemeName,
                selectedItem.officialSchemeNameHi
              )}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#64748B]">
              {localized(lang, selectedItem.descriptionTe, selectedItem.description, selectedItem.descriptionHi)}
            </p>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-[#EEF2FF]/60 p-4 text-sm space-y-1">
            <p className="font-bold text-[#4338CA]">{t(`schemes:outcomes.${ev.outcome}`)}</p>
            {ev.unsatisfiedConditions.map((u, i) => (
              <p key={i} className="text-red-600">✕ {u}</p>
            ))}
            {ev.missingInformation.map((m, i) => (
              <p key={i} className="text-amber-800">• {m}</p>
            ))}
          </div>

          <dl className="grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-bold text-[#64748B]">{t('schemes:fields.department')}</dt>
              <dd className="mt-0.5 font-medium">
                {localized(lang, selectedItem.departmentTe, selectedItem.department, selectedItem.departmentHi)}
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#64748B]">{t('schemes:fields.benefits')}</dt>
              <dd className="mt-0.5">
                {localized(lang, selectedItem.benefitsTe, selectedItem.benefits, selectedItem.benefitsHi)}
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#64748B]">{t('schemes:fields.income')}</dt>
              <dd className="mt-0.5">
                {localized(
                  lang,
                  selectedItem.incomeRequirementsTe,
                  selectedItem.incomeRequirements,
                  selectedItem.incomeRequirementsHi
                )}
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#64748B]">{t('schemes:fields.deadline')}</dt>
              <dd className="mt-0.5">
                {selectedItem.applicationDeadline ?? t('education:checklist.deadlineUnconfirmed')}
              </dd>
            </div>
          </dl>

          <div className="rounded-xl bg-slate-50 p-4 space-y-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <FileCheck2 size={18} className="text-[#4F46E5]" aria-hidden="true" />
              <span>{t('education:checklist.title')}</span>
            </h2>
            <p className="text-xs text-[#64748B]">{t('education:checklist.note')}</p>
            <div className="space-y-2">
              {docs.map((doc) => {
                const key = `${selectedItem.id}:${doc}`;
                return (
                  <label
                    key={key}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checkedDocs[key])}
                      onChange={() =>
                        setCheckedDocs((prev) => ({ ...prev, [key]: !prev[key] }))
                      }
                    />
                    <span className={checkedDocs[key] ? 'line-through text-[#64748B]' : ''}>
                      {doc}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
            {selectedItem.officialApplicationUrl && (
              <a
                href={selectedItem.officialApplicationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full sm:w-auto justify-center min-h-[48px] items-center gap-2 rounded-xl bg-[#5A52E6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4840D4]"
              >
                <span>{t('common:actions.openOfficialSite')}</span>
                <ExternalLink size={16} aria-hidden="true" />
              </a>
            )}
            <a
              href={selectedItem.officialSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#4F46E5] underline"
            >
              <span>{selectedItem.sourceDocument}</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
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
            placeholder={t('education:searchPlaceholder')}
            aria-label={t('education:searchPlaceholder')}
            className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-base shadow-xs"
          />
        </div>
        <Button
          variant={showProfile ? 'primary' : 'outline'}
          onClick={() => setShowProfile((p) => !p)}
          className="w-full sm:w-auto"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>{t('education:studentProfile.title')}</span>
        </Button>
      </div>

      {/* Collapsible Student Profile */}
      {showProfile && (
        <Card className="space-y-3">
          <form onSubmit={handleEvaluateStudent} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              aria-label={t('education:studentProfile.state')}
              value={studentProfile.state}
              onChange={(e) => setStudentProfile((p) => ({ ...p, state: e.target.value }))}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              {INDIAN_STATES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <select
              aria-label={t('education:studentProfile.level')}
              value={studentProfile.educationLevel}
              onChange={(e) =>
                setStudentProfile((p) => ({
                  ...p,
                  educationLevel: e.target.value as CitizenEligibilityProfile['educationLevel'],
                }))
              }
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">{t('education:studentProfile.level')}</option>
              <option value="school">School</option>
              <option value="intermediate">Intermediate</option>
              <option value="diploma">Diploma</option>
              <option value="ug">Undergraduate / B.Tech</option>
              <option value="pg">Postgraduate</option>
              <option value="professional">Professional</option>
            </select>
            <select
              aria-label={t('education:studentProfile.institutionType')}
              value={studentProfile.institutionType}
              onChange={(e) =>
                setStudentProfile((p) => ({
                  ...p,
                  institutionType: e.target.value as CitizenEligibilityProfile['institutionType'],
                }))
              }
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">{t('education:studentProfile.institutionType')}</option>
              <option value="government">Government</option>
              <option value="aided">Aided</option>
              <option value="private">Private</option>
            </select>
            <input
              type="number"
              min={0}
              placeholder={t('education:studentProfile.income')}
              value={studentProfile.annualIncome}
              onChange={(e) =>
                setStudentProfile((p) => ({
                  ...p,
                  annualIncome: e.target.value ? Number(e.target.value) : '',
                }))
              }
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            />
            <input
              type="number"
              min={0}
              max={100}
              placeholder={t('education:studentProfile.percentage')}
              value={studentProfile.academicPercentage}
              onChange={(e) =>
                setStudentProfile((p) => ({
                  ...p,
                  academicPercentage: e.target.value ? Number(e.target.value) : '',
                }))
              }
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            />
            <Button type="submit" variant="primary">
              {t('education:studentProfile.checkBtn')}
            </Button>
          </form>
        </Card>
      )}

      {/* Category Pills */}
      <div className="-mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-1 no-scrollbar sm:mx-0 sm:px-0">
        <Filter size={16} className="shrink-0 text-[#64748B]" aria-hidden="true" />
        <button
          type="button"
          onClick={() => setSelectedCategory('ALL')}
          aria-pressed={selectedCategory === 'ALL'}
          className={`shrink-0 rounded-full px-3.5 py-2 text-xs sm:px-4 sm:py-1.5 sm:text-sm font-semibold cursor-pointer ${
            selectedCategory === 'ALL'
              ? 'bg-[#5A52E6] text-white'
              : 'border border-slate-200 bg-white text-[#111827]'
          }`}
        >
          {t('education:allCategories')}
        </button>
        {EDU_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            aria-pressed={selectedCategory === cat}
            className={`shrink-0 rounded-full px-3.5 py-2 text-xs sm:px-4 sm:py-1.5 sm:text-sm font-semibold cursor-pointer ${
              selectedCategory === cat
                ? 'bg-[#5A52E6] text-white'
                : 'border border-slate-200 bg-white text-[#111827]'
            }`}
          >
            {t(`education:categories.${cat}`)}
          </button>
        ))}
      </div>

      {/* Minimal 3-Column Card Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const ev = evaluations[item.id];
          return (
            <Card
              key={item.id}
              tagName="article"
              onClick={() => setSelectedItem(item)}
              className="flex flex-col justify-between gap-3"
            >
              <div>
                <span className="inline-block rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#4F46E5]">
                  {t(`education:categories.${item.category}`)}
                </span>
                <h2 className="mt-3 text-lg font-bold text-[#111827]">
                  {localized(lang, item.officialSchemeNameTe, item.officialSchemeName, item.officialSchemeNameHi)}
                </h2>
                <p className="mt-1.5 text-sm text-[#64748B] line-clamp-2">
                  {localized(lang, item.benefitsTe, item.benefits, item.benefitsHi)}
                </p>
              </div>
              {Object.keys(evaluations).length > 0 && ev && (
                <div className="flex items-center gap-1.5 text-xs font-semibold">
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
