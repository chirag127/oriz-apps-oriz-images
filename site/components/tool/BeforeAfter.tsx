'use client';

import { useCallback, useRef, useState } from 'react';

interface BeforeAfterProps {
  readonly before: string;
  readonly after: string;
  readonly alt: string;
}

/** Before and after wipe slider. Pointer and keyboard (arrow keys) driven. */
export function BeforeAfter({ before, after, alt }: BeforeAfterProps) {
  const [pos, setPos] = useState(50);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const setFromClientX = useCallback((clientX: number) => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPos(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  }, []);

  return (
    <div
      ref={wrapRef}
      className="relative mx-auto w-fit max-w-full touch-none overflow-hidden rounded-md border bg-[repeating-conic-gradient(#e5e5e5_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] select-none dark:bg-[repeating-conic-gradient(#262626_0%_25%,#171717_0%_50%)]"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (dragging.current) setFromClientX(e.clientX);
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
    >
      {/* biome-ignore lint/performance/noImgElement: blob URL preview in a static export */}
      <img
        src={before}
        alt={`${alt}, original`}
        className="block max-h-[28rem] max-w-full"
        draggable={false}
      />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
        {/* biome-ignore lint/performance/noImgElement: blob URL preview in a static export */}
        <img
          src={after}
          alt={`${alt}, result`}
          className="block h-full w-full object-contain"
          draggable={false}
        />
      </div>
      <span className="absolute top-2 left-2 rounded bg-background/85 px-1.5 py-0.5 text-xs font-medium">
        Original
      </span>
      <span className="absolute top-2 right-2 rounded bg-background/85 px-1.5 py-0.5 text-xs font-medium">
        Result
      </span>
      <div
        className="absolute inset-y-0 w-0.5 -translate-x-1/2 cursor-ew-resize bg-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        style={{ left: `${pos}%` }}
        role="slider"
        tabIndex={0}
        aria-label="Compare original and result"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setPos((p) => Math.max(0, p - 4));
          if (e.key === 'ArrowRight') setPos((p) => Math.min(100, p + 4));
        }}
      />
    </div>
  );
}
