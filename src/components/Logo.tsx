interface LogoProps {
  className?: string;
  size?: number;
}

export function Logo({ className = "", size = 32 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M4 8C4 8 8 6 12 8C16 10 16 14 12 16C8 18 8 22 12 24C16 26 20 24 20 24"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 8C12 8 16 6 20 8C24 10 24 14 20 16C16 18 16 22 20 24C24 26 28 24 28 24"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />
      <circle
        cx="4"
        cy="8"
        r="2"
        fill="currentColor"
      />
      <circle
        cx="28"
        cy="24"
        r="2"
        fill="currentColor"
      />
    </svg>
  );
}
