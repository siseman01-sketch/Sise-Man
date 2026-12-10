import React from 'react';

export const TibebMotif: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`w-full overflow-hidden h-3 flex items-center opacity-85 ${className}`}
    >
      <svg
        className="w-full h-3"
        preserveAspectRatio="none"
        viewBox="0 0 1200 12"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="tibebPattern" x="0" y="0" width="24" height="12" patternUnits="userSpaceOnUse">
            <path d="M12 1L20 6L12 11L4 6L12 1Z" stroke="var(--brand-accent)" strokeWidth="1.2" fill="none" />
            <circle cx="12" cy="6" r="1.5" fill="var(--brand-crimson)" />
            <path d="M0 6H4M20 6H24" stroke="var(--brand-primary)" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="1200" height="12" fill="url(#tibebPattern)" />
      </svg>
    </div>
  );
};
