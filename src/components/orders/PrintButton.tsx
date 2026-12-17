'use client';
export function PrintButton() {
  return (
    <button className="btn-ghost btn-sm" onClick={() => window.print()}>
      Print / Save as PDF
    </button>
  );
}
