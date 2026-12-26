import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const options = process.argv
  .slice(2)
  .filter((v) => v !== "--strictPort")
  .map((v) => (v === "--host" ? "--hostname" : v));
if (!options.includes("--hostname") && !options.includes("-H"))
  options.push("--hostname", "127.0.0.1");
const server = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), "dev", "--webpack", ...options],
  { stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } },
);
server.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => server.kill(signal));
