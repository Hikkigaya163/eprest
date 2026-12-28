"use client";
import { useState, useRef } from "react";
import {
  BookOpen,
  FolderOpen,
  HardDrive,
  ExternalLink,
  Upload,
  X,
  ChevronLeft,
} from "lucide-react";
import { type BookOption } from "@/lib/books/format";
import { type Lesson } from "@/lib/model";
import { Studio } from "./studio";
import { OpenBook } from "./open-book";
import { upload, uploadBooks } from "./book-upload";
import { api, Modal } from "./ui";
import {
  type DriveData,
  type Collection,
  countBooks,
  addToModules,
  appendLessons,
  caption,
} from "@/lib/books/drive";
import { FolderChoice, FolderArt } from "./drive-kit";

interface Props {
  locked: boolean;
  busy: (start: boolean) => void;
  add: (items: BookOption[]) => void;
}
export function BookBatch({
  course,
  lessons,
  change,
  locked,
  busy,
  add,
}: {
  course: string;
  lessons: Lesson[];
  change: (ls: Lesson[]) => void;
} & Props) {
  const [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [picker, setPicker] = useState(false),
    [linkExisting, setLink] = useState(false),
    [folders, setFolders] = useState<Collection[]>([]),
    [selected, setSelected] = useState<Collection>(),
    [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function run(task: () => Promise<void>) {
    if (locked || loading) return;
    setError("");
    setNotice("");
    busy(true);
    setLoading(true);
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tente novamente.");
    } finally {
      busy(false);
      setLoading(false);
    }
  }
  function apply(modules: Collection["modules"], folder?: Collection) {
    const next = appendLessons(
      lessons,
      modules,
      undefined,
      folder,
      linkExisting,
    );
    const linked = lessons.filter((l, i) => !l.origin && next[i].origin).length;
    const n = next.length - lessons.length,
      skipped = modules.reduce((s, m) => s + m.items.length, 0) - n;
    if (n > 0 || linked) change(next);
    setNotice(
      linked
        ? "Vínculos criados em " +
            linked +
            " aula(s). Novas aulas adicionadas · " +
            n +
            ". Salve o curso para continuar."
        : !n
          ? "As aulas já presentes foram mantidas. Para atualizar uma edição vinculada, use o Drive."
          : (n === 1 ? "1 aula adicionada." : n + " aulas adicionadas.") +
            (skipped
              ? " As apostilas já presentes foram mantidas sem duplicação."
              : "") +
            " Confira os módulos e salve o rascunho.",
    );
    setPicker(false);
  }
  function load() {
    setLink(false);
    setSelected(undefined);
    setFolders([]);
    setPicker(true);
    void run(async () => {
      const data: DriveData = await api("drive", { op: "list" });
      setFolders(data.collections);
      add(data.books);
    });
  }
  function choose(c: Collection) {
    void run(async () => {
      const { collection }: { collection: Collection } = await api("drive", {
        op: "select",
        id: c.id,
        revision: c.revision,
      });
      apply(collection.modules, collection);
    });
  }
  return (
    <section className="bk-admin d-batch">
      <strong>
        <HardDrive />
        Drive de apostilas
      </strong>
      <p>
        Adicione a coleção inteira com seus módulos e uma aula por apostila. As
        aulas existentes serão mantidas.
      </p>
      <div className="row">
        <button type="button" className="btn" disabled={locked} onClick={load}>
          <FolderOpen />
          Selecionar coleção
        </button>
        <Studio
          course={course}
          lesson
          disabled={locked || lessons.length >= 240}
          onSave={(option) => {
            add([option]);
            apply(addToModules([], [option]));
          }}
        />
        <button
          type="button"
          className="btn line"
          disabled={locked}
          onClick={() => input.current?.click()}
        >
          <Upload />
          Importar apostilas
        </button>
        <a
          className="link"
          href="/admin/drive"
          target="_blank"
          rel="noopener noreferrer"
        >
          Abrir Drive <ExternalLink size={15} />
        </a>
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
          if (files.length)
            void run(async () =>
              apply(addToModules([], await uploadBooks(files, setNotice, add))),
            );
        }}
      />
      <small>
        Importação direta de até 24 arquivos HTML de 4 MB cada. O leitor mantém
        o acesso vinculado à sessão do aluno.
      </small>
      {notice && <p role="status">{notice}</p>}
      {error && !picker && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {picker && (
        <Modal
          title="Selecionar coleção"
          close={() => {
            if (!loading) {
              setPicker(false);
              setError("");
            }
          }}
        >
          <div className="d-form">
            {loading ? (
              <p role="status">Consultando o Drive…</p>
            ) : selected ? (
              <>
                <button className="link" onClick={load}>
                  <ChevronLeft size={16} />
                  Todas as coleções
                </button>
                <div className="d-label">
                  <FolderArt color={selected.color} />
                  <div>
                    <strong>{selected.name}</strong>
                    <small>{caption(selected)}</small>
                  </div>
                </div>
                <div className="d-scroll">
                  {selected.modules.map((m) => (
                    <section className="d-summary" key={m.id}>
                      <strong>{m.name}</strong>
                      {m.items.length ? (
                        m.items.map((i) => (
                          <p key={i.book}>
                            {i.title}
                            {lessons.some((l) => l.book === i.book) && (
                              <small> · Já no curso</small>
                            )}
                          </p>
                        ))
                      ) : (
                        <small> Módulo vazio</small>
                      )}
                    </section>
                  ))}
                </div>
                {selected.modules.some((m) =>
                  m.items.some((i) => {
                    const found = lessons.filter((l) => l.book === i.book);
                    return found.length === 1 && !found[0].origin;
                  }),
                ) && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={linkExisting}
                      onChange={(e) => setLink(e.target.checked)}
                    />
                    Vincular também as aulas avulsas com as mesmas apostilas,
                    sem duplicá-las
                  </label>
                )}
                <small>
                  Somente módulos com apostilas geram aulas. Você poderá aplicar
                  mudanças pelo Drive quando quiser.
                </small>
                <button
                  className="btn"
                  disabled={!countBooks(selected)}
                  onClick={() => choose(selected)}
                >
                  Adicionar coleção
                </button>
              </>
            ) : (
              <>
                <FolderChoice options={folders} select={setSelected} />
                <div className="spread">
                  <a
                    href="/admin/drive"
                    className="link"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Abrir Drive <ExternalLink size={14} />
                  </a>
                  <button type="button" className="link" onClick={load}>
                    Atualizar lista
                  </button>
                </div>
              </>
            )}
            {error && (
              <p role="alert" className="notice error">
                {error}
              </p>
            )}
          </div>
        </Modal>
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
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const selected = options.find((b) => b.id === lesson.book);
  function choose(b?: BookOption) {
    setMessage("");
    setError("");
    change({
      book: b?.id,
      origin:
        b?.id === lesson.book
          ? lesson.origin
          : lesson.origin
            ? { ...lesson.origin, local: true }
            : undefined,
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
        <Studio
          book={selected}
          lesson
          linked={!!lesson.origin && !lesson.origin.local}
          group={lesson.module}
          disabled={locked}
          label={selected ? "Editar nesta aula" : "Criar para esta aula"}
          onSave={(b) => {
            add([b]);
            choose(b);
            setMessage("Edição selecionada. Salve o curso para confirmar.");
          }}
        />
        {selected && (
          <>
            <OpenBook target={{ preview: selected.id }} />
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
        {lesson.origin && !lesson.origin.local && !lesson.origin.retired && (
          <>
            Vinculada ao Drive. Para atualizar a coleção, edite a apostila no
            Drive.{" "}
          </>
        )}
        {lesson.pdf && lesson.book
          ? "Atenção. O PDF anexado separadamente pode ser baixado pelo aluno."
          : "HTML do Modelo EPREST de até 4 MB. A leitura abre em uma nova aba com acesso vinculado à sessão."}
      </small>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
