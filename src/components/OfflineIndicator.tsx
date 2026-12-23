import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 flex items-center gap-2 rounded-xl bg-[#1D2230] px-4 py-2.5 text-xs font-medium text-[#FAF6F1] shadow-lg"
    >
      <WifiOff className="w-4 h-4 text-[#F3B1BD] shrink-0" />
      <span>အင်တာနက် ပြတ်တောက်နေပါသည် · သိမ်းထားသော ဒေတာကို ပြသနေပါသည်</span>
    </div>
  );
};
