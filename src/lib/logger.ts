type LogLevel = 'info' | 'warn' | 'error';

function formatPayload(level: LogLevel, message: string, meta?: Record<string, unknown>) {
  return {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...meta,
  };
}

export function logInfo(message: string, meta?: Record<string, unknown>) {
  const payload = formatPayload('info', message, meta);
  console.log(JSON.stringify(payload));
}

export function logWarn(message: string, meta?: Record<string, unknown>) {
  const payload = formatPayload('warn', message, meta);
  console.warn(JSON.stringify(payload));
}

export function logError(message: string, meta?: Record<string, unknown>) {
  const payload = formatPayload('error', message, meta);
  console.error(JSON.stringify(payload));
}
