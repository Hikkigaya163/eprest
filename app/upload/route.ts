import { readLimited } from "@/lib/http";
import { inspectFile } from "@/lib/files";
import { NextRequest, NextResponse } from "next/server";
import { safe, fail } from "@/lib/http";
import { current, db, uid, ensure, folder, events } from "@/lib/db";
import fs from "node:fs/promises";
import path from "node:path";
const MB = 1024 * 1024;
function valid(buffer: Buffer, mime: string) {
  const sig = buffer.subarray(0, 16).toString("latin1");
  switch (mime) {
    case "image/jpeg":
      return buffer[0] === 255 && buffer[1] === 216;
    case "image/png":
      return sig.startsWith("\x89PNG");
    case "image/webp":
      return sig.startsWith("RIFF") && sig.slice(8, 12) === "WEBP";
    case "video/webm":
      return sig.startsWith("\x1aE\xdf\xa3");
    case "video/mp4":
      return sig.slice(4, 8) === "ftyp";
    case "application/pdf":
      return sig.startsWith("%PDF-");
    case "text/vtt":
      return buffer
        .toString("utf8")
        .replace(/^\uFEFF/, "")
        .startsWith("WEBVTT");
    default:
      return false;
  }
}
export async function POST(req: NextRequest) {
  try {
    safe(req);
    const u = await current(req.cookies.get("eprest")?.value);
    ensure(u && u.role !== "student");
    const p = req.nextUrl.searchParams,
      id = p.get("id") || uid(),
      offset = Number(p.get("offset")),
      mime = p.get("type") || "",
      total = Number(p.get("total"));
    ensure(/^[0-9a-f-]{36}$/.test(id));
    ensure(
      [
        "image/jpeg",
        "image/webp",
        "image/png",
        "video/mp4",
        "video/webm",
        "text/vtt",
        "application/pdf",
      ].includes(mime) &&
        Number.isSafeInteger(offset) &&
        offset >= 0,
      "Formato de arquivo inválido.",
      400,
    );
    const limit = mime.startsWith("video/")
      ? 2048
      : mime === "application/pdf"
        ? 40
        : 8;
    ensure(
      Number.isSafeInteger(total) && total > 0 && total <= limit * MB,
      "Arquivo fora do limite de " + limit + " MB.",
      413,
    );
    const part = await readLimited(req, 4 * MB);
    const file = path.join(folder, "files", id),
      tmp =
        file +
        "." +
        u.id +
        "." +
        mime.replace("/", "-") +
        "." +
        total +
        ".part";
    ensure(
      part.length > 0 && part.length <= 4 * MB && offset + part.length <= total,
    );
    const { q } = await db();
    ensure(!(await q("select id from assets where id=$1", [id])).length);
    if (offset === 0) {
      ensure(
        valid(part, mime),
        "O conteúdo não corresponde a um formato aceito.",
        400,
      );
      await fs.writeFile(tmp, part, { flag: "wx" });
    } else {
      ensure(
        (await fs.stat(tmp)).size === offset,
        "Envio interrompido. Tente novamente.",
        409,
      );
      await fs.appendFile(tmp, part);
    }
    const done = total === offset + part.length;
    if (done) {
      const fp = await fs.open(tmp, "r");
      const bytes = Buffer.alloc(16);
      try {
        await fp.read(bytes, 0, 16, 0);
      } finally {
        await fp.close();
      }
      ensure(valid(bytes, mime) && (await fs.stat(tmp)).size === total);
      let finalType = mime;
      try {
        finalType = await inspectFile(tmp, mime);
      } catch (error) {
        await fs.rm(tmp, { force: true });
        throw error;
      }
      try {
        await fs.link(tmp, file);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "EEXIST") throw err;
        await fs.copyFile(tmp, file, fs.constants.COPYFILE_EXCL);
      }
      await fs.unlink(tmp);
      await q("insert into assets values($1,$2,$3,$4)", [
        id,
        finalType,
        (p.get("name") || "arquivo").slice(0, 140),
        u.id,
      ]);
      await events(q, u, "Envio de arquivo • " + mime + " • " + id);
    }
    return NextResponse.json({ id, done, offset: offset + part.length });
  } catch (e) {
    return fail(e);
  }
}
