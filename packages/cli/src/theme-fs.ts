import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** Folder of the bundled Atelier starter theme (repo: themes/atelier-solid). */
export function starterThemeDir(): string {
  const candidates = [
    path.resolve(here, "..", "starter", "atelier-solid"),
    path.resolve(here, "..", "..", "..", "themes", "atelier-solid"),
  ];
  for (const c of candidates) if (fs.existsSync(path.join(c, "layout", "theme.solid"))) return c;
  throw new Error("Starter theme not found.");
}

export function mockDataFile(): string {
  const candidates = [path.resolve(here, "..", "mock", "store.json"), path.resolve(here, "..", "..", "mock", "store.json")];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  throw new Error("Mock store data not found.");
}

const SKIP = new Set(["node_modules", ".git", "dist", "mock"]);

/** Reads a theme folder into a path -> source map (posix relative paths). */
export function readTheme(dir: string): Record<string, string> {
  const root = path.resolve(dir);
  const files: Record<string, string> = {};
  const walk = (d: string): void => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (SKIP.has(e.name) || e.name.startsWith(".")) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) files[path.relative(root, p).split(path.sep).join("/")] = fs.readFileSync(p, "utf8");
    }
  };
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error("Theme folder not found: " + dir);
  walk(root);
  return files;
}

export function copyDir(from: string, to: string): number {
  let n = 0;
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) n += copyDir(a, b);
    else if (e.isFile()) {
      fs.copyFileSync(a, b);
      n++;
    }
  }
  return n;
}

export function isEmptyDir(dir: string): boolean {
  if (!fs.existsSync(dir)) return true;
  return fs.readdirSync(dir).filter((f) => !f.startsWith(".")).length === 0;
}
