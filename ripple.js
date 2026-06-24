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

// Duración total de una gota antes de la siguiente (ms):
// expansión + subida + desvanecido + reposo.
export function dropDuration({ maxRadius, speed, riseMs, fadeMs, restMs }) {
  return maxRadius / speed + riseMs + fadeMs + restMs;
}
