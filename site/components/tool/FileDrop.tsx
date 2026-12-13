'use client';

import { ImageUpIcon } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { cn } from '@/lib/utils';

export const IMAGE_ACCEPT = {
  'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.avif', '.heic', '.heif'],
};

interface FileDropProps {
  readonly onFiles: (files: File[]) => void;
  readonly multiple?: boolean;
  readonly label?: string;
  readonly hint?: string;
  readonly compact?: boolean;
}

/** Drop zone and file picker (react-dropzone). Files are read in the browser only. */
export function FileDrop({
  onFiles,
  multiple = false,
  label = multiple ? 'Drop images here or click to choose' : 'Drop an image here or click to choose',
  hint = 'JPG, PNG, WebP, AVIF, GIF or HEIC. Nothing is uploaded.',
  compact = false,
}: FileDropProps) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: IMAGE_ACCEPT,
    multiple,
    onDrop: (accepted) => {
      if (accepted.length > 0) onFiles(accepted);
    },
  });
  return (
    <div
      {...getRootProps({
        className: cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed text-center transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50',
          compact ? 'p-4' : 'p-8',
          isDragActive && 'border-primary bg-muted',
        ),
      })}
    >
      <input {...getInputProps()} data-testid="file-input" aria-label={label} />
      <ImageUpIcon className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="font-medium">{label}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}
