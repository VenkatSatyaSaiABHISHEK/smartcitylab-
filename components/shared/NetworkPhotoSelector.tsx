'use client';

import React, { useRef, useState } from 'react';
import { uploadMediaFile, getMediaDisplayUrl } from '@/lib/mediaService';
import { LOCATION_PHOTO_PRESETS } from '@/lib/networkHelpers';
import { Camera, Image as ImageIcon, Loader2, Trash2, Link2, Check } from 'lucide-react';

interface NetworkPhotoSelectorProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  folder?: string;
  helperText?: string;
}

export default function NetworkPhotoSelector({
  value,
  onChange,
  label = 'Location / Wi-Fi Photo',
  folder = 'network/locations',
  helperText = 'Upload a photo, choose a preset visual, or paste an image URL.',
}: NetworkPhotoSelectorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);

  const displayUrl = getMediaDisplayUrl(value);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);
    setPreviewError(false);

    try {
      const url = await uploadMediaFile(file, folder);
      if (url) {
        onChange(url);
      } else {
        setUploadError('Upload failed. Please try again or choose a preset.');
      }
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3 text-left">
      <div className="flex items-center justify-between">
        <div>
          <span className="block text-[14px] font-semibold text-slate-900">{label}</span>
          {helperText && <span className="block text-[12px] text-slate-500 mt-0.5">{helperText}</span>}
        </div>
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setPreviewError(false);
            }}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-red-600 hover:text-red-700 px-2 py-1 rounded-lg hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove</span>
          </button>
        )}
      </div>

      {/* Preview + Upload Zone */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
        <div className="sm:col-span-5">
          {displayUrl && !previewError ? (
            <div className="relative h-32 w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-50 group">
              <img
                src={displayUrl}
                alt="Selected preview"
                onError={() => setPreviewError(true)}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-[12px] font-bold"
              >
                <Camera className="w-4 h-4" />
                <span>Replace Photo</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="h-32 w-full rounded-xl border-2 border-dashed border-slate-200 hover:border-blue-500 bg-slate-50/70 hover:bg-blue-50/40 transition-all flex flex-col items-center justify-center gap-1.5 p-3 text-center"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                  <span className="text-[12px] font-semibold text-blue-600">Uploading photo...</span>
                </>
              ) : (
                <>
                  <div className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-xs">
                    <Camera className="w-4 h-4" />
                  </div>
                  <span className="text-[12.5px] font-bold text-slate-800">Upload Photo</span>
                  <span className="text-[11px] text-slate-500">PNG, JPG, WebP</span>
                </>
              )}
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Presets + URL */}
        <div className="sm:col-span-7 flex flex-col justify-between gap-2.5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 mb-1.5">
              <ImageIcon className="w-3 h-3" /> Quick Cover Presets
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {LOCATION_PHOTO_PRESETS.map((preset) => {
                const selected = value === preset.dataUrl;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setPreviewError(false);
                      onChange(preset.dataUrl);
                    }}
                    className={`relative rounded-lg overflow-hidden border text-left transition-all ${
                      selected
                        ? 'border-blue-600 ring-2 ring-blue-600/25'
                        : 'border-slate-200 hover:border-blue-400'
                    }`}
                    title={preset.label}
                  >
                    <img
                      src={preset.dataUrl}
                      alt={preset.label}
                      className="w-full h-11 object-cover"
                    />
                    {selected && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative">
            <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={value.startsWith('data:image/svg+xml') ? '' : value}
              onChange={(e) => {
                setPreviewError(false);
                onChange(e.target.value);
              }}
              placeholder="Or paste custom photo URL (https://...)"
              className="w-full pl-8 pr-3 py-2 text-[12.5px] rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>
      </div>

      {uploadError && (
        <p className="text-[12px] text-red-600 font-medium">{uploadError}</p>
      )}
    </div>
  );
}
