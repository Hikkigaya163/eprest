"use client";
import { useState, type ReactNode } from "react";
import { Search, ArrowUp, ArrowDown, BookOpen } from "lucide-react";
import { type Color, caption, type Collection } from "@/lib/books/drive";
import { normalize } from "@/lib/model";

export function FolderArt({ color }: { color: Color }) {
  return (
    <svg
      className={"d-folder d-" + color}
      width="76"
      height="64"
      viewBox="0 0 76 64"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 11a6 6 0 0 1 6-6h19q3 0 5 2l6 6h27a6 6 0 0 1 6 6v31a7 7 0 0 1-7 7H10a7 7 0 0 1-7-7Z"
        fill="var(--df-deep)"
      />
      <rect
        x="12"
        y="14"
        width="48"
        height="34"
        rx="3"
        fill="var(--df-light)"
        transform="rotate(-6 12 14)"
      />
      <rect x="15" y="17" width="49" height="34" rx="3" fill="white" />
      <path
        d="M1 28q-.4-5 5-5h64q6 0 5 6l-4 24q-.8 6-7 6H12q-6 0-7-6Z"
        fill="currentColor"
      />
      <path d="M7 24h62" stroke="white" strokeOpacity=".38" strokeWidth="1.5" />
      <path
        d="M13 48h17m-16 4h9"
        stroke="white"
        strokeOpacity=".88"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Find({
  value,
  change,
  label,
}: {
  value: string;
  change: (s: string) => void;
  label: string;
}) {
  return (
    <label className="d-find">
      <Search size={18} />
      <input
        type="search"
        placeholder={label}
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
export function Tools({
  label,
  children,
  onClick,
  disabled = false,
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="d-tool"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
export function Arrows({
  name,
  at,
  length,
  move,
}: {
  name: string;
  at: number;
  length: number;
  move: (by: number) => void;
}) {
  return (
    <div className="d-arrows">
      <Tools
        label={"Subir " + name}
        disabled={at === 0}
        onClick={() => move(-1)}
      >
        <ArrowUp />
      </Tools>
      <Tools
        label={"Descer " + name}
        disabled={at === length - 1}
        onClick={() => move(1)}
      >
        <ArrowDown />
      </Tools>
    </div>
  );
}
export function matches(c: Collection, term: string) {
  const hit = (s: string) => normalize(s).includes(normalize(term));
  return (
    hit(c.name) ||
    c.modules.some((m) => hit(m.name) || m.items.some((i) => hit(i.title)))
  );
}
export function FolderChoice({
  options,
  select,
  chosen,
}: {
  options: Collection[];
  select: (c: Collection) => void;
  chosen?: string;
}) {
  const [query, setQuery] = useState("");
  const filtered = options.filter((c) => matches(c, query));
  return (
    <>
      <Find
        value={query}
        change={setQuery}
        label="Buscar coleção, módulo ou apostila"
      />
      <div className="d-scroll">
        {filtered.map((c) => (
          <button
            type="button"
            key={c.id}
            className="d-choice"
            aria-pressed={chosen === c.id}
            onClick={() => select(c)}
          >
            <FolderArt color={c.color} />
            <span>
              <strong>{c.name}</strong>
              <small>{caption(c)}</small>
            </span>
          </button>
        ))}
        {!filtered.length && (
          <p className="d-nothing">
            {query
              ? "Nenhuma coleção encontrada."
              : "Crie uma coleção com apostilas no Drive."}
          </p>
        )}
      </div>
    </>
  );
}
export function BookGlyph() {
  return (
    <span className="d-doc">
      <BookOpen size={19} />
    </span>
  );
}
