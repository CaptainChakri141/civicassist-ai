import React, { Suspense, lazy } from 'react';
import { HashRouter, Routes, Route, Link } from 'react-router-dom';
import { I18nextProvider, useTranslation } from 'react-i18next';
import i18n from './lib/i18n';
import { AuthProvider } from './components/common/AuthProvider';
import { useAccessibility } from './hooks/useAccessibility';
import { Header } from './components/common/Header';
import { BottomNav } from './components/common/BottomNav';
import { DisclaimerBanner } from './components/common/DisclaimerBanner';
import { HomePage } from './pages/HomePage';

const SchemesPage = lazy(() =>
  import('./pages/SchemesPage').then((m) => ({ default: m.SchemesPage }))
);
const EducationPage = lazy(() =>
  import('./pages/EducationPage').then((m) => ({ default: m.EducationPage }))
);
const AssistantPage = lazy(() =>
  import('./pages/AssistantPage').then((m) => ({ default: m.AssistantPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

const NotFoundPage: React.FC = () => {
  const { t } = useTranslation('common');
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
      <p className="text-xl font-bold text-[#111827]">{t('errors.notFound')}</p>
      <Link
        to="/"
        className="inline-flex min-h-[44px] items-center rounded-xl bg-[#5A52E6] px-5 font-semibold text-white"
      >
        {t('errors.goHome')}
      </Link>
    </div>
  );
};

const AppShell: React.FC = () => {
  const { t } = useTranslation('common');
  const { theme, setTheme, fontSize, setFontSize, announceToScreenReader } = useAccessibility();

  return (
    <div className="flex min-h-screen flex-col pb-24 md:pb-6">
      <Header
        theme={theme}
        setTheme={setTheme}
        fontSize={fontSize}
        setFontSize={setFontSize}
        onAnnounce={announceToScreenReader}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-3.5 sm:px-6 sm:py-5 space-y-4 sm:space-y-5">
        <DisclaimerBanner />

        <Suspense
          fallback={
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-[#64748B]">
              Loading...
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/schemes" element={<SchemesPage />} />
            <Route path="/education" element={<EducationPage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route
              path="/about"
              element={
                <AboutPage
                  theme={theme}
                  setTheme={setTheme}
                  fontSize={fontSize}
                  setFontSize={setFontSize}
                />
              }
            />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-3 py-4 text-center text-xs text-[#64748B] sm:px-6">
        {t('app.disclaimerText')}
      </footer>

      <BottomNav />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <I18nextProvider i18n={i18n}>
      <AuthProvider>
        <HashRouter>
          <AppShell />
        </HashRouter>
      </AuthProvider>
    </I18nextProvider>
  );
};

export default App;
