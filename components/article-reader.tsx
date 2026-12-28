"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  List,
  ChevronRight,
  ChevronLeft,
  Search,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Clock3,
  ArrowUpRight,
  X,
  ArrowLeft,
  Check,
  ShieldCheck,
  Minus,
  Plus,
} from "lucide-react";
import { readPost, ReadingError } from "@/lib/books/client";
import {
  type BookInfo,
  type Book,
  indexPage,
  terms,
  type Block,
  type ReaderBlockPage,
} from "@/lib/books/format";
import { style } from "./reader-style";

const two = (n: number) => String(n).padStart(2, "0");
export function Logo() {
  return (
    <span className="logo">
      <svg width="45" height="45" viewBox="0 0 54 54" aria-hidden="true">
        <path
          d="M27 2 49 10v14c0 12-9 22-22 28C14 46 5 36 5 24V10Z"
          fill="#092849"
          stroke="#fff"
          strokeWidth="1.7"
        />
        <g fill="#ffbf25">
          <path d="M12 28q1-13 15-13t15 13H12Z" />
          <path
            d="M23 23V13H31V23"
            stroke="#092849"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="10" y="30" width="34" height="4" rx="2" />
        </g>
      </svg>
      <span>
        EPREST<small>Escola da Prevenção</small>
      </span>
    </span>
  );
}
type Decor = {
  strong: string[];
  hits: string;
  links: BookInfo["chapters"][number]["links"];
};
function rich(s: string, deco: Decor): ReactNode {
  const matches: { start: number; end: number; url?: string }[] = [];
  for (const key of [
    ...deco.links,
    ...deco.strong.map((name) => ({ name, url: "" })),
  ]) {
    if (!key.name) continue;
    const start = s.indexOf(key.name);
    if (start >= 0)
      matches.push({ start, end: start + key.name.length, url: key.url });
  }
  function highlight(t: string) {
    if (!deco.hits) return t;
    const normal = (n: string) =>
      n
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const search = normal(deco.hits),
      content = normal(t);
    if (!search) return t;
    const out: ReactNode[] = [];
    let pos = 0,
      idx = 0;
    while ((idx = content.indexOf(search, pos)) >= 0) {
      out.push(
        t.slice(pos, idx),
        <mark key={idx}>{t.slice(idx, idx + search.length)}</mark>,
      );
      pos = idx + search.length;
    }
    return [...out, t.slice(pos)];
  }
  const result: ReactNode[] = [];
  let i = 0;
  for (const m of matches.sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (m.start < i) continue;
    const label = highlight(s.slice(m.start, m.end));
    result.push(
      highlight(s.slice(i, m.start)),
      m.url ? (
        <a key={m.start} target="_blank" rel="noopener noreferrer" href={m.url}>
          {label} <ArrowUpRight aria-hidden="true" size={14} />
        </a>
      ) : (
        <strong key={m.start}>{label}</strong>
      ),
    );
    i = m.end;
  }
  result.push(highlight(s.slice(i)));
  return result;
}
function BlockView({ b, deco }: { b: Block; deco: Decor }) {
  switch (b.kind) {
    case "table":
      return (
        <div className="overflow" tabIndex={0} aria-label="Tabela de consulta">
          <table>
            <thead>
              <tr>
                {b.rows[0].map((h, i) => (
                  <th key={i} scope="col">
                    {rich(h, deco)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.slice(1).map((r, j) => (
                <tr key={j}>
                  {r.map((cell, i) =>
                    i ? (
                      <td key={i}>{rich(cell, deco)}</td>
                    ) : (
                      <th scope="row" key={i}>
                        {rich(cell, deco)}
                      </th>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "photo":
      return (
        <figure>
          <img
            src={"data:image/webp;base64," + b.photo.data}
            alt={b.text}
            width={b.photo.width}
            height={b.photo.height}
            draggable={false}
          />
          {b.text && <figcaption>{rich(b.text, deco)}</figcaption>}
        </figure>
      );
    case "warning":
    case "note":
      return (
        <aside className={b.kind}>
          {b.title && <strong>{rich(b.title, deco)}</strong>}
          {b.text && <p>{rich(b.text, deco)}</p>}
        </aside>
      );
    case "quote":
      return <blockquote>{rich(b.text, deco)}</blockquote>;
    case "heading":
      return <h3>{rich(b.text, deco)}</h3>;
    default:
      return <p className={b.kind}>{rich(b.text, deco)}</p>;
  }
}
type ChapterData = { pages: ReaderBlockPage[]; strong: string[] };
type Props = {
  local?: Book;
  scroller?: HTMLElement;
  info: BookInfo;
  grant: string;
  onDenied: (message: string) => void;
  close: () => void;
};
export function ArticleReader({
  info,
  grant,
  onDenied,
  close,
  local,
  scroller,
}: Props) {
  const { chapters, last, presentation: p } = info;
  const index = (n: number) =>
    Math.max(
      0,
      chapters.findLastIndex((c) => c.start <= n),
    );
  const [chapter, setChapter] = useState(index(last)),
    [content, setContent] = useState<ChapterData>();
  const [zoom, setZoom] = useState(0),
    [activePage, setActivePage] = useState(last),
    [saved, setSaved] = useState(last);
  const [fail, setFail] = useState(""),
    [retry, setRetry] = useState(0);
  const [modal, setModal] = useState<"search" | "index" | null>(null);
  const [query, setQuery] = useState(""),
    [needle, setNeedle] = useState(""),
    [results, setResults] = useState<number[]>(),
    [looking, setLooking] = useState(false),
    [searchError, setSearchError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    main = useRef<HTMLElement>(null),
    toc = useRef<HTMLElement>(null);
  const pageRefs = useRef(new Map<number, HTMLElement>());
  const jump = useRef<number | null>(last === 1 ? null : last),
    wasAtHero = useRef(last === 1);
  const current = chapters[chapter];
  const [scrolled, setScrolled] = useState(false);
  const [saveIssue, setSaveIssue] = useState(false);
  const saveQueue = useRef(Promise.resolve());
  function handle(err: unknown, show: (s: string) => void) {
    if (err instanceof ReadingError && [401, 403].includes(err.status)) {
      onDenied(err.message);
      return;
    }
    show(
      err instanceof ReadingError
        ? err.message
        : "Falha ao consultar o portal. Tente novamente.",
    );
  }
  function to(n: number) {
    const el =
      n === chapters[index(n)].start ? main.current : pageRefs.current.get(n);
    el?.scrollIntoView({ behavior: "instant", block: "start" });
  }
  function go(n: number) {
    if (n < 1 || n > info.count) return;
    setModal(null);
    if (index(n) === chapter && content) {
      to(n);
      return;
    }
    jump.current = n;
    wasAtHero.current = false;
    setContent(undefined);
    setFail("");
    setChapter(index(n));
    setActivePage(n);
  }
  useEffect(() => {
    if (local) {
      setContent({
        pages: local.pages
          .map((p, i) => ({ ...p, num: i + 1 }))
          .filter((p) => p.chapter === chapter + 1),
        strong: local.presentation?.strong[chapter] || [],
      });
      return;
    }
    const ctrl = new AbortController();
    readPost({ action: "capitulo", grant, chapter: chapter + 1 }, ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) setContent(data);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) handle(e, setFail);
      });
    return () => ctrl.abort();
  }, [grant, chapter, retry, local]);
  useLayoutEffect(() => {
    if (!content) return;
    if (jump.current !== null) {
      to(jump.current);
      jump.current = null;
    } else if (wasAtHero.current)
      (scroller || window).scrollTo({ top: 0, behavior: "instant" });
    const row = toc.current?.querySelector<HTMLElement>(
      '[aria-current="location"]',
    );
    if (row && toc.current)
      toc.current.scrollTop = Math.max(
        0,
        row.offsetTop - toc.current.offsetTop - 110,
      );
    let raf = 0;
    function measure() {
      raf = 0;
      if (document.hidden) return;
      const y = scroller?.scrollTop ?? window.scrollY;
      setScrolled(y > 430);
      let n = current.start;
      for (const page of content!.pages) {
        const el = pageRefs.current.get(page.num);
        if (!el) continue;
        if (
          el.getBoundingClientRect().top >
          Math.min(240, window.innerHeight * 0.38)
        )
          break;
        n = page.num;
      }
      if (
        y + window.innerHeight >=
        (scroller || document.documentElement).scrollHeight - 3
      )
        n = content!.pages.at(-1)!.num;
      setActivePage(n);
    }
    function scroll() {
      if (!raf) raf = requestAnimationFrame(measure);
    }
    (scroller || window).addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    document.addEventListener("visibilitychange", scroll);
    measure();
    return () => {
      cancelAnimationFrame(raf);
      (scroller || window).removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
      document.removeEventListener("visibilitychange", scroll);
    };
  }, [content, chapter]);
  useEffect(() => {
    if (!content || info.preview || activePage === saved) return;
    const id = setTimeout(() => {
      saveQueue.current = saveQueue.current.then(async () => {
        try {
          await readPost({ action: "posicao", page: activePage, grant });
          setSaved(activePage);
          setSaveIssue(false);
        } catch (e) {
          handle(e, () => setSaveIssue(true));
        }
      });
    }, 280);
    return () => clearTimeout(id);
  }, [activePage, content, saved, grant]);
  useEffect(() => {
    if (!modal) {
      dialog.current?.close();
      return;
    }
    const el = dialog.current!;
    if (!el.open) el.showModal();
    if (modal === "search") el.querySelector("input")?.focus();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
    };
  }, [modal]);
  async function search(e: FormEvent) {
    e.preventDefault();
    const word = query.trim();
    if (word.length < 2 || looking) return;
    setLooking(true);
    setSearchError("");
    setResults(undefined);
    try {
      const r = local
        ? {
            hits: local.pages.flatMap((page, i) =>
              indexPage(page).includes(terms(word)) ? [i + 1] : [],
            ),
          }
        : await readPost({ action: "buscar", grant, search: word });
      setResults(r.hits);
      setNeedle(word);
    } catch (err) {
      handle(err, setSearchError);
    } finally {
      setLooking(false);
    }
  }
  function nav() {
    return chapters.map((c, i) => (
      <button
        key={i}
        aria-current={i === chapter ? "location" : undefined}
        onClick={() => go(c.start)}
      >
        <b>{two(i + 1)}</b>
        <span>{c.name}</span>
      </button>
    ));
  }
  const decal: Decor = {
    strong: content?.strong || [],
    hits: needle,
    links: current.links,
  };
  const titleEnd = p?.accent && info.title.endsWith(p.accent) ? p.accent : "";
  const progress = 100 * (activePage / info.count);
  const mark = info.preview ? "Prévia da equipe" : "Matrícula " + info.mark;
  const sequence =
    p?.sequence || (info.order ? "Apostila " + two(info.order) : "Apostila");
  const minutes = p?.duration;
  return (
    <>
      <style>{style}</style>
      <div className="book" onContextMenu={(e) => e.preventDefault()}>
        <header>
          <div className="shell bar">
            <button
              className="home"
              aria-label="Voltar à capa"
              onClick={() =>
                (scroller || window).scrollTo({ top: 0, behavior: "instant" })
              }
            >
              <Logo />
            </button>
            <div className="crumb">
              <b>{p?.course || info.course || "Apostila"}</b>
              <ChevronRight size={14} />
              {info.group.split(" · ")[0]}
            </div>
            <div className="tools">
              <button
                aria-label="Buscar na apostila"
                title="Buscar na apostila"
                onClick={() => setModal("search")}
              >
                <Search />
              </button>
              <button
                className="menu"
                title="Sumário e tamanho do texto"
                aria-label="Sumário"
                onClick={() => setModal("index")}
              >
                <List /> <span>Sumário</span>
              </button>
              <button
                className="back"
                aria-label="Fechar apostila"
                title="Fechar e voltar à aba anterior"
                onClick={close}
              >
                <X /> <span>Fechar</span>
              </button>
            </div>
          </div>
          <div className="progress">
            <span style={{ width: progress + "%" }} />
          </div>
        </header>
        <div className="hero">
          {info.cover && (
            <img
              draggable={false}
              alt=""
              className="cover"
              src={"data:image/webp;base64," + info.cover.data}
            />
          )}
          <div className="wash" />
          <div className="stripes" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="shell hero-text">
            <div className="eyebrow">{sequence}</div>
            <h1 className={info.title.length > 24 ? "long" : ""}>
              {info.title.slice(0, info.title.length - titleEnd.length)}
              <em>{titleEnd}</em>
            </h1>
            {p?.subtitle && <p className="subtitle">{p.subtitle}</p>}
            <div className="stats">
              <BookOpen />
              {chapters.length}{" "}
              {chapters.length === 1 ? "capítulo" : "capítulos"}
              {minutes && (
                <>
                  <i />
                  <Clock3 />
                  {minutes}
                </>
              )}
            </div>
            <button
              className="start"
              disabled={!content}
              onClick={() => go(activePage)}
            >
              {activePage > 1 ? "Continuar leitura" : "Iniciar leitura"}
              <ArrowDown size={20} />
            </button>
          </div>
        </div>
        <div className="shell grid">
          <aside className="rail">
            <strong>Nesta apostila</strong>
            <nav ref={toc} aria-label="Capítulos">
              {nav()}
            </nav>
            <small className="rail-mark">
              <ShieldCheck size={15} />
              {mark}
            </small>
          </aside>
          <main ref={main} style={{ fontSize: 100 + zoom * 10 + "%" }}>
            <div className="marker">
              <b>Capítulo {two(chapter + 1)}</b>
              {content?.pages[0]?.source && (
                <span>{content.pages[0].source}</span>
              )}
            </div>
            <h2>{rich(current.name, decal)}</h2>
            {fail ? (
              <div role="alert">
                <p>{fail}</p>
                <button
                  className="retry"
                  onClick={() => {
                    setFail("");
                    setRetry((a) => a + 1);
                  }}
                >
                  Tentar novamente
                </button>
              </div>
            ) : !content ? (
              <p role="status">Abrindo capítulo…</p>
            ) : (
              <>
                {needle && (
                  <button
                    className="term"
                    onClick={() => {
                      setNeedle("");
                      setResults(undefined);
                      setQuery("");
                    }}
                  >
                    Remover destaque de “{needle}” <X size={16} />
                  </button>
                )}
                <article aria-label={current.name}>
                  {content.pages.map((page) => (
                    <section
                      className="part"
                      key={page.num}
                      ref={(el) => {
                        if (el) pageRefs.current.set(page.num, el);
                        else pageRefs.current.delete(page.num);
                      }}
                    >
                      {page.blocks.map((block, i) => (
                        <BlockView key={i} b={block} deco={decal} />
                      ))}
                      <div className="stamp" aria-hidden="true">
                        EPREST · {mark}
                      </div>
                    </section>
                  ))}
                </article>
                {current.links.length > 0 && (
                  <details>
                    <summary>Referências do capítulo</summary>
                    {current.links.map((l) => (
                      <a
                        target="_blank"
                        rel="noopener noreferrer"
                        href={l.url}
                        key={l.url}
                      >
                        {l.name} <ArrowUpRight size={15} />
                      </a>
                    ))}
                  </details>
                )}
                <div className="saved" role="status">
                  <Check size={16} />
                  {info.preview
                    ? "Prévia da equipe"
                    : saveIssue
                      ? "Não foi possível salvar a posição."
                      : activePage === saved
                        ? "Posição salva"
                        : "Salvando…"}
                  <span>{mark}</span>
                </div>
                <div className="turn">
                  {chapter > 0 ? (
                    <button
                      onClick={() => go(chapters[chapter - 1].start)}
                      aria-label="Capítulo anterior"
                    >
                      <ChevronLeft />
                      <span>Anterior</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <small>
                    {chapter + 1} de {chapters.length}
                  </small>
                  {chapter + 1 < chapters.length ? (
                    <button
                      className="next"
                      aria-label="Próximo capítulo"
                      onClick={() => go(chapters[chapter + 1].start)}
                    >
                      <span>Próximo capítulo</span>
                      <ChevronRight />
                    </button>
                  ) : (
                    <button onClick={close} className="next">
                      <ArrowLeft />
                      Voltar
                    </button>
                  )}
                </div>
              </>
            )}
          </main>
        </div>
        {scrolled && (
          <button
            className="top"
            aria-label="Voltar ao topo"
            onClick={() =>
              (scroller || window).scrollTo({ top: 0, behavior: "instant" })
            }
          >
            <ArrowUp />
          </button>
        )}
        <dialog
          ref={dialog}
          aria-label={
            modal === "index" ? "Sumário e leitura" : "Buscar na apostila"
          }
          onCancel={() => setModal(null)}
          onClick={(e) => {
            if (e.target === dialog.current) setModal(null);
          }}
        >
          <div className="dialog-body">
            <div className="dialog-title">
              <h2>{modal === "index" ? "Sumário" : "Buscar na apostila"}</h2>
              <button aria-label="Fechar painel" onClick={() => setModal(null)}>
                <X />
              </button>
            </div>
            {modal === "index" ? (
              <>
                <div className="settings">
                  Tamanho do texto
                  <button
                    aria-label="Diminuir texto"
                    disabled={zoom <= -1}
                    onClick={() => setZoom((z) => z - 1)}
                  >
                    <Minus size={17} />
                  </button>
                  <output>{100 + zoom * 10}%</output>
                  <button
                    aria-label="Aumentar texto"
                    disabled={zoom >= 5}
                    onClick={() => setZoom((z) => z + 1)}
                  >
                    <Plus size={17} />
                  </button>
                </div>
                <nav aria-label="Sumário da apostila">{nav()}</nav>
              </>
            ) : modal === "search" ? (
              <>
                <form onSubmit={search}>
                  <input
                    aria-label="Palavra ou trecho"
                    type="search"
                    minLength={2}
                    maxLength={80}
                    required
                    placeholder="Palavra ou trecho"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setResults(undefined);
                    }}
                    disabled={looking}
                  />
                  <button
                    className="next"
                    disabled={looking || query.trim().length < 2}
                  >
                    Buscar
                  </button>
                </form>
                {searchError && <p role="alert">{searchError}</p>}
                {results && (
                  <>
                    <p role="status">
                      {results.length
                        ? results.length === 1
                          ? "1 trecho encontrado"
                          : results.length + " trechos encontrados"
                        : "Nenhum resultado."}
                    </p>
                    <nav aria-label="Resultados de busca">
                      {results.map((n) => (
                        <button key={n} onClick={() => go(n)}>
                          <b>{two(index(n) + 1)}</b>
                          <span>{chapters[index(n)].name}</span>
                          <small>p. {n}</small>
                        </button>
                      ))}
                    </nav>
                  </>
                )}
              </>
            ) : null}
          </div>
        </dialog>
      </div>
    </>
  );
}
