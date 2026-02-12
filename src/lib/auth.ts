import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { getUserIdByEmail, verifyPassword } from '@/lib/db/users';
import { checkLoginLimit } from '@/lib/ratelimit';

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;
        const ip = req?.headers?.['x-forwarded-for']?.toString().split(',')[0]?.trim()
          || req?.headers?.['x-real-ip']?.toString()
          || 'unknown';
        const loginRate = await checkLoginLimit(ip, credentials.email);
        if (!loginRate.ok) return null;
        const user = await getUserIdByEmail(credentials.email);
        if (!user) return null;
        const ok = await verifyPassword(credentials.password, user.passwordHash);
        if (!ok) return null;
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.email = user.email;
        token.name = user.name;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub!;
        session.user.email = token.email ?? '';
        session.user.name = (token.name as string) ?? null;
      }
      return session;
    },
  },
  pages: { signIn: '/login' },
};

declare module 'next-auth' {
  interface Session {
    user: { id: string; email: string; name: string | null };
  }
}
