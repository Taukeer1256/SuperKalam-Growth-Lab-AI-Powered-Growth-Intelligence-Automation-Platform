import React from "react";

export function GrowthLabLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" rx="8" fill="#141418" className="stroke-border" strokeWidth="1.2" />
      <rect x="6.5" y="18" width="4.2" height="7.5" rx="1.4" fill="#6366F1" fillOpacity="0.55" />
      <rect x="13.9" y="13" width="4.2" height="12.5" rx="1.4" fill="#6366F1" fillOpacity="0.82" />
      <rect x="21.3" y="8.5" width="4.2" height="17" rx="1.4" fill="#818CF8" />
      <path
        d="M8.5 14.5L16 9.5L23.4 5.5"
        stroke="#34D399"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.4" cy="5.5" r="2.1" fill="#34D399" />
    </svg>
  );
}
