import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

// The board must open without internet, so sw.js has to name every file it needs.
const offline: Plugin = {
  name: "offline",
  generateBundle(_, bundle) {
    const worker = readFileSync("../sw.js", "utf8");
    for (const name of Object.keys(bundle))
      if (name !== "reader.js" && !worker.includes(`"/web/ui/${name}"`))
        this.error(`sw.js does not list /web/ui/${name}`);
  },
};

// The result goes into web/ui and is committed, so the server never needs Node.
// Names stay the same between builds: sw.js lists them, and its version is the key.
export default defineConfig({
  base: "/web/ui/",
  plugins: [react(), tailwindcss(), offline],
  build: {
    outDir: "../web/ui",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    rollupOptions: {
      input: { board: "src/board.tsx", reader: "src/reader.tsx" },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "[name].js",
        assetFileNames: "[name][extname]",
      },
    },
  },
});
