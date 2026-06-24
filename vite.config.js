import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// IMPORTANTE: 'base' debe coincidir con el nombre del repo en GitHub Pages.
// Si el repo es https://github.com/luissimonochoa/cronograma-semanal
// entonces base = "/cronograma-semanal/".
// Si lo publicas en el repo de usuario (luissimonochoa.github.io) deja base = "/".
export default defineConfig({
  plugins: [react()],
  base: "/crono-intelligent/",
});
