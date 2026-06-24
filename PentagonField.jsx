import React, { useEffect, useRef, useState } from "react";
import { cairoTiling, toPoints } from "./cairo.js";
import { cellPulses, CREST2, dropDuration, RIPPLE_DEFAULTS } from "./ripple.js";
import bgUrl from "./assets/futuro.png";

// Fondo animado: teselado de pentágonos. Una "gota" cae en un punto al azar y
// una onda anular se expande revelando, solo en su cresta viajera, la imagen
// de fondo (un paisaje futurista); detrás vuelve a oscurecerse. Una gota a la vez.

const PENT_SIZE = 46;     // lado del pentágono en px
const RISE_MS = 300;      // subida rápida al pasar la cresta
const FADE_MS = 1200;      // desvanecido (corto -> banda fina)
const REST_MS = 2200;     // espera tras la onda antes de otra gota
const MAX_OPACITY = 0.85; // tope de revelado (sutil, no tapa el contenido)

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function PentagonField() {
  const [tiling, setTiling] = useState({ cells: [], neighbors: new Map() });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const glowRefs = useRef(new Map()); // id -> <polygon> de revelado

  // (Re)genera el teselado al montar y al redimensionar.
  useEffect(() => {
    let raf;
    const recompute = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setSize({ w, h });
      setTiling(cairoTiling(w, h, PENT_SIZE));
    };
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(recompute);
    };
    recompute();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Bucle de gotas.
  useEffect(() => {
    const { cells } = tiling;
    if (cells.length === 0 || size.w === 0 || prefersReducedMotion()) return;

    let alive = true;
    const timers = new Set();
    const wait = (fn, ms) => {
      const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
      timers.add(t);
      return t;
    };

    // La onda alcanza la diagonal de la pantalla.
    const maxRadius = Math.hypot(size.w, size.h);
    const opts = { ...RIPPLE_DEFAULTS, maxRadius };

    const lit = (el, peak) => {
      el.style.transition = `opacity ${RISE_MS}ms ease-out`;
      el.style.opacity = String(peak * MAX_OPACITY);
      wait(() => {
        el.style.transition = `opacity ${FADE_MS}ms cubic-bezier(.25,0,.5,1)`;
        el.style.opacity = "0";
      }, RISE_MS + 20);
    };

    const drop = () => {
      if (!alive) return;
      const dx = Math.random() * size.w;
      const dy = Math.random() * size.h;
      for (const c of cells) {
        const el = glowRefs.current.get(c.id);
        if (!el) continue;
        // Cresta principal + segunda cresta concéntrica (más tenue y retrasada).
        for (const p of cellPulses(Math.hypot(c.cx - dx, c.cy - dy), opts)) {
          wait(() => lit(el, p.peak), p.delay);
        }
      }
      const dur = dropDuration({
        maxRadius, speed: opts.speed, riseMs: RISE_MS, fadeMs: FADE_MS,
        restMs: REST_MS, tailMs: CREST2.gapMs,
      });
      wait(drop, dur);
    };

    wait(drop, 500);

    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [tiling, size.w, size.h]);

  return (
    <div className="pentaField" aria-hidden="true">
      <svg
        width={size.w}
        height={size.h}
        viewBox={`0 0 ${size.w} ${size.h}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id="futuroImg" patternUnits="userSpaceOnUse" width={size.w} height={size.h}>
            <image href={bgUrl} width={size.w} height={size.h} preserveAspectRatio="xMidYMid slice" />
          </pattern>
        </defs>
        {/* Capa base: retícula tenue */}
        <g className="pentaBase">
          {tiling.cells.map((c) => (
            <polygon key={c.id} points={toPoints(c.poly)} />
          ))}
        </g>
        {/* Capa de revelado: pentágonos rellenos con la imagen, opacidad animada */}
        <g className="pentaGlow">
          {tiling.cells.map((c) => (
            <polygon
              key={c.id}
              points={toPoints(c.poly)}
              fill="url(#futuroImg)"
              ref={(el) => {
                if (el) glowRefs.current.set(c.id, el);
                else glowRefs.current.delete(c.id);
              }}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
