"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  List,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Search,
  LockKeyhole,
  ArrowUpRight,
  X,
  CheckCheck,
} from "lucide-react";
import type { BookInfo } from "@/lib/books/format";

type Target = { enrollment: string; lesson: string } | { preview: string };
class Denied extends Error {}
async function request(
  target: Target,
  action: string,
  data: Record<string, unknown>,
  signal?: AbortSignal,
) {
  const r = await fetch("/leitura", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "x-eprest": "1" },
    body: JSON.stringify({ ...target, action, ...data }),
    signal,
  });
  if (!r.ok) {
    const msg =
      (await r.json().catch(() => null))?.error ||
      "Não foi possível abrir a página.";
    if (r.status === 401 || r.status === 403) throw new Denied(msg);
    throw Error(
      r.status === 429
        ? "Muitas consultas. Aguarde um minuto antes de continuar."
        : msg,
    );
  }
  return r;
}
export function BookReader({ target }: { target: Target }) {
  const root = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    viewport = useRef<HTMLDivElement>(null);
  const [info, setInfo] = useState<BookInfo>(),
    [page, setPage] = useState(0),
    [ready, setReady] = useState(false);
  const [error, setError] = useState(""),
    [retry, setRetry] = useState(0),
    [compact, setCompact] = useState<boolean>(),
    [focus, setFocus] = useState(false);
  const [zoom, setZoom] = useState(1),
    [drawer, setDrawer] = useState<"sumario" | "buscar" | null>(null);
  const [query, setQuery] = useState(""),
    [results, setResults] = useState<number[]>(),
    [looking, setLooking] = useState(false),
    [searchError, setSearchError] = useState("");
  const [active, setActive] = useState(true);
  const token = JSON.stringify(target);
  const moving = useRef(false);
  function wipe() {
    if (canvas.current) canvas.current.width = 0;
    setReady(false);
  }
  function problem(e: unknown) {
    if (e instanceof Error && e.name === "AbortError") return;
    wipe();
    setError(
      e instanceof Error ? e.message : "Falha de conexão. Tente novamente.",
    );
    if (e instanceof Denied) {
      setInfo(undefined);
      setPage(0);
      setActive(false);
      setDrawer(null);
      setResults(undefined);
    }
  }
  useEffect(() => {
    const el = root.current!;
    if (!el.open) el.setAttribute("open", "");
    const listen = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0)
        setCompact(entry.contentRect.width < 560);
    });
    listen.observe(el);
    const hide = () => {
      wipe();
      setActive(false);
    };
    const show = () => {
      if (document.visibilityState === "visible") setActive(true);
      else hide();
    };
    document.addEventListener("visibilitychange", show);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    return () => {
      listen.disconnect();
      document.removeEventListener("visibilitychange", show);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
    };
  }, []);
  useEffect(() => {
    if (!active || info) return;
    const ctrl = new AbortController();
    request(target, "sumario", {}, ctrl.signal)
      .then((r) => r.json())
      .then((summary: BookInfo) => {
        if (!ctrl.signal.aborted) {
          setInfo(summary);
          setPage(summary.last);
        }
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) problem(e);
      });
    return () => ctrl.abort();
  }, [token, retry, active, info]);
  useEffect(() => {
    if (!active || !info || !page || compact === undefined) return;
    const ctrl = new AbortController();
    const draw = async () => {
      wipe();
      setError("");
      const r = await request(target, "pagina", { page, compact }, ctrl.signal);
      const bitmap = await createImageBitmap(await r.blob());
      try {
        const el = canvas.current;
        if (ctrl.signal.aborted || !el) return;
        el.width = bitmap.width;
        el.height = bitmap.height;
        const ctx = el.getContext("2d");
        if (!ctx) throw Error("Use um navegador com suporte a Canvas.");
        ctx.drawImage(bitmap, 0, 0);
        setReady(true);
        if (viewport.current) viewport.current.scrollLeft = 0;
        if (moving.current) {
          moving.current = false;
          if (root.current?.matches(":modal")) root.current.scrollTop = 0;
          else
            root.current?.scrollIntoView({
              block: "start",
              behavior: "instant",
            });
        }
      } finally {
        bitmap.close();
      }
    };
    draw().catch((e) => {
      if (!ctrl.signal.aborted) problem(e);
    });
    const check = setInterval(() => {
      request(target, "verificar", {}, ctrl.signal).catch((e) => {
        if (!ctrl.signal.aborted) {
          ctrl.abort();
          problem(e);
          clearInterval(check);
        }
      });
    }, 60000);
    return () => {
      ctrl.abort();
      clearInterval(check);
    };
  }, [token, info, active, page, retry, compact]);
  function expand(value: boolean) {
    const el = root.current!;
    if (value) {
      el.close();
      el.showModal();
      el.scrollTop = 0;
    } else {
      el.close();
      el.setAttribute("open", "");
      el.scrollIntoView({ behavior: "instant", block: "start" });
    }
    setFocus(value);
  }
  function toggleDrawer(next: "sumario" | "buscar") {
    if (drawer !== next) {
      if (root.current?.matches(":modal")) root.current.scrollTop = 0;
      else if ((root.current?.getBoundingClientRect().top ?? 0) < 0)
        root.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    setDrawer(next === drawer ? null : next);
  }
  function go(n: number) {
    if (!info || !Number.isInteger(n) || n < 1 || n > info.count) return;
    setDrawer(null);
    if (n === page) return;
    moving.current = true;
    setReady(false);
    setPage(n);
    setError("");
  }
  async function search(e: FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2 || looking) return;
    setLooking(true);
    setResults(undefined);
    setSearchError("");
    try {
      setResults(
        await (
          await request(target, "buscar", { search: query.trim() })
        ).json(),
      );
    } catch (err) {
      if (err instanceof Denied) problem(err);
      else
        setSearchError(err instanceof Error ? err.message : "Tente novamente.");
    } finally {
      setLooking(false);
    }
  }
  const chapter = info?.chapters.findLastIndex((c) => c.start <= page) ?? 0;
  const current = info?.chapters[chapter];
  const pending = !ready && !error;
  const fullscreen = focus ? "Sair do modo de leitura" : "Ampliar leitor";
  return (
    <dialog
      className="book-reader"
      ref={root}
      aria-label={info?.title || "Leitura da apostila"}
      onCancel={(e) => {
        e.preventDefault();
        if (drawer) setDrawer(null);
        else expand(false);
      }}
      onKeyDown={(e) => {
        if (
          e.target instanceof HTMLInputElement ||
          e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          !ready
        )
          return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          go(page + (e.key === "ArrowRight" ? 1 : -1));
        }
      }}
    >
      <div className="br-wrap">
        <div className="br-top">
          <div className="br-tools">
            <button
              aria-label="Sumário"
              title="Sumário"
              aria-pressed={drawer === "sumario"}
              disabled={!info}
              onClick={() => toggleDrawer("sumario")}
            >
              <List />
              <span>Sumário</span>
            </button>
            <button
              aria-label="Buscar na apostila"
              title="Buscar na apostila"
              aria-pressed={drawer === "buscar"}
              disabled={!info}
              onClick={() => toggleDrawer("buscar")}
            >
              <Search />
            </button>
            <span className="br-space" />
            <button
              title="Reduzir"
              aria-label="Reduzir"
              disabled={zoom <= 1}
              onClick={() => setZoom((z) => z - 0.25)}
            >
              <ZoomOut />
            </button>
            <button
              className="br-percent"
              title="Ajustar à largura"
              aria-label="Ajustar à largura"
              onClick={() => setZoom(1)}
            >
              {zoom * 100}%
            </button>
            <button
              title="Ampliar"
              aria-label="Ampliar"
              disabled={zoom >= 2.5}
              onClick={() => setZoom((z) => z + 0.25)}
            >
              <ZoomIn />
            </button>
            <button
              title={fullscreen}
              aria-label={fullscreen}
              onClick={() => expand(!focus)}
            >
              {focus ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
          {info && (
            <div className="br-bar">
              <div style={{ width: (100 * page) / info.count + "%" }} />
            </div>
          )}
        </div>
        {info && drawer && (
          <div className="br-drawer">
            <div className="br-row">
              <strong>
                {drawer === "buscar" ? "Buscar na apostila" : "Sumário"}
              </strong>
              <button
                aria-label="Fechar painel"
                onClick={() => setDrawer(null)}
              >
                <X />
              </button>
            </div>
            {drawer === "sumario" ? (
              <nav aria-label="Capítulos da apostila">
                {info.chapters.map((c, i) => (
                  <button
                    key={c.start}
                    aria-current={i === chapter ? "location" : undefined}
                    onClick={() => go(c.start)}
                  >
                    <b>{String(i + 1).padStart(2, "0")}</b>
                    <span>{c.name}</span>
                    <small>p. {c.start}</small>
                  </button>
                ))}
              </nav>
            ) : (
              <>
                <form onSubmit={search} className="br-row">
                  <input
                    type="search"
                    autoFocus
                    aria-label="Palavra ou trecho"
                    minLength={2}
                    maxLength={80}
                    required
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setResults(undefined);
                    }}
                    placeholder="Palavra ou trecho"
                    disabled={looking}
                  />
                  <button
                    className="btn"
                    disabled={looking || query.trim().length < 2}
                    type="submit"
                  >
                    {looking ? "Buscando…" : "Buscar"}
                  </button>
                </form>
                {searchError && <p role="alert">{searchError}</p>}
                {results && (
                  <>
                    <p role="status">
                      {results.length === 0
                        ? "Nenhuma página encontrada."
                        : results.length === 1
                          ? "1 página encontrada"
                          : results.length + " páginas encontradas"}
                    </p>
                    <div className="br-results">
                      {results.map((n) => (
                        <button
                          key={n}
                          aria-label={"Abrir página " + n}
                          onClick={() => go(n)}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        )}
        {error ? (
          <div className="br-loading" role="alert">
            <p>{error}</p>
            <button
              className="link"
              onClick={() => {
                setError("");
                setActive(true);
                setRetry((n) => n + 1);
              }}
            >
              Tentar novamente
            </button>
          </div>
        ) : pending ? (
          <div role="status" className="br-loading">
            Abrindo apostila…
          </div>
        ) : null}
        <div
          className="br-viewport"
          ref={viewport}
          hidden={!ready}
          onContextMenu={(e) => e.preventDefault()}
        >
          <canvas
            ref={canvas}
            style={{ width: zoom * 100 + "%" }}
            role="img"
            aria-label={
              current?.name + " · página " + page + " de " + info?.count
            }
          />
        </div>
        {info && (
          <>
            <div className="br-turn">
              <button
                aria-label="Página anterior"
                title="Página anterior"
                disabled={page <= 1 || pending}
                onClick={() => go(page - 1)}
              >
                <ChevronLeft />
                <span>Anterior</span>
              </button>
              <form
                key={page}
                onSubmit={(e) => {
                  e.preventDefault();
                  go(Number(new FormData(e.currentTarget).get("page")));
                }}
              >
                <input
                  type="number"
                  aria-label="Ir para a página"
                  name="page"
                  enterKeyHint="go"
                  inputMode="numeric"
                  required
                  min={1}
                  max={info.count}
                  defaultValue={page}
                  onBlur={(e) => {
                    e.target.value = String(page);
                  }}
                />
                <span> de {info.count}</span>
              </form>
              <button
                aria-label="Próxima página"
                title="Próxima página"
                disabled={page >= info.count || pending}
                onClick={() => go(page + 1)}
              >
                <span>Próxima</span>
                <ChevronRight />
              </button>
            </div>
            <div className="br-state" role="status">
              {ready && (
                <>
                  <CheckCheck size={17} />
                  {"preview" in target
                    ? "Prévia da equipe"
                    : page === info.count
                      ? focus
                        ? "Fim da apostila · saia do modo de leitura para concluir a aula"
                        : "Fim da apostila · posição salva"
                      : "Página " + page + " salva"}
                </>
              )}
            </div>
            {ready && current && current.links.length > 0 && (
              <details className="br-sources">
                <summary>Referências do capítulo</summary>
                {current.links.map((ref) => (
                  <a
                    key={ref.url}
                    className="link"
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {ref.name} <ArrowUpRight size={15} />
                  </a>
                ))}
              </details>
            )}
          </>
        )}
        <div className="br-print">
          <LockKeyhole />
          Leitura disponível somente no portal.
        </div>
      </div>
    </dialog>
  );
}
