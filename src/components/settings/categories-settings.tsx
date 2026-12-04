'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Icon } from '@iconify/react';
import { CategoryIcon } from '@/components/categories/category-icon';
import { CategoryIconPicker } from '@/components/settings/category-icon-picker';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useApp } from '@/components/app-context';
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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { api, notifyChanged } from '@/lib/api-client';
import { categoryInputSchema, type CategoryInput } from '@/lib/validations/category';
import type { CategoryDTO } from '@/types';

const SWATCHES = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#64748b'];
const EMPTY: CategoryInput = { name: '', icon: '📌', color: '#6366f1', description: '' };

export function CategoriesSettings() {
  const { categories } = useApp();
  const router = useRouter();
  const [editing, setEditing] = useState<CategoryDTO | 'new' | null>(null);
  const [deleting, setDeleting] = useState<CategoryDTO | null>(null);

  async function remove() {
    if (!deleting) return;
    try {
      await api(`/api/categories/${deleting.id}`, { method: 'DELETE' });
      toast.success('Category deleted');
      setDeleting(null);
      router.refresh();
      notifyChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete');
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div className="space-y-1.5">
          <CardTitle>Categories</CardTitle>
          <CardDescription>Stored in your database. Add your own or edit the defaults.</CardDescription>
        </div>
        <Button size="sm" onClick={() => setEditing('new')}>
          <Icon icon="solar:add-circle-linear" /> New
        </Button>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-96">
          <ul className="divide-y">
            {categories.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5">
                <span
                  className="flex size-9 items-center justify-center rounded-lg text-lg"
                  style={{ background: `${c.color}26` }}
                >
                  <CategoryIcon icon={c.icon} className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{c.name}</p>
                  {c.description && <p className="truncate text-sm text-muted-foreground">{c.description}</p>}
                </div>
                <span className="size-3 rounded-full" style={{ background: c.color }} />
                <Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}>
                  <Icon icon="solar:pen-linear" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)}>
                  <Icon icon="solar:trash-bin-trash-linear" />
                </Button>
              </li>
            ))}
          </ul>
        </ScrollArea>
      </CardContent>

      <CategoryDialog editing={editing} onClose={() => setEditing(null)} />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Activities in this category are kept; they just become uncategorized.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function CategoryDialog({ editing, onClose }: { editing: CategoryDTO | 'new' | null; onClose: () => void }) {
  const router = useRouter();
  const open = editing !== null;
  const current = editing && editing !== 'new' ? editing : null;
  const form = useForm<CategoryInput>({
    resolver: zodResolver(categoryInputSchema),
    values: current
      ? { name: current.name, icon: current.icon, color: current.color, description: current.description ?? '' }
      : EMPTY,
  });

  async function onSubmit(values: CategoryInput) {
    try {
      if (current) await api(`/api/categories/${current.id}`, { method: 'PATCH', body: values });
      else await api('/api/categories', { method: 'POST', body: values });
      toast.success(current ? 'Category updated' : 'Category created');
      onClose();
      router.refresh();
      notifyChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save');
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{current ? 'Edit category' : 'New category'}</DialogTitle>
          <DialogDescription>Pick a name, an icon and a colour.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-[5rem_1fr] gap-3">
              <FormField
                control={form.control}
                name="icon"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Icon</FormLabel>
                    <FormControl>
                      <CategoryIconPicker value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Colour</FormLabel>
                  <div className="flex flex-wrap items-center gap-2">
                    {SWATCHES.map((s) => (
                      <button
                        type="button"
                        key={s}
                        aria-label={s}
                        onClick={() => field.onChange(s)}
                        className="size-7 rounded-full ring-offset-2 ring-offset-background data-[on=true]:ring-2 data-[on=true]:ring-ring"
                        data-on={field.value === s}
                        style={{ background: s }}
                      />
                    ))}
                    <Input type="color" className="size-9 w-12 p-1" value={field.value} onChange={field.onChange} />
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                Save
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
