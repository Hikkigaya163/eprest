import { preflight } from "./preflight.mjs";
import { createRequire } from "node:module";
const local = process.argv.includes("--local");
const port = process.env.PORT || "3000";
if (local) {
  if (process.env.EPREST_ENV === "production")
    throw new Error("Use npm run serve para produção.");
  process.env.EPREST_LOCAL_ONLY = "1";
} else await preflight();
process.env.NEXT_TELEMETRY_DISABLED = "1";
const require = createRequire(import.meta.url);
process.argv = [
  process.execPath,
  require.resolve("next/dist/bin/next"),
  "start",
  "--hostname",
  local ? "127.0.0.1" : "0.0.0.0",
  "--port",
  port,
];
require("next/dist/bin/next");
