# Frecuencia y fijado de días en el cronograma — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Separar frecuencia de prioridad: permitir definir cuántas veces por semana va cada actividad y fijar días concretos, espaciando las apariciones para que no caigan en días pegados y rellenando los huecos por prioridad.

**Architecture:** Toda la lógica vive en `schedule.js` (funciones puras, testeables con `node:test`). Se añaden dos helpers puros (`objetivoApariciones`, y los helpers de selección de días `recortarDias`/`toggleDia`) y se reescribe `cronogramaDiario` en tres fases: (1) colocar días fijos, (2) repartir las apariciones flexibles maximizando el espaciado, (3) ordenar frog-primero dentro de cada día. La UI (`App.jsx` + `index.css`) añade el campo de frecuencia y los chips de día.

**Tech Stack:** React 18 + Vite 5, JavaScript ESM, `node:test` + `node:assert/strict` para los tests.

## Global Constraints

- `DIAS` = `["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"]` (7 días, índices 0–6).
- `MAX_POR_DIA = 3` (no cambia).
- `MAX_ACTIVIDADES = 5` (no cambia).
- Una actividad nunca aparece dos veces el mismo día.
- `frecuencia`: entero en `[1,7]` o ausente. `dias`: subconjunto de `0–6` con `dias.length <= frecuencia`.
- El selector de días en la UI **solo se activa cuando `frecuencia` tiene valor**.
- No se toca `repartoSemanal` ni la matriz Eisenhower.
- **Nota git:** el proyecto no es repo git todavía. Los pasos de commit son opcionales; ejecútalos solo tras `git init`. Si no hay repo, omítelos y continúa.

---

### Task 1: Helper `objetivoApariciones` + runner de tests

**Files:**
- Modify: `schedule.js` (añadir función exportada cerca de `repartoSemanal`)
- Modify: `package.json` (añadir script `test`)
- Test: `schedule.test.mjs` (crear)

**Interfaces:**
- Produces: `objetivoApariciones(actividad, pct) -> number` — nº de apariciones objetivo en la semana, acotado a `[1, 7]`. Con `actividad.frecuencia` numérica `> 0` usa ese valor; si no, deriva de `pct` (`round(pct/100 * 21)`).

- [ ] **Step 1: Escribir el test que falla**

Crear `schedule.test.mjs`:

```js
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
```

- [ ] **Step 2: Añadir el script de test y correrlo para verlo fallar**

En `package.json`, dentro de `"scripts"`, añadir:

```json
    "test": "node --test",
```

Run: `npm test`
Expected: FALLA — `objetivoApariciones` no está exportada / no definida.

- [ ] **Step 3: Implementar el helper**

En `schedule.js`, justo después de `repartoSemanal` (antes de `cronogramaDiario`), añadir:

```js
// Nº de apariciones que debe tener una actividad en la semana.
// - Con frecuencia explícita (>0): ese número, acotado a [1, 7].
// - Sin frecuencia (legacy): derivado del porcentaje de prioridad sobre 21 cupos.
export function objetivoApariciones(actividad, pct) {
  const acota = (n) => Math.max(1, Math.min(DIAS.length, Math.round(n)));
  if (typeof actividad.frecuencia === "number" && actividad.frecuencia > 0) {
    return acota(actividad.frecuencia);
  }
  return acota((pct / 100) * (DIAS.length * MAX_POR_DIA));
}
```

- [ ] **Step 4: Correr los tests y verlos pasar**

Run: `npm test`
Expected: PASA (2 tests, sin fallos).

- [ ] **Step 5: Commit (opcional — solo si hay repo git)**

```bash
git add schedule.js schedule.test.mjs package.json
git commit -m "feat: objetivoApariciones para separar frecuencia de prioridad"
```

---

### Task 2: Helpers de selección de días `recortarDias` y `toggleDia`

**Files:**
- Modify: `schedule.js`
- Test: `schedule.test.mjs` (añadir casos)

**Interfaces:**
- Consumes: nada de tasks anteriores.
- Produces:
  - `recortarDias(dias, frecuencia) -> number[]` — devuelve `dias` recortado a longitud `frecuencia`; `[]` si `frecuencia` no es número `> 0`.
  - `toggleDia(dias, idx, frecuencia) -> number[]` — alterna `idx` en la lista; al añadir respeta el tope `frecuencia` (si ya está lleno, devuelve la lista sin cambios); mantiene la lista ordenada ascendente.

- [ ] **Step 1: Escribir los tests que fallan**

Añadir a `schedule.test.mjs`:

