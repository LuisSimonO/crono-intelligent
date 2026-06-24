// Verificación headless del teselado: muestrea puntos y comprueba que cada uno
// esté cubierto por exactamente 1 pentágono. Dibuja un mapa ASCII.
import { cairoTiling, pointInPoly } from "./cairo.js";

const W = 600, H = 400, U = 46;
const { cells, neighbors } = cairoTiling(W, H, U);

// Región central (evita bordes donde el teselado se corta).
const x0 = 150, y0 = 100, x1 = 450, y1 = 300;
const step = 4;

let gaps = 0, overlaps = 0, ok = 0, total = 0;
for (let y = y0; y < y1; y += step) {
  for (let x = x0; x < x1; x += step) {
    let count = 0;
    for (const c of cells) if (pointInPoly(x, y, c.poly)) count++;
    total++;
    if (count === 0) gaps++;
    else if (count > 1) overlaps++;
    else ok++;
  }
}

console.log(`Celdas generadas: ${cells.length}`);
console.log(`Muestras: ${total}  OK: ${ok}  HUECOS: ${gaps}  SOLAPES: ${overlaps}`);

// Mapa ASCII (resolución gruesa).
const cols = 70, rowsN = 30;
let map = "";
for (let r = 0; r < rowsN; r++) {
  for (let c = 0; c < cols; c++) {
    const x = x0 + ((x1 - x0) * c) / cols;
    const y = y0 + ((y1 - y0) * r) / rowsN;
    let count = 0;
    for (const cell of cells) if (pointInPoly(x, y, cell.poly)) count++;
    map += count === 0 ? " " : count === 1 ? "." : "X";
  }
  map += "\n";
}
console.log(map);

// Estadística de vecinos (deberían ser ~3-4 por celda en el interior).
const counts = [...neighbors.values()].map((a) => a.length);
const avg = counts.reduce((s, n) => s + n, 0) / counts.length;
console.log(`Vecinos promedio: ${avg.toFixed(2)} (min ${Math.min(...counts)}, max ${Math.max(...counts)})`);

const pass = gaps === 0 && overlaps === 0;
console.log(pass ? "\n✅ COBERTURA OK" : "\n❌ COBERTURA FALLA");
process.exit(pass ? 0 : 1);
