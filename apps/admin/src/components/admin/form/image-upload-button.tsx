'use client';

import { Button } from '@agentrepo/ui';
import { ChangeEvent, useRef, useState } from 'react';
import { trpc } from '../../utils/trpc';

type MediaFolder = 'blog' | 'skills' | 'agents';
type AllowedMime = 'image/png' | 'image/jpeg' | 'image/webp';

const ALLOWED_MIMES = new Set<AllowedMime>([
  'image/png',
  'image/jpeg',
  'image/webp',
]);
const MAX_BYTES = 2 * 1024 * 1024;

interface ImageUploadButtonProps {
  folder: MediaFolder;
  onUploaded: (url: string) => void;
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read selected file'));
    reader.readAsDataURL(file);
  });
}

export function ImageUploadButton({
  folder,
  onUploaded,
}: ImageUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const upload = trpc.media.admin.upload.useMutation({
    onSuccess: (data) => {
      setError(null);
      onUploaded(data.url);
    },
    onError: (err) => setError(err.message),
  });

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ALLOWED_MIMES.has(file.type as AllowedMime)) {
      setError('Use PNG, JPEG, or WebP');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Maximum size is 2 MB');
      return;
    }
    setError(null);
    const base64 = await readAsBase64(file);
    upload.mutate({
      folder,
      filename: file.name,
      contentType: file.type as AllowedMime,
      base64,
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />
      <Button
        type="button"
        variant="secondary"
        disabled={upload.isPending}
        onClick={() => inputRef.current?.click()}
      >
        {upload.isPending ? 'Uploading…' : 'Upload to R2'}
      </Button>
      {error && (
        <span className="text-xs text-[var(--color-brand-garnet)]">{error}</span>
      )}
    </div>
  );
}