```js
import { recortarDias, toggleDia } from "./schedule.js";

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
```

- [ ] **Step 2: Correr para verlos fallar**

Run: `npm test`
Expected: FALLA — `recortarDias` / `toggleDia` no exportadas.

- [ ] **Step 3: Implementar los helpers**

En `schedule.js`, después de `objetivoApariciones`, añadir:

```js
// Recorta la selección de días para que no exceda la frecuencia.
// Sin frecuencia válida, no hay días fijos.
export function recortarDias(dias, frecuencia) {
  if (typeof frecuencia !== "number" || frecuencia <= 0) return [];
  return dias.slice(0, frecuencia);
}

// Alterna un día en la selección, respetando el tope = frecuencia.
// Devuelve una lista nueva ordenada; si añadir excede el tope, no cambia nada.
export function toggleDia(dias, idx, frecuencia) {
  if (dias.includes(idx)) return dias.filter((d) => d !== idx);
  if (typeof frecuencia === "number" && dias.length >= frecuencia) return dias;
  return [...dias, idx].sort((a, b) => a - b);
}
```

- [ ] **Step 4: Correr los tests y verlos pasar**

Run: `npm test`
Expected: PASA (4 tests).

- [ ] **Step 5: Commit (opcional)**

```bash
git add schedule.js schedule.test.mjs
git commit -m "feat: helpers recortarDias y toggleDia para fijar días"
```

---

### Task 3: Reescribir `cronogramaDiario` (fijos + espaciado + relleno de huecos)

**Files:**
- Modify: `schedule.js:51-97` (reemplazar la función `cronogramaDiario` completa)
- Test: `schedule.test.mjs` (añadir casos)

**Interfaces:**
- Consumes: `objetivoApariciones`, `recortarDias`, `repartoSemanal`, `cuadranteDe`, `DIAS`, `MAX_POR_DIA`.
- Produces: `cronogramaDiario(actividades) -> { Lun: meta[], Mar: meta[], ... }` donde cada `meta` es la actividad original más `{ w, n, fixedDays }`. Mantiene el shape que consume `App.jsx` (cada elemento tiene `id`, `nombre`, `urgente`, `importante`).

- [ ] **Step 1: Escribir los tests que fallan**

Añadir a `schedule.test.mjs`:

```js
import { DIAS, cronogramaDiario } from "./schedule.js";

// Días (índice) en los que aparece una actividad.
const apariciones = (semana, id) =>
  DIAS.map((d, i) => (semana[d].some((x) => x.id === id) ? i : -1)).filter((i) => i >= 0);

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
```

- [ ] **Step 2: Correr para verlos fallar**

Run: `npm test`
Expected: FALLA — la implementación actual no respeta días fijos ni el espaciado (p. ej. "respeta los días fijos exactamente" falla porque ignora `dias`).

- [ ] **Step 3: Reemplazar `cronogramaDiario`**

En `schedule.js`, sustituir toda la función `cronogramaDiario` (líneas ~51-97) por:

