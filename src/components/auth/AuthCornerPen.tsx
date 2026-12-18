import React, { useId } from 'react'

interface AuthCornerPenProps {
  className: string
}

/**
 * Shared static decorative burgundy corner with a luxury pearl-white & gold
 * fountain pen facing left-to-right (nib pointing right) for auth cards.
 */
const AuthCornerPen: React.FC<AuthCornerPenProps> = ({ className }) => {
  const uid = useId()
  const glowId = `${uid}-glow`
  const barrelId = `${uid}-barrel`
  const goldId = `${uid}-gold`
  const nibId = `${uid}-nib`

  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="60%" stopColor="#FFF8E7" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>

        {/* Pearl-white lacquered body gradient */}
        <linearGradient id={barrelId} x1="66" y1="14" x2="96" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5F1EC" />
          <stop offset="32%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#F7F3EE" />
          <stop offset="100%" stopColor="#DCD5CC" />
        </linearGradient>

        {/* 18k metallic gold trim & clip gradient */}
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF2B8" />
          <stop offset="42%" stopColor="#DFB74E" />
          <stop offset="80%" stopColor="#B88924" />
          <stop offset="100%" stopColor="#F2D479" />
        </linearGradient>

        {/* Sculpted gold nib gradient */}
        <linearGradient id={nibId} x1="94" y1="38" x2="108" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBE9A6" />
          <stop offset="50%" stopColor="#D9AE42" />
          <stop offset="100%" stopColor="#9E7318" />
        </linearGradient>
      </defs>

      {/* Curved corner fill using primary project color */}
      <path d="M 16 0 C 42 12, 75 44, 120 86 L 120 0 Z" fill="#7E3540" />

      {/* Subtle white magical glow behind the fountain pen */}
      <circle cx="87" cy="31" r="24" fill={`url(#${glowId})`} />

      {/* Static diagonal luxury pearl-white & gold fountain pen (left-to-right, nib pointing right) */}
      <g transform="rotate(6 87 31)">
        {/* Sculpted 18k Gold Nib (tip pointing right / down-right at 108,52) */}
        <path
          d="M 108 52 L 103.2 40.5 L 97.6 38.6 L 95.8 44.2 Z"
          fill={`url(#${nibId})`}
          stroke="#7F5B12"
          strokeWidth="0.45"
          strokeLinejoin="round"
        />
        {/* Subtle left/right nib facet shading */}
        <path
          d="M 108 52 L 97.6 38.6 L 95.8 44.2 Z"
          fill="rgba(255, 248, 214, 0.28)"
        />
        {/* Nib slit, breather hole & iridium tip */}
        <line
          x1="107.4"
          y1="51.4"
          x2="99.8"
          y2="43.8"
          stroke="#5C3D0A"
          strokeWidth="0.55"
          strokeLinecap="round"
        />
        <circle cx="99.3" cy="43.3" r="0.72" fill="#5C3D0A" />
        <circle cx="107.7" cy="51.7" r="0.55" fill="#FFF7D6" />

        {/* Gold Section Collar Ring */}
        <path
          d="M 98.4 37.8 L 94.8 34.2 L 90.2 38.8 L 93.8 42.4 Z"
          fill={`url(#${goldId})`}
        />

        {/* Tapered Pearl-White Grip Section */}
        <path
          d="M 95.2 34.6 L 91.2 30.6 L 86.2 35.6 L 90.2 39.6 Z"
          fill={`url(#${barrelId})`}
          stroke="#CEC6BD"
          strokeWidth="0.4"
        />

        {/* Fine Gold Grip-to-Barrel Ring */}
        <path
          d="M 91.6 31 L 90.2 29.6 L 85.2 34.6 L 86.6 36 Z"
          fill={`url(#${goldId})`}
        />

        {/* Main Pearl-White Lacquered Barrel */}
        <path
          d="M 90.4 29.8 L 69.8 9.2 C 67.8 7.2 65.4 7.4 64.2 8.6 C 63 9.8 62.8 12.2 64.8 14.2 L 85.4 34.8 Z"
          fill={`url(#${barrelId})`}
          stroke="#CBC3B9"
          strokeWidth="0.45"
        />

        {/* Pearl Lacquer Specular Highlight */}
        <line
          x1="87.6"
          y1="28.6"
          x2="68.5"
          y2="9.5"
          stroke="rgba(255, 255, 255, 0.88)"
          strokeWidth="1.05"
          strokeLinecap="round"
        />

        {/* Double Fine Gold Cap Bands */}
        <path
          d="M 81.2 20.6 L 79.8 19.2 L 74.8 24.2 L 76.2 25.6 Z"
          fill={`url(#${goldId})`}
        />
        <path
          d="M 79 18.4 L 78.2 17.6 L 73.2 22.6 L 74 23.4 Z"
          fill={`url(#${goldId})`}
        />

        {/* Gold Finial Crown */}
        <path
          d="M 68.4 8.2 L 66 5.8 C 64.5 6.2 62.4 8.3 62 9.8 L 64.4 12.2 Z"
          fill={`url(#${goldId})`}
        />

        {/* Slender Gold Pocket Clip */}
        <path
          d="M 68.8 10.6 L 78.4 20.2"
          stroke={`url(#${goldId})`}
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <circle cx="78.6" cy="20.4" r="0.85" fill={`url(#${goldId})`} />
      </g>

      {/* Tiny static golden-white magical sparkles around the pen */}
      <path
        d="M 111 43 L 111.7 45 L 113.7 45.7 L 111.7 46.4 L 111 48.4 L 110.3 46.4 L 108.3 45.7 L 110.3 45 Z"
        fill="#FFF7DE"
        opacity="0.92"
      />
      <path
        d="M 91 12 L 91.5 13.5 L 93 14 L 91.5 14.5 L 91 16 L 90.5 14.5 L 89 14 L 90.5 13.5 Z"
        fill="#FFFFFF"
        opacity="0.85"
      />
      <circle cx="74" cy="36" r="1.05" fill="#FBE8A6" opacity="0.85" />
      <circle cx="103" cy="25" r="0.9" fill="#FFFFFF" opacity="0.78" />
    </svg>
  )
}

export default AuthCornerPen
