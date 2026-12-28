"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookPlus,
  PenLine,
  PanelLeft,
  Undo2,
  Redo2,
  Eye,
  Save,
  Check,
  Plus,
  Copy,
  ArrowUp,
  ArrowDown,
  Trash2,
  BookOpen,
  Files,
  ChevronRight,
  X,
  Image as Frame,
} from "lucide-react";
import {
  assemble,
  validate,
  blankBook,
  newPart,
  type Manuscript,
  type Part,
} from "@/lib/books/editor";
import type { Book, BookOption } from "@/lib/books/format";
import type { Collection } from "@/lib/books/drive";
import { ProtectedView } from "./reader";
import { ArticleReader, Logo } from "./article-reader";
import { Tools } from "./drive-kit";
import { Modal } from "./ui";
import { Blocks, Line, Picture } from "./studio-blocks";
type Config = {
  book?: BookOption;
  folder?: Collection;
  group?: string;
  course?: string;
  lesson?: boolean;
  linked?: boolean;
  onSave: (option: BookOption, folder?: Collection) => void;
};
type Reference = { id: string; revision: number };
type Draft = Reference & { title: string; updated: string };
type State = { m: Manuscript; at: number };
const two = (n: number) => String(n).padStart(2, "0");
async function post(action: string, params: object = {}) {
  const r = await fetch("/estudio", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-eprest": "1" },
    cache: "no-store",
    body: JSON.stringify({ action, ...params }),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Não foi possível concluir.");
  return result;
}
function Preview({ book, close }: { book: Book; close: () => void }) {
  const [el, mount] = useState<HTMLDivElement | null>(null);
  return (
    <div className="s-preview" ref={mount}>
      {el && (
        <ProtectedView>
          <ArticleReader
            local={book}
            scroller={el}
            grant=""
            close={close}
            onDenied={close}
            info={{
              title: book.title || "Sem título",
              order: book.order,
              group: book.group,
              course: book.presentation?.course || "",
              count: book.pages.length,
              mark: "",
              chapters: book.chapters,
              presentation: book.presentation,
              last: 1,
              cover: book.pages[0].cover,
              preview: true,
            }}
          />
        </ProtectedView>
      )}
    </div>
  );
}
function Cover({
  m,
  patch,
  start,
}: {
  m: Manuscript;
  patch: (a: Partial<Manuscript>) => void;
  start: () => void;
}) {
  const accent = m.accent && m.title.endsWith(m.accent) ? m.accent : "";
  return (
    <>
      <div className="s-between">
        <h2>Capa e identificação</h2>
        <small>Modelo EPREST</small>
      </div>
      <div className="s-cover">
        {m.cover && (
          <img alt="" src={"data:image/webp;base64," + m.cover.data} />
        )}
        <Logo />
        <div className="s-cover-text">
          <b>{m.sequence || "Apostila " + two(m.order)}</b>
          <h3>
            {m.title
              ? m.title.slice(0, m.title.length - accent.length)
              : "Título da "}
            <em>{m.title ? accent : "apostila"}</em>
          </h3>
          {m.subtitle && <p>{m.subtitle}</p>}
          <small>
            <BookOpen size={15} />
            {m.parts.length} {m.parts.length === 1 ? "capítulo" : "capítulos"}
            {m.duration && "  ·  " + m.duration}
          </small>
        </div>
      </div>
      <section className="s-box">
        <Picture
          label="Escolher imagem de capa"
          photo={m.cover}
          onChange={(cover) => patch({ cover })}
        />
        <div className="s-pair">
          <Line
            label="Título da apostila"
            value={m.title}
            limit={150}
            placeholder="Ex. CIPA na prática"
            onChange={(title) => patch({ title })}
          />
          <Line
            label="Trecho final em amarelo"
            value={m.accent}
            limit={150}
            placeholder="Ex. na prática"
            onChange={(accent) => patch({ accent })}
          />
        </div>
        <Line
          label="Subtítulo"
          value={m.subtitle}
          limit={420}
          rows={2}
          placeholder="O que o aluno vai aprender?"
          onChange={(subtitle) => patch({ subtitle })}
        />
        <div className="s-pair">
          <Line
            label="Curso na capa"
            value={m.course}
            limit={100}
            placeholder="Ex. NR-05"
            onChange={(course) => patch({ course })}
          />
          <Line
            label="Módulo da apostila"
            value={m.group}
            limit={120}
            onChange={(group) => patch({ group })}
          />
        </div>
        <div className="s-trio">
          <label className="s-field">
            <span>Número</span>
            <input
              type="number"
              min={0}
              max={99999}
              value={m.order}
              onChange={(e) =>
                patch({
                  order: Math.max(
                    0,
                    Math.min(99999, Math.floor(Number(e.target.value))),
                  ),
                })
              }
            />
          </label>
          <Line
            label="Sequência na capa"
            value={m.sequence}
            limit={46}
            placeholder={"Apostila " + two(m.order) + " de 03"}
            onChange={(sequence) => patch({ sequence })}
          />
          <Line
            label="Tempo de leitura"
            value={m.duration}
            limit={55}
            placeholder="15 min de leitura"
            onChange={(duration) => patch({ duration })}
          />
        </div>
      </section>
      <div className="s-between">
        <small>O sumário é gerado a partir dos capítulos.</small>
        <button className="btn" onClick={start}>
          Editar capítulos <ChevronRight />
        </button>
      </div>
    </>
  );
}
function Workspace({ config, exit }: { config: Config; exit: () => void }) {
  const { book, folder, course, group } = config;
  const [state, setState] = useState<State>(() => ({
    m: blankBook(
      group || folder?.modules[0]?.name,
      course?.slice(0, 100) || folder?.name.slice(0, 100),
    ),
    at: -1,
  }));
  const { m, at } = state,
    part = m.parts[at];
  const [past, undoStack] = useState<State[]>([]),
    [future, redoStack] = useState<State[]>([]);
  const [draft, setDraft] = useState<Reference>(),
    [drafts, setDrafts] = useState<Draft[]>([]);
  const [saved, setSaved] = useState(m),
    [busy, setBusy] = useState(!!book),
    [failed, setFailed] = useState(false),
    [error, setError] = useState(""),
    [message, say] = useState("");
  const [templates, setTemplates] = useState<BookOption[]>([]),
    [search, find] = useState("");
  const [panel, setPanel] = useState<
      "templates" | "drafts" | "finish" | "leave"
    >(),
    [menu, setMenu] = useState(false),
    [preview, show] = useState<Book>();
  const [mod, setMod] = useState(folder?.modules[0]?.id || "");
  const scroll = useRef<HTMLDivElement>(null),
    lock = useRef(false);
  const dirty = saved !== m;
  const reset = (data: Manuscript, ref?: Reference) => {
    setState({ m: data, at: -1 });
    setSaved(data);
    undoStack([]);
    redoStack([]);
    setDraft(ref);
    setPanel(undefined);
    setMenu(false);
    say("");
    setError("");
    setFailed(false);
    scroll.current?.scrollTo(0, 0);
  };
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let live = true;
    if (book)
      post("book", { id: book.id })
        .then((r) => {
          if (live) reset(r.data);
        })
        .catch((e) => {
          if (live) {
            setError(e.message);
            setFailed(true);
          }
        })
        .finally(() => {
          if (live) setBusy(false);
        });
    return () => {
      live = false;
      document.body.style.overflow = before;
    };
  }, [book?.id]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function patch(update: Partial<Manuscript>, index = at) {
    undoStack([...past.slice(-39), state]);
    redoStack([]);
    setState({ m: { ...m, ...update }, at: index });
    say("");
    setError("");
  }
  function go(index: number) {
    setState({ ...state, at: index });
    setMenu(false);
    scroll.current?.scrollTo(0, 0);
  }
  function edit(p: Partial<Part>) {
    patch({ parts: m.parts.map((t, k) => (k === at ? { ...t, ...p } : t)) });
  }
  function add(copy = false) {
    const parts = m.parts.slice(),
      index = copy ? at + 1 : parts.length;
    parts.splice(index, 0, copy ? structuredClone(part) : newPart());
    patch({ parts }, index);
    setMenu(false);
    scroll.current?.scrollTo(0, 0);
  }
  function move(step: number) {
    const parts = m.parts.slice();
    parts.splice(at + step, 0, ...parts.splice(at, 1));
    patch({ parts }, at + step);
  }
  function close() {
    if (busy) return;
    if (preview) show(undefined);
    else if (panel) setPanel(undefined);
    else if (menu) setMenu(false);
    else if (dirty) setPanel("leave");
    else exit();
  }
  async function run(work: () => Promise<void>) {
    if (busy || lock.current) return;
    setBusy(true);
    lock.current = true;
    setError("");
    say("");
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tente novamente.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  function save(copy = false, leave = false) {
    void run(async () => {
      const ref = await post("save", {
        data: m,
        draft: copy ? undefined : draft,
      });
      setDraft(ref);
      setSaved(m);
      say("Rascunho salvo");
      if (leave) exit();
    });
  }
  function finish() {
    const msg = validate(m);
    if (msg) {
      setError(msg);
      return;
    }
    setError("");
    setPanel("finish");
  }
  function publish() {
    void run(async () => {
      const r = await post("publish", {
        data: m,
        draft,
        dest: folder
          ? {
              id: folder.id,
              revision: folder.revision,
              module: book ? undefined : mod || undefined,
              replace: book?.id,
            }
          : undefined,
      });
      config.onSave(r.option, r.collection);
      exit();
    });
  }
  function examples() {
    setPanel("templates");
    find("");
    setMenu(false);
    void run(async () => {
      setTemplates((await post("templates")).templates);
    });
  }
  function loadTemplate(row: BookOption) {
    if (
      dirty &&
      !confirm("Usar esta cópia e descartar as alterações não salvas?")
    )
      return;
    void run(async () => {
      const r = await post("book", { id: row.id });
      reset(r.data);
      say("Cópia do acervo");
    });
  }
  function library() {
    setPanel("drafts");
    setMenu(false);
    void run(async () => {
      setDrafts((await post("list")).drafts);
    });
  }
  const changeDraft = (d: Draft) => {
    if (
      dirty &&
      !confirm("Descartar as alterações não salvas e abrir este rascunho?")
    )
      return;
    void run(async () => {
      const r = await post("open", { id: d.id });
      reset(r.data, { id: r.id, revision: r.revision });
    });
  };
  const notice = error && (
    <div role="alert" className="s-alert">
      {error}
      {draft && (
        <button className="link" onClick={() => save(true)}>
          Salvar como cópia
        </button>
      )}
    </div>
  );
  const disabled = busy || failed;
  return createPortal(
    <dialog
      aria-label="Criador de apostilas"
      className="studio"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="s-app" hidden={!!preview}>
        <div className="s-top">
          <div className="s-inline">
            <button
              className="s-mobile"
              aria-label="Mostrar capítulos"
              onClick={() => setMenu(!menu)}
            >
              <PanelLeft size={21} />
            </button>
            <span className="s-badge">
              <PenLine size={19} />
            </span>
            <div>
              <strong>Criador de apostilas</strong>
              <small role="status">
                {busy
                  ? "Aguarde…"
                  : message ||
                    (dirty
                      ? "Alterações não salvas"
                      : draft
                        ? "Rascunho salvo"
                        : book
                          ? "Edição do acervo"
                          : "Nova apostila")}
              </small>
            </div>
          </div>
          <div className="s-inline s-buttons">
            <Tools
              label="Desfazer"
              disabled={disabled || !past.length}
              onClick={() => {
                setState(past.at(-1)!);
                redoStack([state, ...future]);
                undoStack(past.slice(0, -1));
                say("");
                setError("");
              }}
            >
              <Undo2 />
            </Tools>
            <Tools
              label="Refazer"
              disabled={disabled || !future.length}
              onClick={() => {
                setState(future[0]);
                undoStack([...past, state]);
                redoStack(future.slice(1));
                say("");
                setError("");
              }}
            >
              <Redo2 />
            </Tools>
            <button
              className="btn line"
              aria-label="Prévia"
              disabled={disabled}
              onClick={() => show(assemble(m))}
            >
              <Eye />
              <span>Prévia</span>
            </button>
            <button
              className="btn line"
              aria-label="Salvar rascunho"
              disabled={disabled}
              onClick={() => save()}
            >
              <Save />
              <span>Salvar rascunho</span>
            </button>
            <button className="btn" disabled={disabled} onClick={finish}>
              <Check />
              Finalizar
            </button>
          </div>
          <Tools label="Fechar criador" disabled={busy} onClick={close}>
            <X />
          </Tools>
        </div>
        {!panel && notice}
        <div className={"s-body" + (menu ? " show-menu" : "")}>
          <div className="s-side">
            <div className="s-side-heading">
              <span>Estrutura</span>
              <button className="link" disabled={busy} onClick={library}>
                <Files size={16} />
                Rascunhos
              </button>
            </div>
            {!book && (
              <button className="s-model" disabled={busy} onClick={examples}>
                <Copy size={16} />
                Usar apostila como modelo
              </button>
            )}
            <button
              className="s-chapter"
              aria-current={at === -1}
              onClick={() => go(-1)}
            >
              <Frame size={18} />
              Capa
            </button>
            <div className="s-index">
              {m.parts.map((t, i) => (
                <button
                  key={i}
                  className="s-chapter"
                  aria-current={i === at}
                  onClick={() => go(i)}
                >
                  <b>{two(i + 1)}</b>
                  <span>{t.name || "Capítulo " + (i + 1)}</span>
                </button>
              ))}
            </div>
            <button
              className="btn line"
              disabled={disabled || m.parts.length >= 120}
              onClick={() => add()}
            >
              <Plus />
              Novo capítulo
            </button>
            <small>{m.parts.length} de 120 capítulos</small>
          </div>
          <div className="s-scroll" ref={scroll}>
            <fieldset className="s-content" disabled={disabled}>
              {at === -1 ? (
                <Cover m={m} patch={patch} start={() => go(0)} />
              ) : (
                <>
                  <div className="s-between">
                    <h2>Capítulo {two(at + 1)}</h2>
                    <div className="s-actions">
                      <Tools
                        label="Subir capítulo"
                        disabled={!at}
                        onClick={() => move(-1)}
                      >
                        <ArrowUp />
                      </Tools>
                      <Tools
                        label="Descer capítulo"
                        disabled={at === m.parts.length - 1}
                        onClick={() => move(1)}
                      >
                        <ArrowDown />
                      </Tools>
                      <Tools
                        label="Duplicar capítulo"
                        disabled={m.parts.length >= 120}
                        onClick={() => add(true)}
                      >
                        <Copy />
                      </Tools>
                      <Tools
                        label="Excluir capítulo"
                        disabled={m.parts.length === 1}
                        onClick={() => {
                          if (confirm("Excluir este capítulo e seus blocos?"))
                            patch(
                              { parts: m.parts.filter((_, i) => i !== at) },
                              Math.max(0, at - 1),
                            );
                        }}
                      >
                        <Trash2 />
                      </Tools>
                    </div>
                  </div>
                  <div className="s-box s-part">
                    <Line
                      label="Título do capítulo"
                      value={part.name}
                      limit={180}
                      onChange={(name) => edit({ name })}
                      placeholder="Nome no sumário"
                    />
                    <Line
                      label="Fonte ou página"
                      value={part.source}
                      limit={100}
                      onChange={(source) => edit({ source })}
                      placeholder="Ex. p. 12–15"
                    />
                  </div>
                  <Blocks key={at} part={part} change={edit} />
                  <div className="s-between">
                    <button className="link" onClick={() => go(at - 1)}>
                      {at === 0 ? "Voltar à capa" : "Capítulo anterior"}
                    </button>
                    {at + 1 < m.parts.length ? (
                      <button className="btn" onClick={() => go(at + 1)}>
                        Próximo capítulo <ChevronRight />
                      </button>
                    ) : (
                      <button
                        disabled={m.parts.length >= 120}
                        className="btn line"
                        onClick={() => add()}
                      >
                        <Plus />
                        Adicionar capítulo
                      </button>
                    )}
                  </div>
                </>
              )}
            </fieldset>
          </div>
        </div>
      </div>
      {preview && <Preview book={preview} close={() => show(undefined)} />}
      {panel && (
        <Modal
          title={
            panel === "templates"
              ? "Escolher modelo"
              : panel === "drafts"
                ? "Rascunhos da equipe"
                : panel === "leave"
                  ? "Salvar antes de sair?"
                  : "Finalizar apostila"
          }
          close={close}
        >
          <div className="s-confirm">
            {notice}
            {panel === "templates" ? (
              <>
                <small>
                  Comece com uma cópia editável. O material original permanece
                  no acervo.
                </small>
                <input
                  type="search"
                  aria-label="Pesquisar modelo"
                  placeholder="Título ou módulo"
                  value={search}
                  onChange={(e) => find(e.target.value)}
                />
                <div className="d-scroll">
                  {templates
                    .filter((b) =>
                      (b.group + " " + b.title)
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .map((b) => (
                      <button
                        key={b.id}
                        className="s-template"
                        disabled={busy}
                        onClick={() => loadTemplate(b)}
                      >
                        <b>{b.title}</b>
                        <small>
                          {b.group} · {b.id.slice(0, 6)}
                        </small>
                      </button>
                    ))}
                  {busy && <p>Carregando…</p>}
                </div>
              </>
            ) : panel === "drafts" ? (
              <>
                <small>
                  Abra um rascunho salvo no Drive ou no editor do curso. O
                  destino será confirmado ao finalizar.
                </small>
                {!busy && !drafts.length && <p>Nenhum rascunho salvo.</p>}
                {drafts.map((d) => (
                  <div key={d.id} className="s-between">
                    <button
                      className="s-draft"
                      disabled={busy}
                      onClick={() => changeDraft(d)}
                    >
                      <b>{d.title || "Sem título"}</b>
                      <small>
                        {new Date(d.updated).toLocaleString("pt-BR")} · rev.{" "}
                        {d.revision}
                      </small>
                    </button>
                    <Tools
                      label="Excluir rascunho"
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Excluir este rascunho da equipe?"))
                          void run(async () => {
                            await post("delete", {
                              draft: { id: d.id, revision: d.revision },
                            });
                            setDrafts(drafts.filter((x) => x.id !== d.id));
                            if (draft?.id === d.id) setDraft(undefined);
                          });
                      }}
                    >
                      <Trash2 />
                    </Tools>
                  </div>
                ))}
              </>
            ) : panel === "leave" ? (
              <>
                <p>Você tem alterações que ainda não foram salvas.</p>
                <div className="s-between">
                  <button
                    className="link danger"
                    disabled={busy}
                    onClick={exit}
                  >
                    Descartar alterações
                  </button>
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={() => save(false, true)}
                  >
                    Salvar e sair
                  </button>
                </div>
              </>
            ) : (
              <>
                <strong>{m.title}</strong>
                <small>
                  {m.parts.length}{" "}
                  {m.parts.length === 1 ? "capítulo" : "capítulos"} ·{" "}
                  {assemble(m).pages.length}{" "}
                  {assemble(m).pages.length === 1 ? "página" : "páginas"}
                </small>
                {folder ? (
                  <>
                    <p>
                      {book
                        ? "Substituir a apostila “" +
                          book.title +
                          "” na coleção "
                        : "Adicionar à coleção "}
                      <b>{folder.name}</b>. Os cursos só mudam quando você
                      escolher “Atualizar cursos”.
                    </p>
                    {!book && (
                      <label className="s-field">
                        Módulo de destino
                        <select
                          value={mod}
                          onChange={(e) => setMod(e.target.value)}
                        >
                          <option value="">Usar o módulo da capa</option>
                          {folder.modules.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </>
                ) : config.lesson ? (
                  <p>
                    Salvar no acervo e{" "}
                    {book
                      ? "substituir a apostila desta aula"
                      : "adicionar ao curso"}
                    . Salve também o curso para confirmar a alteração.
                  </p>
                ) : (
                  <p>
                    Salvar uma edição no acervo do Drive. Você poderá
                    adicioná-la às coleções.
                  </p>
                )}
                {config.linked && (
                  <small>
                    A nova edição será específica desta aula e sairá do vínculo
                    com a coleção. Para atualizar outras turmas, edite pela
                    coleção no Drive.
                  </small>
                )}
                {draft && (
                  <small>
                    O rascunho será finalizado. A edição salva poderá ser
                    editada novamente.
                  </small>
                )}
                <div className="s-between">
                  <button className="link" onClick={close} disabled={busy}>
                    Voltar
                  </button>
                  <button className="btn" disabled={busy} onClick={publish}>
                    {busy ? "Salvando…" : "Salvar edição"}
                  </button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </dialog>,
    document.body,
  );
}
export function Studio({
  compact,
  disabled,
  label,
  ...config
}: Config & { compact?: boolean; disabled?: boolean; label?: string }) {
  const [open, setOpen] = useState(false);
  const title =
    label ||
    (config.book ? "Editar conteúdo · " + config.book.title : "Criar apostila");
  return (
    <>
      {compact ? (
        <Tools label={title} disabled={disabled} onClick={() => setOpen(true)}>
          <PenLine />
        </Tools>
      ) : (
        <button
          type="button"
          className="btn line"
          disabled={disabled}
          onClick={() => setOpen(true)}
        >
          {config.book ? <PenLine /> : <BookPlus />}
          {title}
        </button>
      )}
      {open && <Workspace config={config} exit={() => setOpen(false)} />}
    </>
  );
}
