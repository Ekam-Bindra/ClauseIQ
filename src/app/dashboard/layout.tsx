import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import { DashboardNav } from '@/components/DashboardNav';
import { isAdminEmail } from '@/lib/admin';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login?callbackUrl=/dashboard');
  const isAdmin = isAdminEmail(session.user.email);

  return (
    <div className="min-h-screen flex flex-col">
      <DashboardNav user={session.user} isAdmin={isAdmin} />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  );
}
