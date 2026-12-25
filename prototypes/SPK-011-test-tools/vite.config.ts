import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const folder = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({ resolve: { alias: [{ find: /^three\/addons/, replacement: folder("node_modules/three/examples/jsm") }, { find: /^three$/, replacement: folder("node_modules/three/build/three.module.js") }] } });
