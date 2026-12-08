import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home, Search, GraduationCap, MessageSquare, Info } from 'lucide-react';

export const BottomNav: React.FC = () => {
  const { t } = useTranslation('common');
  const location = useLocation();

  const items = [
    { to: '/', label: t('nav.home'), icon: Home },
    { to: '/schemes', label: t('nav.schemes'), icon: Search },
    { to: '/education', label: t('nav.education'), icon: GraduationCap },
    { to: '/assistant', label: t('nav.assistant'), icon: MessageSquare },
    { to: '/about', label: t('nav.about'), icon: Info },
  ];

  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur-md md:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            item.to === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.to);
          return (
            <li key={item.to} className="min-w-0">
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-semibold leading-tight transition-colors no-underline ${
                  active
                    ? 'text-[#4F46E5]'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#5A52E6]"
                  />
                )}
                <Icon size={20} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
                <span className="max-w-full truncate px-0.5">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
