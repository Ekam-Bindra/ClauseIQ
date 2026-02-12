import pdf from 'pdf-parse';
import mammoth from 'mammoth';

const OCR_MIN_TEXT_CHARS = parseInt(process.env.OCR_MIN_TEXT_CHARS ?? '300', 10);
const OCR_TIMEOUT_MS = Math.max(2000, parseInt(process.env.OCR_TIMEOUT_MS ?? '15000', 10));

function normalizePreserveLines(input: string): string {
  return input
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t\f\v]+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n')
    .trim();
}

function extractPdfTextHeuristic(buffer: Buffer): string {
  // Fallback parser for malformed xref PDFs: captures literal strings from PDF streams.
  const raw = buffer.toString('latin1');
  const matches = raw.match(/\(([^()]{1,500})\)/g) ?? [];
  const cleaned = matches
    .map((m) => m.slice(1, -1))
    .map((s) => s.replace(/\\[nrtbf()\\]/g, ' '))
    .map((s) => s.replace(/[^\x20-\x7E]/g, ' '))
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
  return normalizePreserveLines(cleaned.join('\n'));
}

async function tryOcrSpacePdf(buffer: Buffer): Promise<string | null> {
  const apiKey = process.env.OCRSPACE_API_KEY;
  if (!apiKey) return null;

  const form = new FormData();
  form.set('apikey', apiKey);
  form.set('isOverlayRequired', 'false');
  form.set('language', process.env.OCRSPACE_LANGUAGE ?? 'eng');
  form.set('file', new Blob([new Uint8Array(buffer)], { type: 'application/pdf' }), 'contract.pdf');

  const endpoint = process.env.OCRSPACE_API_URL ?? 'https://api.ocr.space/parse/image';
  const res = await fetch(endpoint, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(OCR_TIMEOUT_MS),
  });
  if (!res.ok) return null;

  const json = await res.json().catch(() => null) as
    | { ParsedResults?: Array<{ ParsedText?: string }>; IsErroredOnProcessing?: boolean }
    | null;
  if (!json || json.IsErroredOnProcessing) return null;
  const text = (json.ParsedResults ?? [])
    .map((r) => r.ParsedText ?? '')
    .join('\n');
  const normalized = normalizePreserveLines(text);
  return normalized || null;
}

export async function extractText(buffer: Buffer, mimeType: string): Promise<{ text: string; pages: number }> {
  if (mimeType === 'application/pdf' || buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44) {
    let text = '';
    let pages = 1;
    try {
      const data = await pdf(buffer);
      text = normalizePreserveLines(data.text ?? '');
      pages = data.numpages ?? 1;
    } catch {
      text = extractPdfTextHeuristic(buffer);
      pages = 1;
    }
    if (text.length < OCR_MIN_TEXT_CHARS) {
      const ocrText = await tryOcrSpacePdf(buffer);
      if (ocrText) text = ocrText;
    }
    return { text, pages };
  }
  const { value } = await mammoth.extractRawText({ buffer });
  const text = normalizePreserveLines(value ?? '');
  const pages = Math.max(1, Math.ceil(text.length / 3000));
  return { text, pages };
}
