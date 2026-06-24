import { test } from "node:test";
import assert from "node:assert/strict";
import { objetivoApariciones } from "./schedule.js";

test("objetivoApariciones usa la frecuencia explícita, acotada a [1,7]", () => {
  assert.equal(objetivoApariciones({ frecuencia: 5 }, 0), 5);
  assert.equal(objetivoApariciones({ frecuencia: 9 }, 0), 7);
  assert.equal(objetivoApariciones({ frecuencia: 1 }, 0), 1);
});

test("objetivoApariciones deriva del pct cuando no hay frecuencia (legacy)", () => {
  assert.equal(objetivoApariciones({}, 100), 7); // round(21) -> tope 7
  assert.equal(objetivoApariciones({}, 10), 2); // round(2.1)
  assert.equal(objetivoApariciones({}, 1), 1); // round(0.21) -> piso 1
});
