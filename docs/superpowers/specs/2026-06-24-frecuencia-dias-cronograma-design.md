# Diseño: frecuencia explícita y fijado de días en el cronograma

Fecha: 2026-06-24

## Problema

El cronograma diario (`schedule.js → cronogramaDiario`) deriva la **frecuencia**
de una actividad (cuántas veces aparece en la semana) directamente de su
**prioridad** Eisenhower:

```
slots = max(1, round(pct / 100 * 21))
```

Consecuencias:

1. **No hay control de frecuencia.** "Ejercicio" se hace 5 veces/semana, pero al
   marcarlo urgente+importante el algoritmo lo infla a casi todos los días.
2. **No se pueden fijar días concretos.** El usuario hace ejercicio Lun–Mié y
   Vie–Sáb; el modelo no permite expresar ese horario fijo.
3. **Caen en días pegados.** La cola se ordena globalmente por peso, así que
   todas las copias de la actividad más fuerte se procesan seguidas, y la
   penalización por día consecutivo (`+0.5`) es demasiado débil. La misma
   actividad termina en días contiguos.

El reparto semanal por porcentaje (`repartoSemanal`) **sí** es correcto y no se
toca.

## Objetivo

Separar **frecuencia** de **prioridad**, permitir **fijar días concretos**, y
**espaciar** las apariciones para que las actividades importantes no caigan en
días pegados. Rellenar los huecos que dejan las actividades fijas con el resto,
ponderando por prioridad y frecuencia.

## Modelo de datos

Cada actividad pasa de:

```js
{ id, nombre, urgente, importante }
```

a:

```js
{ id, nombre, urgente, importante, frecuencia?, dias? }
```

- `frecuencia`: entero 1–7, o ausente (`undefined`/`null`) = no definida.
- `dias`: array de índices de día (`0`=Lun … `6`=Dom), subconjunto de 0–6.
  Solo es significativo si `frecuencia` está definida. Invariante:
  `dias.length <= frecuencia`. Por defecto `[]`.

Las actividades guardadas antes de este cambio no traen `frecuencia` ni `dias`;
se tratan en **modo legacy** (ver abajo) sin migración.

## UI (formulario de registro, `App.jsx`)

1. **Campo "veces/semana"**: input numérico 1–7, opcional (vacío = sin
   frecuencia).
2. **Selector de días**: solo se renderiza/activa **cuando `frecuencia` tiene
   valor**. Son 7 chips toggle con la inicial del día: `L M M J V S D`, cada uno
   con `title` del nombre completo (Lunes, Martes, Miércoles, Jueves, Viernes,
   Sábado, Domingo) para desambiguar las dos "M".
3. **Tope de selección**: no se pueden seleccionar más días que `frecuencia`.
   Al alcanzar el tope, los chips no seleccionados quedan deshabilitados. Si se
   baja `frecuencia` por debajo del número de días ya marcados, se recortan los
   sobrantes (se quitan los últimos seleccionados).
4. Sin frecuencia → no hay chips de día → comportamiento legacy.

No se añade edición de actividades existentes; las propiedades se fijan al
registrar (igual que hoy).

## Comportamiento: tres modos

| Caso | Regla |
|------|-------|
| **Frecuencia + días marcados** | Cae exactamente en esos días. Si se marcan *menos* días que la frecuencia (ej. freq 5, 3 días), los `frecuencia − marcados` restantes se reparten automáticamente en los huecos, espaciados. |
| **Frecuencia sin días** | Aparece `frecuencia` veces, espaciada (maximiza huecos, sin días pegados cuando se pueda). |
| **Sin frecuencia (legacy)** | Cantidad derivada de la prioridad: `n = clamp(round(pct/100 * 21), 1, 7)`. (Mejora sobre el actual: se acota a 7, ya que no puede aparecer más de una vez por día en 7 días.) |

## Algoritmo (`cronogramaDiario`, reescritura)

Constantes: `DIAS` (7), `MAX_POR_DIA = 3`, `SLOTS = 21`.

1. **Peso y pct**: se obtiene el peso Eisenhower de cada actividad y, para las
   legacy, el `pct` vía `repartoSemanal` (sin cambios).

2. **Conteo objetivo `n` por actividad**:
   - Con `frecuencia` → `n = clamp(frecuencia, 1, 7)`.
   - Legacy → `n = clamp(round(pct/100 * SLOTS), 1, 7)`.

3. **Días fijos** por actividad: `fixedDays = dias` (si `frecuencia` definida),
   recortado a longitud `n`; vacío en legacy.

4. **Fase 1 — colocar días fijos**: para cada actividad, por cada día en
   `fixedDays`, si el día no está lleno (`< MAX_POR_DIA`) y la actividad no está
   ya ese día, se coloca. Quedan reservados. Si un día fijo ya está lleno por
   otras fijas, esa aparición pasa a la fase 2 (flexible).

5. **Fase 2 — colocar apariciones flexibles** (restantes de cada actividad:
   `n − colocadas en fase 1`). Se procesa por **rondas** (round-robin) para que
   las actividades se intercalen. Dentro de cada ronda, orden por peso desc
   (frog elige primero), luego por restantes desc. Para cada aparición se elige
   el día que:
   1. no esté lleno,
   2. no contenga ya esa actividad,
   3. **maximice la distancia mínima** a la aparición más cercana de la misma
      actividad (espaciado lineal sobre Lun…Dom),
   - desempate: **menor carga** (rellena huecos como Jue/Dom),
   - desempate: **día más temprano** (frog tiende a caer pronto).
   Si no hay día válido, esa aparición se omite (no hay hueco físico).

6. **Fase 3 — orden dentro del día**: cada día se ordena por peso desc (frog
   arriba). Sin cambios respecto al actual.

Nota: el espaciado es lineal sobre la semana visible (Lun…Dom); no se trata el
domingo como contiguo al lunes. Posible refinamiento futuro: distancia circular.

## Qué NO cambia

- Matriz de Eisenhower (`cuadranteDe`, `CUADRANTES`).
- `repartoSemanal` y la barra "Reparto de la semana" (ponderada por prioridad).
  Las nuevas actividades no marcan `fijo`, así que todas aparecen en la barra.
- Persistencia en `localStorage` y export/import de `cronograma.json`
  (las claves nuevas viajan en el JSON de forma transparente).
- `MAX_POR_DIA = 3`.

## Pruebas (`schedule.test.mjs`, estilo script `node`)

Mismo patrón que `cairo.test.mjs`: script `.mjs` que valida e imprime, con
`process.exit(pass ? 0 : 1)`. Casos:

1. **Días fijos exactos**: actividad con `frecuencia` y `dias=[0,1,2,4,5]`
   aparece exactamente esos días y en ningún otro.
2. **Frecuencia respetada**: con capacidad suficiente, una actividad aparece
   exactamente `n` veces.
3. **Sin días pegados cuando se puede**: actividad con `frecuencia ≤ 4` y sin
   días fijos no cae en días consecutivos.
4. **Relleno de huecos**: actividad fija que deja días libres (ej. Jue/Dom);
   esos días se rellenan con otras actividades según prioridad/frecuencia.
5. **Legacy**: sin `frecuencia`, el reparto sigue funcionando y `n` se acota a 7.
6. **Tope de selección**: `dias.length` nunca excede `frecuencia` (la lógica
   recorta; la UI lo impide).

## Notas de entorno

- El proyecto **no es un repositorio git** (`is a git repository: false`), así
  que este spec no se commitea automáticamente. Si se quiere versionar, hay que
  `git init` primero (preguntar antes).
