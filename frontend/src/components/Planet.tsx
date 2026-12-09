import { useId } from "react";

// Planet digambar dengan SVG (tanpa file gambar) berdasarkan nama ruangan.
// Nama yang dikenal (data seed) punya tampilan khusus; nama lain mendapat warna
// yang dihitung dari nama sehingga tetap konsisten.

type Feature = "bands" | "spot" | "craters" | "continents" | "swirl" | "heart";

interface PlanetLook {
  light: string;
  base: string;
  dark: string;
  bands?: string[];
  features?: Feature[];
  ring?: { color: string; tilt: number; ry: number };
  squash?: number;
  glow: string;
}

const LOOKS: Record<string, PlanetLook> = {
  jupiter: {
    light: "#f6e3c4", base: "#d9a46c", dark: "#7a4a2a",
    bands: ["#c98a52", "#efd2a8", "#b06a3b", "#e9c79a", "#a35d33", "#f1dcb9"],
    features: ["bands", "spot"], glow: "#f3c58b",
  },
  saturn: {
    light: "#fbf0d4", base: "#e2c78d", dark: "#8a6d3f",
    bands: ["#ecd7a6", "#d6b77a", "#f3e3bd", "#c9a768"],
    features: ["bands"], ring: { color: "#e8d6ae", tilt: -14, ry: 0.22 }, glow: "#f2dca6",
  },
  uranus: {
    light: "#e4fbfb", base: "#9edfe3", dark: "#3f8a99",
    ring: { color: "#c9f1f2", tilt: -78, ry: 0.16 }, glow: "#a6eef0",
  },
  neptune: {
    light: "#8fb8ff", base: "#3f6fe0", dark: "#142e7a",
    bands: ["#4a7cf0", "#3463d2", "#5a8cf6"], features: ["bands", "swirl"], glow: "#5d8dff",
  },
  earth: {
    light: "#9fd4ff", base: "#2f7fd6", dark: "#0d3470",
    features: ["continents", "swirl"], glow: "#69b4ff",
  },
  venus: {
    light: "#fff1c9", base: "#e7b45f", dark: "#9a5a22",
    bands: ["#f0c77a", "#dba04e", "#f6d896"], features: ["swirl"], glow: "#ffd27d",
  },
  mars: {
    light: "#ffb48a", base: "#d0582c", dark: "#6e2310",
    features: ["craters"], glow: "#ff8a57",
  },
  mercury: {
    light: "#e8e6e4", base: "#a3a09d", dark: "#4b4846",
    features: ["craters"], glow: "#cfcac6",
  },
  pluto: {
    light: "#f4e2cc", base: "#c9a988", dark: "#6c5340",
    features: ["heart", "craters"], glow: "#e9cba7",
  },
  eris: {
    light: "#ffffff", base: "#d7dbe6", dark: "#7c8396",
    features: ["craters"], glow: "#e8ecff",
  },
  haumea: {
    light: "#f7f7fb", base: "#c4c6d6", dark: "#646782",
    squash: 0.68, features: ["craters"], glow: "#dfe1f3",
  },
  ceres: {
    light: "#bdb8b2", base: "#7d7770", dark: "#33302d",
    features: ["craters"], glow: "#a9a39c",
  },
};

function hashLook(name: string): PlanetLook {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = hash % 360;
  const withRing = hash % 3 === 0;
  return {
    light: `hsl(${hue} 80% 82%)`,
    base: `hsl(${hue} 55% 56%)`,
    dark: `hsl(${hue} 60% 22%)`,
    bands: [`hsl(${hue} 50% 62%)`, `hsl(${(hue + 20) % 360} 45% 48%)`, `hsl(${hue} 60% 72%)`],
    features: ["bands"],
    ring: withRing ? { color: `hsl(${(hue + 40) % 360} 50% 80%)`, tilt: -18, ry: 0.2 } : undefined,
    glow: `hsl(${hue} 80% 70%)`,
  };
}

export function planetLook(name: string): PlanetLook {
  return LOOKS[name.trim().toLowerCase()] ?? hashLook(name);
}

export function planetGlow(name: string): string {
  return planetLook(name).glow;
}

const CRATERS = [
  [34, 38, 6], [62, 30, 4], [58, 62, 8], [30, 66, 4.5], [74, 50, 3.5], [46, 50, 3], [42, 78, 3.5],
];

