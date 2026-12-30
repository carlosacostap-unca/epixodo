import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

// MCP hosts load one sandboxed resource. Bundle the bridge locally, without a CDN.
const source = "mcp-apps/tasks";
const [html, css, bundle] = await Promise.all([
  readFile(`${source}/index.html`, "utf8"),
  readFile(`${source}/style.css`, "utf8"),
  build({
    entryPoints: [`${source}/main.ts`], platform: "browser", target: "es2022",
    bundle: true, minify: true, write: false, format: "iife",
    // The bridge logs complete task results at debug level by default.
    drop: ["console"],
  }),
]);
await mkdir("build", { recursive: true });
await writeFile("build/mcp-tasks.html", html
  .replace("/* styles */", () => css)
  .replace("/* script */", () => bundle.outputFiles[0].text));
