import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { loadEnv } from "vite";

const CRITICAL_CSS = `:root{--color-p5-red:#e60012;--color-p5-red-deep:#a3000c;--color-p5-black:#0b0b0d;--color-p5-white:#f6f4ef}
@font-face{font-family:"Archivo Black";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/archivo-black-400.woff2") format("woff2")}
@font-face{font-family:"Barlow Condensed";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/barlow-condensed-400.woff2") format("woff2")}
@font-face{font-family:"Barlow Condensed";font-style:normal;font-weight:700;font-display:swap;src:url("/fonts/barlow-condensed-700.woff2") format("woff2")}
html,body{margin:0;padding:0;background:#0b0b0d;color:#f6f4ef;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;overflow-x:hidden}
#p5-bg{position:fixed;inset:-6vmax;z-index:0;pointer-events:none}
.p5-bg-layer{position:absolute;inset:0;will-change:transform}
#p5-bg-stripes{background:repeating-linear-gradient(115deg,var(--color-p5-red) 0 46px,var(--color-p5-red-deep) 46px 52px,var(--color-p5-red) 52px 120px,#c4000f 120px 126px)}
#p5-bg-halftone{background-image:radial-gradient(circle,rgba(0,0,0,.35) 1.6px,transparent 1.7px);background-size:14px 14px;mix-blend-mode:multiply}
#p5-bg-vignette{background:radial-gradient(ellipse at 32% 40%,transparent 30%,rgba(0,0,0,.72) 100%)}
.p5-bg-star{position:absolute;opacity:.16;transform-origin:center}
.p5-bg-star.s2{opacity:.1}
@media(max-width:768px){#p5-bg-halftone{mix-blend-mode:normal;opacity:.25}}`;

function criticalCssPlugin(): Plugin {
  return {
    name: "inline-critical-css",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const stylesheetRe =
          /<link\s+rel="stylesheet"\s+crossorigin\s+href="(\/assets\/index-[^"]+\.css)"\s*\/?>/i;
        const match = html.match(stylesheetRe);
        if (!match) return html;

        const href = match[1];
        const deferredLinks = [
          `<style id="critical-css">${CRITICAL_CSS}</style>`,
          `<link rel="preload" as="style" crossorigin href="${href}" onload="this.onload=null;this.rel='stylesheet'">`,
          `<noscript><link rel="stylesheet" crossorigin href="${href}"></noscript>`,
        ].join("\n    ");

        return html.replace(stylesheetRe, deferredLinks);
      },
    },
  };
}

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
  plugins: [react(), tailwindcss(), criticalCssPlugin()],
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
          if (id.includes("/framer-motion/")) return "vendor-motion";
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/react-router")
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
