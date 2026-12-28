import { NextRequest, NextResponse } from "next/server";
import { current, db, ensure, events, Issue } from "@/lib/db";
import { safe, fail, readLimited } from "@/lib/http";
import { throttle } from "@/lib/guards";
import { parseBook, InvalidBook } from "@/lib/books/parse";
import { insertBook } from "@/lib/books/store";
import { layout } from "@/lib/books/render";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    safe(req);
    const actor = await current(req.cookies.get("eprest")?.value);
    ensure(actor && (actor.role === "owner" || actor.role === "admin"));
    await throttle("books:import:" + actor.id, 30, 300);
    const { tx } = await db();
    ensure(
      req.headers.get("content-type")?.split(";")[0] === "text/html",
      "Selecione um arquivo HTML.",
      415,
    );
    const book = await parseBook(await readLimited(req, 4 * 1024 * 1024));
    for (const page of book.pages)
      for (const compact of [false, true]) {
        const { width, height } = layout(page, compact);
        ensure(
          width * height <= 3200000 && height <= 7800,
          "Divida os blocos muito longos em partes menores.",
          400,
        );
      }
    const result = await tx(async (q) => {
      const list = [await insertBook(q, book)];
      await events(
        q,
        actor,
        "Apostilas importadas • " + list.map((b) => b.title).join(" / "),
      );
      return list;
    });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return fail(e instanceof InvalidBook ? new Issue(e.message) : e);
  }
}
