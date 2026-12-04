'use client';

import { Icon } from '@iconify/react';
import Link from 'next/link';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export interface NavItem {
  href: string;
  label: string;
  icon: string;
}

export const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Today', icon: 'solar:widget-2-linear' },
  { href: '/calendar', label: 'Calendar', icon: 'solar:calendar-linear' },
  { href: '/activities', label: 'Activities', icon: 'solar:checklist-minimalistic-linear' },
  { href: '/history', label: 'History', icon: 'solar:history-linear' },
  { href: '/statistics', label: 'Statistics', icon: 'solar:chart-2-linear' },
  { href: '/settings', label: 'Settings', icon: 'solar:settings-linear' },
];

const MOBILE_LEFT = ['/dashboard', '/calendar'];
const MOBILE_RIGHT = ['/history', '/settings'];

function mobileItem(href: string): NavItem {
  return NAV.find((n) => n.href === href)!;
}

/** Shared navigation links used in both the desktop sidebar and mobile drawer. */
export function NavLinks({
  isActive,
  onNavigate,
  className,
}: {
  isActive: (href: string) => boolean;
  onNavigate?: () => void;
  className?: string;
}) {
  return (
    <nav className={cn('flex flex-col gap-1', className)}>
      {NAV.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          className={cn(
            'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
            isActive(href) && 'bg-accent text-accent-foreground',
          )}
        >
          <Icon icon={icon} className="size-4" /> {label}
        </Link>
      ))}
    </nav>
  );
}

/** Fixed bottom navigation bar for mobile viewports. */
export function MobileBottomNav({
  isActive,
  onAdd,
}: {
  isActive: (href: string) => boolean;
  onAdd: () => void;
}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 items-center border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      {MOBILE_LEFT.map((href) => (
        <MobileLink key={href} item={mobileItem(href)} active={isActive(href)} />
      ))}
      <div className="flex justify-center">
        <Button
          size="icon"
          className="-mt-6 size-14 rounded-full shadow-lg"
          onClick={onAdd}
          aria-label="Add activity"
        >
          <Icon icon="solar:add-circle-linear" className="size-6" />
        </Button>
      </div>
      {MOBILE_RIGHT.map((href) => (
        <MobileLink key={href} item={mobileItem(href)} active={isActive(href)} />
      ))}
    </nav>
  );
}

function MobileLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      className={cn(
        'flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium',
        active ? 'text-primary' : 'text-muted-foreground',
      )}
    >
      <Icon icon={item.icon} className="size-5" />
      {item.label}
    </Link>
  );
}

/** User profile dropdown menu in the desktop sidebar footer. */
export function UserMenu({
  initials,
  user,
  onLogout,
}: {
  initials: string;
  user: { name: string | null; email: string };
  onLogout: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-accent">
          <Avatar className="size-8">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name || 'Account'}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onLogout}>
          <Icon icon="solar:logout-2-linear" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
