/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
};

const { withSentryConfig } = require('@sentry/nextjs');
const sentryEnabled = Boolean(process.env.SENTRY_DSN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT);

module.exports = sentryEnabled
  ? withSentryConfig(nextConfig, {
      silent: false,
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
    })
  : nextConfig;
