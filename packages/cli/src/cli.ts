#!/usr/bin/env node
import { run } from "./index.js";

run(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (e: unknown) => {
    process.stderr.write("Error: " + (e instanceof Error ? e.message : String(e)) + "\n");
    process.exitCode = 1;
  }
);
