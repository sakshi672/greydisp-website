'use client';
import { useState } from 'react';
import { formatINR } from '@/lib/money';

/** Daily revenue bars (single series, one colour) with a hover readout. */
export function SalesChart({ data }: { data: { day: string; revenue: number; orders: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const W = 720, H = 180, pad = 24;
  const bw = (W - pad * 2) / data.length;
  const total = data.reduce((s, d) => s + d.revenue, 0);
  const shown = hover != null ? data[hover] : null;
  const label = (d: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(`${d}T00:00:00`));
  return (
    <div className="mt-4">
      <p className="text-sm text-charcoal/60" aria-live="polite">
        {shown ? `${label(shown.day)}: ${formatINR(shown.revenue)} · ${shown.orders} order${shown.orders === 1 ? '' : 's'}` : `30-day total: ${formatINR(total)}`}
      </p>
      <svg viewBox={`0 0 ${W} ${H + 20}`} className="mt-3 w-full" role="img" aria-label={`Daily revenue for the last 30 days, total ${formatINR(total)}`}>
        <line x1={pad} x2={W - pad} y1={H} y2={H} stroke="#D8D5CF" />
        {data.map((d, i) => {
          const h = (d.revenue / max) * (H - 10);
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad + i * bw} y={0} width={bw} height={H} fill="transparent" />
              <rect x={pad + i * bw + bw * 0.18} y={H - h} width={bw * 0.64} height={Math.max(h, d.revenue ? 2 : 0)} rx={2} fill={hover === i ? '#5E3F2C' : '#765039'} />
            </g>
          );
        })}
        {[0, 14, 29].map((i) => data[i] && (
          <text key={i} x={pad + i * bw + bw / 2} y={H + 15} textAnchor="middle" fontSize="10" fill="#8a8780">{label(data[i].day)}</text>
        ))}
      </svg>
    </div>
  );
}
