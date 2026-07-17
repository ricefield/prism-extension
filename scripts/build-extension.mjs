import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";

await mkdir("dist/assets", { recursive: true });

await Promise.all([
  build({
    entryPoints: ["src/background/service-worker.ts"],
    outfile: "dist/assets/service-worker.js",
    bundle: true,
    format: "esm",
    target: "es2022",
    sourcemap: true,
    legalComments: "none"
  }),
  build({
    entryPoints: ["src/content/index.ts"],
    outfile: "dist/assets/content.js",
    bundle: true,
    format: "iife",
    target: "es2020",
    sourcemap: true,
    legalComments: "none"
  }),
  copyFile("src/manifest.json", "dist/manifest.json")
]);
