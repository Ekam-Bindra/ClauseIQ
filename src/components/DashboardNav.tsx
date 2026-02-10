'use client';

import Link from 'next/link';
import { signOut } from 'next-auth/react';
import type { User } from 'next-auth';

export function DashboardNav({ user, isAdmin }: { user: User; isAdmin?: boolean }) {
  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/dashboard" className="font-semibold text-lg">
          ClauseGuard
        </Link>
        <nav className="flex items-center gap-4">
          <Link href="/dashboard" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100">
            Upload
          </Link>
          <Link href="/dashboard/history" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100">
            History
          </Link>
          <Link href="/dashboard/billing" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100">
            Billing
          </Link>
          {isAdmin && (
            <Link href="/dashboard/ops" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100">
              Ops
            </Link>
          )}
          <span className="text-sm text-zinc-500">{user.email}</span>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/' })}
            className="text-sm text-zinc-500 hover:text-zinc-700"
          >
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
