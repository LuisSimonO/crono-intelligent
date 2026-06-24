import { test } from "node:test";
import assert from "node:assert/strict";
import { objetivoApariciones, recortarDias, toggleDia } from "./schedule.js";
import { DIAS, cronogramaDiario } from "./schedule.js";

// Días (índice) en los que aparece una actividad.
const apariciones = (semana, id) =>
  DIAS.map((d, i) => (semana[d].some((x) => x.id === id) ? i : -1)).filter((i) => i >= 0);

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

test("respeta los días fijos exactamente", () => {
  const acts = [
    { id: "ej", nombre: "Ejercicio", urgente: true, importante: true, frecuencia: 5, dias: [0, 1, 2, 4, 5] },
  ];
  const s = cronogramaDiario(acts);
  assert.deepEqual(apariciones(s, "ej"), [0, 1, 2, 4, 5]);
});

test("frecuencia sin días: aparece n veces y no en días pegados", () => {
  const acts = [{ id: "a", nombre: "X", urgente: true, importante: true, frecuencia: 3 }];
  const dias = apariciones(cronogramaDiario(acts), "a");
  assert.equal(dias.length, 3);
  for (let i = 1; i < dias.length; i++) {
    assert.ok(dias[i] - dias[i - 1] > 1, `días pegados: ${dias}`);
  }
});

test("rellena los huecos que deja una actividad fija", () => {
  const acts = [
    { id: "ej", nombre: "Ejercicio", urgente: true, importante: true, frecuencia: 5, dias: [0, 1, 2, 4, 5] },
    { id: "x", nombre: "Lectura", urgente: false, importante: true, frecuencia: 2 },
  ];
  const dx = apariciones(cronogramaDiario(acts), "x");
  assert.equal(dx.length, 2);
  assert.ok(dx.includes(3) && dx.includes(6), `Lectura cayó en ${dx}, se esperaba Jue(3) y Dom(6)`);
});

test("legacy sin frecuencia: reparte por prioridad y acota a 7", () => {
  const acts = [
    { id: "a", nombre: "A", urgente: true, importante: true },
    { id: "b", nombre: "B", urgente: false, importante: false },
  ];
  const s = cronogramaDiario(acts);
  const na = apariciones(s, "a").length;
  const nb = apariciones(s, "b").length;
  assert.ok(na >= 1 && na <= 7, `na=${na}`);
  assert.ok(nb >= 1 && nb <= 7, `nb=${nb}`);
  assert.ok(na >= nb, `la de mayor prioridad debería aparecer al menos tanto: na=${na} nb=${nb}`);
});

test("nunca repite la misma actividad dos veces el mismo día", () => {
  const acts = [{ id: "a", nombre: "X", urgente: true, importante: true, frecuencia: 4 }];
  const s = cronogramaDiario(acts);
  for (const d of DIAS) {
    const ids = s[d].map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, `duplicado en ${d}`);
  }
});
