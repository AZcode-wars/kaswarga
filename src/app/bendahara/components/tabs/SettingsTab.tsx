'use client';

import ChangePinCard from '@/components/ChangePinCard';
import PushNotificationCard from '@/components/PushNotificationCard';

export default function SettingsTab() {
  return (
    <div className="space-y-4 md:grid md:grid-cols-2 md:items-start md:gap-6 md:space-y-0">
      <PushNotificationCard />
      <ChangePinCard />
    </div>
  );
}
