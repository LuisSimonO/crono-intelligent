import { test } from "node:test";
import assert from "node:assert/strict";
import { cellRipple, dropDuration, RIPPLE_DEFAULTS } from "./ripple.js";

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
