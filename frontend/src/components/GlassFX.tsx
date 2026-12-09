"use client";

import { useEffect } from "react";

/** Efek kaca interaktif: sorotan kursor di `.card` dan kemiringan 3D di `.stat`.
 *  Satu listener terdelegasi untuk seluruh halaman, dibatasi per frame. */
export function GlassFX() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last: PointerEvent | null = null;
    let tilted: HTMLElement | null = null;

    const reset = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.removeProperty("--rx");
      el.style.removeProperty("--ry");
      el.style.removeProperty("--sx");
    };

    const apply = () => {
      frame = 0;
      const e = last;
      if (!e || !(e.target instanceof Element)) return;
      const card = e.target.closest<HTMLElement>(".card");
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      }
      const stat = e.target.closest<HTMLElement>(".stat");
      if (stat !== tilted) reset(tilted);
      tilted = stat;
      if (stat) {
        const r = stat.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        stat.style.setProperty("--rx", `${(px * 10).toFixed(2)}deg`);
        stat.style.setProperty("--ry", `${(-py * 10).toFixed(2)}deg`);
        stat.style.setProperty("--sx", `${(100 - (px + 0.5) * 100).toFixed(1)}%`);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      last = e;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      reset(tilted);
      tilted = null;
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return null;
}

/** Latar luar angkasa penuh layar (foto Figma + bintang berkelip). */
export function SpaceBackdrop() {
  return (
    <>
      <div className="space-bg" aria-hidden="true" />
      <div className="space-stars" aria-hidden="true" />
    </>
  );
}
