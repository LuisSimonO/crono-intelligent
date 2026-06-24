# Cronograma semanal

App estática (React + Vite) para registrar hasta **5 actividades**, asignarles
prioridad por **matriz de Eisenhower** y ver un **cronograma semanal**:
reparto porcentual por prioridad + plan diario con **máximo 3 actividades/día**,
lo más importante temprano (*eat the frog*). Persiste en `localStorage` y permite
exportar/importar un `cronograma.json`.

## Por qué esta arquitectura

GitHub Pages sólo sirve archivos estáticos: el navegador **no puede escribir** en
un JSON del repo. Por eso la persistencia es `localStorage` (automática) más
export/import de JSON para respaldo o para versionar el archivo manualmente.

## Criterios de organización aplicados

- **Eisenhower** (urgente × importante) define el peso de cada actividad.
- **Reparto semanal** proporcional al peso, normalizado para sumar 100%.
- **Plan diario**: máx. 3/día, frog primero, sin repetir la misma actividad el
  mismo día y evitando dos días seguidos cuando hay alternativa.

## Estructura

```
cronograma/
├─ index.html
├─ package.json
├─ vite.config.js          # OJO: 'base' debe ser el nombre del repo
├─ .github/workflows/deploy.yml
└─ src/
   ├─ main.jsx
   ├─ App.jsx              # UI + estado + persistencia
   ├─ schedule.js          # lógica pura (Eisenhower, reparto, plan diario)
   └─ index.css            # tema terminal/editorial
```

## Probar local

```bash
npm install
npm run dev
```

---

## Subir a GitHub Pages con Claude Code

> Reemplaza `cronograma-semanal` por el nombre real del repo si lo cambias.

### 1. Antes de nada: ajustar `base`

En `vite.config.js`, `base` **debe coincidir** con el nombre del repo:

- Repo de proyecto `github.com/luissimonochoa/cronograma-semanal`
  → `base: "/cronograma-semanal/"` (ya está así).
- Repo de usuario `luissimonochoa.github.io`
  → cambia a `base: "/"`.

Si `base` no coincide, la página carga en blanco (404 en los assets).

### 2. Indicación para Claude Code

Abre el proyecto y pega esto:

```
Este es un proyecto Vite + React listo para GitHub Pages.

1. Crea un repo público nuevo llamado "cronograma-semanal" en la cuenta
   luissimonochoa y haz el primer commit con git init, add, commit y push
   a la rama main.
2. Verifica que vite.config.js tenga base: "/cronograma-semanal/".
3. En GitHub, ve a Settings > Pages y configura "Source" como
   "GitHub Actions" (no la rama). El workflow .github/workflows/deploy.yml
   ya está incluido y se encargará del build y deploy.
4. Confirma que el workflow corrió bien y dame la URL final
   (https://luissimonochoa.github.io/cronograma-semanal/).
```

### 3. Comandos equivalentes (si prefieres manual)

```bash
git init
git add .
git commit -m "Cronograma semanal: registro + Eisenhower + plan diario"
git branch -M main
gh repo create cronograma-semanal --public --source=. --remote=origin --push
# Luego en Settings > Pages: Source = GitHub Actions
```

El workflow se dispara solo en cada push a `main`.
```
