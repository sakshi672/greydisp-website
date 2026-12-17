/**
 * GREYDISP logo: the G mark from the brand logo + the two-tone wordmark set in the logo's
 * geometric style. The supplied artwork spells "graydisp"; the brand name is GREYDISP, so the
 * wordmark is typeset rather than taken from the image (design/brand/logo-source.jpg).
 */
export function Logo({ className = '', mark = true, size = 'md' }: { className?: string; mark?: boolean; size?: 'md' | 'lg' }) {
  const lg = size === 'lg';
  return (
    <span className={`inline-flex items-center ${lg ? 'gap-3' : 'gap-2'} ${className}`}>
      {mark && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark.png" alt="" aria-hidden width={lg ? 44 : 26} height={lg ? 40 : 24} className={`gd-mark-on-light ${lg ? 'h-10 w-auto' : 'h-6 w-auto'}`} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark-light.png" alt="" aria-hidden width={lg ? 44 : 26} height={lg ? 40 : 24} className={`gd-mark-on-dark ${lg ? 'h-10 w-auto' : 'h-6 w-auto'}`} />
        </>
      )}
      <span aria-hidden className={`font-brand font-semibold leading-none tracking-[-0.01em] ${lg ? 'text-3xl' : 'text-[19px]'}`}>
        <span className="text-charcoal">grey</span>
        <span className="text-slate">disp</span>
      </span>
      <span className="sr-only">GREYDISP</span>
    </span>
  );
}
