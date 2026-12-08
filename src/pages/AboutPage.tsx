import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, PhoneCall, Lock, Type, Eye } from 'lucide-react';
import type { AccessibilityTheme, FontSizeScale } from '../hooks/useAccessibility';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';

interface AboutPageProps {
  theme: AccessibilityTheme;
  setTheme: (theme: AccessibilityTheme) => void;
  fontSize: FontSizeScale;
  setFontSize: (size: FontSizeScale) => void;
}

const OFFICIAL_HELPLINES = [
  { number: '1902', labelTe: 'ఆంధ్రప్రదేశ్ స్పందన / PGRS', labelEn: 'Andhra Pradesh Public Grievance (PGRS)' },
  { number: '1800-180-1551', labelTe: 'కిసాన్ కాల్ సెంటర్', labelEn: 'Kisan Call Centre (Agriculture)' },
  { number: '104', labelTe: 'ఆరోగ్య సలహా హెల్ప్‌లైన్', labelEn: 'AP Health Helpline' },
  { number: '108', labelTe: 'అత్యవసర అంబులెన్స్', labelEn: 'Emergency Ambulance' },
  { number: '14555', labelTe: 'ఆయుష్మాన్ భారత్ (PM-JAY)', labelEn: 'Ayushman Bharat PM-JAY Helpline' },
];

export const AboutPage: React.FC<AboutPageProps> = ({
  theme,
  setTheme,
  fontSize,
  setFontSize,
}) => {
  const { t, i18n } = useTranslation('common');
  const lang = i18n.language === 'en' ? 'en' : i18n.language === 'hi' ? 'hi' : 'te';

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h1 className="text-2xl font-bold text-[#172033]">{t('aboutPage.title')}</h1>
        <p className="mt-1 text-base text-[#64748B]">{t('aboutPage.subtitle')}</p>
      </div>

      <Card className="space-y-2">
        <h2 className="text-lg font-bold text-[#172033]">{t('aboutPage.missionTitle')}</h2>
        <p className="text-base text-[#172033]">{t('aboutPage.missionDesc')}</p>
      </Card>

      {/* Accessibility & Language */}
      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-[#172033]">{t('accessibility.settings')}</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant={lang === 'te' ? 'primary' : 'outline'} onClick={() => void i18n.changeLanguage('te')}>
            తెలుగు
          </Button>
          <Button variant={lang === 'en' ? 'primary' : 'outline'} onClick={() => void i18n.changeLanguage('en')}>
            English
          </Button>
          <Button variant={lang === 'hi' ? 'primary' : 'outline'} onClick={() => void i18n.changeLanguage('hi')}>
            हिन्दी
          </Button>
        </div>

        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-sm font-bold text-[#64748B]">
            <Type size={16} aria-hidden="true" />
            <span>{t('accessibility.textSize')}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'md', label: t('accessibility.normalText') },
                { id: 'lg', label: t('accessibility.largeText') },
                { id: 'xl', label: t('accessibility.extraLargeText') },
              ] as const
            ).map((sz) => (
              <Button
                key={sz.id}
                variant={fontSize === sz.id ? 'primary' : 'outline'}
                onClick={() => setFontSize(sz.id)}
              >
                {sz.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-sm font-bold text-[#64748B]">
            <Eye size={16} aria-hidden="true" />
            <span>{t('accessibility.highContrast')}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant={theme === 'light' ? 'primary' : 'outline'} onClick={() => setTheme('light')}>
              {t('accessibility.normalContrast')}
            </Button>
            <Button variant={theme === 'dark' ? 'primary' : 'outline'} onClick={() => setTheme('dark')}>
              Dark
            </Button>
            <Button variant={theme === 'contrast' ? 'primary' : 'outline'} onClick={() => setTheme('contrast')}>
              {t('accessibility.highContrast')}
            </Button>
          </div>
        </div>
      </Card>

      {/* Official Helplines */}
      <Card className="space-y-3">
        <h2 className="text-lg font-bold text-[#172033]">{t('aboutPage.helplinesTitle')}</h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {OFFICIAL_HELPLINES.map((h) => (
            <a
              key={h.number}
              href={`tel:${h.number}`}
              className="flex min-h-[50px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-semibold"
            >
              <span>{lang === 'te' ? h.labelTe : h.labelEn}</span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-sm font-bold text-[#166534]">
                <PhoneCall size={14} aria-hidden="true" />
                {h.number}
              </span>
            </a>
          ))}
        </div>
      </Card>

      {/* Privacy & Admin Link */}
      <Card className="space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#172033]">
          <ShieldCheck size={20} className="text-[#15803D]" aria-hidden="true" />
          <span>{t('aboutPage.privacyTitle')}</span>
        </h2>
        <p className="text-base text-[#64748B]">{t('aboutPage.privacyDesc')}</p>
        <div className="pt-2 border-t border-slate-100">
          <Link
            to="/admin"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#64748B] hover:text-[#15803D]"
          >
            <Lock size={15} aria-hidden="true" />
            <span>{t('aboutPage.adminLink')}</span>
          </Link>
        </div>
      </Card>
    </div>
  );
};
