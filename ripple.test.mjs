import { test } from "node:test";
import assert from "node:assert/strict";
import { cellRipple, cellPulses, dropDuration, RIPPLE_DEFAULTS } from "./ripple.js";

test("cellRipple: delay crece con la distancia y vale dist/speed", () => {
  const a = cellRipple(100);
  const b = cellRipple(300);
  assert.ok(a && b);
  assert.ok(b.delay > a.delay, `${b.delay} > ${a.delay}`);
  assert.equal(a.delay, 100 / RIPPLE_DEFAULTS.speed);
});

test("cellRipple: peak decae con la distancia (máximo cerca de la gota)", () => {
  const near = cellRipple(50);
  const far = cellRipple(500);
  assert.ok(near && far);
  assert.ok(near.peak > far.peak, `${near.peak} > ${far.peak}`);
});

test("cellRipple: fuera del alcance devuelve null", () => {
  assert.equal(cellRipple(1000, { maxRadius: 900 }), null);
});

test("cellRipple: peak por debajo de minPeak devuelve null", () => {
  assert.equal(cellRipple(899, { maxRadius: 900, minPeak: 0.06 }), null);
});

test("dropDuration suma expansión + subida + desvanecido + reposo", () => {
  const d = dropDuration({ maxRadius: 900, speed: 0.5, riseMs: 180, fadeMs: 600, restMs: 1000 });
  assert.equal(d, 900 / 0.5 + 180 + 600 + 1000);
});

test("dropDuration suma la cola opcional (tailMs)", () => {
  const args = { maxRadius: 900, speed: 0.5, riseMs: 180, fadeMs: 600, restMs: 1000 };
  const base = dropDuration(args);
  const withTail = dropDuration({ ...args, tailMs: 260 });
  assert.equal(withTail - base, 260);
});

test("cellPulses: cresta principal + segunda más tenue y retrasada", () => {
  const ps = cellPulses(100);
  assert.equal(ps.length, 2);
  assert.deepEqual(ps[0], cellRipple(100));
  assert.ok(ps[1].peak < ps[0].peak, `${ps[1].peak} < ${ps[0].peak}`);
  assert.ok(ps[1].delay > ps[0].delay, `${ps[1].delay} > ${ps[0].delay}`);
});

test("cellPulses: fuera de la onda devuelve []", () => {
  assert.deepEqual(cellPulses(1000, { maxRadius: 900 }), []);
});

test("cellPulses: omite la segunda cresta si su pico cae bajo minPeak", () => {
  // En 687px el pico principal ~0.10 (>= minPeak 0.06) pero el 45% ~0.045 (< 0.06).
  const ps = cellPulses(687, { maxRadius: 900 });
  assert.equal(ps.length, 1);
});
