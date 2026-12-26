import sharp from "sharp";
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ensure, hosted, Issue } from "./db";
const run = promisify(execFile);
const bad = "Arquivo inválido ou danificado. Selecione outro arquivo.";
const formats: Record<string, string> = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
};
export async function inspectFile(file: string, mime: string) {
  try {
    if (mime.startsWith("image/")) {
      const pic = sharp(file, {
        limitInputPixels: 24_000_000,
        failOn: "error",
      });
      const meta = await pic.metadata();
      ensure(
        meta.format === formats[mime] && (meta.pages || 1) === 1,
        bad,
        400,
      );
      const clean = await pic
        .rotate()
        .resize(2400, 1600, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 88 })
        .toBuffer();
      ensure(clean.length <= 8 * 1024 * 1024, bad, 400);
      await fs.writeFile(file, clean);
      return "image/webp";
    }
    if (mime === "application/pdf") {
      const { PDFDocument, PDFDict, PDFName } = await import("pdf-lib");
      const pdf = await PDFDocument.load(await fs.readFile(file), {
        throwOnInvalidObject: true,
        updateMetadata: false,
      });
      ensure(pdf.getPageCount() > 0, bad, 400);
      const blocked = new Set([
        "JavaScript",
        "JS",
        "Launch",
        "RichMedia",
        "EmbeddedFiles",
        "EmbeddedFile",
        "XFA",
        "SubmitForm",
        "ImportData",
      ]);
      for (const [, obj] of pdf.context.enumerateIndirectObjects()) {
        if (obj instanceof PDFDict)
          for (const [k, v] of obj.entries())
            ensure(
              !blocked.has(k.decodeText()) &&
                !(v instanceof PDFName && blocked.has(v.decodeText())),
              "Use um PDF simples, sem scripts ou anexos.",
              400,
            );
      }
    } else if (mime === "text/vtt") {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await fs.readFile(file),
      );
      ensure(
        /^WEBVTT(?:\s|$)/.test(text) &&
          text.includes("-->") &&
          !text.includes("\u0000"),
        bad,
        400,
      );
    } else if (mime.startsWith("video/") && hosted) {
      const { stdout } = await run(
        "ffprobe",
        [
          "-v",
          "error",
          "-protocol_whitelist",
          "file",
          "-f",
          mime === "video/mp4" ? "mov" : "matroska",
          "-select_streams",
          "v:0",
          "-show_entries",
          "stream=codec_type,width,height",
          "-of",
          "json",
          file,
        ],
        { timeout: 25000, maxBuffer: 64000 },
      );
      const stream = JSON.parse(stdout).streams?.[0];
      ensure(
        stream?.codec_type === "video" && stream.width && stream.height,
        bad,
        400,
      );
    }
    return mime;
  } catch (e) {
    if (e instanceof Issue) throw e;
    throw new Issue(bad);
  }
}
