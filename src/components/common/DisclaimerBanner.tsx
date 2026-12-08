import React from 'react';
import { useTranslation } from 'react-i18next';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const DisclaimerBanner: React.FC = () => {
  const { t } = useTranslation('common');
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-950"
    >
      <WifiOff size={16} className="shrink-0 text-amber-600" aria-hidden="true" />
      <span>{t('network.offlineBanner')}</span>
    </div>
  );
};
