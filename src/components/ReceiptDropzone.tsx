'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';

export type UploadStatus = 'idle' | 'uploading' | 'success';

interface ReceiptDropzoneProps {
  file: File | null;
  status: UploadStatus;
  onFileChange: (file: File | null) => void;
}

export default function ReceiptDropzone({
  file,
  status,
  onFileChange,
}: ReceiptDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped && dropped.type.startsWith('image/')) {
      onFileChange(dropped);
    }
  }

  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700">
        Foto Nota / Struk (Opsional, max 5 MB)
      </label>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          onFileChange(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`mt-1.5 rounded-xl border-2 border-dashed p-5 text-center transition-all duration-200 ${
          status === 'success'
            ? 'border-emerald-400 bg-emerald-50/70'
            : isDragging
              ? 'border-slate-900 bg-slate-100'
              : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
        }`}
      >
        {status === 'uploading' ? (
          <div className="flex flex-col items-center py-3">
            <Loader2 className="h-9 w-9 animate-spin text-slate-900" />
            <p className="mt-2.5 text-xs font-semibold text-slate-800">
              Mengunggah foto nota...
            </p>
            <div className="mt-3 h-1.5 w-44 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-slate-900" />
            </div>
          </div>
        ) : status === 'success' ? (
          <div className="flex flex-col items-center py-3 transition-transform duration-300 scale-100">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 animate-bounce">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <p className="mt-2 text-xs font-bold text-emerald-800">
              Pengeluaran &amp; nota berhasil disimpan!
            </p>
          </div>
        ) : file && previewUrl ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-2.5 text-left">
            <div className="flex items-center gap-2.5 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Preview foto nota"
                className="h-12 w-12 shrink-0 rounded-md border border-slate-200 object-cover"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {file.name}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {(file.size / 1024).toFixed(0)} KB
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Ganti</span>
              </button>
              <button
                type="button"
                aria-label="Hapus foto nota"
                onClick={() => onFileChange(null)}
                className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center py-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-slate-500 shadow-xs ring-1 ring-slate-200">
              <Upload className="h-6 w-6" />
            </div>
            <p className="mt-3 text-xs font-medium text-slate-600">
              Pilih atau seret foto nota ke sini
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-3 min-h-[38px] rounded-lg border border-slate-300 bg-white px-5 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:border-slate-400 hover:bg-slate-100"
            >
              Pilih Foto
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
