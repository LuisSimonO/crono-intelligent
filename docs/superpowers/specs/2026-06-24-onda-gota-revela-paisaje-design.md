# Diseño: animación de fondo — onda de gota que revela un paisaje futurista

Fecha: 2026-06-24

## Problema

El fondo animado actual (`PentagonField.jsx` sobre el teselado de El Cairo de
`cairo.js`) son **estelas verdes** que caminan de celda en celda siguiendo
vecinos, dejando un rastro que se desvanece. Se quiere sustituir ese efecto por
una animación tipo **gota de agua**: ondas concéntricas que se expanden desde un
punto y **revelan**, solo en la cresta que viaja, trozos de una **imagen de
paisaje futurista**, ocultándose justo detrás hasta volver al fondo de siempre.

## Objetivo

Una gota cae en un punto aleatorio; una onda anular se expande desde ahí. Solo la
**cresta** (banda que viaja) muestra la imagen; detrás se oscurece de vuelta al
fondo. La onda **pierde energía** al alejarse (más tenue cuanto más lejos), muere
al cubrir la pantalla, espera unos segundos y cae otra gota en otro punto. **Una
gota a la vez**, ritmo pausado.

## Comportamiento (acordado)

- **Revelado tipo anillo viajero (cresta):** la imagen se ve solo en la banda de
  celdas que la onda está cruzando en ese momento; las que ya cruzó vuelven al
  fondo.
- **Una gota a la vez, pausada:** secuencia gota → expansión → muerte → espera →
  nueva gota en otro punto.
- **Estética de la imagen:** paisaje natural-tecnológico al atardecer (montañas,
  lago, estructuras futuristas, luz ámbar), en tonos que combinan con el tema
  oscuro/verde de la app.

## Enfoque técnico

### Revelado de la imagen con `<pattern>`

La imagen se declara una vez como patrón SVG que cubre el viewport:

```xml
<defs>
  <pattern id="futuroImg" patternUnits="userSpaceOnUse" width={w} height={h}>
    <image href={bgUrl} width={w} height={h} preserveAspectRatio="xMidYMid slice" />
  </pattern>
</defs>
```

Cada polígono de la capa de revelado se rellena con `fill="url(#futuroImg)"`, de
modo que muestra exactamente el trozo de imagen que tiene debajo. La animación es
puramente de **opacidad por celda**: 0 = fondo de siempre, >0 = trozo de imagen
visible.

### La onda como retardo + pico por celda

En lugar de recalcular ~600 celdas por frame, cada gota programa por celda una
**subida rápida → desvanecido** (transiciones CSS, igual que el código actual),
con:

- `delay = distancia(celda, gota) / velocidad` — las celdas más cercanas se
  encienden antes; el frente se expande radialmente.
- `peak = decaimiento(distancia)` — el pico de opacidad decae con la distancia
  (la onda pierde energía); por debajo de un mínimo, la celda no se enciende.

El ancho de la banda (cuán "gruesa" es la cresta) surge de la relación entre la
velocidad de expansión y la duración subida+desvanecido: un desvanecido corto
respecto a la expansión deja una banda fina.

Opcional (mejora suave): una **segunda cresta** más tenue programada con un
`delay` extra, para el efecto de ondas concéntricas. Se implementa como un
segundo pulso por celda con menor `peak`.

### Módulo puro de la onda (`ripple.js`)

Toda la matemática de la onda se aísla en un módulo puro y testeable:

- `cellRipple(dist, { speed, maxRadius, minPeak, falloff }) -> { delay, peak } | null`
  - `delay = dist / speed`.
  - `peak = max(0, 1 - dist/maxRadius) ** falloff` (decae con la distancia).
  - Devuelve `null` si `dist > maxRadius` o `peak < minPeak` (celda fuera de la
    onda → no se programa).
