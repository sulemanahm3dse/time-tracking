'use client';

import { Icon } from '@iconify/react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { ApiError, api, notifyChanged } from '@/lib/api-client';

const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

export function DataSettings() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) return void toast.error('That file is too large to import.');
    setBusy(true);
    try {
      const json = JSON.parse(await file.text());
      const res = await api<{ imported: { categories: number; activities: number; sessions: number } }>(
        '/api/data/import',
        { method: 'POST', body: json },
      );
      const i = res.imported;
      toast.success(`Imported ${i.activities} activities, ${i.sessions} sessions, ${i.categories} categories`);
      router.refresh();
      notifyChanged();
    } catch (err) {
      if (err instanceof SyntaxError) toast.error('That file is not valid JSON.');
      else if (err instanceof ApiError && err.code === 'BAD_IMPORT') {
        const issues = (err.data as { issues?: string[] } | undefined)?.issues ?? [];
        toast.error(`Not a valid export. ${issues[0] ?? ''}`);
      } else toast.error(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  }

  async function deleteAll() {
    setBusy(true);
    try {
      await api('/api/data', { method: 'DELETE' });
      toast.success('All activities and sessions deleted');
      setConfirm(false);
      router.refresh();
      notifyChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete data');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Data</CardTitle>
        <CardDescription>Your data lives in a local SQLite database. Export it any time as JSON.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">Export data</p>
            <p className="text-sm text-muted-foreground">Activities, categories, sessions and settings.</p>
          </div>
          <Button variant="outline" asChild>
            <a href="/api/data/export" download>
              <Icon icon="solar:download-minimalistic-linear" /> Export JSON
            </a>
          </Button>
        </div>
        <Separator />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">Import data</p>
            <p className="text-sm text-muted-foreground">
              Adds an exported file to your account. Importing the same file twice creates duplicates.
            </p>
          </div>
          <Input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
          <Button variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Icon icon="solar:upload-minimalistic-linear" /> Import JSON
          </Button>
        </div>
        <Separator />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium text-destructive">Delete all data</p>
            <p className="text-sm text-muted-foreground">
              Removes every activity, session and custom category. Your account and settings stay.
            </p>
          </div>
          <Button variant="destructive" disabled={busy} onClick={() => setConfirm(true)}>
            <Icon icon="solar:trash-bin-trash-linear" /> Delete all
          </Button>
        </div>
      </CardContent>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all your data?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes all activities, tracked sessions and categories. Export first if you want a
              backup. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteAll}>Yes, delete everything</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
