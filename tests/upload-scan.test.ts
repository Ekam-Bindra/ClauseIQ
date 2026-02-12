import { describe, it, expect, vi, beforeEach } from 'vitest';

function buildPdfBuffer(): Buffer {
  return Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n', 'utf8');
}

function buildDocxLikeBuffer(): Buffer {
  return Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.from('...word/_rels/.rels...[Content_Types].xml...', 'utf8'),
  ]);
}

describe('upload security scan', () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.MALWARE_SCAN_WEBHOOK_URL;
    delete process.env.MALWARE_SCAN_WEBHOOK_TOKEN;
    delete process.env.MALWARE_SCAN_FAIL_OPEN;
    delete process.env.MALWARE_SCAN_MAX_FORWARD_BYTES;
    vi.unstubAllGlobals();
  });

  it('rejects unknown file content', async () => {
    const { scanUploadedFile } = await import('@/lib/security/upload-scan');
    await expect(
      scanUploadedFile({
        filename: 'x.bin',
        mimeType: 'application/pdf',
        buffer: Buffer.from('not-a-real-file'),
      }),
    ).rejects.toThrow('Unsupported or malformed file content');
  });

  it('rejects MIME/content mismatch', async () => {
    const { scanUploadedFile } = await import('@/lib/security/upload-scan');
    await expect(
      scanUploadedFile({
        filename: 'contract.pdf',
        mimeType: 'application/pdf',
        buffer: buildDocxLikeBuffer(),
      }),
    ).rejects.toThrow('File content does not match declared MIME type');
  });

  it('passes valid PDF when webhook is not configured', async () => {
    const { scanUploadedFile } = await import('@/lib/security/upload-scan');
    await expect(
      scanUploadedFile({
        filename: 'contract.pdf',
        mimeType: 'application/pdf',
        buffer: buildPdfBuffer(),
      }),
    ).resolves.toBeUndefined();
  });

  it('enforces webhook rejection when fail-open is disabled', async () => {
    process.env.MALWARE_SCAN_WEBHOOK_URL = 'https://scanner.test/scan';
    process.env.MALWARE_SCAN_FAIL_OPEN = 'false';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ clean: false, reason: 'infected' }),
      }),
    );

    const { scanUploadedFile } = await import('@/lib/security/upload-scan');
    await expect(
      scanUploadedFile({
        filename: 'contract.pdf',
        mimeType: 'application/pdf',
        buffer: buildPdfBuffer(),
      }),
    ).rejects.toThrow('File scan error');
  });
});
