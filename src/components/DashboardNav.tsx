'use client';

import Link from 'next/link';
import { signOut } from 'next-auth/react';
import type { User } from 'next-auth';
import { usePathname } from 'next/navigation';

function NavLink({ href, label, pathname }: { href: string; label: string; pathname: string }) {
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
        active ? 'shadow-sm' : 'text-subtle hover:opacity-90'
      }`}
      style={active ? {
        background: 'color-mix(in oklab, var(--surface) 68%, var(--accent-soft) 32%)',
        border: '1px solid color-mix(in oklab, var(--accent) 28%, var(--border) 72%)',
        color: 'var(--foreground)',
      } : {
        background: 'transparent',
      }}
    >
      {label}
    </Link>
  );
}

export function DashboardNav({ user, isAdmin }: { user: User; isAdmin?: boolean }) {
  const pathname = usePathname();
  return (
    <header
      className="border-b backdrop-blur"
      style={{
        borderColor: 'var(--border)',
        background: 'color-mix(in oklab, var(--background) 82%, var(--surface) 18%)',
      }}
    >
      <div className="container-standard flex items-center justify-between gap-4 py-4 md:py-5">
        <Link href="/dashboard" className="text-lg font-semibold tracking-tight md:text-xl">
          ClauseGuard
        </Link>
        <nav className="flex flex-wrap items-center justify-end gap-2 md:gap-2.5">
          <NavLink href="/dashboard" label="Upload" pathname={pathname} />
          <NavLink href="/dashboard/history" label="History" pathname={pathname} />
          <NavLink href="/dashboard/compare" label="Compare" pathname={pathname} />
          <NavLink href="/dashboard/billing" label="Billing" pathname={pathname} />
          {isAdmin && (
            <NavLink href="/dashboard/ops" label="Ops" pathname={pathname} />
          )}
          <span
            className="hidden rounded-full px-3 py-2 text-xs font-medium md:inline"
            style={{
              background: 'color-mix(in oklab, var(--surface-soft) 88%, transparent)',
              border: '1px solid color-mix(in oklab, var(--border) 76%, transparent)',
              color: 'var(--muted)',
            }}
          >
            {user.email}
          </span>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/' })}
            className="btn-secondary rounded-full px-4 py-2 text-sm"
          >
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
