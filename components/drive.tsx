"use client";
import { useRef, useState, type ReactNode } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Ellipsis,
  FolderPlus,
  Folders,
  FolderOpen,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Upload,
  Trash2,
  X,
  FolderInput,
  FilePlus2,
  HardDrive,
} from "lucide-react";
import {
  type Collection,
  type Section,
  type Entry,
  type Color,
  colors,
  caption,
  countBooks,
  addToModules,
} from "@/lib/books/drive";
import type { BookOption } from "@/lib/books/format";
import { normalize, type View } from "@/lib/model";
import { api, Field, Modal } from "./ui";
import { Studio } from "./studio";
import { Sync } from "./sync";
import { OpenBook } from "./open-book";
import { uploadBooks } from "./book-upload";
import {
  Find,
  Tools,
  FolderArt,
  BookGlyph,
  Arrows,
  matches,
} from "./drive-kit";
const root = "/admin/drive";
const href = (c: Collection) => root + "/" + c.id;
const numbered = (n: number) => String(n + 1).padStart(2, "0");
type Panel =
  | { type: "folder"; collection?: Collection }
  | { type: "module"; module?: Section }
  | { type: "book"; module: Section; item: Entry }
  | { type: "add"; module?: Section; loose?: boolean; book?: string }
  | { type: "remove"; module: Section; item?: Entry };
