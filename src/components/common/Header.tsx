import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Sun,
  Moon,
  Eye,
  Languages,
  Home,
  Search,
  GraduationCap,
  MessageSquare,
  Info,
  Accessibility,
} from 'lucide-react';
import type { AccessibilityTheme, FontSizeScale } from '../../hooks/useAccessibility';
import type { SupportedLanguage } from '../../types/domain';

interface HeaderProps {
  theme: AccessibilityTheme;
  setTheme: (theme: AccessibilityTheme) => void;
  fontSize: FontSizeScale;
  setFontSize: (size: FontSizeScale) => void;
  onAnnounce: (msg: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  setTheme,
  fontSize,
  setFontSize,
  onAnnounce,
}) => {
  const { t, i18n } = useTranslation('common');
  const location = useLocation();
  const currentLang: SupportedLanguage =
    i18n.language === 'en' ? 'en' : i18n.language === 'hi' ? 'hi' : 'te';

  const switchLanguage = (lang: SupportedLanguage) => {
    void i18n.changeLanguage(lang);
    const msg =
      lang === 'te'
        ? 'భాష తెలుగులోకి మార్చబడింది'
        : lang === 'hi'
          ? 'भाषा हिन्दी में बदली गई'
          : 'Language changed to English';
    onAnnounce(msg);
  };

  const navItems = [
    { to: '/', label: t('nav.home'), icon: Home },
    { to: '/schemes', label: t('nav.schemes'), icon: Search },
    { to: '/education', label: t('nav.education'), icon: GraduationCap },
    { to: '/assistant', label: t('nav.assistant'), icon: MessageSquare },
    { to: '/about', label: t('nav.about'), icon: Info },
  ];

  const themes: { value: AccessibilityTheme; label: string; icon: React.ReactNode }[] = [
    { value: 'light', label: 'Light', icon: <Sun size={15} aria-hidden="true" /> },
    { value: 'dark', label: 'Dark', icon: <Moon size={15} aria-hidden="true" /> },
    { value: 'contrast', label: 'Contrast', icon: <Eye size={15} aria-hidden="true" /> },
  ];

  const fontSizes: { value: FontSizeScale; label: string }[] = [
    { value: 'sm', label: 'A-' },
    { value: 'md', label: 'A' },
    { value: 'lg', label: 'A+' },
    { value: 'xl', label: 'A++' },
  ];

  return (
    <div className="mx-auto max-w-6xl px-3 pt-2.5 sm:px-6 sm:pt-3">
      <header className="rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-sm sm:px-6 sm:py-3.5">
        {/* Top Row: Brand + Accessibility Controls + Language Select */}
        <div className="flex items-center justify-between gap-2">
          <Link to="/" className="flex min-w-0 items-center gap-2.5 no-underline">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#5A52E6] to-[#06B6D4] text-white shadow-xs sm:h-10 sm:w-10">
              <Accessibility size={20} aria-hidden="true" />
            </span>
            <span className="truncate text-base font-bold tracking-tight text-[#111827] sm:text-xl">
              {t('app.name')}
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5" aria-label={t('accessibility.settings')}>
            {/* Theme Selector */}
            <div
              role="group"
              aria-label="Theme"
              className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-0.5 sm:p-1"
            >
              {themes.map((th) => (
                <button
                  key={th.value}
                  type="button"
                  onClick={() => setTheme(th.value)}
                  aria-pressed={theme === th.value}
                  aria-label={th.label}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer sm:h-8 sm:w-8 ${
                    theme === th.value
                      ? 'bg-[#5A52E6] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  {th.icon}
                </button>
              ))}
            </div>

            {/* Font Size Selector (Desktop/Tablet; mobile has full controls in Info/Settings) */}
            <div
              role="group"
              aria-label={t('accessibility.textSize')}
              className="hidden sm:inline-flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-1"
            >
              {fontSizes.map((sz) => (
                <button
                  key={sz.value}
                  type="button"
                  onClick={() => setFontSize(sz.value)}
                  aria-pressed={fontSize === sz.value}
                  className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-bold transition-colors cursor-pointer ${
                    fontSize === sz.value
                      ? 'bg-[#5A52E6] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>

            {/* Compact Language Dropdown */}
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 sm:gap-1.5 sm:px-2.5 sm:py-1.5">
              <Languages size={14} className="shrink-0 text-[#64748B]" aria-hidden="true" />
              <select
                aria-label={t('language.label')}
                value={currentLang}
                onChange={(e) => switchLanguage(e.target.value as SupportedLanguage)}
                className="bg-transparent text-xs font-semibold text-[#111827] outline-none cursor-pointer sm:text-sm"
              >
                <option value="te">తెలుగు</option>
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>
          </div>
        </div>

        {/* Desktop Navigation Bar (Mobile uses uncluttered fixed BottomNav) */}
        <nav
          aria-label="Primary"
          className="mt-3 hidden md:flex items-center gap-2 border-t border-slate-100 pt-2.5"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EEF2FF] text-[#4F46E5]'
                    : 'text-[#64748B] hover:bg-slate-50 hover:text-[#111827]'
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </header>
    </div>
  );
};
