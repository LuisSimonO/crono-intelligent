// cairo.js — geometría pura del teselado pentagonal de El Cairo.
//
// El pentágono de El Cairo es equilátero-en-4-lados con ángulos 90,120,120,120,90.
// El teselado se construye a partir de una súpercelda de 4 pentágonos (dos
// orientaciones + sus reflexiones) que se repite en una rejilla cuadrada.
//
// Construcción usada: dos familias de pentágonos en orientación "vertical" y
// "horizontal". Coordenadas derivadas para que las aristas casen exactamente.
// La cobertura (sin huecos ni solapes) se valida en cairo.test.mjs.

// Pentágono base (apunta hacia arriba), lado=1, base=√3, altura=1.5.
// Vértices en orden: A(90°), B(120°), C(120°, ápice), D(120°), E(90°).
const S3 = Math.sqrt(3);

// Pentágono canónico apuntando hacia arriba (lado u, base √3·u, altura 1.5u).
// Base en y=0 (centro del hexágono), ápice C en (0, 1.5u).
function pentUp(u) {
  const half = (S3 * u) / 2;
  return [
    [-half, 0],    // A (90°)
    [-half, u],    // B (120°)
    [0, 1.5 * u],  // C (120°, ápice)
    [half, u],     // D (120°)
    [half, 0],     // E (90°)
  ];
}

// Traslada un polígono.
const move = (poly, dx, dy) => poly.map(([x, y]) => [x + dx, y + dy]);

// Genera el teselado cubriendo [0,width] x [0,height] con pentágonos de lado u.
// Hexágonos verticales (par up+down) en patrón de ladrillo:
//   Tx = √3·u  (columnas), Ty = 2.5·u (filas), filas impares desplazadas Tx/2.
// Parámetros validados por cairo.test.mjs (cobertura sin huecos ni solapes).
// Devuelve { cells: [{id, poly, cx, cy}], neighbors: Map<id, id[]> }.
export function cairoTiling(width, height, u = 46) {
  const up = pentUp(u);
  const down = up.map(([x, y]) => [x, -y]); // reflexión: apunta hacia abajo
  const Tx = S3 * u;
  const Ty = 2.5 * u;

  const cells = [];
  let id = 0;

  const margin = u * 3;
  const rows = Math.ceil((height + 2 * margin) / Ty) + 2;
  const cols = Math.ceil((width + 2 * margin) / Tx) + 2;

  for (let r = -2; r < rows; r++) {
    const shift = (r & 1) ? Tx / 2 : 0;
    for (let c = -2; c < cols; c++) {
      const cx = c * Tx + shift;
      const cy = r * Ty;
      for (const base of [up, down]) {
        const poly = move(base, cx, cy);
        const cen = centroid(poly);
        cells.push({ id: id++, poly, cx: cen[0], cy: cen[1] });
      }
    }
  }
  const neighbors = buildNeighbors(cells);
  return { cells, neighbors };
}

function centroid(poly) {
  let x = 0, y = 0;
  for (const [px, py] of poly) { x += px; y += py; }
  return [x / poly.length, y / poly.length];
}

// Punto-en-polígono (ray casting).
export function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Vecinos = pentágonos que comparten una arista (punto medio de arista común).
function buildNeighbors(cells) {
  const EPS = 0.5;
  const key = (x, y) => `${Math.round(x / EPS)}:${Math.round(y / EPS)}`;
  const edgeMap = new Map();
  cells.forEach((cell) => {
    const p = cell.poly;
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      const b = p[(i + 1) % p.length];
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      const k = key(mx, my);
      if (!edgeMap.has(k)) edgeMap.set(k, []);
      edgeMap.get(k).push(cell.id);
    }
  });
  const neighbors = new Map(cells.map((c) => [c.id, new Set()]));
  for (const ids of edgeMap.values()) {
    if (ids.length === 2) {
      neighbors.get(ids[0]).add(ids[1]);
      neighbors.get(ids[1]).add(ids[0]);
    }
  }
  const out = new Map();
  for (const [k, set] of neighbors) out.set(k, [...set]);
  return out;
}

// Convierte un polígono a atributo `points` de SVG.
export function toPoints(poly) {
  return poly.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
}
