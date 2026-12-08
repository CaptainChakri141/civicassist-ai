import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home, Search, GraduationCap, MessageSquare } from 'lucide-react';

export const BottomNav: React.FC = () => {
  const { t } = useTranslation('common');
  const location = useLocation();

  const items = [
    { to: '/', label: t('nav.home'), icon: Home },
    { to: '/schemes', label: t('nav.schemes'), icon: Search },
    { to: '/education', label: t('nav.education'), icon: GraduationCap },
    { to: '/assistant', label: t('nav.assistant'), icon: MessageSquare },
  ];

  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white shadow-lg md:hidden"
    >
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            item.to === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.to);
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#EEF2FF] text-[#4F46E5]'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                <Icon size={20} aria-hidden="true" />
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
