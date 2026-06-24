// schedule.js — lógica pura, sin React. Fácil de testear y razonar.
//
// Criterio de organización aplicado:
// 1) Prioridad por matriz de Eisenhower (urgencia × importancia) -> peso.
// 2) Reparto semanal proporcional al peso (porcentajes que suman 100).
// 3) Cronograma diario: máx 3 actividades/día, "eat the frog" (lo de mayor
//    peso temprano), sin repetir la misma actividad dos días seguidos cuando
//    sea evitable, y reparto de carga proporcional al porcentaje semanal.

export const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export const MAX_ACTIVIDADES = 5;
export const MAX_POR_DIA = 3;

// Cuadrantes de Eisenhower. weight gobierna el reparto.
export const CUADRANTES = {
  hacer: { id: "hacer", label: "Hacer ya", desc: "Urgente + importante", weight: 4, color: "#4ADE80" },
  planificar: { id: "planificar", label: "Planificar", desc: "Importante, no urgente", weight: 3, color: "#5B9DFF" },
  delegar: { id: "delegar", label: "Delegar", desc: "Urgente, no importante", weight: 2, color: "#F0B429" },
  descartar: { id: "descartar", label: "Reducir", desc: "Ni urgente ni importante", weight: 1, color: "#7A8B8E" },
};

export function cuadranteDe(urgente, importante) {
  if (importante && urgente) return CUADRANTES.hacer;
  if (importante && !urgente) return CUADRANTES.planificar;
  if (!importante && urgente) return CUADRANTES.delegar;
  return CUADRANTES.descartar;
}

// Reparto semanal: porcentaje por actividad, proporcional al peso del cuadrante.
export function repartoSemanal(actividades) {
  const activas = actividades.filter((a) => !a.fijo);
  const total = activas.reduce((s, a) => s + cuadranteDe(a.urgente, a.importante).weight, 0);
  if (total === 0) return activas.map((a) => ({ ...a, pct: 0 }));

  // Reparto proporcional con redondeo que garantiza suma = 100.
  const crudo = activas.map((a) => {
    const w = cuadranteDe(a.urgente, a.importante).weight;
    return { ...a, exacto: (w / total) * 100 };
  });
  const base = crudo.map((a) => ({ ...a, pct: Math.floor(a.exacto) }));
  let resto = 100 - base.reduce((s, a) => s + a.pct, 0);
  // Reparte el sobrante a quienes tienen mayor parte decimal.
  const orden = [...base]
    .map((a, i) => ({ i, frac: crudo[i].exacto - Math.floor(crudo[i].exacto) }))
    .sort((x, y) => y.frac - x.frac);
  for (let k = 0; k < resto; k++) base[orden[k % base.length].i].pct += 1;
  return base.map(({ exacto, ...a }) => a);
}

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
