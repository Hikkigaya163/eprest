import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { current, db, ensure } from "@/lib/db";
import { safe, fail, readLimited } from "@/lib/http";
import { throttle } from "@/lib/guards";
import { terms } from "@/lib/books/format";
import { renderPage } from "@/lib/books/render";
export const runtime = "nodejs";
const key = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const query = z
  .object({
    action: z.enum(["sumario", "buscar", "pagina", "verificar"]),
    enrollment: key.optional(),
    lesson: key.optional(),
    preview: z.string().uuid().optional(),
    page: z.number().int().min(1).max(600).optional(),
    compact: z.boolean().optional(),
    search: z.string().trim().min(2).max(80).optional(),
  })
  .strict();
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Robots-Tag": "noindex, noarchive, noimageindex",
  "Content-Security-Policy":
    "default-src 'none'; sandbox; frame-ancestors 'none'",
};
export async function POST(req: NextRequest) {
  try {
    safe(req);
    const actor = await current(req.cookies.get("eprest")?.value);
    ensure(actor, "Entre novamente para ler a apostila.", 401);
    ensure(
      req.headers.get("content-type")?.split(";")[0] === "application/json",
      "Requisição inválida.",
      415,
    );
    const body = await readLimited(req, 2048);
    const args = query.parse(
      await new Response(new Uint8Array(body)).json().catch(() => null),
    );
    const { q } = await db();
    const { enrollment, lesson, preview, page, action } = args;
    await throttle("reader:" + actor.id, 100);
    let book: string, mark: string;
    if (actor.role === "student") {
      ensure(enrollment && lesson && !preview);
      // Resolver exclusivamente a partir da versão contratada. Não aceitar id de apostila do aluno.
      const [access] = await q(
        `select l->>'book' as book from enrollments e
    join versions v on v.cid=e.cid and v.version=e.version
    cross join lateral jsonb_array_elements(v.content->'lessons') l
    where e.uid=$1 and e.id=$2 and e.status='active' and l->>'id'=$3`,
        [actor.id, enrollment, lesson],
      );
      ensure(access?.book, "Acesso à leitura indisponível.", 403);
      book = access.book;
      mark = enrollment.slice(0, 8).toUpperCase();
    } else {
      ensure(
        (actor.role === "owner" || actor.role === "admin") &&
          preview &&
          !enrollment &&
          !lesson,
      );
      book = preview;
      mark = "PRÉVIA";
    }
    if (action === "verificar")
      return new Response(null, { status: 204, headers });
    if (action === "sumario") {
      const [info] = await q(
        `select b.title,b.page_count as count,b.chapters,coalesce(r.num,1) as last from booklets b
   left join reading_places r on r.book=b.id and r.enrollment=$2 and r.lesson=$3 where b.id=$1`,
        [book, enrollment ?? null, lesson ?? null],
      );
      ensure(info, "Apostila indisponível.", 404);
      return NextResponse.json(info, { headers });
    }
    if (action === "buscar") {
      ensure(args.search, "Digite ao menos dois caracteres.", 400);
      await throttle("search:books:" + actor.id, 30);
      const hits = await q(
        "select num from book_pages where book=$1 and strpos(terms,$2)>0 order by num",
        [book, terms(args.search)],
      );
      return NextResponse.json(
        hits.map((h) => h.num),
        { headers },
      );
    }
    ensure(page, "Página inválida.", 400);
    await throttle("page:books:" + actor.id, 45);
    const [row] = await q(
      "select p.data,b.page_count from book_pages p join booklets b on b.id=p.book where p.book=$1 and p.num=$2",
      [book, page],
    );
    ensure(row, "Página indisponível.", 404);
    const image = await renderPage(
      row.data,
      !!args.compact,
      mark,
      page,
      row.page_count,
    );
    if (actor.role === "student" && !req.signal.aborted) {
      await q(
        `insert into reading_places(enrollment,lesson,book,num) values($1,$2,$3,$4)
   on conflict(enrollment,lesson,book) do update set num=excluded.num`,
        [enrollment, lesson, book, page],
      );
    }
    return new Response(new Uint8Array(image), {
      headers: {
        ...headers,
        "Content-Type": "image/webp",
        "Content-Disposition": "inline",
      },
    });
  } catch (e) {
    return fail(e);
  }
}