```js
// Cronograma diario. Devuelve { Lun: [meta,...], ... } con máx 3 por día.
// Fase 1: días fijos. Fase 2: reparto flexible maximizando el espaciado
// (rellena huecos). Fase 3: frog primero dentro de cada día.
export function cronogramaDiario(actividades) {
  const conPct = repartoSemanal(actividades);
  const pctPorId = Object.fromEntries(conPct.map((a) => [a.id, a.pct]));

  const semana = Object.fromEntries(DIAS.map((d) => [d, []]));

  // Metadatos por actividad: peso, nº objetivo de apariciones y días fijos.
  const metas = actividades.map((a) => {
    const w = cuadranteDe(a.urgente, a.importante).weight;
    const n = objetivoApariciones(a, pctPorId[a.id] ?? 0);
    const tieneFrec = typeof a.frecuencia === "number" && a.frecuencia > 0;
    const fixedDays = tieneFrec ? recortarDias(a.dias ?? [], n) : [];
    return { ...a, w, n, fixedDays };
  });

  const puedeColocar = (idx, id) => {
    const dia = semana[DIAS[idx]];
    return dia.length < MAX_POR_DIA && !dia.some((x) => x.id === id);
  };
  const colocar = (idx, meta) => semana[DIAS[idx]].push(meta);
  const diasDe = (id) =>
    DIAS.reduce((acc, d, i) => (semana[d].some((x) => x.id === id) ? [...acc, i] : acc), []);

  // Fase 1: días fijos reservados.
  for (const m of metas) {
    for (const idx of m.fixedDays) if (puedeColocar(idx, m.id)) colocar(idx, m);
  }

  // Apariciones que faltan por colocar tras fijar.
  const restantes = new Map(metas.map((m) => [m.id, m.n - diasDe(m.id).length]));

  // Fase 2: round-robin ponderado. En cada vuelta, las de mayor peso eligen
  // primero (frog), y cada aparición busca el día que maximiza la distancia a
  // la aparición previa más cercana; desempata por menor carga y día más temprano.
  const ordenPeso = [...metas].sort((x, y) => y.w - x.w || y.n - x.n);
  let quedan = true;
  while (quedan) {
    quedan = false;
    for (const m of ordenPeso) {
      if ((restantes.get(m.id) ?? 0) <= 0) continue;
      const ocupados = diasDe(m.id);
      let mejor = -1;
      let mejorDist = -Infinity;
      let mejorCarga = Infinity;
      DIAS.forEach((d, idx) => {
        if (!puedeColocar(idx, m.id)) return;
        const dist = ocupados.length
          ? Math.min(...ocupados.map((o) => Math.abs(o - idx)))
          : DIAS.length; // sin previas: cualquier día está "lo más lejos posible"
        const carga = semana[d].length;
        if (dist > mejorDist || (dist === mejorDist && carga < mejorCarga)) {
          mejor = idx;
          mejorDist = dist;
          mejorCarga = carga;
        }
      });
      if (mejor === -1) {
        restantes.set(m.id, 0); // sin hueco físico válido
        continue;
      }
      colocar(mejor, m);
      restantes.set(m.id, restantes.get(m.id) - 1);
      quedan = true;
    }
  }

  // Fase 3: frog primero (mayor peso arriba) dentro de cada día.
  DIAS.forEach((d) => semana[d].sort((x, y) => y.w - x.w));
  return semana;
}
```

- [ ] **Step 4: Correr los tests y verlos pasar**

Run: `npm test`
Expected: PASA (todos los tests de schedule, incluidos los 5 nuevos).

- [ ] **Step 5: Commit (opcional)**

```bash
git add schedule.js schedule.test.mjs
git commit -m "feat: cronograma con días fijos, espaciado y relleno de huecos"
```

---

### Task 4: UI — campo de frecuencia y chips de día (`App.jsx` + `index.css`)

**Files:**
- Modify: `App.jsx` (import, estado, `agregar`, formulario de registro)
- Modify: `index.css` (estilos `.freq`, `.freqInput`, `.dayChips`, `.dayChip`)

**Interfaces:**
- Consumes: `recortarDias`, `toggleDia` de `schedule.js`.
- Produces: actividades con campos opcionales `frecuencia` (number) y `dias` (number[]) que `cronogramaDiario` ya sabe interpretar.

Esta task se verifica corriendo la app (no hay framework de test de React). El criterio de aceptación está en el Step final.

- [ ] **Step 1: Ampliar el import de `schedule.js`**

En `App.jsx`, cambiar el import existente:

```jsx
import {
  DIAS, MAX_ACTIVIDADES, MAX_POR_DIA, CUADRANTES,
  cuadranteDe, repartoSemanal, cronogramaDiario,
  recortarDias, toggleDia,
} from "./schedule.js";
```

- [ ] **Step 2: Añadir estado y constantes de días**

Tras `const [importante, setImportante] = useState(true);` añadir:

```jsx
  const [frecuencia, setFrecuencia] = useState(""); // "" = sin frecuencia
  const [dias, setDias] = useState([]);
```

Y cerca del tope del archivo (después de `const STORAGE_KEY = ...`), añadir las etiquetas de día:

```jsx
const LETRAS = ["L", "M", "M", "J", "V", "S", "D"];
const NOMBRES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
```

- [ ] **Step 3: Manejar el cambio de frecuencia (recortando días) y limpiar al agregar**

Añadir esta función dentro del componente (junto a `agregar`):

```jsx
  function cambiarFrecuencia(valor) {
    if (valor === "") { setFrecuencia(""); setDias([]); return; }
    const num = Math.max(1, Math.min(7, parseInt(valor, 10) || 1));
    setFrecuencia(num);
    setDias((d) => recortarDias(d, num));
  }
```

Reemplazar la función `agregar` por:

```jsx
  function agregar() {
    const n = nombre.trim();
    if (!n || lleno) return;
    const nueva = { id: crypto.randomUUID(), nombre: n, urgente, importante };
    if (typeof frecuencia === "number") {
      nueva.frecuencia = frecuencia;
      nueva.dias = recortarDias(dias, frecuencia);
    }
    setActs((p) => [...p, nueva]);
    setNombre(""); setFrecuencia(""); setDias([]);
  }
```

