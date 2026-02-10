import pdf from 'pdf-parse';
import mammoth from 'mammoth';

const OCR_MIN_TEXT_CHARS = parseInt(process.env.OCR_MIN_TEXT_CHARS ?? '300', 10);

async function tryOcrSpacePdf(buffer: Buffer): Promise<string | null> {
  const apiKey = process.env.OCRSPACE_API_KEY;
  if (!apiKey) return null;

  const form = new FormData();
  form.set('apikey', apiKey);
  form.set('isOverlayRequired', 'false');
  form.set('language', process.env.OCRSPACE_LANGUAGE ?? 'eng');
  form.set('file', new Blob([new Uint8Array(buffer)], { type: 'application/pdf' }), 'contract.pdf');

  const endpoint = process.env.OCRSPACE_API_URL ?? 'https://api.ocr.space/parse/image';
  const res = await fetch(endpoint, { method: 'POST', body: form });
  if (!res.ok) return null;

  const json = await res.json().catch(() => null) as
    | { ParsedResults?: Array<{ ParsedText?: string }>; IsErroredOnProcessing?: boolean }
    | null;
  if (!json || json.IsErroredOnProcessing) return null;
  const text = (json.ParsedResults ?? [])
    .map((r) => r.ParsedText ?? '')
    .join('\n')
    .replace(/\s+/g, ' ')
    .trim();
  return text || null;
}

export async function extractText(buffer: Buffer, mimeType: string): Promise<{ text: string; pages: number }> {
  if (mimeType === 'application/pdf' || buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44) {
    const data = await pdf(buffer);
    let text = (data.text ?? '').replace(/\s+/g, ' ').trim();
    if (text.length < OCR_MIN_TEXT_CHARS) {
      const ocrText = await tryOcrSpacePdf(buffer);
      if (ocrText) text = ocrText;
    }
    return { text, pages: data.numpages ?? 1 };
  }
  const { value } = await mammoth.extractRawText({ buffer });
  const text = (value ?? '').replace(/\s+/g, ' ').trim();
  const pages = Math.max(1, Math.ceil(text.length / 3000));
  return { text, pages };
}