- `dropDuration({ maxRadius, speed, riseMs, fadeMs, restMs }) -> number` — cuánto
  dura una gota completa antes de la siguiente (para el temporizador de reposo):
  `maxRadius/speed + riseMs + fadeMs + restMs`.

`PentagonField.jsx` consume estas funciones; no contiene la fórmula inline.

### Capa visual

- `.pentaBase` (rejilla tenue): sin cambios.
- `.pentaGlow` (capa de revelado): el `fill` pasa de verde translúcido al patrón
  de imagen (se fija en el atributo `fill` del polígono en el JSX, no en CSS,
  porque referencia `url(#futuroImg)`). Borde fino verde/cian (`stroke`) como
  reflejo húmedo del frente; `opacity: 0` en reposo, animada por celda.
- `prefers-reduced-motion`: sin animación; queda la rejilla base estática (la
  capa de imagen permanece a opacidad 0). El fondo es decorativo (`aria-hidden`).

## Generación de la imagen (Higgsfield)

- **Modelo:** `recraft-v4-1`, resolución `1k`, `aspect_ratio: "16:9"`, `count: 1`.
- **Costo:** ~1.25 créditos (preflight confirmado; límite ≤2 créditos respetado).
  Sin upscale ni variantes adicionales.
- **Prompt:** *A serene futuristic natural landscape at golden-hour sunset:
  rolling mountains and a calm reflective lake, sleek minimalist futuristic
  towers and structures integrated into the terrain, glowing teal and green
  accent lights, warm amber sky fading to deep teal, soft atmospheric haze,
  cinematic wide vista, highly detailed, no text, no people.*
- **Paleta (`colors`):** `#0b1412, #1f6f5c, #4ade80, #f0b429, #e8743b, #5b9dff`.
- **Entrega:** se descarga el resultado al repo como `assets/futuro.jpg` y se
  importa en `PentagonField.jsx` (`import bgUrl from "./assets/futuro.jpg"`), de
  modo que Vite lo empaqueta y le pone hash. Queda versionado en git.

## Estructura de archivos

| Archivo | Cambio | Responsabilidad |
|---------|--------|-----------------|
| `ripple.js` | crear | Matemática pura de la onda (`cellRipple`, `dropDuration`). |
| `ripple.test.mjs` | crear | Tests `node:test` de la matemática de la onda. |
| `PentagonField.jsx` | reescribir el efecto | Programador de gotas + `<pattern>` de imagen + capa de revelado. Conserva el (re)cálculo del teselado y el guard de reduced-motion. |
| `index.css` | ajustar `.pentaGlow` | Relleno por patrón, borde húmedo, reposo a opacidad 0. |
| `assets/futuro.jpg` | crear | Imagen generada, importada por Vite. |
| `cairo.js` | sin cambios | Geometría del teselado (los `neighbors` dejan de usarse pero se conservan). |

## Pruebas

- `ripple.test.mjs` (estilo `node:test`, corre con `npm test`):
  1. `cellRipple`: `delay` crece monótonamente con la distancia.
  2. `cellRipple`: `peak` decae con la distancia y es máximo cerca de la gota.
  3. `cellRipple`: devuelve `null` cuando `dist > maxRadius` (fuera de la onda).
  4. `cellRipple`: devuelve `null` cuando el `peak` cae por debajo de `minPeak`.
  5. `dropDuration`: suma expansión + subida + desvanecido + reposo.
- `cairo.test.mjs`: sigue pasando sin cambios (geometría intacta).
- La animación visual se verifica corriendo la app (no hay test de render de
  React): build OK + observación de la onda revelando la imagen y volviendo al
  fondo.

## Qué NO cambia

- La geometría del teselado (`cairo.js`) y su test.
- La estructura de capas SVG (`.pentaField` → `.pentaBase` + `.pentaGlow`).
- El `z-index: -1` del fondo y la legibilidad del contenido (la imagen vive
  detrás de todo y solo se insinúa en la cresta).
- La lógica del cronograma (`schedule.js`, `App.jsx`) — fuera de alcance.
