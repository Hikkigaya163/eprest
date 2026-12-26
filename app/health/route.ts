import { db, folder } from "@/lib/db";
import fs from "node:fs/promises";
import path from "node:path";
export const dynamic = "force-dynamic";
export async function GET() {
  let ok = false;
  try {
    const { q } = await db();
    await q("select 1");
    await fs.access(path.join(folder, "files"), fs.constants.W_OK);
    ok = true;
  } catch {
    console.error(
      "EPREST indisponível. Confira o banco, o volume persistente, a chave de dados e as credenciais iniciais.",
    );
  }
  return Response.json(
    { ok },
    {
      status: ok ? 200 : 503,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    },
  );
}
