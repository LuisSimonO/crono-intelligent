import { test } from "node:test";
import assert from "node:assert/strict";
import { objetivoApariciones, recortarDias, toggleDia } from "./schedule.js";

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

test("recortarDias acota la lista a la frecuencia", () => {
  assert.deepEqual(recortarDias([0, 1, 2, 3], 2), [0, 1]);
  assert.deepEqual(recortarDias([0, 1], 5), [0, 1]);
  assert.deepEqual(recortarDias([0, 1], undefined), []);
  assert.deepEqual(recortarDias([0, 1], 0), []);
});

test("toggleDia añade, quita y respeta el tope", () => {
  assert.deepEqual(toggleDia([0, 1], 2, 5), [0, 1, 2]); // añade
  assert.deepEqual(toggleDia([0, 2], 2, 5), [0]); // quita
  assert.deepEqual(toggleDia([0, 1], 2, 2), [0, 1]); // tope alcanzado: sin cambios
  assert.deepEqual(toggleDia([3, 0], 1, 5), [0, 1, 3]); // mantiene orden
});
