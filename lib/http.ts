import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { ensure, Issue, hosted } from "./db";
export function safe(req: NextRequest) {
  const origin = req.headers.get("origin");
  let ok = false;
  if (origin)
    try {
      const url = new URL(origin);
      ok =
        ["http:", "https:"].includes(url.protocol) &&
        url.origin === origin &&
        url.host === req.headers.get("host") &&
        (!hosted || origin === process.env.EPREST_URL);
    } catch {}
  ensure(
    ok &&
      req.headers.get("x-eprest") === "1" &&
      !["cross-site", "same-site"].includes(
        req.headers.get("sec-fetch-site") || "",
      ),
    "Origem inválida.",
    403,
  );
}
export async function readLimited(r: Request, limit: number) {
  const size = Number(r.headers.get("content-length") || "0");
  ensure(
    Number.isSafeInteger(size) && size >= 0 && size <= limit,
    "Envio acima do limite.",
    413,
  );
  const reader = r.body?.getReader();
  ensure(reader, "Envio vazio.", 400);
  const buffers: Buffer[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > limit) {
        await reader.cancel();
        throw new Issue("Envio acima do limite.", 413);
      }
      buffers.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(buffers, total);
}
export async function input(r: Request, limit = 4_000_000) {
  ensure(
    r.headers.get("content-type")?.split(";")[0].trim() === "application/json",
    "Formato de envio inválido.",
    415,
  );
  const bytes = await readLimited(r, limit);
  let object: any;
  try {
    object = JSON.parse(bytes.toString("utf8"));
  } catch {
    throw new Issue("Revise os campos enviados.");
  }
  ensure(
    object && typeof object.action === "string" && object.action.length < 50,
    "Ação inválida.",
    400,
  );
  return object;
}
export function fail(e: unknown) {
  let error = "O servidor não concluiu a operação. Tente novamente.",
    status = 500;
  if (e instanceof Issue) {
    error = e.message;
    status = e.status;
  } else if (e instanceof ZodError) {
    error =
      "Revise os campos. " +
      (e.issues[0]?.path.join(".") || "Verifique as informações fornecidas.");
    status = 400;
  } else
    console.error(
      "EPREST • falha de operação",
      e instanceof Error ? e.name : "erro",
    );
  return NextResponse.json(
    { error },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(status === 429 ? { "Retry-After": "300" } : {}),
      },
    },
  );
}
