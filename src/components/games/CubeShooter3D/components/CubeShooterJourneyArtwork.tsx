import React from 'react';

interface CityArtworkProps {
  level: 20 | 50 | 100 | 200;
  unlocked: boolean;
}

/**
 * Original lightweight 3D/cartoon-style vector artwork for each Journey City Milestone.
 */
export const CubeShooterJourneyArtwork: React.FC<CityArtworkProps> = ({ level, unlocked }) => {
  const opacityClass = unlocked ? 'opacity-100' : 'opacity-65 saturate-75';

  if (level === 20) {
    // Cairo, Egypt — Pyramids
    return (
      <svg viewBox="0 0 220 96" className={`w-full h-24 rounded-xl ${opacityClass}`} aria-label="Cairo Egypt Pyramids">
        <defs>
          <linearGradient id="cairoSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="60%" stopColor="#581c87" />
            <stop offset="100%" stopColor="#9a3412" />
          </linearGradient>
          <linearGradient id="pyrGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
        </defs>
        <rect width="220" height="96" rx="12" fill="url(#cairoSky)" />
        <circle cx="176" cy="24" r="13" fill="#fbbf24" opacity="0.9" />
        <circle cx="176" cy="24" r="19" fill="#fbbf24" opacity="0.2" />
        {/* Large Golden Pyramid + shaded 3D side */}
        <polygon points="36,78 90,18 122,78" fill="url(#pyrGold)" />
        <polygon points="90,18 122,78 142,78" fill="#92400e" />
        {/* Secondary Pyramid */}
        <polygon points="118,78 156,34 182,78" fill="#f59e0b" />
        <polygon points="156,34 182,78 196,78" fill="#78350f" />
        {/* Desert Dunes */}
        <path d="M0 78 Q55 68 110 77 T220 75 L220 96 L0 96 Z" fill="#b45309" />
        {/* Tiny Voxel Oasis Palm */}
        <rect x="20" y="54" width="4" height="22" fill="#713f12" />
        <rect x="13" y="48" width="9" height="5" rx="2" fill="#22c55e" />
        <rect x="22" y="47" width="10" height="5" rx="2" fill="#16a34a" />
      </svg>
    );
  }

  if (level === 50) {
    // Rome, Italy — Green Dinosaur Voxel Sculpture
    return (
      <svg viewBox="0 0 220 96" className={`w-full h-24 rounded-xl ${opacityClass}`} aria-label="Rome Italy Green Dinosaur Voxel Sculpture">
        <defs>
          <linearGradient id="romeSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#312e81" />
          </linearGradient>
        </defs>
        <rect width="220" height="96" rx="12" fill="url(#romeSky)" />
        {/* Roman Arches Silhouette */}
        <path d="M12 78 L12 40 L92 40 L92 78 Z" fill="#475569" opacity="0.45" />
        <rect x="22" y="52" width="14" height="26" rx="7" fill="#1e1b4b" />
        <rect x="45" y="52" width="14" height="26" rx="7" fill="#1e1b4b" />
        <rect x="68" y="52" width="14" height="26" rx="7" fill="#1e1b4b" />
        {/* Green Stone Ground Plate */}
        <rect x="108" y="74" width="84" height="8" rx="2" fill="#16a34a" />
        {/* Cute Blocky Green Dinosaur Voxel Sculpture */}
        <rect x="122" y="56" width="10" height="18" fill="#22c55e" stroke="#052e16" strokeWidth="1" />
        <rect x="148" y="56" width="10" height="18" fill="#22c55e" stroke="#052e16" strokeWidth="1" />
        <rect x="122" y="40" width="36" height="18" fill="#4ade80" stroke="#052e16" strokeWidth="1" />
        <rect x="110" y="46" width="12" height="10" fill="#16a34a" stroke="#052e16" strokeWidth="1" />
        <rect x="148" y="20" width="24" height="20" fill="#4ade80" stroke="#052e16" strokeWidth="1" />
        <rect x="166" y="26" width="12" height="10" fill="#22c55e" stroke="#052e16" strokeWidth="1" />
        {/* Dino Eye & Back Spikes */}
        <rect x="162" y="24" width="4" height="4" fill="#0f172a" />
        <rect x="126" y="34" width="6" height="6" fill="#facc15" />
        <rect x="136" y="34" width="6" height="6" fill="#facc15" />
        <path d="M0 78 L220 78 L220 96 L0 96 Z" fill="#1e293b" />
      </svg>
    );
  }

  if (level === 100) {
    // Tokyo, Japan — Mount Fuji, Temple, Sakura & Sumo Character
    return (
      <svg viewBox="0 0 220 96" className={`w-full h-24 rounded-xl ${opacityClass}`} aria-label="Tokyo Japan Mount Fuji Temple Sakura Sumo">
        <defs>
          <linearGradient id="tokyoSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b0764" />
            <stop offset="100%" stopColor="#831843" />
          </linearGradient>
        </defs>
        <rect width="220" height="96" rx="12" fill="url(#tokyoSky)" />
        {/* Mount Fuji */}
        <polygon points="10,78 68,20 126,78" fill="#475569" />
        <polygon points="50,38 68,20 86,38 76,42 68,36 60,42" fill="#f8fafc" />
        {/* Pagoda Temple */}
        <rect x="132" y="48" width="28" height="30" fill="#991b1b" />
        <polygon points="124,50 146,38 168,50" fill="#fbbf24" />
        <polygon points="128,39 146,27 164,39" fill="#f59e0b" />
        {/* Sakura Blossoms */}
        <circle cx="34" cy="24" r="7" fill="#f472b6" opacity="0.85" />
        <circle cx="24" cy="30" r="6" fill="#fbcfe8" opacity="0.85" />
        <circle cx="192" cy="20" r="3" fill="#f9a8d4" />
        <circle cx="176" cy="28" r="2.5" fill="#fbcfe8" />
        {/* Cartoon Sumo Wrestler Character */}
        <circle cx="186" cy="59" r="14" fill="#fed7aa" stroke="#7c2d12" strokeWidth="1" />
        <circle cx="186" cy="39" r="9" fill="#fed7aa" stroke="#7c2d12" strokeWidth="1" />
        <ellipse cx="186" cy="29" rx="5" ry="3.5" fill="#1e293b" />
        <rect x="174" y="61" width="24" height="10" rx="3" fill="#0284c7" />
        <circle cx="183" cy="38" r="1.4" fill="#0f172a" />
        <circle cx="189" cy="38" r="1.4" fill="#0f172a" />
        <rect x="0" y="78" width="220" height="18" fill="#312e81" />
      </svg>
    );
  }

  // Level 200 — Paris, France — Eiffel Tower, Nighttime Water Scene & Fish
  return (
    <svg viewBox="0 0 220 96" className={`w-full h-24 rounded-xl ${opacityClass}`} aria-label="Paris France Eiffel Tower Nighttime Water Fish">
      <defs>
        <linearGradient id="parisNight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#090d24" />
          <stop offset="100%" stopColor="#1e1b4b" />
        </linearGradient>
      </defs>
      <rect width="220" height="96" rx="12" fill="url(#parisNight)" />
      {/* Crescent Moon & Stars */}
      <circle cx="36" cy="22" r="9" fill="#fde68a" />
      <circle cx="40" cy="19" r="8" fill="#090d24" />
      <circle cx="72" cy="16" r="1.5" fill="#fef08a" />
      <circle cx="164" cy="20" r="1.8" fill="#38bdf8" />
      {/* Eiffel Tower Silhouette */}
      <polygon points="106,12 114,12 126,64 94,64" fill="#f59e0b" opacity="0.92" />
      <polygon points="103,64 117,64 110,48" fill="#090d24" />
      <rect x="97" y="42" width="26" height="4" fill="#fde047" />
      <rect x="103" y="28" width="14" height="3" fill="#fde047" />
      {/* Nighttime Seine Water Scene */}
      <rect x="0" y="64" width="220" height="32" fill="#0c4a6e" />
      <path d="M0 70 Q28 65 55 70 T110 70 T165 70 T220 70" stroke="#38bdf8" strokeWidth="2" fill="none" opacity="0.65" />
      {/* Glowing Fish in Nighttime Water */}
      <ellipse cx="58" cy="80" rx="10" ry="5" fill="#22d3ee" />
      <polygon points="44,75 44,85 50,80" fill="#06b6d4" />
      <circle cx="63" cy="79" r="1.4" fill="#0f172a" />
      <ellipse cx="164" cy="79" rx="9" ry="4.5" fill="#fbbf24" />
      <polygon points="172,79 178,74 178,84" fill="#f59e0b" />
      <circle cx="160" cy="78" r="1.3" fill="#0f172a" />
    </svg>
  );
};
