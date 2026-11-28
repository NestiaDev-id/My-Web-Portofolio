import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { loadEnv } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const viteEnv = loadEnv(mode, process.cwd(), "");
  const turnstileSiteKey =
    process.env.VITE_TURNSTILE_SITE_KEY ?? viteEnv.VITE_TURNSTILE_SITE_KEY;

  if (
    mode === "production" &&
    (!turnstileSiteKey || turnstileSiteKey.startsWith("1x0000"))
  ) {
    throw new Error(
      "VITE_TURNSTILE_SITE_KEY is missing or is a Turnstile test key. Set it in Vercel Project Settings → Environment Variables for Production.",
    );
  }

  return {
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    watch: {
      ignored: [
        "**/llm-service/**",
        "**/api/**",
        "**/docs/**",
        "**/public/vtuber_chara/**",
      ],
    },
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;

          if (id.includes("/phaser/")) return "vendor-phaser";
          if (
            id.includes("/three/") ||
            id.includes("/@react-three/") ||
            id.includes("/cannon-es/") ||
            id.includes("/postprocessing/")
          ) {
            return "vendor-three";
          }
          if (
            id.includes("/mermaid/") ||
            id.includes("/cytoscape/") ||
            id.includes("/katex/")
          ) {
            return "vendor-diagrams";
          }
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/react-router") ||
            id.includes("/framer-motion/")
          ) {
            return "vendor-react";
          }

          return undefined;
        },
      },
    },
  },
  };
});
