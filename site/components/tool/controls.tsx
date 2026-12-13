'use client';
// Small shared form controls for the tools, built on the shadcn primitives.
import type { ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { OutputFormat } from '@/lib/image-math';
import { cn } from '@/lib/utils';

export function Field({
  id,
  label,
  children,
  hint,
  className,
}: {
  readonly id: string;
  readonly label: ReactNode;
  readonly children: ReactNode;
  readonly hint?: ReactNode;
  readonly className?: string;
}) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function NumberField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step,
  hint,
}: {
  readonly id: string;
  readonly label: ReactNode;
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly hint?: ReactNode;
}) {
  return (
    <Field id={id} label={label} hint={hint}>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        value={Number.isFinite(value) ? value : ''}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Field>
  );
}

export function RangeField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly min: number;
  readonly max: number;
  readonly step?: number;
}) {
  return (
    <Field id={id} label={`${label}: ${value}`}>
      <input
        id={id}
        type="range"
        className="w-full accent-primary"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Field>
  );
}

const FORMAT_LABELS: Record<OutputFormat, string> = {
  jpeg: 'JPEG (.jpg)',
  png: 'PNG (.png)',
  webp: 'WebP (.webp)',
  avif: 'AVIF (.avif)',
};

export function FormatField({
  id = 'format',
  value,
  onChange,
  formats = ['jpeg', 'webp', 'png', 'avif'],
}: {
  readonly id?: string;
  readonly value: OutputFormat;
  readonly onChange: (fmt: OutputFormat) => void;
  readonly formats?: readonly OutputFormat[];
}) {
  return (
    <Field id={id} label="Output format">
      <NativeSelect
        id={id}
        className="w-full"
        value={value}
        onChange={(e) => onChange(e.target.value as OutputFormat)}
      >
        {formats.map((fmt) => (
          <NativeSelectOption key={fmt} value={fmt}>
            {FORMAT_LABELS[fmt]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );
}

export function ErrorText({ children }: { readonly children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}

export function StatusText({ children }: { readonly children: ReactNode }) {
  return (
    <p aria-live="polite" className="text-sm text-muted-foreground">
      {children}
    </p>
  );
}
