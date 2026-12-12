export function Lotus({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M32 10c6 7 9 14 0 30-9-16-6-23 0-30Z" />
      <path d="M32 40C22 36 14 28 12 20c8 0 16 4 20 12" />
      <path d="M32 40c10-4 18-12 20-20-8 0-16 4-20 12" />
      <path d="M32 44c-9 0-18-4-24-10 3 12 14 20 24 20s21-8 24-20c-6 6-15 10-24 10Z" />
    </svg>
  );
}