- [ ] **Step 4: Añadir los controles al formulario**

En el bloque `<div className="form">`, justo después del `<div className="flags">…</div>` (y antes del botón Agregar), insertar:

```jsx
          <div className="freq">
            <label className="freqLabel" htmlFor="freqInput">veces/semana</label>
            <input
              id="freqInput"
              className="input freqInput"
              type="number"
              min="1"
              max="7"
              placeholder="—"
              value={frecuencia}
              onChange={(e) => cambiarFrecuencia(e.target.value)}
              disabled={lleno}
              aria-label="Veces por semana"
            />
          </div>
          {typeof frecuencia === "number" && (
            <div className="dayChips" role="group" aria-label="Días fijos">
              {LETRAS.map((L, i) => {
                const sel = dias.includes(i);
                const topeAlcanzado = dias.length >= frecuencia;
                return (
                  <button
                    key={i}
                    type="button"
                    title={NOMBRES[i]}
                    className={`dayChip ${sel ? "on" : ""}`}
                    aria-pressed={sel}
                    disabled={!sel && topeAlcanzado}
                    onClick={() => setDias((d) => toggleDia(d, i, frecuencia))}
                  >
                    {L}
                  </button>
                );
              })}
            </div>
          )}
```

- [ ] **Step 5: Añadir los estilos**

En `index.css`, al final del archivo, añadir:

```css
.freq { display: flex; align-items: center; gap: 8px; }
.freqLabel { color: #7A8B8E; font-size: 13px; white-space: nowrap; }
.freqInput { width: 64px; text-align: center; }

.dayChips { display: flex; gap: 6px; flex-wrap: wrap; }
.dayChip {
  width: 30px; height: 30px;
  border: 1px solid #2c3a3d;
  background: transparent;
  color: #7A8B8E;
  border-radius: 6px;
  font: inherit; font-size: 13px;
  cursor: pointer;
  transition: border-color .12s, color .12s, background .12s;
}
.dayChip:hover:not(:disabled) { border-color: #4ADE80; color: #cfe8d6; }
.dayChip.on { border-color: #4ADE80; color: #0b0f0e; background: #4ADE80; }
.dayChip:disabled { opacity: .35; cursor: not-allowed; }
```

- [ ] **Step 6: Verificar en la app**

Run: `npm run dev` y abrir `http://localhost:5173/crono-intelligent/`.
Comprobar (criterio de aceptación):
1. El campo "veces/semana" aparece; sin valor, **no** se muestran chips de día.
2. Al poner `5`, aparecen los 7 chips `L M M J V S D`.
3. Seleccionar 5 chips deshabilita los 2 restantes (tope = frecuencia).
4. Bajar la frecuencia a `3` recorta la selección a 3 días.
5. Registrar "Ejercicio" con frecuencia 5 y días Lun/Mar/Mié/Vie/Sáb → en "Por día" cae exactamente esos días; Jue y Dom quedan libres para otras actividades.
6. Registrar una actividad sin frecuencia → se comporta como antes (derivada de prioridad), ahora sin días pegados.

- [ ] **Step 7: Commit (opcional)**

```bash
git add App.jsx index.css
git commit -m "feat(ui): campo de frecuencia y selector de días fijos"
```

---

## Self-Review

**Cobertura del spec:**
- Modelo de datos (`frecuencia`, `dias`) → Tasks 1, 4.
- Campo "veces/semana" + chips solo con frecuencia + tope → Task 4 (helpers en Task 2).
- Tres modos (fijo / auto-espaciado / legacy) → Task 3 (`objetivoApariciones` en Task 1).
- Espaciado sin días pegados → Task 3.
- Relleno de huecos por prioridad → Task 3.
- Máx 3/día y no repetir el mismo día → Task 3 (`puedeColocar`).
- Persistencia transparente → sin cambios (los campos viajan en el objeto actividad; no hay task porque `localStorage`/export/import serializan el objeto completo).
- Barra de reparto intacta → no se toca `repartoSemanal`.

**Sin placeholders:** todos los steps incluyen código o comandos concretos.

**Consistencia de tipos:** `objetivoApariciones(actividad, pct)`, `recortarDias(dias, frecuencia)`, `toggleDia(dias, idx, frecuencia)` y `cronogramaDiario(actividades)` se usan con las mismas firmas en tests, en `cronogramaDiario` y en `App.jsx`.
