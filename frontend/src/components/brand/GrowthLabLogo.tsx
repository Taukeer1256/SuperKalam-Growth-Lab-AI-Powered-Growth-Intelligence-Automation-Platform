import React from "react";

export function GrowthLabLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" rx="9" fill="#39358B" />
      <rect x="6.5" y="18" width="4.2" height="7.5" rx="1.5" fill="#FF9276" />
      <rect x="13.9" y="12.8" width="4.2" height="12.7" rx="1.5" fill="#F8CD59" />
      <rect x="21.3" y="8" width="4.2" height="17.5" rx="1.5" fill="#45CDB0" />
      <path
        d="M8.5 14L16 9.2L23.4 5.2"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.4" cy="5.2" r="2.1" fill="#FFFFFF" />
    </svg>
  );
}

/** Original abstract AI Copilot geometric emblem for sidebar promotional card & Copilot header. */
export function CopilotIllustration({ className = "h-14 w-14" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="32" cy="32" r="28" fill="#FFFFFF" fillOpacity="0.1" />
      <line x1="32" y1="8" x2="32" y2="16" stroke="#FF9276" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="32" cy="7" r="3" fill="#FF9276" />
      <rect x="15" y="16" width="34" height="26" rx="9" fill="#FFFFFF" />
      <rect x="20" y="22" width="24" height="14" rx="5" fill="#20233D" />
      <circle cx="27" cy="29" r="2.8" fill="#45CDB0" />
      <circle cx="37" cy="29" r="2.8" fill="#45CDB0" />
      <path d="M26 48H38" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <rect x="22" y="45" width="20" height="8" rx="4" fill="#FF9276" />
      <circle cx="52" cy="17" r="2.5" fill="#F8CD59" />
      <circle cx="12" cy="21" r="2" fill="#55BBD5" />
    </svg>
  );
}

/** Original UPSC Assessment educational vector emblem. */
export function EducationIllustration({ className = "h-14 w-14" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="8" y="10" width="48" height="44" rx="14" fill="#F0EAFF" />
      <path
        d="M32 19L16 26L32 33L48 26L32 19Z"
        fill="#39358B"
      />
      <path
        d="M21 29.5V39.5C21 42.2 25.9 44.5 32 44.5C38.1 44.5 43 42.2 43 39.5V29.5"
        stroke="#FF9276"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="48" cy="36" r="2.6" fill="#45CDB0" />
    </svg>
  );
}
