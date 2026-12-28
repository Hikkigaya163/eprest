"use client";
import { useState, useRef } from "react";
import { BookOpen, Eye, Library, Upload, X } from "lucide-react";
import { BookReader } from "./reader";
import type { BookOption } from "@/lib/books/format";
import { emptyLesson, type Lesson } from "@/lib/model";

async function upload(file: File): Promise<BookOption[]> {
  if (!/\.html?$/i.test(file.name) || file.size > 4 * 1024 * 1024)
    throw Error("Selecione um HTML de até 4 MB.");
  const res = await fetch("/apostilas", {
    method: "POST",
    headers: { "x-eprest": "1", "Content-Type": "text/html" },
    body: file,
  });
  const data = await res.json();
  if (!res.ok)
    throw Error(data.error || "Não foi possível converter a apostila.");
  return data;
}
interface Props {
  locked: boolean;
  busy: (start: boolean) => void;
  add: (items: BookOption[]) => void;
}
export function BookBatch({
  lessons,
  change,
  locked,
  busy,
  add,
}: { lessons: Lesson[]; change: (ls: Lesson[]) => void } & Props) {
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function importAll(files: File[]) {
    setError("");
    setNotice("");
    busy(true);
    try {
      if (files.length > 24) throw Error("Escolha até 24 apostilas por vez.");
      const data: BookOption[] = [];
      for (const [i, f] of files.entries()) {
        setNotice(
          "Convertendo " + (i + 1) + " de " + files.length + " · " + f.name,
        );
        try {
          const list = await upload(f);
          data.push(...list);
          add(list);
        } catch (e) {
          throw Error(
            f.name +
              " • " +
              (e instanceof Error ? e.message : "Falha no envio.") +
              " Nenhuma aula foi criada neste lote. As importações concluídas estão no seletor de apostilas.",
          );
        }
      }
      data.sort(
        (a, b) =>
          a.group.localeCompare(b.group, "pt-BR", { numeric: true }) ||
          a.order - b.order,
      );
      const used = new Set(lessons.map((l) => l.book));
      const fresh: Lesson[] = [];
      for (const b of data) {
        if (used.has(b.id)) continue;
        used.add(b.id);
        fresh.push({
          ...emptyLesson(crypto.randomUUID(), b.group),
          book: b.id,
          title: b.title,
        });
      }
      if (fresh.length + lessons.length > 240)
        throw Error("O curso pode ter até 240 aulas.");
      if (fresh.length) change([...lessons, ...fresh]);
      setNotice(
        !fresh.length
          ? "Essas apostilas já estão nas aulas."
          : (fresh.length === 1
              ? "1 aula adicionada."
              : fresh.length + " aulas adicionadas.") +
              " Confira os módulos e salve o rascunho.",
      );
    } catch (e) {
      setNotice("");
      setError(e instanceof Error ? e.message : "Tente novamente.");
    } finally {
      busy(false);
    }
  }
  return (
    <section className="bk-admin">
      <strong>
        <Library />
        Apostilas protegidas
      </strong>
      <p>
        Crie uma aula por apostila. O portal organiza os módulos e a sequência
        usando os dados do HTML exportado pelo Modelo EPREST.
      </p>
      <div className="row">
        <button
          className="btn"
          disabled={locked}
          onClick={() => input.current?.click()}
        >
          <Upload />
          Importar apostilas
        </button>
      </div>
      <input
        type="file"
        aria-label="Importar apostilas HTML"
        hidden
        ref={input}
        accept=".html,.htm"
        multiple
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          if (files.length) void importAll(files);
        }}
      />
      <small>
        Até 24 arquivos de 4 MB cada. Revise o conteúdo antes de publicar.
      </small>
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
    </section>
  );
}
export function BookField({
  lesson,
  options,
  change,
  busy,
  add,
  locked,
}: {
  lesson: Lesson;
  options: BookOption[];
  change: (p: Partial<Lesson>) => void;
} & Props) {
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const selected = options.find((b) => b.id === lesson.book);
  function choose(b?: BookOption) {
    setPreview(false);
    setMessage("");
    setError("");
    change({
      book: b?.id,
      ...(b && !lesson.title.trim() ? { title: b.title } : {}),
    });
  }
  async function send(file: File) {
    busy(true);
    setError("");
    setMessage("Convertendo a apostila…");
    try {
      const [b] = await upload(file);
      add([b]);
      choose(b);
      setMessage(
        "Apostila vinculada. Salve o rascunho para manter a alteração.",
      );
    } catch (e) {
      setMessage("");
      setError(e instanceof Error ? e.message : "Tente novamente.");
    } finally {
      busy(false);
    }
  }
  return (
    <div className="bk-admin">
      <strong>
        <BookOpen />
        Apostila da aula
      </strong>
      <select
        disabled={locked}
        value={lesson.book || ""}
        aria-label="Escolher apostila"
        onChange={(e) => choose(options.find((b) => b.id === e.target.value))}
      >
        <option value="">Sem apostila</option>
        {options.map((b) => (
          <option key={b.id} value={b.id}>
            {b.title} · {b.count} pág. · {b.id.slice(0, 6)}
          </option>
        ))}
      </select>
      <div className="row">
        <input
          ref={input}
          hidden
          type="file"
          accept=".html,.htm"
          aria-label="HTML da aula"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void send(file);
          }}
        />
        <button
          className="link row"
          disabled={locked}
          onClick={() => input.current?.click()}
        >
          <Upload size={17} />
          {selected ? "Substituir HTML" : "Importar HTML"}
        </button>
        {selected && (
          <>
            <button
              className="link row"
              disabled={locked}
              onClick={() => setPreview(!preview)}
            >
              <Eye size={17} />
              {preview ? "Fechar prévia" : "Prévia da apostila"}
            </button>
            <button
              className="link row danger"
              disabled={locked}
              onClick={() => choose()}
            >
              <X size={17} />
              Desvincular
            </button>
          </>
        )}
      </div>
      <small>
        {lesson.pdf && lesson.book
          ? "Atenção. O PDF anexado separadamente pode ser baixado pelo aluno."
          : "HTML do Modelo EPREST de até 4 MB. O leitor exibe páginas com a marca da matrícula."}
      </small>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {preview && lesson.book && (
        <BookReader key={lesson.book} target={{ preview: lesson.book }} />
      )}
    </div>
  );
}
