'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const ALLOWED_TYPES = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
const ALLOWED_EXT = ['.pdf', '.docx'];
const DEFAULT_MAX_MB = 5;

function getExtension(name: string): string {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i).toLowerCase();
}

export function UploadForm() {
  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [maxMb, setMaxMb] = useState(DEFAULT_MAX_MB);
  const router = useRouter();

  useEffect(() => {
    fetch('/api/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((me) => {
        const mb = Number(me?.limits?.maxFileMb);
        if (Number.isFinite(mb) && mb > 0) setMaxMb(mb);
      })
      .catch(() => undefined);
  }, []);

  const validate = useCallback((f: File): string | null => {
    if (!ALLOWED_TYPES.includes(f.type) && !ALLOWED_EXT.includes(getExtension(f.name)))
      return 'Only PDF and DOCX files are allowed.';
    if (f.size > maxMb * 1024 * 1024)
      return `File must be under ${maxMb} MB.`;
    return null;
  }, [maxMb]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDrag(false);
    setError('');
    const f = e.dataTransfer.files[0];
    if (!f) return;
    const err = validate(f);
    if (err) {
      setError(err);
      return;
    }
    setFile(f);
  }, [validate]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDrag(true);
  }, []);

  const onDragLeave = useCallback(() => {
    setDrag(false);
  }, []);

  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const f = e.target.files?.[0];
    if (!f) return;
    const err = validate(f);
    if (err) {
      setError(err);
      return;
    }
    setFile(f);
  }, [validate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const uploadRes = await fetch('/api/upload', {
        method: 'POST',
        body: form,
      });
      if (!uploadRes.ok) {
        const data = await uploadRes.json().catch(() => ({}));
        throw new Error(data.message ?? 'Upload failed');
      }
      const { documentId } = await uploadRes.json();

      const analyzeRes = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId }),
      });
      if (!analyzeRes.ok) {
        const data = await analyzeRes.json().catch(() => ({}));
        throw new Error(data.message ?? 'Analysis failed to start');
      }
      const { analysisId } = await analyzeRes.json();
      router.push(`/dashboard/analysis/${analysisId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
          drag ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30' : 'border-zinc-300 dark:border-zinc-600'
        }`}
      >
        <input
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={onInputChange}
          className="hidden"
          id="file-upload"
        />
        <label htmlFor="file-upload" className="cursor-pointer block">
          <span className="text-zinc-600 dark:text-zinc-400">
            Drag and drop your contract here, or <span className="text-blue-600 font-medium">browse</span>
          </span>
          <p className="mt-1 text-sm text-zinc-500">PDF or DOCX, max {maxMb} MB</p>
        </label>
        {file && (
          <p className="mt-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Selected: {file.name}
          </p>
        )}
      </div>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={!file || loading}
        className="rounded-lg bg-blue-600 text-white px-4 py-2 font-medium hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? 'Uploading & starting analysis…' : 'Analyze contract'}
      </button>
    </form>
  );
}
