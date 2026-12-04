'use client';

import { Icon } from '@iconify/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ActivitySheet, type SheetState } from '@/components/activities/activity-sheet';
import { AppContext, type AddDefaults, type AppContextValue } from '@/components/app-context';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { MobileBottomNav, NavLinks, UserMenu } from '@/components/layout/app-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { api } from '@/lib/api-client';
import { flushQueue, readQueue } from '@/lib/offline-queue';
import { getPushState, registerServiceWorker, syncSubscription } from '@/lib/push-client';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Today', icon: 'solar:widget-2-linear' },
  { href: '/calendar', label: 'Calendar', icon: 'solar:calendar-linear-days' },
  { href: '/activities', label: 'Activities', icon: 'solar:checklist-minimalistic-linear' },
  { href: '/history', label: 'History', icon: 'solar:history-linear' },
  { href: '/statistics', label: 'Statistics', icon: 'solar:chart-2-linear' },
  { href: '/settings', label: 'Settings', icon: 'solar:settings-linear' },
];

const MOBILE_LEFT = ['/dashboard', '/calendar'];
const MOBILE_RIGHT = ['/history', '/settings'];

type ShellProps = Omit<AppContextValue, 'openAdd' | 'openEdit'> & { children: React.ReactNode };

export function AppShell({ children, ...base }: ShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sheet, setSheet] = useState<SheetState>({ open: false });
  const [menuOpen, setMenuOpen] = useState(false);
  const [offline, setOffline] = useState(false);

  const openAdd = useCallback(
    (defaults?: AddDefaults) => setSheet({ open: true, mode: 'create', defaults }),
    [],
  );
  const openEdit = useCallback<AppContextValue['openEdit']>(
    (activity, scope = 'occurrence') => setSheet({ open: true, mode: 'edit', activity, scope }),
    [],
  );

  const ctx = useMemo<AppContextValue>(
    () => ({ ...base, openAdd, openEdit }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base.user.id, base.tz, base.hour12, base.firstDayOfWeek, base.defaultDurationMinutes, base.defaultReminderMinutes, base.categories, openAdd, openEdit],
  );

  // Service worker + keep this device's push subscription stored on the server.
  useEffect(() => {
    (async () => {
      await registerServiceWorker();
      if ((await getPushState()) === 'subscribed') await syncSubscription();
    })();
  }, []);

  // Offline queue: replay saved timer actions when the connection is back.
  useEffect(() => {
    const sync = async () => {
      setOffline(!navigator.onLine);
      if (!navigator.onLine || readQueue().length === 0) return;
      const res = await flushQueue();
      if (res.synced > 0) {
        toast.success(`Synced ${res.synced} offline change${res.synced === 1 ? '' : 's'}`);
        router.refresh();
      }
    };
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, [router]);

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.replace('/login');
    router.refresh();
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const initials = (base.user.name || base.user.email).slice(0, 2).toUpperCase();
  const mobileItem = (href: string) => NAV.find((n) => n.href === href)!;

  return (
    <AppContext.Provider value={ctx}>
      <div className="flex min-h-dvh">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card/50 p-4 md:flex">
          <Link href="/dashboard" className="mb-6 flex items-center gap-2 px-2 font-semibold">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Icon icon="solar:clock-circle-linear" className="size-4" />
            </span>
            Time Tracker
          </Link>
          <Button className="mb-4 w-full" onClick={() => openAdd()}>
            <Icon icon="solar:add-circle-linear" /> Add Activity
          </Button>
          <NavLinks isActive={isActive} className="flex-1" />
          <UserMenu initials={initials} user={base.user} onLogout={logout} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar */}
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                  <Icon icon="solar:hamburger-menu-linear" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64">
                <SheetHeader>
                  <SheetTitle>Time Tracker</SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col gap-1 px-2">
                  {NAV.map(({ href, label, icon }) => (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium',
                        isActive(href) ? 'bg-accent text-accent-foreground' : 'text-muted-foreground',
                      )}
                    >
                      <Icon icon={icon} className="size-4" /> {label}
                    </Link>
                  ))}
                  <button
                    onClick={logout}
                    className="mt-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-muted-foreground"
                  >
                    <Icon icon="solar:logout-2-linear" className="size-4" /> Sign out
                  </button>
                </nav>
              </SheetContent>
            </Sheet>
            <span className="font-semibold md:hidden">Time Tracker</span>
            <div className="ml-auto flex items-center gap-2">
              {offline && (
                <Badge variant="secondary" className="gap-1">
                  <Icon icon="solar:wi-fi-router-minimalistic-linear" className="size-3" /> Offline · will sync
                </Badge>
              )}
              <Button size="sm" className="hidden md:inline-flex" onClick={() => openAdd()}>
                <Icon icon="solar:add-circle-linear" /> Add Activity
              </Button>
              <ThemeToggle />
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-28 md:p-8 md:pb-8">{children}</main>
        </div>

        <MobileBottomNav isActive={isActive} onAdd={() => openAdd()} />
      </div>

      <ActivitySheet state={sheet} onOpenChange={(open) => setSheet((s) => ({ ...s, open }) as SheetState)} />
    </AppContext.Provider>
  );
}