export function Planet({ name, size = 64, className }: { name: string; size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const look = planetLook(name);
  const ry = 40 * (look.squash ?? 1);
  const has = (f: Feature) => look.features?.includes(f);
  const ring = look.ring;
  const ringBand = ring && (
    <ellipse cx="50" cy="50" rx="66" ry={66 * ring.ry} fill="none" stroke={ring.color} strokeWidth="5" opacity="0.9" />
  );

  return (
    <svg
      viewBox={ring ? "-20 -20 140 140" : "0 0 100 100"}
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      overflow="visible"
    >
      <defs>
        <radialGradient id={`${id}-base`} cx="34%" cy="30%" r="80%">
          <stop offset="0%" stopColor={look.light} />
          <stop offset="45%" stopColor={look.base} />
          <stop offset="100%" stopColor={look.dark} />
        </radialGradient>
        <radialGradient id={`${id}-shade`} cx="30%" cy="26%" r="85%">
          <stop offset="55%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#05030f" stopOpacity="0.75" />
        </radialGradient>
        <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="70%" stopColor={look.glow} stopOpacity="0.35" />
          <stop offset="100%" stopColor={look.glow} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <ellipse cx="50" cy="50" rx="40" ry={ry} />
        </clipPath>
        {ring && (
          <>
            <clipPath id={`${id}-back`}>
              <rect x="-40" y="-40" width="180" height="90" />
            </clipPath>
            <clipPath id={`${id}-front`}>
              <rect x="-40" y="50" width="180" height="90" />
            </clipPath>
          </>
        )}
      </defs>

      <ellipse cx="50" cy="50" rx="48" ry={ry * 1.2} fill={`url(#${id}-glow)`} />

      {ring && (
        <g transform={`rotate(${ring.tilt} 50 50)`} clipPath={`url(#${id}-back)`}>
          {ringBand}
        </g>
      )}

      <g clipPath={`url(#${id}-clip)`}>
        <rect x="0" y="0" width="100" height="100" fill={`url(#${id}-base)`} />
        {has("bands") &&
          look.bands?.map((color, i) => (
            <path
              key={i}
              d={`M0 ${18 + i * 11} Q 50 ${14 + i * 11 + (i % 2 ? 4 : -3)} 100 ${18 + i * 11} V ${24 + i * 11} Q 50 ${20 + i * 11} 0 ${24 + i * 11} Z`}
              fill={color}
              opacity="0.8"
            />
          ))}
        {has("spot") && <ellipse cx="64" cy="62" rx="9" ry="5" fill="#b4472a" opacity="0.85" />}
        {has("swirl") && (
          <path d="M14 40 C 34 30, 60 46, 88 34 M20 64 C 40 56, 64 72, 90 60" stroke={look.light} strokeWidth="3" fill="none" opacity="0.45" />
        )}
        {has("continents") && (
          <g fill="#4fae6a" opacity="0.9">
            <path d="M26 30 c 8 -6 18 -4 20 4 c 2 8 -6 10 -4 18 c 2 6 -8 10 -12 4 c -4 -6 -10 -8 -8 -16 z" />
            <path d="M58 52 c 6 -4 16 -2 18 6 c 2 8 -4 16 -12 14 c -6 -2 -10 -12 -6 -20 z" />
            <path d="M62 24 c 4 -2 10 0 10 4 c 0 4 -6 4 -10 2 z" />
          </g>
        )}
        {has("heart") && (
          <path d="M56 56 c 0 -8 12 -10 14 -2 c 2 -8 14 -6 14 2 c 0 10 -14 16 -14 20 c 0 -4 -14 -10 -14 -20 z" fill="#f7ead8" opacity="0.85" />
        )}
        {has("craters") &&
          CRATERS.map(([cx, cy, r], i) => (
            <g key={i}>
              <circle cx={cx} cy={cy} r={r} fill={look.dark} opacity="0.35" />
              <circle cx={cx - r * 0.25} cy={cy - r * 0.25} r={r * 0.7} fill={look.light} opacity="0.18" />
            </g>
          ))}
        <rect x="0" y="0" width="100" height="100" fill={`url(#${id}-shade)`} />
      </g>

      {ring && (
        <g transform={`rotate(${ring.tilt} 50 50)`} clipPath={`url(#${id}-front)`}>
          {ringBand}
        </g>
      )}
    </svg>
  );
}
