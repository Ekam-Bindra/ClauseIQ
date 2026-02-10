import { jsPDF } from 'jspdf';

type Finding = {
  clauseType: string;
  severity: string;
  snippet: string;
  page: number | null;
  recommendation: string | null;
};

export function generateReportPdf(options: {
  filename: string;
  riskScore: number;
  riskLabel: string;
  summary: string | null;
  findings: Finding[];
  negotiationBullets: string[];
}): Buffer {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 20;
  let y = 20;
  const lineHeight = 6;
  const maxW = pageW - margin * 2;

  function addText(text: string, opts?: { font?: 'normal' | 'bold'; size?: number }) {
    doc.setFontSize(opts?.size ?? 10);
    doc.setFont('helvetica', opts?.font ?? 'normal');
    const lines = doc.splitTextToSize(text, maxW);
    for (const line of lines) {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      doc.text(line, margin, y);
      y += lineHeight;
    }
  }

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('ClauseGuard — Contract Analysis Report', margin, y);
  y += 10;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Document: ${options.filename}`, margin, y);
  y += lineHeight;
  doc.text(`Generated: ${new Date().toLocaleString()}`, margin, y);
  y += 12;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Risk score', margin, y);
  y += lineHeight;
  doc.setFont('helvetica', 'normal');
  doc.text(`${options.riskScore}/100 — ${options.riskLabel}`, margin, y);
  y += 10;

  if (options.summary) {
    doc.setFont('helvetica', 'bold');
    doc.text('Summary', margin, y);
    y += lineHeight;
    doc.setFont('helvetica', 'normal');
    addText(options.summary);
    y += 6;
  }

  if (options.findings.length > 0) {
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Findings', margin, y);
    y += lineHeight + 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const f of options.findings) {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      doc.text(`${f.clauseType.replace(/_/g, ' ')} (${f.severity})`, margin, y);
      y += lineHeight;
      doc.setFont('helvetica', 'normal');
      const snippet = f.snippet.slice(0, 200) + (f.snippet.length > 200 ? '…' : '');
      const snippetLines = doc.splitTextToSize(snippet, maxW);
      for (const line of snippetLines) {
        doc.text(line, margin, y);
        y += lineHeight;
      }
      if (f.recommendation) {
        const recLines = doc.splitTextToSize(`→ ${f.recommendation}`, maxW - 5);
        for (const line of recLines) {
          doc.text(line, margin + 3, y);
          y += lineHeight;
        }
      }
      y += 4;
    }
  }

  if (options.negotiationBullets.length > 0) {
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Negotiation suggestions', margin, y);
    y += lineHeight + 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const b of options.negotiationBullets) {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      const lines = doc.splitTextToSize(b, maxW);
      for (const line of lines) {
        doc.text(line, margin, y);
        y += lineHeight;
      }
    }
  }

  doc.setFontSize(8);
  doc.setTextColor(128, 128, 128);
  doc.text('This report is not legal advice. For informational purposes only.', margin, doc.internal.pageSize.getHeight() - 10);
  doc.setTextColor(0, 0, 0);

  return Buffer.from(doc.output('arraybuffer'));
}
