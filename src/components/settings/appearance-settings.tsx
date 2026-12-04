'use client';

import { Icon } from '@iconify/react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

const ACCENTS = [
  { id: 'indigo', label: 'Indigo', swatch: 'bg-indigo-500' },
  { id: 'emerald', label: 'Emerald', swatch: 'bg-emerald-500' },
  { id: 'sky', label: 'Sky', swatch: 'bg-sky-500' },
  { id: 'violet', label: 'Violet', swatch: 'bg-violet-500' },
  { id: 'rose', label: 'Rose', swatch: 'bg-rose-500' },
  { id: 'amber', label: 'Amber', swatch: 'bg-amber-500' },
] as const;

const ACCENT_KEY = 'time-tracker:accent-theme';

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const [accent, setAccent] = useState('indigo');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setAccent(localStorage.getItem(ACCENT_KEY) || 'indigo');
  }, []);

  function selectAccent(id: string) {
    setAccent(id);
    localStorage.setItem(ACCENT_KEY, id);
    if (id === 'indigo') delete document.documentElement.dataset.accent;
    else document.documentElement.dataset.accent = id;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>Your choice is remembered on this device.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label>Mode</Label>
          {mounted && (
            <Tabs value={theme ?? 'system'} onValueChange={setTheme}>
              <TabsList>
                <TabsTrigger value="light">
                  <Icon icon="solar:sun-2-linear" /> Light
                </TabsTrigger>
                <TabsTrigger value="dark">
                  <Icon icon="solar:moon-linear" /> Dark
                </TabsTrigger>
                <TabsTrigger value="system">
                  <Icon icon="solar:laptop-linear" /> System
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </div>

        <div className="space-y-2">
          <Label>Color theme</Label>
          <div className="flex flex-wrap gap-2">
            {ACCENTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectAccent(item.id)}
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-accent',
                  accent === item.id && 'border-primary bg-accent',
                )}
              >
                <span className={cn('size-3.5 rounded-full', item.swatch)} />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
