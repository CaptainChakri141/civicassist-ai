import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { getAllKnowledgeItems } from '../services/knowledgeService';
import type { KnowledgeItem, SupportedLanguage } from '../types/domain';
import { Card } from '../components/common/Card';

function getItemTitle(item: KnowledgeItem, lang: SupportedLanguage): string {
  if (lang === 'te') return item.officialSchemeNameTe;
  if (lang === 'hi') return item.officialSchemeNameHi || item.officialSchemeName;
  return item.officialSchemeName;
}

function getItemSummary(item: KnowledgeItem, lang: SupportedLanguage): string {
  if (lang === 'te') return item.descriptionTe;
  if (lang === 'hi') return item.descriptionHi || item.description;
  return item.description;
}

export const HomePage: React.FC = () => {
  const { t, i18n } = useTranslation(['home', 'schemes', 'education', 'common']);
  const lang: SupportedLanguage =
    i18n.language === 'en' ? 'en' : i18n.language === 'hi' ? 'hi' : 'te';
  const navigate = useNavigate();

  const [featured, setFeatured] = useState<KnowledgeItem[]>([]);

  useEffect(() => {
    void getAllKnowledgeItems().then((list) => {
      setFeatured(list.filter((i) => i.isPopular).slice(0, 3));
    });
  }, []);

  const threeServices = [
    { key: 'schemes', badge: t('common:nav.schemes'), to: '/schemes' },
    { key: 'education', badge: t('common:nav.education'), to: '/education' },
    { key: 'assistant', badge: t('common:nav.assistant'), to: '/assistant' },
  ] as const;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Clean Pastel Welcome Banner matching screenshot */}
      <section
        aria-labelledby="hero-title"
        className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-[#EEF2FF] via-[#F0F9FF] to-[#ECFEFF] px-4 py-4 sm:px-6 sm:py-5"
      >
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="shrink-0 text-[#06B6D4]" aria-hidden="true" />
          <h1 id="hero-title" className="text-base sm:text-xl font-bold text-[#111827]">
            {t('home:hero.welcome')}
          </h1>
        </div>
        <p className="mt-1 text-xs sm:text-base text-[#64748B]">{t('home:hero.subtitle')}</p>
      </section>

      {/* ONLY 3 Primary Service Cards — minimal responsive grid */}
      <section aria-labelledby="primary-services-heading">
        <h2 id="primary-services-heading" className="sr-only">
          {t('home:primaryServicesTitle')}
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:gap-5 md:grid-cols-3">
          {threeServices.map((svc) => (
            <Card
              key={svc.key}
              tagName="article"
              onClick={() => navigate(svc.to)}
              className="flex flex-col justify-between gap-3"
            >
              <div>
                <span className="inline-block rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#4F46E5]">
                  {svc.badge}
                </span>
                <h3 className="mt-3 text-lg font-bold text-[#111827]">
                  {t(`home:services.${svc.key}.title`)}
                </h3>
                <p className="mt-1.5 text-sm text-[#64748B] line-clamp-2">
                  {t(`home:services.${svc.key}.desc`)}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Minimal Popular Verified Highlights (3 clean cards) */}
      {featured.length > 0 && (
        <section aria-labelledby="popular-heading" className="space-y-3">
          <h2 id="popular-heading" className="text-sm font-bold uppercase tracking-wider text-[#64748B]">
            {t('home:popularSchemesTitle')}
          </h2>
          <div className="grid grid-cols-1 gap-3.5 sm:gap-5 md:grid-cols-3">
            {featured.map((item) => (
              <Card
                key={item.id}
                tagName="article"
                onClick={() =>
                  navigate(
                    item.serviceType === 'educational_assistance'
                      ? `/education?slug=${item.slug}`
                      : `/schemes?slug=${item.slug}`
                  )
                }
              >
                <span className="inline-block rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#4F46E5]">
                  {item.serviceType === 'educational_assistance'
                    ? t(`education:categories.${item.category}`)
                    : t(`schemes:categories.${item.sectors?.[0] ?? item.category}`)}
                </span>
                <h3 className="mt-3 text-base font-bold text-[#111827]">
                  {getItemTitle(item, lang)}
                </h3>
                <p className="mt-1.5 text-sm text-[#64748B] line-clamp-2">
                  {getItemSummary(item, lang)}
                </p>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
