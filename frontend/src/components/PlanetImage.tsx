"use client";

import { useEffect, useState } from "react";
import { Planet } from "./Planet";

// Foto planet yang diekspor dari Figma ke public/space/<nama>.png.
const PHOTOS = new Set([
  "mercury", "venus", "earth", "mars", "jupiter", "saturn",
  "uranus", "neptune", "pluto", "ceres", "eris", "haumea",
]);

// Hasil pengecekan dibagikan antar komponen agar tiap file hanya diminta sekali.
const probes = new Map<string, Promise<boolean>>();

function probe(src: string): Promise<boolean> {
  let found = probes.get(src);
  if (!found) {
    found = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth > 0);
      img.onerror = () => resolve(false);
      img.src = src;
    });
    probes.set(src, found);
  }
  return found;
}

/** Planet foto-realistis bila file-nya ada; selama memuat atau jika tidak ada, tampil ilustrasi SVG. */
export function PlanetImage({ name, size = 64, className = "" }: { name: string; size?: number; className?: string }) {
  const key = name.trim().toLowerCase();
  const src = PHOTOS.has(key) ? `/space/${key}.png` : null;
  const [loaded, setLoaded] = useState<string | null>(null);

  useEffect(() => {
    if (!src) return;
    let active = true;
    probe(src).then((ok) => active && ok && setLoaded(src));
    return () => {
      active = false;
    };
  }, [src]);

  if (!src || loaded !== src) return <Planet name={name} size={size} className={className} />;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- aset statis yang sudah dipastikan ada
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={`object-contain ${className}`}
      style={{ width: size, height: size }}
      draggable={false}
    />
  );
}
