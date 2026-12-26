import { NextRequest } from "next/server";
import { current, folder, ensure, db, enrolls, demoMode } from "@/lib/db";
import { fail } from "@/lib/http";
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
const samples: Record<string, [string, string]> = {
  intro: ["intro.mp4", "video/mp4"],
  guia: ["guia.pdf", "application/pdf"],
  sub: ["intro.vtt", "text/vtt"],
};
export async function GET(
  r: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    ensure(/^[a-z0-9-]{1,80}$/.test(id));
    const { q } = await db();
    let file, mime;
    if (demoMode && Object.hasOwn(samples, id)) {
      const [name, type] = samples[id];
      file = path.join(process.cwd(), "exemplos", name);
      mime = type;
    } else {
      const [a] = await q("select mime from assets where id=$1", [id]);
      ensure(a, "Arquivo inexistente.", 404);
      mime = a.mime;
      file = path.join(folder, "files", id);
    }
    if (!mime.startsWith("image/")) {
      const u = await current(r.cookies.get("eprest")?.value);
      ensure(u);
      if (u.role === "student") {
        const [authorized] = await q(
          `select 1 from enrollments e join versions v on v.cid=e.cid and v.version=e.version
          cross join lateral jsonb_array_elements(v.content->'lessons') lesson
          where e.uid=$1 and e.status='active' and $2 in (lesson->>'pdf',lesson->>'video',lesson->>'vtt') limit 1`,
          [u.id, id],
        );
        ensure(authorized);
      }
    }
    const { size } = await fs.stat(file);
    const range = r.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
    const start = range
      ? range[1]
        ? Number(range[1])
        : Math.max(0, size - Number(range[2]))
      : 0;
    const end =
      range?.[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
    if (start > end || start >= size)
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": "bytes */" + size },
      });
    const headers = new Headers({
      "Content-Type": mime,
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
      "Content-Length": String(1 + end - start),
      "Content-Disposition":
        mime === "application/pdf"
          ? 'attachment; filename="material.pdf"'
          : "inline",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
      "Content-Security-Policy":
        "default-src 'none'; sandbox; frame-ancestors 'none'",
    });
    if (range)
      headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
    const stream = Readable.toWeb(createReadStream(file, { start, end }));
    return new Response(stream as ReadableStream, {
      status: range ? 206 : 200,
      headers,
    });
  } catch (e) {
    return fail(e);
  }
}
