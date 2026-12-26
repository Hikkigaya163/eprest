"use client";
import { Account, IdentityFields, Acceptance, GoogleEntry } from "./identity";
import { Policies, WhatsApp, Contact, CookieNote } from "./legal";
import { TagList } from "./settings";
import { certificateText } from "@/lib/shared";
import { useState, type FormEvent } from "react";
import {
  Menu,
  X,
  UserRound,
  LogOut,
  BookOpen,
  Clock3,
  Bookmark,
  Search,
  SlidersHorizontal,
  ChevronRight,
  ShieldCheck,
  GraduationCap,
  Mail,
  Phone,
} from "lucide-react";
import {
  categories,
  modes,
  normalize,
  openLesson,
  tally,
  roleLabels,
  type Course,
  type View,
} from "@/lib/model";
import {
  api,
  show,
  useJob,
  Field,
  Select,
  Meta,
  Brand,
  Mode,
  Empty,
} from "./ui";
import { ThemeButton, Campaign, Business, School } from "./institution";
import { Portal } from "./portal";
import { Admin } from "./admin";
type Args = Record<string, string>;
function Header({ v }: { v: View }) {
  const [menu, setMenu] = useState(false),
    [account, setAccount] = useState(false);
  const u = v.user,
    home = u?.role === "student" ? "/portal" : "/admin";
  const job = useJob();
  return (
    <header
      className="top"
      onKeyDown={(ev) => {
        if (ev.key === "Escape") {
          if (account)
            ev.currentTarget
              .querySelector<HTMLButtonElement>(".user button")
              ?.focus();
          else if (menu)
            ev.currentTarget
              .querySelector<HTMLButtonElement>(".nav-toggle")
              ?.focus();
          setAccount(false);
          setMenu(false);
        }
      }}
    >
      <div className="wrap header">
        <Brand />
        <nav
          aria-label="Navegação principal"
          className={menu ? "nav open" : "nav"}
        >
          {[
            ["", "Início"],
            ["cursos", "Cursos"],
            ["empresas", "Para empresas"],
            ["a-escola", "A escola"],
          ].map(([s, l]) => (
            <a
              key={l}
              aria-current={(v.path[0] || "") === s ? "page" : undefined}
              className={(v.path[0] || "") === s ? "active" : ""}
              href={"/" + s}
            >
              {l}
            </a>
          ))}
        </nav>
        <ThemeButton />
        {!u ? (
          <a className="btn login" href="/entrar">
            <UserRound />
            Área do aluno
          </a>
        ) : (
          <div className="user">
            <button
              className="btn login"
              onClick={() => {
                setMenu(false);
                setAccount(!account);
              }}
              aria-expanded={account}
            >
              <UserRound />
              {u.name.split(" ")[0]}
            </button>
            {account && (
              <div className="pop">
                <strong>{u.name}</strong>
                <small>{roleLabels[u.role]}</small>
                <a href={home}>
                  {u.role === "student" ? "Meus cursos" : "Administração"}
                </a>
                <a href="/conta">Minha conta</a>
                <button
                  onClick={() => job.run(async () => show(await api("logout")))}
                >
                  <LogOut size={16} /> Sair
                </button>
                {job.note}
              </div>
            )}
          </div>
        )}
        <button
          className="nav-toggle icon"
          aria-expanded={menu}
          aria-label="Menu"
          onClick={() => {
            setAccount(false);
            setMenu(!menu);
          }}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
function Footer({ v }: { v: View }) {
  return (
    <footer>
      <div className="wrap">
        <div className="footcols">
          <div>
            <Brand />
            <p>{v.school.footer}</p>
          </div>
          <div>
            <b>Escola</b>
            <a href="/cursos">Cursos</a>
            <a href="/cursos-gratuitos">Comece grátis</a>
            <a href="/a-escola">A escola</a>
            <a href="/empresas">Para empresas</a>
          </div>
          <div>
            <b>{v.school.contactTitle}</b>
            <Contact s={v.school} />
          </div>
        </div>
        <div className="spread footbase">
          <span>
            {v.school.school}
            {v.school.cnpj && " · CNPJ " + v.school.cnpj}
          </span>
          <div className="row">
            <a href="/termos">Termos de uso</a>
            <a href="/privacidade">Privacidade</a>
            <a href="/cookies">Cookies</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
export function Site({ v, args }: { v: View; args: Args }) {
  const [a, b] = v.path;
  if (a === "cursos-gratuitos")
    return (
      <>
        <a className="skip" href="#main">
          Pular para o conteúdo
        </a>
        <CookieNote />
        <Campaign v={v} />
        <WhatsApp s={v.school} />
      </>
    );
  let screen;
  if (!a || (a === "cursos" && !b)) screen = <Catalog v={v} args={args} />;
  else if (a === "cursos")
    screen = <Detail v={v} course={v.courses.find((c) => c.slug === b)!} />;
  else if (a === "portal") screen = <Portal v={v} />;
  else if (a === "admin") screen = <Admin v={v} args={args} />;
  else if (["entrar", "cadastro", "recuperar-senha"].includes(a))
    screen = <Auth v={v} args={args} />;
  else if (a === "empresas") screen = <Business v={v} args={args} />;
  else screen = <Institution v={v} />;
  return (
    <>
      <a className="skip" href="#main">
        Pular para o conteúdo
      </a>
      <Header v={v} />
      {!v.user && a !== "cookies" && <CookieNote />}
      <main id="main">{screen}</main>
      <Footer v={v} />
      <WhatsApp s={v.school} />
    </>
  );
}
export function CourseCard({ c, v }: { c: Course; v: View }) {
  const [fav, setFav] = useState(v.fav.includes(c.id)),
    job = useJob();
  const href = "/cursos/" + c.slug;
  async function save() {
    if (!v.user) {
      location.assign(
        "/entrar?voltar=" +
          encodeURIComponent(href) +
          "&salvar=" +
          encodeURIComponent(c.id),
      );
      return;
    }
    await api("favorite", { id: c.id, value: !fav });
    if (v.path[1] === "salvos") location.reload();
    else setFav(!fav);
  }
  return (
    <article className="card">
      <a href={href} className="cardlink">
        <div className="photo">
          <img src={c.cover} alt="" />
          <Mode mode={c.mode} />
        </div>
        <div className="cardcopy">
          <span className="category">{c.category}</span>
          <h3>{c.title}</h3>
          <TagList v={v} c={c} />
          <Meta c={c} />
          <div className="spread bottom">
            <strong>Gratuito</strong>
            <span>Ver curso</span>
          </div>
        </div>
      </a>
      {(!v.user || v.user.role === "student") && (
        <button
          className="save icon"
          aria-label={
            (fav ? "Remover dos salvos" : "Salvar curso") + " " + c.title
          }
          aria-pressed={fav}
          onClick={() => job.run(save)}
        >
          <Bookmark size={18} fill={fav ? "currentColor" : "none"} />
        </button>
      )}
      {job.note}
    </article>
  );
}
function Catalog({ v, args }: { v: View; args: Args }) {
  const home = !v.path.length,
    [tag, setTag] = useState(""),
    [query, setQuery] = useState(args.q || ""),
    [cat, setCat] = useState("Todos"),
    [mode, setMode] = useState("Todas"),
    [filter, setFilter] = useState(false),
    [order, setOrder] = useState("Destaques");
  const filtered = v.courses.filter(
    (c) =>
      (cat === "Todos" || cat === c.category) &&
      (mode === "Todas" || c.mode === mode) &&
      (!tag || c.tags.includes(tag)) &&
      normalize(
        c.title +
          c.category +
          " " +
          c.summary +
          " " +
          v.tags
            .filter((t) => c.tags.includes(t.id))
            .map((t) => t.name)
            .join(" "),
      ).includes(normalize(query)),
  );
  if (order === "Nome de A a Z")
    filtered.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
  if (order === "Menor duração")
    filtered.sort((a, b) => parseFloat(a.duration) - parseFloat(b.duration));
  function clear() {
    setTag("");
    setMode("Todas");
    setCat("Todos");
    setQuery("");
    setOrder("Destaques");
  }
  const count =
    Number(!!tag) + Number(mode !== "Todas") + Number(order !== "Destaques");
  const search = (
    <form
      className="searchbox"
      onSubmit={(e) => {
        e.preventDefault();
        document
          .getElementById("catalogo")
          ?.scrollIntoView({ behavior: "smooth" });
      }}
    >
      <Search />
      <input
        type="search"
        aria-label="Buscar cursos"
        placeholder="Qual curso você procura?"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <button className="btn yellow">Buscar</button>
    </form>
  );
  return (
    <>
      {home && (
        <section className="hero">
          <div className="wrap">
            <h1>
              Segurança do trabalho
              <br />
              <em>começa aqui.</em>
            </h1>
            <p>
              Explore cursos gratuitos de segurança do trabalho, engenharia e
              qualificação profissional.
            </p>
            {search}
          </div>
        </section>
      )}
      <section
        className={"wrap catalog " + (!home ? "full" : "")}
        id="catalogo"
      >
        {!home && (
          <div className="spread listing">
            <h1>Catálogo de cursos</h1>
            {search}
          </div>
        )}
        <div className="spread section-title">
          <h2>
            {home
              ? "Explore os cursos"
              : filtered.length +
                " " +
                (filtered.length === 1 ? "curso" : "cursos")}
          </h2>
          <button
            className={"btn line filters " + (filter ? "tinted" : "")}
            onClick={() => setFilter(!filter)}
            aria-expanded={filter}
          >
            <SlidersHorizontal />
            Filtros{count ? " • " + count : ""}
          </button>
        </div>
        <div className="tabs">
          {["Todos", ...categories].map((c) => (
            <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>
        {filter && (
          <div className="row filterrow">
            <Field label="Modalidade">
              <Select
                label="Modalidade"
                options={["Todas", ...modes]}
                value={mode}
                onChange={setMode}
              />
            </Field>
            {v.tags.length > 0 && (
              <Field label="Tag">
                <select value={tag} onChange={(e) => setTag(e.target.value)}>
                  <option value="">Todas as tags</option>
                  {v.tags.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Ordenar por">
              <Select
                label="Ordenar por"
                options={["Destaques", "Nome de A a Z", "Menor duração"]}
                value={order}
                onChange={setOrder}
              />
            </Field>
            <button className="link" onClick={clear}>
              Limpar filtros
            </button>
          </div>
        )}
        {query && (
          <div className="row results" role="status">
            {filtered.length}{" "}
            {filtered.length === 1 ? "resultado" : "resultados"} para “{query}”{" "}
            <button onClick={() => setQuery("")} aria-label="Limpar busca">
              <X size={17} />
            </button>
          </div>
        )}
        {!v.courses.length ? (
          <Empty>
            <h3>Novas turmas em preparação</h3>
            <p>Quer organizar um treinamento para sua equipe?</p>
            <a className="btn" href="/empresas">
              Falar com a escola
            </a>
          </Empty>
        ) : filtered.length ? (
          <div className="cards">
            {filtered.map((c) => (
              <CourseCard c={c} v={v} key={c.id} />
            ))}
          </div>
        ) : (
          <Empty>
            <h3>Nenhum curso encontrado</h3>
            <p>Tente outro nome ou uma categoria diferente.</p>
            <button className="btn" onClick={clear}>
              Ver todos os cursos
            </button>
          </Empty>
        )}
        {v.demo && (
          <p className="caption">
            Ambiente local de demonstração. Os cursos e as cargas horárias são
            exemplos para teste.
          </p>
        )}
      </section>
      <section className="wrap enterprise">
        <div>
          <h2>Treinamentos para empresas</h2>
          <p>Organize uma turma de acordo com as necessidades da sua equipe.</p>
          <a className="btn yellow" href="/empresas">
            Organizar uma turma
          </a>
        </div>
      </section>
    </>
  );
}
export function Detail({
  v,
  course: c,
  preview = false,
}: {
  v: View;
  course: Course;
  preview?: boolean;
}) {
  const e = v.mine.find((i) => i.cid === c.id),
    job = useJob();
  const groups = [...new Set(c.lessons.map((l) => l.module))];
  const student = v.user?.role === "student",
    group = c.access === "group";
  const enrolled = e?.status === "active";
  const btn = e
    ? enrolled
      ? e.completed
        ? "Revisar curso"
        : e.last
          ? "Continuar curso"
          : "Começar curso"
      : tally(e).state
    : group
      ? "Organizar uma turma"
      : c.access === "request"
        ? "Solicitar acesso"
        : "Quero me matricular";
  async function enroll() {
    if (group && !e)
      return location.assign("/empresas?curso=" + encodeURIComponent(c.title));
    if (!v.user) return location.assign("/entrar?voltar=/cursos/" + c.slug);
    if (!student) return location.assign("/admin/cursos/" + c.id);
    if (e) return location.assign(enrolled ? openLesson(e) : "/portal");
    show(await api("enroll", { id: c.id }));
  }
  return (
    <section className="wrap page detail">
      <div className="crumb">
        <a href="/cursos">Cursos</a>
        <ChevronRight size={16} />
        {c.category}
      </div>
      <div className="split">
        <div>
          <h1>{c.title || "Curso sem título"}</h1>
          <p className="lead">{c.summary}</p>
          <TagList v={v} c={c} />
          <Meta c={c} />
          {!preview && (
            <a className="btn yellow wide mobile-offer" href="#matricula">
              {v.user && !student && !group ? "Editar curso" : btn}
            </a>
          )}
          {c.demo && (
            <p className="notice warn">
              <ShieldCheck />
              Demonstração do portal. Este conteúdo não substitui treinamento
              regulamentado.
            </p>
          )}
          <h2>Conteúdo do curso</h2>
          {groups.map((m, i) => (
            <details className="program" open={i === 0} key={m}>
              <summary>{m}</summary>
              {c.lessons
                .filter((l) => l.module === m)
                .map((l) => (
                  <p key={l.id}>
                    <BookOpen size={17} />
                    {l.title}
                    {!l.required ? " • Opcional" : ""}
                  </p>
                ))}
            </details>
          ))}
          {c.exams.length > 0 && (
            <>
              <h2>Provas</h2>
              {c.exams.map((x) => (
                <p key={x.id}>
                  <b>{x.title}</b> ·{" "}
                  {x.module ? "Após " + x.module : "Final do curso"} · mínimo{" "}
                  {x.pass}/100 ·{" "}
                  {x.limit
                    ? x.limit + (x.limit === 1 ? " tentativa" : " tentativas")
                    : "tentativas ilimitadas"}
                </p>
              ))}
            </>
          )}
          <h2>Para quem é o curso</h2>
          <p>{c.audience || "Público em geral."}</p>
          <h3>Requisitos</h3>
          <p>{c.requirements || "Sem pré-requisitos."}</p>
          <h3>Conclusão e certificado</h3>
          <p>
            {group && !c.lessons.some((l) => l.required)
              ? "Combine os critérios com a equipe da escola."
              : "Conclua as aulas obrigatórias" +
                (c.exams.length ? " e passe nas provas online" : "") +
                (c.review ? " e obtenha aprovação na avaliação externa" : "") +
                (c.practical ? " e cumpra a etapa prática" : "") +
                "."}{" "}
            {certificateText}
          </p>
        </div>
        <aside className="surface offer" id="matricula">
          <img src={c.cover} alt="" />
          <div>
            <Mode mode={c.mode} />
            <h2>Gratuito</h2>
            <p>
              <GraduationCap />
              {c.language}
            </p>
            <p>
              <Clock3 />
              {c.duration}
            </p>
            <p>
              <BookOpen />
              {c.lessons.length} {c.lessons.length === 1 ? "aula" : "aulas"}
            </p>
            <button
              disabled={preview || job.busy}
              className="btn yellow wide"
              onClick={() => job.run(enroll)}
            >
              {preview
                ? "Prévia do aluno"
                : v.user && !student && !group
                  ? "Editar curso"
                  : btn}
            </button>
            {group &&
              !e &&
              c.lessons.some((l) => l.required) &&
              (!v.user || student) && (
                <button
                  className="btn line wide cohortAccess"
                  disabled={preview || job.busy}
                  onClick={() =>
                    job.run(async () => {
                      if (!v.user)
                        return location.assign(
                          "/entrar?voltar=/cursos/" + c.slug,
                        );
                      show(await api("enroll", { id: c.id }));
                    })
                  }
                >
                  Já tenho turma · Pedir acesso
                </button>
              )}
            {job.note}
            {!v.user && !group && (
              <small>
                Já é aluno?{" "}
                <a className="link" href={"/entrar?voltar=/cursos/" + c.slug}>
                  Entrar na conta
                </a>
              </small>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
function Auth({ v, args }: { v: View; args: Args }) {
  const a = v.path[0],
    login = a === "entrar",
    register = a === "cadastro",
    job = useJob();
  const [challenge, setChallenge] = useState<any>(null),
    [reset, setReset] = useState(false);
  const back = /^\/(cursos|portal|admin)(\/[a-z0-9-]+)*$/.test(
    args.voltar || "",
  )
    ? args.voltar
    : "";
  const suffix = back
    ? "?voltar=" +
      encodeURIComponent(back) +
      (args.salvar ? "&salvar=" + encodeURIComponent(args.salvar) : "")
    : "";
  async function handle(r: any) {
    if (r.mfa || r.pending) {
      setChallenge(r);
      return;
    }
    if (r.reset) {
      setReset(true);
      return;
    }
    if (
      r.go === "/portal" &&
      args.salvar &&
      v.courses.some((c) => c.id === args.salvar)
    )
      await api("favorite", { id: args.salvar, value: true });
    location.assign(back && r.go === "/portal" ? back : r.go);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    job.run(async () =>
      handle(
        await api(login ? "login" : register ? "register" : "recover", body),
      ),
    );
  }
  return (
    <div className="wrap narrow page">
      <div className="surface formpanel">
        <h1>
          {reset
            ? "Senha alterada"
            : challenge?.mfa
              ? "Autenticação em duas etapas"
              : challenge
                ? "Verifique o e-mail"
                : login
                  ? "Entrar na EPREST"
                  : register
                    ? "Criar conta"
                    : "Recuperar senha"}
        </h1>
        {reset ? (
          <a className="btn wide" href={"/entrar" + suffix}>
            Entrar
          </a>
        ) : (
          <>
            <form className="stack" onSubmit={submit}>
              <div className="stack" hidden={!!challenge}>
                {register && (
                  <>
                    <IdentityFields />
                    {v.demo && (
                      <small>
                        Ambiente de demonstração. Use apenas dados fictícios.
                      </small>
                    )}
                  </>
                )}
                <Field label="E-mail">
                  <input
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                  />
                </Field>
                <Field label={login || register ? "Senha" : "Nova senha"}>
                  <input
                    name="password"
                    type="password"
                    minLength={login ? undefined : 8}
                    maxLength={128}
                    required
                    autoComplete={login ? "current-password" : "new-password"}
                    placeholder={login ? undefined : "Mínimo de 8 caracteres"}
                  />
                </Field>
                {login && (
                  <a className="link" href={"/recuperar-senha" + suffix}>
                    Esqueci minha senha
                  </a>
                )}
                {register && <Acceptance />}
              </div>
              {challenge && (
                <>
                  {challenge.qr && (
                    <>
                      <p>
                        Escaneie no seu aplicativo autenticador ou digite a
                        chave.
                      </p>
                      <img
                        width="190"
                        src={challenge.qr}
                        alt="QR de configuração do autenticador"
                      />
                      <code>{challenge.secret}</code>
                    </>
                  )}
                  <p>
                    {challenge.mfa
                      ? "Use o código do aplicativo autenticador."
                      : challenge.local
                        ? "Teste local • código simulado de e-mail • " +
                          challenge.local
                        : "Se o endereço for elegível, consulte o código enviado por e-mail."}
                  </p>
                  <Field label="Código de 6 dígitos">
                    <input
                      name="code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      required
                      autoComplete="one-time-code"
                    />
                  </Field>
                  <button
                    type="button"
                    className="link"
                    onClick={() => setChallenge(null)}
                  >
                    Voltar
                  </button>
                </>
              )}
              {job.note}
              <button className="btn wide" disabled={job.busy}>
                {job.busy
                  ? "Aguarde…"
                  : challenge
                    ? "Confirmar"
                    : login
                      ? "Entrar"
                      : register
                        ? "Criar conta"
                        : "Enviar código"}
              </button>
            </form>
            <p>
              {login ? "Primeiro acesso? " : ""}
              <a
                className="link"
                href={(login ? "/cadastro" : "/entrar") + suffix}
              >
                {login ? "Criar uma conta" : "Voltar ao login"}
              </a>
            </p>
            {!challenge && (login || register) && (
              <GoogleEntry client={v.school.google} finish={handle} />
            )}
            {v.demo && login && !challenge && (
              <div className="demo demoV4">
                <b>Testar a versão local</b>
                <p>
                  Escolha uma conta para testar. Use apenas dados fictícios.
                </p>
                <div className="row">
                  {v.previews.map(({ id, name, role }) => (
                    <button
                      key={id}
                      className="btn line"
                      disabled={job.busy}
                      onClick={() =>
                        job.run(async () => handle(await api("demo", { id })))
                      }
                    >
                      <strong>{roleLabels[role]}</strong>
                      <small>{name.split(" ")[0]}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
function Institution({ v }: { v: View }) {
  if (v.path[0] === "conta") return <Account v={v} />;
  return v.path[0] === "a-escola" ? <School v={v} /> : <Policies v={v} />;
}
