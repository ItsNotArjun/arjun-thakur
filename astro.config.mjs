// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  // GitHub Pages project site: https://itsnotarjun.github.io/arjun-thakur/
  // If this ever moves to a user site or custom domain, update `site` and drop `base`.
  site: "https://itsnotarjun.github.io",
  base: "/arjun-thakur",
  trailingSlash: "ignore",
  vite: {
    plugins: [tailwindcss()],
  },
});
