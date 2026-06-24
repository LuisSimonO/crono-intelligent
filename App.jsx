import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  DIAS, MAX_ACTIVIDADES, MAX_POR_DIA, CUADRANTES,
  cuadranteDe, repartoSemanal, cronogramaDiario,
  recortarDias, toggleDia,
} from "./schedule.js";
import PentagonField from "./PentagonField.jsx";

const STORAGE_KEY = "cronograma.actividades.v1";

const LETRAS = ["L", "M", "M", "J", "V", "S", "D"];
const NOMBRES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

const SEED = [
  { id: "a1", nombre: "Búsqueda de empleo", urgente: true, importante: true },
  { id: "a2", nombre: "Estudio DP-203", urgente: true, importante: true },
  { id: "a3", nombre: "Portafolio con Claude", urgente: false, importante: true },
];

function cargar() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return SEED;
}

export default function App() {
  const [acts, setActs] = useState(cargar);
  const [nombre, setNombre] = useState("");
  const [urgente, setUrgente] = useState(true);
  const [importante, setImportante] = useState(true);
  const [frecuencia, setFrecuencia] = useState(""); // "" = sin frecuencia
  const [dias, setDias] = useState([]);
  const fileRef = useRef(null);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(acts)); } catch (_) {}
  }, [acts]);

  const reparto = useMemo(() => repartoSemanal(acts), [acts]);
  const semana = useMemo(() => cronogramaDiario(acts), [acts]);
  const lleno = acts.length >= MAX_ACTIVIDADES;

  function cambiarFrecuencia(valor) {
    if (valor === "") { setFrecuencia(""); setDias([]); return; }
    const num = Math.max(1, Math.min(7, parseInt(valor, 10) || 1));
    setFrecuencia(num);
    setDias((d) => recortarDias(d, num));
  }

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
  function quitar(id) { setActs((p) => p.filter((a) => a.id !== id)); }

  function exportar() {
    const blob = new Blob([JSON.stringify(acts, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "cronograma.json"; a.click();
    URL.revokeObjectURL(url);
  }
  function importar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (Array.isArray(data)) setActs(data.slice(0, MAX_ACTIVIDADES));
      } catch (_) {}
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <div className="root">
      <PentagonField />
      <header className="head">
        <div className="prompt">
          <span className="dim">~/semana</span>
          <span className="grn">❯</span>
          <span>planificar</span>
        </div>
        <h1>Cronograma semanal</h1>
        <p className="sub">
          Hasta {MAX_ACTIVIDADES} actividades, repartidas por matriz de Eisenhower.
          Cada día muestra máximo {MAX_POR_DIA}, lo más importante temprano.
        </p>
      </header>

      {/* Registro */}
      <section className="card">
        <div className="cardTop">
          <h2>Registrar actividad</h2>
          <span className="count">{acts.length}/{MAX_ACTIVIDADES}</span>
        </div>
        <div className="form">
          <input
            className="input"
            placeholder="Nombre de la actividad"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && agregar()}
            disabled={lleno}
            aria-label="Nombre de la actividad"
          />
          <div className="flags">
            <Flag label="Urgente" on={urgente} onClick={() => setUrgente((v) => !v)} />
            <Flag label="Importante" on={importante} onClick={() => setImportante((v) => !v)} />
          </div>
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
          <button className="btn primary" onClick={agregar} disabled={lleno || !nombre.trim()}>
            Agregar
          </button>
        </div>
        {lleno && <p className="hint">Límite alcanzado. Quita una para registrar otra.</p>}
        <p className="hint">
          Caerá en <b style={{ color: cuadranteDe(urgente, importante).color }}>
            {cuadranteDe(urgente, importante).label}</b> · {cuadranteDe(urgente, importante).desc}
        </p>
      </section>

      {/* Reparto semanal — la firma */}
      <section className="card">
        <div className="cardTop"><h2>Reparto de la semana</h2><span className="dim">por prioridad</span></div>
        {reparto.length === 0 ? (
          <p className="hint">Registra una actividad para ver el reparto.</p>
        ) : (
          <>
            <div className="bar">
              {reparto.map((a) => {
                const c = cuadranteDe(a.urgente, a.importante);
                return (
                  <div key={a.id} className="seg" style={{ width: `${a.pct}%`, background: c.color }}
                       title={`${a.nombre} — ${a.pct}%`}>
                    {a.pct >= 8 && <span className="segPct">{a.pct}</span>}
                  </div>
                );
              })}
            </div>
            <ul className="legend">
              {reparto.map((a) => {
                const c = cuadranteDe(a.urgente, a.importante);
                return (
                  <li key={a.id} className="legItem">
                    <span className="dot" style={{ background: c.color }} />
                    <span className="legName">{a.nombre}</span>
                    <span className="legCuad" style={{ color: c.color }}>{c.label}</span>
                    <span className="legPct">{a.pct}%</span>
                    <button className="x" onClick={() => quitar(a.id)} aria-label={`Quitar ${a.nombre}`}>✕</button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {/* Cronograma diario */}
      <section className="card">
        <div className="cardTop"><h2>Por día</h2><span className="dim">máx {MAX_POR_DIA} · frog primero</span></div>
        <div className="grid">
          {DIAS.map((d) => (
            <div key={d} className="day">
              <div className="dayName">{d}</div>
              {semana[d].length === 0 ? (
                <div className="empty">—</div>
              ) : (
                semana[d].map((a, i) => {
                  const c = cuadranteDe(a.urgente, a.importante);
                  return (
                    <div key={a.id} className="task" style={{ borderLeftColor: c.color }}>
                      {i === 0 && <span className="frog" title="Empieza por esto">▲</span>}
                      <span className="taskName">{a.nombre}</span>
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Persistencia */}
      <section className="persist">
        <button className="btn" onClick={exportar}>Exportar JSON</button>
        <button className="btn" onClick={() => fileRef.current?.click()}>Importar JSON</button>
        <input ref={fileRef} type="file" accept="application/json" onChange={importar} hidden />
        <span className="dim small">Se guarda en tu navegador automáticamente.</span>
      </section>

      <footer className="foot">
        <span className="grn">// </span>
        El reparto es proporcional al peso del cuadrante. Lo urgente+importante manda;
        lo no urgente ni importante se reduce, no desaparece.
      </footer>
    </div>
  );
}

function Flag({ label, on, onClick }) {
  return (
    <button className={`flag ${on ? "on" : ""}`} onClick={onClick} aria-pressed={on} type="button">
      <span className="flagDot" />{label}
    </button>
  );
}