function shift<T>(array: T[], n: number, by: number) {
  const [one] = array.splice(n, 1);
  array.splice(n + by, 0, one);
}
function FormEnd({
  text,
  close,
  disabled = false,
}: {
  text: string;
  close: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="d-end">
      <button type="button" className="btn line" onClick={close}>
        Cancelar
      </button>
      <button type="submit" className="btn" disabled={disabled}>
        {text}
      </button>
    </div>
  );
}
function FolderForm({
  value,
  save,
  archive,
  close,
}: {
  value?: Collection;
  save: (name: string, color: Color) => void;
  archive: () => void;
  close: () => void;
}) {
  const [name, setName] = useState(value?.name || ""),
    [color, setColor] = useState<Color>(value?.color || "blue");
  return (
    <form
      className="d-form"
      onSubmit={(e) => {
        e.preventDefault();
        save(name.trim(), color);
      }}
    >
      <Field label="Nome da coleção">
        <input
          required
          maxLength={120}
          autoFocus
          placeholder="Ex. Trabalho em altura"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <div className="d-palette">
        <FolderArt color={color} />
        <div>
          <strong>Cor da pasta</strong>
          <div className="row">
            {colors.map((tone, i) => (
              <button
                key={tone}
                type="button"
                aria-pressed={tone === color}
                aria-label={["Azul", "Verde", "Amarelo", "Violeta", "Rosa"][i]}
                className={"d-tone d-" + tone}
                onClick={() => setColor(tone)}
              >
                {tone === color && <Check size={16} />}
              </button>
            ))}
          </div>
        </div>
      </div>
      {value && (
        <div className="d-archive">
          <button type="button" className="link" onClick={archive}>
            <Archive size={17} /> Arquivar coleção
          </button>
          <small>
            Você pode restaurá-la depois. Os cursos permanecem intactos.
          </small>
        </div>
      )}
      <FormEnd
        close={close}
        disabled={!name.trim()}
        text={value ? "Salvar alterações" : "Criar coleção"}
      />
    </form>
  );
}
function AddBooks({
  books,
  collections,
  initial,
  current,
  onUpload,
  commit,
  close,
  notice,
  uploading,
}: {
  books: BookOption[];
  collections: Collection[];
  initial: Extract<Panel, { type: "add" }>;
  current?: Collection;
  onUpload: (items: BookOption[]) => void;
  commit: (
    c: Collection | undefined,
    target: string,
    items: BookOption[],
  ) => Promise<void>;
  close: () => void;
  notice: (s: string) => void;
  uploading: (state: boolean) => void;
}) {
  const [chosen, setChosen] = useState<string[]>(
      initial.book ? [initial.book] : [],
    ),
    [query, setQuery] = useState(""),
    [target, setTarget] = useState(initial.module?.id || ""),
    [folder, setFolder] = useState(current?.id || ""),
    [files, setFiles] = useState<File[]>([]),
    [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const c = collections.find((c) => c.id === folder);
  const used = new Set(c?.modules.flatMap((m) => m.items.map((i) => i.book)));
  const found = books.filter(
    (b) =>
      normalize(b.title + " " + b.group).includes(normalize(query)) &&
      !used.has(b.id),
  );
  const pick = (next: File[]) => {
    if (next.length) {
      setFiles(next);
      notice("");
    }
  };
  const loose = initial.loose && !c;
  const [progress, setProgress] = useState("");
  const selected = books.filter(
    (b) => chosen.includes(b.id) && !used.has(b.id),
  );
  const [working, setWorking] = useState(false);
  async function send() {
    if (working) return;
    setWorking(true);
    uploading(true);
    notice("");
    try {
      if (!loose && !c) throw Error("Selecione uma coleção.");
      const uploaded = await uploadBooks(files, setProgress, (items) => {
        onUpload(items);
        setFiles((old) => old.slice(1));
        if (!loose)
          setChosen((old) => [...new Set([...old, ...items.map((i) => i.id)])]);
      });
      const unique = [
        ...new Map([...selected, ...uploaded].map((i) => [i.id, i])).values(),
      ];
      if (!loose && !unique.some((b) => !used.has(b.id)))
        throw Error(
          "Essas apostilas já estão na coleção. Use a opção de mover para trocar o módulo.",
        );
      await commit(c, target, unique);
    } catch (e) {
      notice(e instanceof Error ? e.message : "Falha ao importar.");
    } finally {
      setWorking(false);
      setProgress("");
      uploading(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <fieldset disabled={working} className="d-form">
        {!current && (
          <Field label="Coleção">
            <select
              aria-label="Coleção"
              value={folder}
              required={!initial.loose}
              onChange={(e) => {
                setFolder(e.target.value);
                setTarget("");
              }}
            >
              <option value="">
                {initial.loose
                  ? "Somente no acervo de apostilas"
                  : "Escolha uma coleção"}
              </option>
              {collections
                .filter((c) => !c.archived)
                .map((f) => (
                  <option
                    value={f.id}
                    key={f.id}
                    disabled={
                      !!initial.book &&
                      f.modules.some((m) =>
                        m.items.some((i) => i.book === initial.book),
                      )
                    }
                  >
                    {f.name}
                    {initial.book &&
                    f.modules.some((m) =>
                      m.items.some((i) => i.book === initial.book),
                    )
                      ? " · já contém a apostila"
                      : ""}
                  </option>
                ))}
            </select>
          </Field>
        )}
        {c && (
          <Field label="Módulo de destino">
            <select
              aria-label="Módulo de destino"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            >
              <option value="">Organizar pelos módulos do HTML</option>
              {c.modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        {initial.book ? (
          <p className="d-selected">
            {books.find((b) => b.id === initial.book)?.title}
          </p>
        ) : (
          <>
            <input
              ref={input}
              hidden
              type="file"
              aria-label="Enviar apostilas HTML"
              multiple
              accept=".html,.htm"
              onChange={(e) => {
                pick(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className={"d-drop" + (drag ? " is-over" : "")}
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                pick(Array.from(e.dataTransfer.files));
              }}
            >
              <Upload size={21} />
              <span>
                <strong>Selecionar ou arrastar arquivos HTML</strong>
                <small>Até 24 arquivos do Modelo EPREST de 4 MB cada</small>
              </span>
            </button>
            {files.length > 0 && (
              <div className="d-files">
                {files.map((f, i) => (
                  <div key={i}>
                    <span>{f.name}</span>
                    <Tools
                      label={"Remover " + f.name}
                      onClick={() => setFiles(files.filter((_, j) => j !== i))}
                    >
                      <X />
                    </Tools>
                  </div>
                ))}
              </div>
            )}
            {!initial.loose && (
              <>
                <Find
                  value={query}
                  change={setQuery}
                  label="Buscar apostila do Drive"
                />
                <div className="d-scroll d-checks">
                  {found.map((b) => (
                    <label key={b.id}>
                      <input
                        type="checkbox"
                        checked={chosen.includes(b.id)}
                        onChange={(e) =>
                          setChosen(
                            e.target.checked
                              ? [...chosen, b.id]
                              : chosen.filter((id) => id !== b.id),
                          )
                        }
                      />
                      <span>
                        {b.title}
                        <small>
                          {b.group} · {b.count} pág. · {b.id.slice(0, 6)}
                        </small>
                      </span>
                    </label>
                  ))}
                  {!found.length && (
                    <small>
                      {query
                        ? "Nenhum resultado."
                        : "Nenhuma outra apostila disponível."}
                    </small>
                  )}
                </div>
              </>
            )}
          </>
        )}
        {progress && <small role="status">{progress}</small>}
        <FormEnd
          close={close}
          text={
            working
              ? "Aguarde…"
              : initial.loose
                ? "Importar arquivos"
                : "Adicionar" +
                  (initial.book
                    ? ""
                    : " (" + (selected.length + files.length) + ")")
          }
          disabled={
            working || (!loose && !c) || (!selected.length && !files.length)
          }
        />
      </fieldset>
    </form>
  );
}
function EmptyDrive({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="d-empty">
      {icon}
      <div>{children}</div>
    </div>
  );
}
export function Drive({ v, tab }: { v: View; tab?: string }) {
  const [collections, setCollections] = useState(v.collections || []),
    [books, setBooks] = useState(v.books || []);
  const [panel, setPanel] = useState<Panel>(),
    [query, setQuery] = useState(""),
    [rows, setRows] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [feedback, setFeedback] = useState("");
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const busy = useRef(false);
  const uploadInProgress = useRef(false);
  const active = collections.filter((c) => !c.archived),
    archived = tab === "arquivadas",
    library = tab === "apostilas",
    current = collections.find((f) => f.id === v.path[2]);
  const visible = collections
    .filter((c) => c.archived === archived && matches(c, query))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }));
  const bookMap = new Map(books.map((b) => [b.id, b]));
  const memberships = new Map<string, Collection[]>();
  for (const f of active)
    for (const section of f.modules)
      for (const i of section.items) {
        const list = memberships.get(i.book) ?? [];
        list.push(f);
        memberships.set(i.book, list);
      }
  const parents = (b: BookOption) => memberships.get(b.id) || [];
  const bookList = (library ? books : [])
    .filter((b) =>
      normalize(
        [b.title, b.group, ...parents(b).map((c) => c.name)].join(" "),
      ).includes(normalize(query)),
    )
    .sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
  function open(p?: Panel) {
    if (busy.current || uploadInProgress.current) return;
    setPanel(p);
    setError("");
    setFeedback("");
  }
  const close = () => open();
  async function run(
    body: Record<string, unknown>,
    msg: string,
    after?: (c: Collection) => void,
  ) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    setFeedback("");
    try {
      const { collection: c }: { collection: Collection } = await api(
        "drive",
        body,
      );
      setCollections((old) => [c, ...old.filter((x) => x.id !== c.id)]);
      setPanel(undefined);
      setFeedback(msg);
      after?.(c);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao salvar a coleção.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  function save(
    c: Collection,
    modules: Section[],
    msg: string,
    name = c.name,
    color = c.color,
  ) {
    return run(
      { op: "save", id: c.id, revision: c.revision, name, color, modules },
      msg,
    );
  }
  function archive(c: Collection) {
    void run(
      { op: "archive", id: c.id, revision: c.revision, archived: !c.archived },
      c.archived ? "Coleção restaurada." : "Coleção arquivada.",
      () => {
        if (current)
          location.assign(root + (c.archived ? "" : "?aba=arquivadas"));
      },
    );
  }
  function edit(update: (mods: Section[]) => void, msg: string) {
    if (!current) return;
    const data = structuredClone(current.modules);
    update(data);
    void save(current, data, msg);
  }
  function addBooks(items: BookOption[]) {
    setBooks((old) => [
      ...new Map([...items, ...old].map((b) => [b.id, b])).values(),
    ]);
  }
  function edition(option: BookOption, folder?: Collection) {
    addBooks([option]);
    setError("");
    if (folder)
      setCollections((old) => [
        folder,
        ...old.filter((c) => c.id !== folder.id),
      ]);
    setFeedback(
      folder
        ? "Edição salva na coleção. Use “Atualizar cursos” para revisar os vínculos."
        : "Edição salva no acervo em Apostilas.",
    );
  }
  const modal = panel && (
    <Modal
      title={
        panel.type === "folder"
          ? panel.collection
            ? "Editar coleção"
            : "Nova coleção"
          : panel.type === "module"
            ? panel.module
              ? "Renomear módulo"
              : "Novo módulo"
            : panel.type === "add"
              ? panel.loose
                ? "Importar apostilas"
                : panel.book
                  ? "Adicionar à coleção"
                  : "Adicionar apostilas"
              : panel.type === "book"
                ? "Editar apostila"
                : panel.item
                  ? "Remover apostila?"
                  : "Excluir módulo?"
      }
      close={close}
    >
      <fieldset disabled={pending} className="d-form">
        {panel.type === "folder" && (
          <FolderForm
            value={panel.collection}
            close={close}
            archive={() => archive(panel.collection!)}
            save={(name, color) =>
              panel.collection
                ? void save(
                    panel.collection,
                    panel.collection.modules,
                    "Coleção atualizada.",
                    name,
                    color,
                  )
                : void run({ op: "create", name, color }, "", (c) =>
                    location.assign(href(c)),
                  )
            }
          />
        )}
        {panel.type === "module" && (
          <form
            className="d-form"
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name"),
              ).trim();
              if (!name) return setError("Digite um nome para o módulo.");
              edit(
                (mods) => {
                  if (panel.module)
                    mods.find((m) => m.id === panel.module!.id)!.name = name;
                  else mods.push({ id: crypto.randomUUID(), name, items: [] });
                },
                panel.module ? "Módulo atualizado." : "Módulo criado.",
              );
            }}
          >
            <Field label="Nome do módulo">
              <input
                autoFocus
                name="name"
                required
                maxLength={120}
                defaultValue={panel.module?.name}
                placeholder="Ex. Fundamentos de segurança"
              />
            </Field>
            <FormEnd
              close={close}
              text={panel.module ? "Salvar alterações" : "Criar módulo"}
            />
          </form>
        )}
        {panel.type === "add" && (
          <AddBooks
            books={books}
            collections={collections}
            initial={panel}
            current={current}
            onUpload={addBooks}
            close={close}
            notice={setError}
            uploading={(state) => (uploadInProgress.current = state)}
            commit={async (c, target, items) => {
              if (panel.loose && !c) {
                setPanel(undefined);
                setError("");
                setFeedback(
                  "Importação concluída. As apostilas já estão disponíveis no Drive.",
                );
                return;
              }
              const mods = addToModules(c!.modules, items, target);
              const n = mods.flatMap((m) => m.items).length - countBooks(c!);
              if (!n) throw Error("A apostila já está na coleção.");
              setCollapsed((old) => old.filter((id) => id !== target));
              await save(
                c!,
                mods,
                (n === 1
                  ? "1 apostila adicionada"
                  : "Apostilas adicionadas (" + n + ")") +
                  " em " +
                  c!.name +
                  ".",
              );
            }}
          />
        )}
        {panel.type === "book" && current && (
          <form
            className="d-form"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget),
                id = String(data.get("module")),
                book = String(data.get("edition")),
                title = String(data.get("title")).trim();
              if (!title) return setError("Informe o título da aula.");
              edit((mods) => {
                const source = mods.find((m) => m.id === panel.module.id)!,
                  idx = source.items.findIndex(
                    (i) => i.book === panel.item.book,
                  );
                if (id === source.id)
                  source.items[idx] = { ...panel.item, book, title };
                else {
                  source.items.splice(idx, 1);
                  mods
                    .find((m) => m.id === id)!
                    .items.push({ ...panel.item, book, title });
                }
              }, "Apostila atualizada.");
            }}
          >
            <Field label="Título da aula">
              <input
                name="title"
                required
                maxLength={150}
                defaultValue={panel.item.title}
              />
            </Field>
            <Field label="Mover para o módulo">
              <select name="module" defaultValue={panel.module.id}>
                {current.modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Edição no acervo">
              <select name="edition" defaultValue={panel.item.book}>
                {books
                  .filter(
                    (b) =>
                      b.id === panel.item.book ||
                      !current.modules.some((m) =>
                        m.items.some((i) => i.book === b.id),
                      ),
                  )
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} · {b.id.slice(0, 6)}
                    </option>
                  ))}
              </select>
            </Field>
            <small>
              Para substituir uma apostila importada sem criar outra aula,
              selecione a nova edição. O título acima vale para esta coleção.
            </small>
            <FormEnd close={close} text="Salvar alterações" />
          </form>
        )}
        {panel.type === "remove" && (
          <div className="d-form">
            <p>
              Remover <strong>{panel.item?.title || panel.module.name}</strong>{" "}
              da coleção?{" "}
              {panel.item
                ? "A apostila continuará disponível no Drive."
                : "As apostilas deste módulo continuarão disponíveis no Drive."}{" "}
              Os cursos existentes serão preservados.
            </p>
            <div className="d-end">
              <button className="btn line" onClick={close}>
                Cancelar
              </button>
              <button
                className="btn"
                onClick={() =>
                  edit((mods) => {
                    const k = mods.findIndex((m) => m.id === panel.module.id);
                    if (panel.item)
                      mods[k].items = mods[k].items.filter(
                        (i) => i.book !== panel.item!.book,
                      );
                    else mods.splice(k, 1);
                  }, "Item removido da coleção.")
                }
              >
                Confirmar remoção
              </button>
            </div>
          </div>
        )}
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
      </fieldset>
    </Modal>
  );
  const status =
    !panel &&
    (error ? (
      <p role="alert" className="notice error">
        {error}
      </p>
    ) : feedback ? (
      <div role="status" className="d-status">
        <Check size={16} />
        {feedback}
        <Tools label="Dispensar" onClick={() => setFeedback("")}>
          <X />
        </Tools>
      </div>
    ) : null);
  if (v.path[2] && !current)
    return (
      <EmptyDrive icon={<FolderOpen />}>
        Coleção não encontrada.{" "}
        <a className="link" href={root}>
          Voltar ao Drive
        </a>
      </EmptyDrive>
    );
  if (current)
    return (
      <section className="drive">
        <a
          href={root + (current.archived ? "?aba=arquivadas" : "")}
          className="d-path"
        >
          <HardDrive size={17} />
          Drive <ChevronRight size={15} />
          {current.archived ? "Arquivadas" : "Coleções"}
        </a>
        <div className="d-heading">
          <div className="d-label">
            <FolderArt color={current.color} />
            <div>
              <h2>{current.name}</h2>
              <small>{caption(current)}</small>
            </div>
          </div>
          {current.archived ? (
            <button
              className="btn"
              disabled={pending}
              onClick={() => archive(current)}
            >
              <ArchiveRestore /> Restaurar coleção
            </button>
          ) : (
            <div className="d-actions">
              <Tools
                label="Editar coleção"
                disabled={pending}
                onClick={() => open({ type: "folder", collection: current })}
              >
                <Pencil />
              </Tools>
              <Sync folder={current} disabled={pending} />
              {countBooks(current) > 0 && (
                <a
                  className="btn line"
                  href={"/admin/cursos/novo?colecao=" + current.id}
                >
                  <FilePlus2 />
                  Criar curso
                </a>
              )}
              <button className="btn" onClick={() => open({ type: "module" })}>
                <Plus />
                Novo módulo
              </button>
            </div>
          )}
        </div>
        {status}
        <fieldset className="d-sections" disabled={pending}>
          {!current.archived && (
            <div className="d-bar">
              <span>
                {pending
                  ? "Salvando…"
                  : "O Drive salva as alterações. Use “Atualizar cursos” para aplicá-las."}
              </span>
              <div className="d-actions d-compose">
                <Studio folder={current} onSave={edition} disabled={pending} />
                <button className="link" onClick={() => open({ type: "add" })}>
                  <Plus size={16} />
                  Adicionar apostilas
                </button>
              </div>
            </div>
          )}
          {!current.modules.length && (
            <EmptyDrive icon={<Folders />}>
              <strong>Esta coleção está vazia</strong>
              <p>
                Crie um módulo ou importe as apostilas para usar os módulos
                indicados no HTML.
              </p>
            </EmptyDrive>
          )}
          {current.modules.map((m, k) => {
            const hidden = collapsed.includes(m.id);
            return (
              <section className="d-section" key={m.id}>
                <div className="d-mhead">
                  <button
                    className="d-fold"
                    aria-expanded={!hidden}
                    onClick={() =>
                      setCollapsed(
                        hidden
                          ? collapsed.filter((id) => id !== m.id)
                          : [...collapsed, m.id],
                      )
                    }
                  >
                    <ChevronDown size={18} />
                    <span className="d-index">{numbered(k)}</span>
                    <strong>{m.name}</strong>
                    <span className="d-counter">{m.items.length}</span>
                  </button>
                  {!current.archived && (
                    <div className="d-actions">
                      <button
                        className="link"
                        onClick={() => open({ type: "add", module: m })}
                      >
                        <Plus size={16} />
                        Apostilas
                      </button>
                      <Arrows
                        name={m.name}
                        at={k}
                        length={current.modules.length}
                        move={(by) =>
                          edit(
                            (mods) => shift(mods, k, by),
                            "Ordem dos módulos salva.",
                          )
                        }
                      />
                      <Tools
                        label={"Renomear " + m.name}
                        onClick={() => open({ type: "module", module: m })}
                      >
                        <Pencil />
                      </Tools>
                      <Tools
                        label={"Excluir módulo " + m.name}
                        onClick={() => open({ type: "remove", module: m })}
                      >
                        <Trash2 />
                      </Tools>
                    </div>
                  )}
                </div>
                {!hidden && (
                  <div>
                    {!m.items.length && (
                      <div className="d-nothing">
                        Nenhuma apostila neste módulo.
                      </div>
                    )}
                    {m.items.map((item, j) => (
                      <div key={item.book} className="d-entry">
                        <span className="d-order">{numbered(j)}</span>
                        <BookGlyph />
                        <div className="d-text">
                          <strong>{item.title}</strong>
                          <small>{bookMap.get(item.book)?.count} páginas</small>
                        </div>
                        <div className="d-actions">
                          <OpenBook target={{ preview: item.book }} compact />
                          {!current.archived && (
                            <Studio
                              compact
                              folder={current}
                              book={bookMap.get(item.book)}
                              onSave={edition}
                              label={"Editar conteúdo · " + item.title}
                              disabled={pending}
                            />
                          )}
                          {!current.archived && (
                            <>
                              <Arrows
                                name={item.title}
                                at={j}
                                length={m.items.length}
                                move={(by) =>
                                  edit(
                                    (mods) => shift(mods[k].items, j, by),
                                    "Ordem das apostilas salva.",
                                  )
                                }
                              />
                              <Tools
                                label={"Editar ou mover " + item.title}
                                onClick={() =>
                                  open({ type: "book", module: m, item })
                                }
                              >
                                <Pencil />
                              </Tools>
                              <Tools
                                label={"Remover " + item.title}
                                onClick={() =>
                                  open({ type: "remove", module: m, item })
                                }
                              >
                                <X />
                              </Tools>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </fieldset>
        {modal}
      </section>
    );
  return (
    <section className="drive">
      <div className="d-heading">
        <div>
          <h2>Drive de apostilas</h2>
          <p>Organize as coleções e reutilize os módulos nos cursos.</p>
        </div>
        <div className="d-actions">
          <Studio onSave={edition} disabled={pending} />
          <button
            className="btn line"
            onClick={() => open({ type: "add", loose: true })}
          >
            <Upload />
            Importar apostilas
          </button>
          <button className="btn" onClick={() => open({ type: "folder" })}>
            <FolderPlus />
            Nova coleção
          </button>
        </div>
      </div>
      <div className="d-toolbar">
        <nav className="d-tabs" aria-label="Seções do Drive">
          <a
            href={root}
            aria-current={!archived && !library ? "page" : undefined}
          >
            <Folders />
            Coleções <span>{active.length}</span>
          </a>
          <a
            href={root + "?aba=apostilas"}
            aria-current={library ? "page" : undefined}
          >
            <BookOpen />
            Apostilas <span>{books.length}</span>
          </a>
          <a
            href={root + "?aba=arquivadas"}
            aria-current={archived ? "page" : undefined}
          >
            <Archive />
            Arquivadas
          </a>
        </nav>
        <Find
          value={query}
          change={setQuery}
          label={library ? "Buscar apostila" : "Buscar no Drive"}
        />
        {!library && (
          <div className="d-switch">
            {[<LayoutGrid key="grid" />, <List key="list" />].map((icon, i) => (
              <button
                key={i}
                aria-label={i ? "Exibir em lista" : "Exibir em grade"}
                aria-pressed={rows === !!i}
                onClick={() => setRows(!!i)}
              >
                {icon}
              </button>
            ))}
          </div>
        )}
      </div>
      {status}
      {library ? (
        <div className="d-library">
          {bookList.map((b) => {
            const folders = parents(b);
            return (
              <div key={b.id} className="d-entry">
                <BookGlyph />
                <div className="d-text">
                  <strong>{b.title}</strong>
                  <small>
                    {b.count} pág. · Edição {b.id.slice(0, 6)}
                  </small>
                </div>
                <div className="d-parents">
                  {folders.length ? (
                    folders.map((c) => (
                      <a key={c.id} href={href(c)}>
                        <FolderArt color={c.color} />
                        {c.name}
                      </a>
                    ))
                  ) : (
                    <small>Sem coleção ativa</small>
                  )}
                </div>
                <div className="d-actions">
                  <OpenBook compact target={{ preview: b.id }} />
                  <Studio
                    compact
                    book={b}
                    onSave={edition}
                    label={"Criar edição · " + b.title}
                    disabled={pending}
                  />
                  <Tools
                    label={"Adicionar à coleção · " + b.title}
                    onClick={() => open({ type: "add", book: b.id })}
                  >
                    <FolderInput />
                  </Tools>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={rows ? "d-grid d-list" : "d-grid"}>
          {visible.map((c) => (
            <article className={"d-card d-" + c.color} key={c.id}>
              <a href={href(c)}>
                <FolderArt color={c.color} />
                <div>
                  <h3>{c.name}</h3>
                  <small>{caption(c)}</small>
                </div>
                <ArrowUpRight className="d-open" size={18} />
              </a>
              <Tools
                label={(archived ? "Restaurar " : "Editar ") + c.name}
                onClick={() =>
                  archived
                    ? archive(c)
                    : open({ type: "folder", collection: c })
                }
              >
                {archived ? <ArchiveRestore /> : <Ellipsis />}
              </Tools>
            </article>
          ))}
        </div>
      )}
      {!(library ? bookList : visible).length && (
        <EmptyDrive icon={<FolderOpen />}>
          {query
            ? "Nenhum resultado para essa busca."
            : archived
              ? "Nenhuma coleção arquivada."
              : library
                ? "Importe a primeira apostila."
                : "Crie sua primeira coleção para organizar as apostilas."}
        </EmptyDrive>
      )}
      {modal}
    </section>
  );
}
