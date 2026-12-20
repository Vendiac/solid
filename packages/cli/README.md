# @vendiac/cli

Local development for Vendiac Solid themes (Version 1.0). The CLI runs entirely on your computer with mock store data. It needs no Vendiac account or store.

`@vendiac/cli` is not published on the npm registry. Build it from a clone of [Vendiac/solid](https://github.com/Vendiac/solid) (Node.js 20 or newer):

```bash
git clone https://github.com/Vendiac/solid.git
cd solid
npm ci
npm run build
cd packages/cli
npm ci
npm run build

node dist/cli.js --version
node dist/cli.js theme init my-theme
node dist/cli.js theme check --dir my-theme
node dist/cli.js theme dev --dir my-theme
node dist/cli.js theme build --dir my-theme --out out
```

```
vendiac theme init [dir]        Create the Atelier starter .solid theme
vendiac theme check [--dir d]   Compile every .solid file and render all templates with mock data
vendiac theme dev [--dir d] [--port 9292] [--mock file] [--no-reload]
                                Local live-preview server
vendiac theme build [--dir d] [--out dist] [--mock file]
                                Static HTML for home, product, collection, cart and search
```

In the command list above, `vendiac` means `node dist/cli.js` run from `packages/cli`.

Mock store data: `mock/store.json` (override with `--mock`).

`vendiac theme pull` and `vendiac theme push` synchronize a theme with a live Vendiac Business store. They are optional, and Vendiac Business is currently invite-only during private development.
