import React from 'react';

/**
 * Displays The Agile Master logo cleanly cropped from the padded square asset.
 * - "full": large showcase logo with emblem and baked-in title (for Auth page)
 * - "mark": compact emblem-only icon mark (for navigation bars)
 */
export default function BrandLogo({ variant = 'full', className = '' }) {
  if (variant === 'mark') {
    return (
      <div
        className={`relative overflow-hidden rounded-xl bg-white ring-1 ring-slate-200/80 shadow-sm shrink-0 ${className}`}
      >
        <img
          src="/logo.jpeg"
          alt="The Agile Master"
          className="h-full w-full object-cover object-[50%_38%] scale-[2.1] mix-blend-multiply"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-white/60 ${className}`}
    >
      <img
        src="/logo.jpeg"
        alt="The Agile Master — Scrum Management System"
        className="h-full w-full object-contain scale-[1.42] mix-blend-multiply"
      />
    </div>
  );
}
