export function VerifiedBadge({ className = "" }: { className?: string }) {
  return (
    <span
      title="Cont verificat"
      aria-label="Cont verificat"
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-background ${className}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3 w-3"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </span>
  );
}
