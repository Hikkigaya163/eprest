import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { ensure, Issue } from "./db";
export function safe(r: NextRequest) {
  const origin = r.headers.get("origin"),
    host = r.headers.get("host");
  ensure(
    origin &&
      new URL(origin).host === host &&
      r.headers.get("x-eprest") === "1",
    "Origem inválida.",
    403,
  );
}
export function fail(e: unknown) {
  if (e instanceof ZodError)
    return NextResponse.json(
      {
        error:
          "Revise os campos. " +
          (e.issues[0]?.path.join(".") ||
            "Verifique as informações fornecidas."),
      },
      { status: 400 },
    );
  if (e instanceof Issue)
    return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json(
    { error: "O servidor não concluiu a operação. Tente novamente." },
    { status: 500 },
  );
}
