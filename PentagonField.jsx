import React, { useEffect, useRef, useState } from "react";
import { cairoTiling, toPoints } from "./cairo.js";

// Fondo animado: teselado de pentágonos. En reposo se funde con el fondo;
// una estela verde recorre celdas vecinas dejando un rastro que se desvanece,
// y tras terminar el trayecto espera 4s antes de reaparecer en otro punto.

const PENT_SIZE = 46;     // lado del pentágono en px
const STEP_MS = 550;      // tiempo entre saltos de la estela (lento y suave)
const RISE_MS = 180;      // subida rápida al encenderse
const FADE_MS = 2600;     // desvanecido lento -> deja rastro
const TRAIL_MIN = 18;     // longitud mínima del trayecto (celdas)
const TRAIL_MAX = 30;     // longitud máxima
const REST_MS = 1000;     // espera tras desvanecerse antes de reaparecer
const NUM_TRAILS = 3;     // estelas simultáneas en direcciones distintas

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function PentagonField() {
  const [tiling, setTiling] = useState({ cells: [], neighbors: new Map() });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const glowRefs = useRef(new Map()); // id -> <polygon> del rastro verde

  // (Re)genera el teselado al montar y al cambiar el tamaño de la ventana.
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

  // Bucle de las estelas (varias, en direcciones distintas).
  useEffect(() => {
    const { cells, neighbors } = tiling;
    if (cells.length === 0 || prefersReducedMotion()) return;

    let alive = true;
    const timers = new Set();
    const wait = (fn, ms) => {
      const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
      timers.add(t);
      return t;
    };

    // Índice de centroides para guiar la dirección.
    const pos = new Map(cells.map((c) => [c.id, [c.cx, c.cy]]));

    const litCell = (id) => {
      const el = glowRefs.current.get(id);
      if (!el) return;
      // Subida rápida...
      el.style.transition = `opacity ${RISE_MS}ms ease-out`;
      el.style.opacity = "1";
      // ...y desvanecido lento que deja rastro.
      wait(() => {
        if (!el) return;
        el.style.transition = `opacity ${FADE_MS}ms cubic-bezier(.25,0,.5,1)`;
        el.style.opacity = "0";
      }, RISE_MS + 30);
    };

    // Elige el siguiente vecino favoreciendo la dirección `dir` (con algo de azar).
    const pickNext = (current, prev, dir) => {
      const opts = (neighbors.get(current) || []).filter((n) => n !== prev);
      const pool = opts.length ? opts : neighbors.get(current) || [];
      if (pool.length === 0) return null;
      const [cx, cy] = pos.get(current);
      const scored = pool.map((n) => {
        const [nx, ny] = pos.get(n);
        let vx = nx - cx, vy = ny - cy;
        const len = Math.hypot(vx, vy) || 1;
        const align = (vx / len) * dir[0] + (vy / len) * dir[1]; // -1..1
        return { n, w: Math.exp(align * 2.2) }; // sesga hacia la dirección
      });
      const total = scored.reduce((s, o) => s + o.w, 0);
      let r = Math.random() * total;
      for (const o of scored) { if ((r -= o.w) <= 0) return o.n; }
      return scored[scored.length - 1].n;
    };

    const runTrail = (dir) => {
      if (!alive) return;
      let current = cells[Math.floor(Math.random() * cells.length)].id;
      let prev = null;
      let count = 0;
      const length =
        TRAIL_MIN + Math.floor(Math.random() * (TRAIL_MAX - TRAIL_MIN + 1));

      const step = () => {
        if (!alive) return;
        litCell(current);
        count++;
        if (count >= length) {
          // deja que el rastro se apague del todo, espera 1s y reinicia
          wait(() => runTrail(dir), FADE_MS + REST_MS);
          return;
        }
        const next = pickNext(current, prev, dir);
        if (next == null) {
          wait(() => runTrail(dir), FADE_MS + REST_MS);
          return;
        }
        prev = current;
        current = next;
        wait(step, STEP_MS);
      };
      step();
    };

    // 3 estelas con direcciones repartidas (~120° entre sí) + ligero arranque escalonado.
    const baseAngle = Math.random() * Math.PI * 2;
    for (let i = 0; i < NUM_TRAILS; i++) {
      const a = baseAngle + (i * 2 * Math.PI) / NUM_TRAILS;
      const dir = [Math.cos(a), Math.sin(a)];
      wait(() => runTrail(dir), 400 + i * 500);
    }

    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [tiling]);

  return (
    <div className="pentaField" aria-hidden="true">
      <svg
        width={size.w}
        height={size.h}
        viewBox={`0 0 ${size.w} ${size.h}`}
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Capa base: retícula tenue */}
        <g className="pentaBase">
          {tiling.cells.map((c) => (
            <polygon key={c.id} points={toPoints(c.poly)} />
          ))}
        </g>
        {/* Capa de rastro: pentágonos verdes con glow, opacidad animada */}
        <g className="pentaGlow">
          {tiling.cells.map((c) => (
            <polygon
              key={c.id}
              points={toPoints(c.poly)}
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
