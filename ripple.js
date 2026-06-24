// ripple.js — matemática pura de la onda de gota. Sin DOM ni React.
//
// Una gota cae en un punto; la onda se expande radialmente. Para cada celda,
// a su distancia `dist` del punto de la gota, devuelve cuándo encenderla
// (`delay`) y con qué pico de opacidad (`peak`, que decae con la distancia).

// Parámetros por defecto de la onda.
export const RIPPLE_DEFAULTS = {
  speed: 0.55,     // px por ms de avance del frente
  maxRadius: 900,  // alcance de la onda (px); más allá no enciende
  minPeak: 0.06,   // pico mínimo para encender una celda
  falloff: 1.6,    // exponente de decaimiento del pico con la distancia
};

// Para una celda a distancia `dist` del punto de la gota, devuelve
// { delay, peak } o null si queda fuera de la onda.
export function cellRipple(dist, opts = {}) {
  const { speed, maxRadius, minPeak, falloff } = { ...RIPPLE_DEFAULTS, ...opts };
  if (dist > maxRadius) return null;
  const peak = Math.pow(Math.max(0, 1 - dist / maxRadius), falloff);
  if (peak < minPeak) return null;
  return { delay: dist / speed, peak };
}

// Segunda cresta concéntrica: separación temporal (a velocidad fija, separación
// espacial) y proporción del pico respecto a la cresta principal.
export const CREST2 = { gapMs: 500, ratio: 0.45 };

// Pulsos de revelado por celda: la cresta principal y, detrás, una segunda
// cresta más tenue y retrasada (ondas concéntricas). Devuelve [] si la celda
// queda fuera de la onda; omite la segunda cresta si su pico cae bajo minPeak.
export function cellPulses(dist, opts = {}) {
  const base = cellRipple(dist, opts);
  if (!base) return [];
  const { gapMs, ratio } = { ...CREST2, ...(opts.crest2 || {}) };
  const minPeak = opts.minPeak ?? RIPPLE_DEFAULTS.minPeak;
  const peak2 = base.peak * ratio;
  const pulses = [base];
  if (peak2 >= minPeak) pulses.push({ delay: base.delay + gapMs, peak: peak2 });
  return pulses;
}

// Duración total de una gota antes de la siguiente (ms):
// expansión + subida + desvanecido + cola opcional + reposo.
export function dropDuration({ maxRadius, speed, riseMs, fadeMs, restMs, tailMs = 0 }) {
  return maxRadius / speed + riseMs + fadeMs + tailMs + restMs;
}
