import React from 'react';

/**
 * Decorative Scrum & Agile themed background canvas styled in a sunny
 * yellow, pink, peach, and soft lavender palette with illustrated mini-doodles
 * (Kanban board, sprint cycle arrows, sticky notes, burndown chart, story points).
 */
export default function AgileBackground({ variant = 'app', children }) {
  const isAuth = variant === 'auth';
  const doodleOpacity = isAuth ? 'opacity-90' : 'opacity-40';

  return (
    <div className="relative min-h-screen overflow-x-clip bg-gradient-to-br from-pink-50 via-amber-50/70 to-yellow-50/80">
      {/* Ambient Colorful Blobs */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-28 -left-24 h-96 w-96 rounded-full bg-pink-300/40 blur-3xl" />
        <div className="absolute top-1/4 -right-28 h-[28rem] w-[28rem] rounded-full bg-yellow-300/40 blur-3xl" />
        <div className="absolute -bottom-28 left-1/4 h-96 w-96 rounded-full bg-rose-300/30 blur-3xl" />
        <div className="absolute bottom-10 right-1/4 h-72 w-72 rounded-full bg-amber-200/40 blur-3xl" />
        <div className="absolute top-2/3 left-10 h-64 w-64 rounded-full bg-fuchsia-200/30 blur-3xl" />

        {/* Subtle Warm Dot Grid */}
        <div className="absolute inset-0 bg-agile-dots" />

        {/* Illustrated Scrum Doodles */}
        <div className={`absolute inset-0 ${doodleOpacity}`}>
          {/* Top-Left: Mini Kanban Board */}
          <svg
            className="hidden sm:block absolute top-14 left-4 lg:left-10 w-44 h-36 animate-float-slow"
            style={{ '--float-rotate': '-7deg' }}
            viewBox="0 0 180 140"
            fill="none"
          >
            <rect x="6" y="8" width="168" height="124" rx="14" fill="white" fillOpacity="0.86" stroke="#EC4899" strokeWidth="2" strokeOpacity="0.45" />
            <rect x="18" y="22" width="44" height="10" rx="5" fill="#F472B6" fillOpacity="0.38" />
            <rect x="68" y="22" width="44" height="10" rx="5" fill="#FACC15" fillOpacity="0.55" />
            <rect x="118" y="22" width="44" height="10" rx="5" fill="#34D399" fillOpacity="0.38" />
            <rect x="18" y="40" width="44" height="24" rx="6" fill="#FCE7F3" stroke="#F472B6" strokeWidth="1.5" />
            <rect x="18" y="70" width="44" height="20" rx="6" fill="#F3E8FF" stroke="#C084FC" strokeWidth="1.5" />
            <rect x="18" y="96" width="44" height="22" rx="6" fill="#FFE4E6" stroke="#FB7185" strokeWidth="1.5" />
            <rect x="68" y="40" width="44" height="30" rx="6" fill="#FEF9C3" stroke="#FACC15" strokeWidth="1.5" />
            <rect x="68" y="76" width="44" height="22" rx="6" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.5" />
            <rect x="118" y="40" width="44" height="22" rx="6" fill="#D1FAE5" stroke="#34D399" strokeWidth="1.5" />
            <rect x="118" y="68" width="44" height="22" rx="6" fill="#D1FAE5" stroke="#10B981" strokeWidth="1.5" />
            <path d="M126 79L130 83L138 75" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M126 51L130 55L138 47" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>

          {/* Bottom-Left: Burndown Chart Card */}
          <svg
            className="hidden md:block absolute bottom-12 left-6 lg:left-16 w-44 h-36 animate-float-gentle"
            style={{ '--float-rotate': '5deg', animationDelay: '1.2s' }}
            viewBox="0 0 180 140"
            fill="none"
          >
            <rect x="6" y="8" width="168" height="124" rx="14" fill="white" fillOpacity="0.86" stroke="#F59E0B" strokeWidth="2" strokeOpacity="0.5" />
            <text x="20" y="30" fill="#2D1B3D" fillOpacity="0.6" fontSize="11" fontWeight="700">
              SPRINT BURNDOWN
            </text>
            <line x1="22" y1="42" x2="22" y2="114" stroke="#9D8EA8" strokeWidth="2" strokeLinecap="round" />
            <line x1="22" y1="114" x2="156" y2="114" stroke="#9D8EA8" strokeWidth="2" strokeLinecap="round" />
            <line x1="26" y1="46" x2="150" y2="112" stroke="#FCD34D" strokeWidth="2" strokeDasharray="5 5" />
            <path
              d="M26 48 L52 54 L76 72 L102 74 L126 95 L150 110"
              stroke="#DB2777"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="26" cy="48" r="4" fill="#EC4899" />
            <circle cx="52" cy="54" r="4" fill="#EC4899" />
            <circle cx="76" cy="72" r="4" fill="#F59E0B" />
            <circle cx="102" cy="74" r="4" fill="#F59E0B" />
            <circle cx="126" cy="95" r="4" fill="#FACC15" />
            <circle cx="150" cy="110" r="4" fill="#10B981" />
          </svg>

          {/* Top-Right: Sprint Cycle Arrows */}
          <svg
            className="hidden sm:block absolute top-10 right-6 lg:right-14 w-36 h-36 animate-float-gentle"
            style={{ '--float-rotate': '10deg', animationDelay: '0.6s' }}
            viewBox="0 0 150 150"
            fill="none"
          >
            <circle cx="75" cy="75" r="56" stroke="#F59E0B" strokeWidth="3" strokeOpacity="0.38" strokeDasharray="10 8" />
            <path
              d="M42 46 A45 45 0 0 1 112 48"
              stroke="#DB2777"
              strokeWidth="6"
              strokeLinecap="round"
              strokeOpacity="0.65"
            />
            <path d="M104 35 L117 49 L100 54" fill="#DB2777" fillOpacity="0.65" />
            <path
              d="M114 96 A45 45 0 0 1 40 99"
              stroke="#F59E0B"
              strokeWidth="6"
              strokeLinecap="round"
              strokeOpacity="0.72"
            />
            <path d="M48 112 L35 97 L53 93" fill="#F59E0B" fillOpacity="0.72" />
            <circle cx="75" cy="75" r="18" fill="white" fillOpacity="0.9" stroke="#EC4899" strokeWidth="2" strokeOpacity="0.35" />
            <text x="75" y="79" textAnchor="middle" fill="#2D1B3D" fillOpacity="0.75" fontSize="11" fontWeight="800">
              2W
            </text>
          </svg>

          {/* Bottom-Right: Pink & Yellow Sticky Notes */}
          <svg
            className="hidden sm:block absolute bottom-10 right-4 lg:right-12 w-48 h-40 animate-float-slow"
            style={{ '--float-rotate': '-4deg', animationDelay: '2s' }}
            viewBox="0 0 200 160"
            fill="none"
          >
            {/* Sunny Yellow Sticky */}
            <g transform="rotate(-8 50 60)">
              <rect x="18" y="28" width="76" height="72" rx="8" fill="#FEF08A" stroke="#EAB308" strokeWidth="2" strokeOpacity="0.75" />
              <rect x="28" y="42" width="38" height="6" rx="3" fill="#A16207" fillOpacity="0.5" />
              <rect x="28" y="56" width="54" height="5" rx="2.5" fill="#A16207" fillOpacity="0.32" />
              <rect x="28" y="67" width="44" height="5" rx="2.5" fill="#A16207" fillOpacity="0.32" />
              <circle cx="76" cy="83" r="9" fill="#EAB308" fillOpacity="0.28" />
              <text x="76" y="87" textAnchor="middle" fill="#854D0E" fontSize="10" fontWeight="800">
                5
              </text>
            </g>
            {/* Pink Sticky */}
            <g transform="rotate(7 135 90)">
              <rect x="92" y="52" width="82" height="78" rx="8" fill="#FBCFE8" stroke="#EC4899" strokeWidth="2" strokeOpacity="0.7" />
              <rect x="104" y="68" width="42" height="6" rx="3" fill="#BE185D" fillOpacity="0.5" />
              <rect x="104" y="82" width="58" height="5" rx="2.5" fill="#BE185D" fillOpacity="0.3" />
              <rect x="104" y="93" width="46" height="5" rx="2.5" fill="#BE185D" fillOpacity="0.3" />
              <circle cx="155" cy="112" r="9" fill="#EC4899" fillOpacity="0.25" />
              <text x="155" y="116" textAnchor="middle" fill="#9D174D" fontSize="10" fontWeight="800">
                8
              </text>
            </g>
            {/* Check Badge */}
            <circle cx="92" cy="40" r="14" fill="#D1FAE5" stroke="#10B981" strokeWidth="2" />
            <path d="M86 40L90 44L98 35" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>

          {/* Extra Auth Doodles */}
          {isAuth && (
            <>
              <svg
                className="hidden lg:block absolute top-1/2 left-8 w-20 h-20 animate-float-gentle"
                style={{ '--float-rotate': '-12deg', animationDelay: '1.6s' }}
                viewBox="0 0 80 80"
                fill="none"
              >
                <rect x="12" y="20" width="56" height="40" rx="12" fill="white" fillOpacity="0.9" stroke="#EC4899" strokeWidth="2" strokeOpacity="0.5" />
                <text x="40" y="38" textAnchor="middle" fill="#DB2777" fontSize="9" fontWeight="700">
                  POINTS
                </text>
                <text x="40" y="52" textAnchor="middle" fill="#2D1B3D" fontSize="14" fontWeight="800">
                  1•2•3•5
                </text>
              </svg>

              <svg
                className="hidden lg:block absolute top-1/2 right-10 w-24 h-20 animate-float-slow"
                style={{ '--float-rotate': '8deg', animationDelay: '0.8s' }}
                viewBox="0 0 100 80"
                fill="none"
              >
                <rect x="8" y="14" width="84" height="52" rx="12" fill="white" fillOpacity="0.9" stroke="#EAB308" strokeWidth="2" strokeOpacity="0.55" />
                <circle cx="28" cy="40" r="8" fill="#F472B6" fillOpacity="0.6" />
                <circle cx="48" cy="40" r="8" fill="#FACC15" fillOpacity="0.7" />
                <circle cx="68" cy="40" r="8" fill="#34D399" fillOpacity="0.6" />
                <path d="M28 40L48 40L68 40" stroke="#2D1B3D" strokeOpacity="0.25" strokeWidth="2" strokeDasharray="3 3" />
              </svg>
            </>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
