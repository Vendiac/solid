import {
  createDevServer,
  isValidThemePath,
  themeBuild,
  themeCheck,
  themeInit,
  themePull,
  themePush,
  VERSION,
  type Io,
} from "./commands.js";

export {
  createDevServer,
  isValidThemePath,
  themeBuild,
  themeCheck,
  themeInit,
  themePull,
  themePush,
  VERSION,
  type ThemeFilePayload,
  type ThemeSyncOptions,
} from "./commands.js";
export { contextForRoute, loadMock } from "./mock.js";
export { readTheme } from "./theme-fs.js";

const HELP = `Vendiac CLI ${VERSION}

Usage:
  vendiac theme init [dir] [--force]        Create the Atelier starter .solid theme (default: current folder)
  vendiac theme check [--dir dir]           Compile every .solid file and render all templates with mock data
  vendiac theme dev [--dir dir] [--port n] [--mock file] [--no-reload]
                                            Local live-preview server (default http://127.0.0.1:9292)
  vendiac theme build [--dir dir] [--out dir] [--mock file]
                                            Build static HTML for every template into dist/ (default)
  vendiac theme pull [--dir dir] --store <store> --token <token> [--host url] [--dry-run] [--only glob] [--ignore glob]
                                            Pull theme files from a live Vendiac store
  vendiac theme push [--dir dir] --store <store> --token <token> [--host url] [--dry-run] [--only glob] [--ignore glob]
                                            Push valid theme files to a live Vendiac store
  vendiac --version
  vendiac --help
`;

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  if (i >= 0 && i + 1 < args.length) return args[i + 1];
  const eq = args.find((a) => a.startsWith(name + "="));
  return eq ? eq.slice(name.length + 1) : undefined;
}

function flags(args: string[], name: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === name && i + 1 < args.length) {
      out.push(args[i + 1]);
      i++;
    } else if (a.startsWith(name + "=")) {
      out.push(a.slice(name.length + 1));
    }
  }
  return out;
}

export async function run(argv: string[], io: Io = { out: (s) => process.stdout.write(s + "\n"), err: (s) => process.stderr.write(s + "\n") }): Promise<number> {
  const args = argv.slice();
  if (args.length === 0 || args.includes("--help") || args.includes("-h") || args[0] === "help") {
    io.out(HELP);
    return 0;
  }
  if (args.includes("--version") || args.includes("-v")) {
    io.out(VERSION);
    return 0;
  }
  if (args[0] !== "theme") {
    io.err("Unknown command: " + args[0]);
    io.out(HELP);
    return 1;
  }
  const sub = args[1];
  const dir = flag(args, "--dir") ?? ".";
  try {
    switch (sub) {
      case "init": {
        const positional = args.slice(2).find((a, i, arr) => !a.startsWith("--") && !(i > 0 && ["--dir"].includes(arr[i - 1])));
        return themeInit(positional ?? dir, io, args.includes("--force"));
      }
      case "check":
        return themeCheck(dir, io);
      case "build":
        return themeBuild({ dir, out: flag(args, "--out") ?? "dist", mockFile: flag(args, "--mock") }, io);
      case "pull":
        return await themePull(
          {
            dir,
            token: flag(args, "--token"),
            store: flag(args, "--store"),
            host: flag(args, "--host"),
            dryRun: args.includes("--dry-run"),
            only: flags(args, "--only"),
            ignore: flags(args, "--ignore"),
          },
          io
        );
      case "push":
        return await themePush(
          {
            dir,
            token: flag(args, "--token"),
            store: flag(args, "--store"),
            host: flag(args, "--host"),
            dryRun: args.includes("--dry-run"),
            only: flags(args, "--only"),
            ignore: flags(args, "--ignore"),
          },
          io
        );
      case "dev": {
        const port = Number(flag(args, "--port") ?? process.env.PORT ?? 9292);
        if (!Number.isInteger(port) || port < 0 || port > 65535) {
          io.err("Invalid --port.");
          return 1;
        }
        const host = flag(args, "--host") ?? "127.0.0.1";
        const server = createDevServer({ dir, port, host, mockFile: flag(args, "--mock"), liveReload: !args.includes("--no-reload") }, io);
        await new Promise<void>((resolve, reject) => {
          server.once("error", reject);
          server.listen(port, host, () => resolve());
        });
        const addr = server.address();
        const actual = typeof addr === "object" && addr ? addr.port : port;
        io.out("Vendiac Solid preview for " + dir + " at http://" + host + ":" + actual);
        io.out("Pages: /  /products/linen-shirt  /collections/all  /cart  /search?q=mug   (Ctrl+C to stop)");
        return await new Promise<number>(() => undefined);
      }
      default:
        io.err("Unknown theme command: " + (sub ?? ""));
        io.out(HELP);
        return 1;
    }
  } catch (e) {
    io.err("Error: " + (e instanceof Error ? e.message : String(e)));
    return 1;
  }
}
