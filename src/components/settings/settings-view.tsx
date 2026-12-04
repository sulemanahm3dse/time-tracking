'use client';

import { Icon } from '@iconify/react';
import { AppearanceSettings } from '@/components/settings/appearance-settings';
import { CategoriesSettings } from '@/components/settings/categories-settings';
import { DataSettings } from '@/components/settings/data-settings';
import { GeneralSettings } from '@/components/settings/general-settings';
import { NotificationSettings } from '@/components/notifications/notification-settings';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { GeneralSettingsDTO, NotificationPrefsDTO } from '@/types';

export function SettingsView({
  general,
  prefs,
}: {
  general: GeneralSettingsDTO;
  prefs: NotificationPrefsDTO;
}) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <Tabs defaultValue="general">
        <TabsList className="h-auto w-full flex-wrap justify-start sm:w-fit">
          <TabsTrigger value="general">
            <Icon icon="solar:settings-linear" className="size-4" /> General
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Icon icon="solar:bell-linear" className="size-4" /> Notifications
          </TabsTrigger>
          <TabsTrigger value="appearance">
            <Icon icon="solar:palette-linear" className="size-4" /> Appearance
          </TabsTrigger>
          <TabsTrigger value="categories">
            <Icon icon="solar:tag-linear" className="size-4" /> Categories
          </TabsTrigger>
          <TabsTrigger value="data">
            <Icon icon="solar:database-linear" className="size-4" /> Data
          </TabsTrigger>
        </TabsList>
        <TabsContent value="general">
          <GeneralSettings initial={general} />
        </TabsContent>
        <TabsContent value="notifications">
          <NotificationSettings initial={prefs} />
        </TabsContent>
        <TabsContent value="appearance">
          <AppearanceSettings />
        </TabsContent>
        <TabsContent value="categories">
          <CategoriesSettings />
        </TabsContent>
        <TabsContent value="data">
          <DataSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}
