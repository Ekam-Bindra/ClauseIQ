import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import { findOrCreateOAuthUserByEmail, getUserIdByEmail, verifyPassword } from '@/lib/db/users';
import { checkLoginLimit } from '@/lib/ratelimit';

const hasGoogleOAuth = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const authOptions: NextAuthOptions = {
  providers: [
    ...(hasGoogleOAuth
      ? [GoogleProvider({
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      })]
      : []),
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
    async signIn({ user, account }) {
      if (account?.provider !== 'google') return true;
      if (!user.email) return false;
      const appUser = await findOrCreateOAuthUserByEmail(user.email, user.name ?? null);
      user.id = appUser.id;
      user.email = appUser.email;
      user.name = appUser.name;
      return true;
    },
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
