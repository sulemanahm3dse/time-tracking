'use client';

import { Icon } from '@iconify/react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { TimeSelect } from '@/components/ui/time-select';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { api } from '@/lib/api-client';
import { disablePush, enablePush, getPushState, type PushState } from '@/lib/push-client';
import type { NotificationPrefsDTO } from '@/types';

const HELP: Record<PushState, string> = {
  unsupported: 'This browser does not support Web Push. On iPhone/iPad, add the app to your Home Screen first.',
  misconfigured: 'Push is not configured on the server (VAPID keys are missing). See the README.',
  denied: 'Notifications are blocked for this site. Allow them in your browser’s site settings, then reload.',
  prompt: 'Enable notifications to get reminders on this device.',
  unsubscribed: 'Notifications are allowed, but this device is not subscribed.',
  subscribed: 'This device will receive reminders.',
};

export function NotificationSettings({ initial }: { initial: NotificationPrefsDTO }) {
  const [prefs, setPrefs] = useState(initial);
  const [push, setPush] = useState<PushState | null>(null);
  const [devices, setDevices] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setPush(await getPushState());
    try {
      setDevices((await api<{ devices: number }>('/api/push/subscribe')).devices);
    } catch {
      setDevices(null);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  async function save(patch: Partial<NotificationPrefsDTO>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      await api('/api/notifications/preferences', { method: 'PUT', body: next });
    } catch (e) {
      setPrefs(prefs);
      toast.error(e instanceof Error ? e.message : 'Could not save');
    }
  }

  async function toggleBrowser(on: boolean) {
    setBusy(true);
    try {
      if (on) await enablePush();
      else await disablePush();
      await save({ browserEnabled: on || prefs.browserEnabled });
      toast.success(on ? 'Notifications enabled on this device' : 'Notifications disabled on this device');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not change notifications');
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    try {
      const r = await api<{ configured: boolean; devices: number; delivered: number; failed: number; expired: number }>(
        '/api/notifications/test',
        { method: 'POST' },
      );
      if (!r.configured) toast.error('Server VAPID keys are not configured.');
      else if (r.devices === 0) toast.error('No subscribed devices. Enable browser notifications first.');
      else if (r.delivered > 0) toast.success(`Sent to ${r.delivered} of ${r.devices} device(s)`);
      else toast.error(r.expired ? 'That subscription had expired. Enable notifications again.' : 'Delivery failed. Try again shortly.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not send test');
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  const subscribed = push === 'subscribed';
  const row = (
    id: string,
    label: string,
    desc: string,
    checked: boolean,
    onChange: (v: boolean) => void,
    extra?: React.ReactNode,
  ) => (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-0.5">
          <Label htmlFor={id}>{label}</Label>
          <p className="text-sm text-muted-foreground">{desc}</p>
        </div>
        <Switch id={id} checked={checked} onCheckedChange={onChange} />
      </div>
      {checked && extra}
    </div>
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {subscribed ? <Icon icon="solar:bell-bing-linear" className="size-5 text-primary" /> : <Icon icon="solar:bell-off-linear" className="size-5" />}
            Browser notifications
          </CardTitle>
          <CardDescription>{push ? HELP[push] : 'Checking this device…'}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {push === 'denied' && (
            <Alert variant="destructive">
              <AlertTitle>Permission denied</AlertTitle>
              <AlertDescription>You previously blocked notifications. Only your browser settings can undo that.</AlertDescription>
            </Alert>
          )}
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label htmlFor="browser">Notifications on this device</Label>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Icon icon="solar:smartphone-linear" className="size-3.5" />
                {devices === null ? 'Devices unknown' : `${devices} subscribed device${devices === 1 ? '' : 's'}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {busy && <Icon icon="solar:refresh-linear" className="size-4 animate-spin" />}
              <Switch
                id="browser"
                checked={subscribed}
                disabled={busy || push === null || push === 'unsupported' || push === 'misconfigured' || push === 'denied'}
                onCheckedChange={toggleBrowser}
              />
            </div>
          </div>
          <Button variant="outline" size="sm" disabled={busy || !subscribed} onClick={sendTest}>
            <Icon icon="solar:plain-linear" /> Send test notification
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What to send</CardTitle>
          <CardDescription>Applies to all your subscribed devices.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {row('master', 'Send notifications', 'Master switch for all reminders below.', prefs.browserEnabled, (v) =>
            save({ browserEnabled: v }),
          )}
          <Separator />
          {row('reminders', 'Activity reminders', 'Uses each activity’s own “Reminder” setting.', prefs.remindersEnabled, (v) =>
            save({ remindersEnabled: v }),
          )}
          <Separator />
          {row(
            'morning',
            'Morning reminder',
            'A heads-up about today’s plan.',
            prefs.morningEnabled,
            (v) => save({ morningEnabled: v }),
            <TimeField label="Send at" value={prefs.morningTime} onChange={(v) => save({ morningTime: v })} />,
          )}
          <Separator />
          {row(
            'summary',
            'Daily summary',
            'Tracked time, completed and pending activities.',
            prefs.summaryEnabled,
            (v) => save({ summaryEnabled: v }),
            <TimeField label="Send at" value={prefs.summaryTime} onChange={(v) => save({ summaryTime: v })} />,
          )}
          <Separator />
          {row('missed', 'Missed activity reminder', 'Ask if you finished an activity that passed its end time.', prefs.missedEnabled, (v) =>
            save({ missedEnabled: v }),
          )}
          <p className="text-xs text-muted-foreground">
            Delivery is best-effort: browsers or networks can delay or drop pushes, so a reminder may occasionally not arrive.
          </p>
          {prefs.remindersEnabled && <Badge variant="outline">Reminders respect your timezone</Badge>}
        </CardContent>
      </Card>
    </div>
  );
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-3">
      <Label className="text-sm text-muted-foreground">{label}</Label>
      <TimeSelect value={value} onChange={onChange} className="w-32" />
    </div>
  );
}
