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

// Cronograma diario. Devuelve { Lun: [act,...], ... } con máx 3 por día.
export function cronogramaDiario(actividades) {
  const conPct = repartoSemanal(actividades);
  // "Cupos" en la semana = pct -> nº de slots aproximado sobre 21 (7 días × 3).
  const SLOTS = DIAS.length * MAX_POR_DIA;
  const conSlots = conPct
    .map((a) => ({
      ...a,
      w: cuadranteDe(a.urgente, a.importante).weight,
      slots: Math.max(1, Math.round((a.pct / 100) * SLOTS)),
    }))
    .sort((x, y) => y.w - x.w || y.pct - x.pct); // frog primero

  const semana = Object.fromEntries(DIAS.map((d) => [d, []]));
  const ultimoDia = {}; // id -> índice del último día asignado

  // Round-robin ponderado: repite cada actividad "slots" veces, distribuida.
  const cola = [];
  conSlots.forEach((a) => {
    for (let i = 0; i < a.slots; i++) cola.push(a);
  });
  // Ordena la cola por peso para que lo importante caiga primero en cada día.
  cola.sort((x, y) => y.w - x.w);

  for (const a of cola) {
    // Busca el día con menos carga donde no se repita respecto al día anterior.
    let mejor = -1;
    let mejorCarga = Infinity;
    DIAS.forEach((d, idx) => {
      const dia = semana[d];
      if (dia.length >= MAX_POR_DIA) return;
      if (dia.some((x) => x.id === a.id)) return; // no dos veces el mismo día
      const consecutivo = ultimoDia[a.id] === idx - 1;
      const carga = dia.length + (consecutivo ? 0.5 : 0); // penaliza días seguidos
      if (carga < mejorCarga) {
        mejorCarga = carga;
        mejor = idx;
      }
    });
    if (mejor === -1) continue; // sin hueco válido, se omite ese slot
    semana[DIAS[mejor]].push(a);
    ultimoDia[a.id] = mejor;
  }

  // Dentro de cada día: frog primero (mayor peso arriba).
  DIAS.forEach((d) => semana[d].sort((x, y) => y.w - x.w));
  return semana;
}
