import crypto from 'crypto';

const MALWARE_SCAN_WEBHOOK_URL = process.env.MALWARE_SCAN_WEBHOOK_URL;
const MALWARE_SCAN_WEBHOOK_TOKEN = process.env.MALWARE_SCAN_WEBHOOK_TOKEN;
const MALWARE_SCAN_FAIL_OPEN = (process.env.MALWARE_SCAN_FAIL_OPEN ?? 'true') === 'true';
const MAX_FORWARD_BYTES = parseInt(process.env.MALWARE_SCAN_MAX_FORWARD_BYTES ?? '1048576', 10);

function isPdf(buffer: Buffer): boolean {
  return buffer.length >= 4
    && buffer[0] === 0x25
    && buffer[1] === 0x50
    && buffer[2] === 0x44
    && buffer[3] === 0x46;
}

function isZip(buffer: Buffer): boolean {
  return buffer.length >= 4
    && buffer[0] === 0x50
    && buffer[1] === 0x4b
    && (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07)
    && (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08);
}

function detectFileType(buffer: Buffer): 'pdf' | 'docx' | 'unknown' {
  if (isPdf(buffer)) return 'pdf';
  if (isZip(buffer) && buffer.includes(Buffer.from('[Content_Types].xml'))) return 'docx';
  return 'unknown';
}

function sha256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function webhookScan(file: { filename: string; mimeType: string; buffer: Buffer }): Promise<void> {
  if (!MALWARE_SCAN_WEBHOOK_URL) return;

  const body = {
    filename: file.filename,
    mimeType: file.mimeType,
    sha256: sha256(file.buffer),
    size: file.buffer.length,
    contentBase64: file.buffer.subarray(0, MAX_FORWARD_BYTES).toString('base64'),
  };

  try {
    const res = await fetch(MALWARE_SCAN_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(MALWARE_SCAN_WEBHOOK_TOKEN ? { Authorization: `Bearer ${MALWARE_SCAN_WEBHOOK_TOKEN}` } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Webhook scan failed (${res.status})`);
    const data = await res.json().catch(() => null) as { clean?: boolean; reason?: string } | null;
    if (!data?.clean) {
      throw new Error(data?.reason || 'File failed malware scan');
    }
  } catch (e) {
    if (!MALWARE_SCAN_FAIL_OPEN) {
      throw new Error(`File scan error: ${String(e)}`);
    }
  }
}

export async function scanUploadedFile(file: { filename: string; mimeType: string; buffer: Buffer }): Promise<void> {
  const actualType = detectFileType(file.buffer);
  const expectedType = file.mimeType === 'application/pdf'
    ? 'pdf'
    : file.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ? 'docx'
      : 'unknown';

  if (actualType === 'unknown') {
    throw new Error('Unsupported or malformed file content');
  }
  if (expectedType !== actualType) {
    throw new Error('File content does not match declared MIME type');
  }

  await webhookScan(file);
}
