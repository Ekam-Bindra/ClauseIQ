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
      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        active ? 'surface-card-soft' : 'text-subtle hover:opacity-90'
      }`}
    >
      {label}
    </Link>
  );
}

export function DashboardNav({ user, isAdmin }: { user: User; isAdmin?: boolean }) {
  const pathname = usePathname();
  return (
    <header className="border-b" style={{ borderColor: 'var(--border)' }}>
      <div className="container-standard py-4 flex items-center justify-between gap-4">
        <Link href="/dashboard" className="font-semibold text-lg tracking-tight">
          ClauseGuard
        </Link>
        <nav className="flex items-center gap-2 flex-wrap justify-end">
          <NavLink href="/dashboard" label="Upload" pathname={pathname} />
          <NavLink href="/dashboard/history" label="History" pathname={pathname} />
          <NavLink href="/dashboard/compare" label="Compare" pathname={pathname} />
          <NavLink href="/dashboard/billing" label="Billing" pathname={pathname} />
          {isAdmin && (
            <NavLink href="/dashboard/ops" label="Ops" pathname={pathname} />
          )}
          <span className="text-xs text-subtle hidden md:inline">{user.email}</span>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/' })}
            className="btn-secondary text-sm px-3 py-2"
          >
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
