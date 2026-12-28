"use client";
import { useRef, useState, type ReactNode } from "react";
import {
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Plus,
  ImagePlus,
  TextQuote,
  Table2,
  List,
  TriangleAlert,
  Info,
  Type,
  Heading,
  AlignLeft,
  CaseSensitive,
  Bold,
  Link2,
  X,
  Columns,
  Rows,
} from "lucide-react";
import { Tools } from "./drive-kit";
import type { Block, Photo } from "@/lib/books/format";
import type { Part } from "@/lib/books/editor";

type Kind = Block["kind"];
const names: Record<Kind, string> = {
  text: "Parágrafo",
  lead: "Introdução",
  heading: "Subtítulo",
  item: "Lista",
  photo: "Imagem",
  table: "Tabela",
  note: "Nota",
  warning: "Alerta",
  quote: "Citação",
  small: "Créditos",
};
const icons = {
  text: AlignLeft,
  lead: Type,
  heading: Heading,
  item: List,
  photo: ImagePlus,
  table: Table2,
  note: Info,
  warning: TriangleAlert,
  quote: TextQuote,
  small: CaseSensitive,
};
export const types = Object.keys(names) as Kind[];
function fresh(kind: Kind): Block {
  switch (kind) {
    case "table":
      return {
        kind,
        rows: [
          ["", ""],
          ["", ""],
        ],
      };
    case "photo":
      return { kind, photo: { data: "", width: 0, height: 0 }, text: "" };
    case "warning":
    case "note":
      return {
        kind,
        title: kind === "warning" ? "Atenção" : "Saiba mais",
        text: "",
      };
    default:
      return { kind, text: "" };
  }
}
export function Line({
  label,
  value,
  onChange,
  limit,
  placeholder,
  rows = 0,
  children,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  limit: number;
  placeholder?: string;
  rows?: number;
  children?: ReactNode;
}) {
  const props = {
    "aria-label": label,
    value,
    maxLength: limit,
    placeholder,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };
  return (
    <label className="s-field">
      <span>{label}</span>
      {rows ? <textarea rows={rows} {...props} /> : <input {...props} />}
      {children}
    </label>
  );
}
export function Picture({
  photo,
  onChange,
  label,
}: {
  photo?: Photo;
  onChange: (photo?: Photo) => void;
  label: string;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  async function send(item: File) {
    setBusy(true);
    fail("");
    try {
      if (
        !["image/png", "image/jpeg", "image/webp"].includes(item.type) ||
        item.size > 12 * 1024 * 1024
      )
        throw Error();
      const image = await createImageBitmap(item);
      const scale = Math.min(1, 1500 / image.width, 1200 / image.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas
        .getContext("2d")!
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      const uri = canvas.toDataURL("image/webp", 0.88);
      if (!uri.startsWith("data:image/webp;") || uri.length > 4000000)
        throw Error();
      onChange({
        data: uri.split(",")[1],
        width: canvas.width,
        height: canvas.height,
      });
    } catch {
      fail("Escolha uma imagem PNG, JPEG ou WebP de até 12 MB.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="s-image">
      {photo?.data && (
        <img src={"data:image/webp;base64," + photo.data} alt={label} />
      )}
      <input
        hidden
        aria-label={label}
        type="file"
        ref={file}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void send(f);
        }}
      />
      <button
        type="button"
        className="link"
        disabled={busy}
        onClick={() => file.current?.click()}
      >
        <ImagePlus size={17} />
        {busy ? "Preparando…" : photo?.data ? "Trocar imagem" : label}
      </button>
      {photo?.data && (
        <Tools label="Remover imagem" onClick={() => onChange()}>
          <X />
        </Tools>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function Grid({
  rows,
  change,
}: {
  rows: string[][];
  change: (r: string[][]) => void;
}) {
  const width = rows[0].length;
  return (
    <>
      <small>
        A primeira linha é o cabeçalho. Você pode colar um intervalo de
        planilha.
      </small>
      <div className="s-cells">
        <table>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, j) => (
                  <td key={j}>
                    <textarea
                      aria-label={"Linha " + (i + 1) + ", coluna " + (j + 1)}
                      rows={i === 0 ? 1 : 2}
                      maxLength={2000}
                      value={cell}
                      placeholder={i === 0 ? "Título " + (j + 1) : ""}
                      onPaste={(e) => {
                        const text = e.clipboardData.getData("text/plain");
                        if (!text.includes("\t")) return;
                        e.preventDefault();
                        const input = text
                          .trimEnd()
                          .split(/\r?\n/)
                          .map((s) => s.split("\t"));
                        const cols = Math.max(
                          width,
                          ...input.map((r) => j + r.length),
                        );
                        if (
                          cols > 12 ||
                          i + input.length > 80 ||
                          input.some((r) => r.some((c) => c.length > 2000))
                        )
                          return alert(
                            "Use até 80 linhas, 12 colunas e 2.000 caracteres por célula.",
                          );
                        change(
                          Array.from(
                            { length: Math.max(i + input.length, rows.length) },
                            (_, a) =>
                              Array.from(
                                { length: cols },
                                (_, b) =>
                                  input[a - i]?.[b - j] ?? rows[a]?.[b] ?? "",
                              ),
                          ),
                        );
                      }}
                      onChange={(e) => {
                        const next = rows.map((row) => row.slice());
                        next[i][j] = e.target.value;
                        change(next);
                      }}
                    />
                  </td>
                ))}
                <td>
                  <Tools
                    label={"Excluir linha " + (i + 1)}
                    disabled={rows.length === 1}
                    onClick={() => change(rows.filter((_, k) => i !== k))}
                  >
                    <X />
                  </Tools>
                </td>
              </tr>
            ))}
            <tr>
              {rows[0].map((_, j) => (
                <td key={j}>
                  <Tools
                    label={"Excluir coluna " + (j + 1)}
                    disabled={width === 1}
                    onClick={() =>
                      change(rows.map((row) => row.filter((_, k) => k !== j)))
                    }
                  >
                    <X />
                  </Tools>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="s-inline">
        <button
          className="link"
          disabled={rows.length >= 80}
          onClick={() => change([...rows, Array(width).fill("")])}
        >
          <Rows size={15} />
          Nova linha
        </button>
        <button
          className="link"
          disabled={width >= 12}
          onClick={() => change(rows.map((r) => [...r, ""]))}
        >
          <Columns size={15} />
          Nova coluna
        </button>
      </div>
    </>
  );
}
function Writing({
  block,
  change,
  highlight,
  link,
}: {
  block: Exclude<Block, { kind: "table" }>;
  change: (b: Block) => void;
  highlight: (s: string) => void;
  link: (s: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const selected = () => {
    const el = field.current!;
    return el.value.slice(el.selectionStart, el.selectionEnd).trim();
  };
  const isPhoto = block.kind === "photo";
  return (
    <>
      {"title" in block && (
        <Line
          label="Título da caixa"
          value={block.title}
          limit={500}
          onChange={(title) => change({ ...block, title })}
        />
      )}
      {isPhoto && (
        <Picture
          label="Inserir imagem"
          photo={block.photo}
          onChange={(photo) =>
            change({
              ...block,
              photo: photo || { width: 0, height: 0, data: "" },
            })
          }
        />
      )}
      <textarea
        ref={field}
        maxLength={isPhoto ? 1000 : 30000}
        aria-label={isPhoto ? "Legenda da imagem" : "Texto do bloco"}
        placeholder={
          isPhoto
            ? "Legenda e descrição da imagem"
            : block.kind === "item"
              ? "Escreva um item por linha"
              : "Escreva ou cole o texto aqui…"
        }
        rows={isPhoto || block.kind === "heading" ? 2 : 4}
        value={block.text}
        onChange={(e) => change({ ...block, text: e.target.value })}
      />
      <div className="s-inline">
        <button
          className="link"
          onClick={() => {
            const s = selected();
            if (!s || s.length > 159)
              return alert(
                "Selecione até 159 caracteres do texto para destacar.",
              );
            highlight(s);
          }}
        >
          <Bold size={14} />
          Destacar seleção
        </button>
        <button className="link" onClick={() => link(selected())}>
          <Link2 size={15} />
          Criar link
        </button>
      </div>
    </>
  );
}
export function Blocks({
  part,
  change,
}: {
  part: Part;
  change: (a: Partial<Part>) => void;
}) {
  const list = part.blocks;
  const [after, insertAfter] = useState<number>();
  function modify(index: number, b?: Block) {
    const blocks = list.slice();
    if (b) blocks[index] = b;
    else blocks.splice(index, 1);
    change({ blocks });
  }
  function move(i: number, j: number) {
    const blocks = list.slice();
    blocks.splice(j, 0, ...blocks.splice(i, 1));
    change({ blocks });
    insertAfter(undefined);
  }
  function insert(i: number, b: Block) {
    const blocks = list.slice();
    blocks.splice(i, 0, b);
    change({ blocks });
    insertAfter(undefined);
    requestAnimationFrame(() => {
      const el = document.getElementById("studio-block-" + i);
      el?.scrollIntoView({ block: "center" });
      el?.querySelector("textarea")?.focus({ preventScroll: true });
    });
  }
  function addLink(name = "") {
    if (part.links.length >= 30) return alert("Use até 30 links por capítulo.");
    change({ links: [...part.links, { name: name.slice(0, 130), url: "" }] });
    requestAnimationFrame(() => {
      const el = document.getElementById("studio-links") as HTMLDetailsElement;
      el.open = true;
      el.scrollIntoView({ block: "center" });
      el.querySelectorAll("input")[
        part.links.length * 2 + (name ? 1 : 0)
      ]?.focus();
    });
  }
  const palette = (i: number) => (
    <div className="s-palette">
      {types.map((kind) => {
        const Icon = icons[kind];
        return (
          <button
            key={kind}
            disabled={list.length >= 800}
            onClick={() => insert(i, fresh(kind))}
          >
            <Icon size={17} />
            {names[kind]}
          </button>
        );
      })}
    </div>
  );
  return (
    <>
      {list.map((b, i) => (
        <section
          className={"s-block s-" + b.kind}
          key={i}
          id={"studio-block-" + i}
        >
          <div className="s-between">
            <div className="s-inline">
              <small>{String(i + 1).padStart(2, "0")}</small>
              {b.kind === "table" || b.kind === "photo" ? (
                <b>{names[b.kind]}</b>
              ) : (
                <select
                  aria-label={"Tipo do bloco " + (i + 1)}
                  value={b.kind}
                  onChange={(e) => {
                    const to = fresh(e.target.value as Kind);
                    if (to.kind !== "table")
                      modify(i, {
                        ...to,
                        text: b.text,
                        ...("title" in to && "title" in b
                          ? { title: b.title }
                          : {}),
                      });
                  }}
                >
                  {types
                    .filter((k) => k !== "photo" && k !== "table")
                    .map((k) => (
                      <option key={k} value={k}>
                        {names[k]}
                      </option>
                    ))}
                </select>
              )}
            </div>
            <div className="s-actions">
              <Tools
                label="Subir bloco"
                disabled={i === 0}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp />
              </Tools>
              <Tools
                label="Descer bloco"
                disabled={i === list.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown />
              </Tools>
              <Tools
                label="Duplicar bloco"
                disabled={list.length >= 800}
                onClick={() => insert(i + 1, structuredClone(b))}
              >
                <Copy />
              </Tools>
              <Tools
                label="Inserir após este bloco"
                onClick={() => insertAfter(after === i ? undefined : i)}
              >
                <Plus />
              </Tools>
              <Tools
                label="Remover bloco"
                onClick={() => {
                  modify(i);
                  insertAfter(undefined);
                }}
              >
                <Trash2 />
              </Tools>
            </div>
          </div>
          {b.kind === "table" ? (
            <Grid rows={b.rows} change={(rows) => modify(i, { ...b, rows })} />
          ) : (
            <Writing
              block={b}
              change={(v) => modify(i, v)}
              highlight={(s) =>
                change({
                  strong: part.strong.includes(s)
                    ? part.strong.filter((k) => k !== s)
                    : [...part.strong, s],
                })
              }
              link={addLink}
            />
          )}
          {after === i && palette(i + 1)}
        </section>
      ))}
      <section className="s-box">
        <b>Adicionar bloco</b>
        {palette(list.length)}
      </section>
      <details id="studio-links" className="s-box">
        <summary>Links e referências ({part.links.length})</summary>
        <small>
          Use o texto exato do trecho como nome do link para torná-lo clicável.
        </small>
        {part.links.map((l, i) => (
          <div key={i} className="s-reference">
            <Line
              label="Nome do link"
              value={l.name}
              limit={130}
              onChange={(name) =>
                change({
                  links: part.links.map((r, k) =>
                    k === i ? { ...r, name } : r,
                  ),
                })
              }
            />
            <Line
              label="Endereço HTTPS"
              value={l.url}
              limit={1200}
              placeholder="https://"
              onChange={(url) =>
                change({
                  links: part.links.map((r, k) =>
                    k === i ? { ...r, url } : r,
                  ),
                })
              }
            />
            <Tools
              label="Remover link"
              onClick={() =>
                change({ links: part.links.filter((_, k) => k !== i) })
              }
            >
              <Trash2 />
            </Tools>
          </div>
        ))}
        <button className="link" onClick={() => addLink()}>
          <Plus size={17} />
          Adicionar link
        </button>
      </details>
      <details className="s-box" open={!!part.strong.length}>
        <summary>
          Destaques em negrito ({part.strong.filter(Boolean).length})
        </summary>
        <small>
          Um trecho por linha. Selecione o texto de um bloco para incluir ou
          retirar o destaque.
        </small>
        <textarea
          aria-label="Termos destacados"
          rows={4}
          value={part.strong.join("\n")}
          onChange={(e) => change({ strong: e.target.value.split("\n") })}
        />
      </details>
    </>
  );
}
