'use client';

export function QuantityStepper({ value, min = 1, max, onChange, label }: { value: number; min?: number; max: number; onChange: (v: number) => void; label: string }) {
  const btn = 'grid h-9 w-9 place-items-center rounded-full text-lg leading-none transition hover:bg-ivory disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walnut';
  return (
    <div className="inline-flex items-center rounded-full ring-1 ring-stone" role="group" aria-label={`Quantity for ${label}`}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease quantity">
        −
      </button>
      <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">
        +
      </button>
    </div>
  );
}
