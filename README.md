# Cronograma semanal

**🌐 En vivo:** https://luissimono.github.io/crono-intelligent/
· Repo: [LuisSimonO/crono-intelligent](https://github.com/LuisSimonO/crono-intelligent)
· Deploy automático en cada push a `main` (GitHub Actions, ya verificado ✓).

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

## Despliegue en GitHub Pages

Ya está desplegado en https://luissimono.github.io/crono-intelligent/ y el deploy
es **automático**: cada push a `main` dispara el workflow
`.github/workflows/deploy.yml` (GitHub Actions), que hace `npm ci`, `npm run build`
y publica `dist/`.

### Para futuros cambios

```bash
git add -A
git commit -m "..."
git push          # el workflow republica solo
```

Seguimiento del deploy: `gh run watch --repo LuisSimonO/crono-intelligent`.

### Notas de configuración (ya hechas)

- **`base` en `vite.config.js`** debe coincidir con el nombre del repo. Como es un
  repo de proyecto (`crono-intelligent`), está en `base: "/crono-intelligent/"`.
  Si lo movieras a un repo de usuario (`luissimono.github.io`), cambia a
  `base: "/"`. Si no coincide, la página carga en blanco (404 en los assets).
- **Pages source = GitHub Actions** (no una rama). Se habilitó vía API:
  `gh api -X POST repos/LuisSimonO/crono-intelligent/pages -f build_type=workflow`.

### Reproducir desde cero (otro repo)

```bash
git init && git add -A && git commit -m "init"
git branch -M main
gh repo create <nombre-repo> --public --source=. --remote=origin --push
gh api -X POST repos/<usuario>/<nombre-repo>/pages -f build_type=workflow
# Ajusta base: "/<nombre-repo>/" en vite.config.js antes del build.
```

