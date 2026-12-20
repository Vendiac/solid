import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { isValidThemePath, run } from "../dist/index.js";

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "vendiac-pull-push-"));
}

function captureIo() {
  const out = [];
  const err = [];
  return {
    out,
    err,
    io: {
      out: (s) => out.push(s),
      err: (s) => err.push(s),
    },
  };
}

async function startMockThemeServer(initialFiles) {
  const state = new Map(Object.entries(initialFiles));
  const requests = [];

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const rawBody = Buffer.concat(chunks).toString("utf8");
      const entry = {
        method: req.method,
        url: req.url,
        auth: req.headers.authorization,
        store: req.headers["x-vendiac-store"],
        body: rawBody ? JSON.parse(rawBody) : null,
      };
      requests.push(entry);

      if (entry.auth !== "Bearer tok_test_123") {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "unauthorized" }));
        return;
      }

      if (req.method === "GET") {
        const files = [...state.entries()].map(([p, f]) =>
          typeof f === "string" ? { path: p, content: f, encoding: "utf8" } : { path: p, ...f }
        );
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ files }));
        return;
      }

      if (req.method === "PUT") {
        for (const f of entry.body?.files ?? []) {
          state.set(f.path, { content: f.content, encoding: f.encoding ?? "utf8" });
        }
        for (const del of entry.body?.delete ?? []) {
          state.delete(del);
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      res.writeHead(405);
      res.end();
    });
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const host = "http://127.0.0.1:" + addr.port;
  return {
    host,
    state,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test("isValidThemePath strictly allows only safe Vendiac theme files", () => {
  assert.equal(isValidThemePath("theme.json"), true);
  assert.equal(isValidThemePath("layout/theme.solid"), true);
  assert.equal(isValidThemePath("sections/hero.solid"), true);
  assert.equal(isValidThemePath("styles/main.css"), true);
  assert.equal(isValidThemePath("assets/img/hero.webp"), true);

  assert.equal(isValidThemePath(".env"), false);
  assert.equal(isValidThemePath("../secret.txt"), false);
  assert.equal(isValidThemePath("sections/../.env"), false);
  assert.equal(isValidThemePath("/etc/passwd"), false);
  assert.equal(isValidThemePath("scripts/deploy.sh"), false);
  assert.equal(isValidThemePath("secrets.json"), false);
});

test("vendiac theme pull downloads valid files, sends auth headers, and skips unsafe remote paths", async () => {
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const srv = await startMockThemeServer({
    "layout/theme.solid": "<html><body><v-slot name=\"content\" /></body></html>",
    "sections/hero.solid": "<h1>Remote Hero</h1>",
    "assets/logo.png": { content: pngBytes.toString("base64"), encoding: "base64" },
    "../../evil.txt": "should-not-write",
    ".env": "SECRET=1",
  });
  const dir = tmpDir();
  try {
    // Dry-run first: must NOT write anything
    const dry = captureIo();
    const dryCode = await run(
      ["theme", "pull", "--dir", dir, "--store", "primosy", "--token", "tok_test_123", "--host", srv.host, "--dry-run"],
      dry.io
    );
    assert.equal(dryCode, 0);
    assert.ok(dry.out.some((l) => l.includes("+ sections/hero.solid")));
    assert.ok(dry.out.some((l) => l.includes("Dry run (pull): 3 added, 0 updated, 0 deleted")));
    assert.equal(fs.existsSync(path.join(dir, "sections/hero.solid")), false);

    // Real pull
    const real = captureIo();
    const code = await run(
      ["theme", "pull", "--dir", dir, "--store", "primosy", "--token", "tok_test_123", "--host", srv.host],
      real.io
    );
    assert.equal(code, 0);
    assert.equal(fs.readFileSync(path.join(dir, "sections/hero.solid"), "utf8"), "<h1>Remote Hero</h1>");
    assert.deepEqual(fs.readFileSync(path.join(dir, "assets/logo.png")), pngBytes);
    assert.equal(fs.existsSync(path.join(dir, ".env")), false);
    assert.equal(srv.requests[0].auth, "Bearer tok_test_123");
    assert.equal(srv.requests[0].store, "primosy");
    assert.equal(srv.requests[0].url, "/api/v1/stores/primosy/theme/files");
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("vendiac theme push computes diff, respects --dry-run, --only/--ignore, and never pushes unsafe files", async () => {
  const srv = await startMockThemeServer({
    "sections/hero.solid": "<h1>Old Hero</h1>",
    "sections/old.solid": "<p>Remove me</p>",
    "styles/main.css": "body{margin:0}",
  });
  const dir = tmpDir();
  try {
    fs.mkdirSync(path.join(dir, "sections"), { recursive: true });
    fs.mkdirSync(path.join(dir, "styles"), { recursive: true });
    fs.writeFileSync(path.join(dir, "sections/hero.solid"), "<h1>New Hero</h1>");
    fs.writeFileSync(path.join(dir, "sections/footer.solid"), "<footer>Hi</footer>");
    fs.writeFileSync(path.join(dir, "styles/main.css"), "body{margin:0}");
    // Unsafe / non-theme files that must NEVER be pushed
    fs.writeFileSync(path.join(dir, ".env"), "API_KEY=secret");
    fs.writeFileSync(path.join(dir, "notes.txt"), "private notes");

    // Dry-run: shows + footer, ~ hero, - old; sends NO PUT
    const dry = captureIo();
    const dryCode = await run(
      ["theme", "push", "--dir", dir, "--store", "primosy", "--token", "tok_test_123", "--host", srv.host, "--dry-run"],
      dry.io
    );
    assert.equal(dryCode, 0);
    assert.ok(dry.out.some((l) => l === "+ sections/footer.solid"));
    assert.ok(dry.out.some((l) => l === "~ sections/hero.solid"));
    assert.ok(dry.out.some((l) => l === "- sections/old.solid"));
    assert.ok(dry.out.some((l) => l.includes("Dry run (push): 1 added, 1 updated, 1 deleted (1 unchanged)")));
    assert.equal(srv.requests.filter((r) => r.method === "PUT").length, 0);

    // Push with --only sections/*.solid --ignore sections/old.solid
    const filtered = captureIo();
    const fCode = await run(
      [
        "theme", "push", "--dir", dir, "--store", "primosy", "--token", "tok_test_123", "--host", srv.host,
        "--only", "sections/*.solid", "--ignore", "sections/old.solid",
      ],
      filtered.io
    );
    assert.equal(fCode, 0);
    const putReq = srv.requests.find((r) => r.method === "PUT");
    assert.ok(putReq);
    assert.equal(putReq.auth, "Bearer tok_test_123");
    assert.equal(putReq.store, "primosy");
    const pushedPaths = putReq.body.files.map((f) => f.path).sort();
    assert.deepEqual(pushedPaths, ["sections/footer.solid", "sections/hero.solid"]);
    assert.deepEqual(putReq.body.delete, []);
    // Verify unsafe files were never pushed
    assert.equal(srv.state.has(".env"), false);
    assert.equal(srv.state.has("notes.txt"), false);
    // sections/old.solid was ignored so it still exists remotely
    assert.equal(srv.state.has("sections/old.solid"), true);
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("vendiac theme pull/push rejects missing credentials cleanly", async () => {
  const prevTok = process.env.VENDIAC_API_TOKEN;
  const prevStore = process.env.VENDIAC_STORE;
  delete process.env.VENDIAC_API_TOKEN;
  delete process.env.VENDIAC_STORE;
  try {
    const cap = captureIo();
    const code = await run(["theme", "push", "--dir", "."], cap.io);
    assert.equal(code, 1);
    assert.ok(cap.err.some((l) => l.includes("Missing API token")));
  } finally {
    if (prevTok !== undefined) process.env.VENDIAC_API_TOKEN = prevTok;
    if (prevStore !== undefined) process.env.VENDIAC_STORE = prevStore;
  }
});
