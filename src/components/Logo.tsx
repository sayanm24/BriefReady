import { useId } from 'react';

interface LogoProps {
  size?: number;
}

export function Logo({ size = 36 }: LogoProps) {
  // Gradient ids must be unique per page, or a second logo would reuse the first one's.
  const id = useId();
  const stem = `${id}-stem`;
  const check = `${id}-check`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={stem} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b7bf6" />
          <stop offset="1" stopColor="#1f4fd8" />
        </linearGradient>
        <linearGradient id={check} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#1f4fd8" />
          <stop offset="1" stopColor="#22c3e6" />
        </linearGradient>
      </defs>
      <path d="M9 6h17a9.5 9.5 0 0 1 6 16.8A10.5 10.5 0 0 1 27.5 42H9z" fill={`url(#${stem})`} />
      <rect x="14" y="10" width="17" height="21" rx="2.5" fill="#ffffff" />
      <path d="M18 15h9M18 19h9M18 23h5" stroke="#9db6f6" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M17 29.5l6 6 15-17"
        fill="none"
        stroke={`url(#${check})`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
