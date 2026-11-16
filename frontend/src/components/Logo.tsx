interface LogoProps {
  className?: string;
}

/** Varendra University mark — deep green tile with gold monogram. */
export function Logo({ className = "h-9 w-9" }: LogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label="Varendra University"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="64" height="64" rx="14" fill="#0b4d33" />
      <path d="M14 18h9l9 20 9-20h9L36 48h-8L14 18z" fill="#e8b93f" />
      <circle cx="50" cy="14" r="5" fill="#d4a017" />
    </svg>
  );
}
