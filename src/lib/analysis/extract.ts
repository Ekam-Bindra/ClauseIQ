import pdf from 'pdf-parse';
import mammoth from 'mammoth';

export async function extractText(buffer: Buffer, mimeType: string): Promise<{ text: string; pages: number }> {
  if (mimeType === 'application/pdf' || buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44) {
    const data = await pdf(buffer);
    const text = (data.text ?? '').replace(/\s+/g, ' ').trim();
    return { text, pages: data.numpages ?? 1 };
  }
  const { value } = await mammoth.extractRawText({ buffer });
  const text = (value ?? '').replace(/\s+/g, ' ').trim();
  const pages = Math.max(1, Math.ceil(text.length / 3000));
  return { text, pages };
}
