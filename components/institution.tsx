"use client";
import { useState } from "react";
import {
  ArrowRight,
  Mail,
  Phone,
  Moon,
  Sun,
  ClipboardCheck,
  BookOpen,
  MonitorPlay,
  UsersRound,
  MapPin,
  GraduationCap,
} from "lucide-react";
import { type Course, type View, openLesson } from "@/lib/model";
import { api, Brand, Field, Meta, useJob, show } from "./ui";

export function ThemeButton() {
  return (
    <button
      className="icon theme"
      onClick={() => {
        const html = document.documentElement;
        html.dataset.theme = html.dataset.theme === "dark" ? "light" : "dark";
        try {
          localStorage.setItem("eprest:theme", html.dataset.theme);
        } catch {}
      }}
    >
      <span className="night">
        <Moon />
        <span className="sr-only">Ativar modo escuro</span>
      </span>
      <span className="day">
        <Sun />
        <span className="sr-only">Ativar modo claro</span>
      </span>
    </button>
  );
}

function Contact() {
  return (
    <div className="row contact">
      <a className="link row" href="mailto:eprest.prevencao@gmail.com">
        <Mail size={17} />
        eprest.prevencao@gmail.com
      </a>
      <a className="link row" href="tel:+551144731319">
        <Phone size={17} />
        (11) 4473-1319
      </a>
    </div>
  );
}
function Faq({ items }: { items: string[][] }) {
  return (
    <section className="wrap story faq">
      <div>
        <span className="eyebrow">Antes de começar</span>
        <h2>Perguntas frequentes</h2>
      </div>
      <div>
        {items.map(([title, text]) => (
          <details key={title}>
            <summary>{title}</summary>
            <p>{text}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
function Join({ v, c }: { v: View; c?: Course }) {
  const job = useJob();
  const e = v.mine.find((e) => e.cid === c?.id);
  const back = "/cursos/" + c?.slug;
  if (!c)
    return (
      <a className="btn yellow" href="#escolher">
        Escolher meu curso <ArrowRight />
      </a>
    );
  if (c.access === "group")
    return (
      <a
        className="btn yellow"
        href={"/empresas?curso=" + encodeURIComponent(c.title)}
      >
        Pedir turma gratuita <ArrowRight />
      </a>
    );
  if (!v.user)
    return (
      <a className="btn yellow" href={"/cadastro?voltar=" + back}>
        Criar conta grátis <ArrowRight />
      </a>
    );
  if (v.user.role !== "student")
    return (
      <a className="btn yellow" href={back}>
        Ver página do curso <ArrowRight />
      </a>
    );
  if (e)
    return (
      <a
        className="btn yellow"
        href={e.status === "active" ? openLesson(e) : "/portal"}
      >
        {e.status === "active" ? "Ir para as aulas" : "Consultar matrícula"}
        <ArrowRight />
      </a>
    );
  return (
    <div>
      <button
        className="btn yellow"
        disabled={job.busy}
        onClick={() =>
          job.run(async () => show(await api("enroll", { id: c.id })))
        }
      >
        {c.access === "open" ? "Começar agora" : "Solicitar acesso gratuito"}
        <ArrowRight />
      </button>
      {job.note}
    </div>
  );
}
export function Campaign({ v }: { v: View }) {
  const c = v.courses.find((c) => c.slug === v.path[1]);
  const group = c?.access === "group";
  const featured = [...v.courses]
    .sort((a, b) => Number(b.access === "open") - Number(a.access === "open"))
    .slice(0, 3);
  return (
    <>
      <header className="wrap header campaignNav">
        <Brand />
        <div className="row">
          <ThemeButton />
          <a
            href={
              v.user
                ? v.user.role === "student"
                  ? "/portal"
                  : "/admin"
                : "/entrar" + (c ? "?voltar=/cursos/" + c.slug : "")
            }
            className="link"
          >
            {v.user
              ? v.user.role === "student"
                ? "Meu portal"
                : "Administração"
              : "Já tenho conta"}
          </a>
        </div>
      </header>
      <main className="campaign">
        <section className="pitch">
          <img
            src={c?.cover || "/fotos/estudo.webp"}
            alt=""
            fetchPriority="high"
          />
          <div className="wrap">
            <div className="pitchText">
              <span className="eyebrow">
                {c ? "Curso gratuito · " + c.mode : "Cursos gratuitos · EPREST"}
              </span>
              <h1>
                {c ? (
                  c.title
                ) : (
                  <>
                    Segurança do trabalho <em>no seu ritmo.</em>
                  </>
                )}
              </h1>
              <p>
                {c
                  ? c.summary
                  : "Da escolha do EPI ao registro de uma inspeção, leve as dúvidas da sua rotina para a aula. Estude online e acompanhe cada etapa no seu portal."}
              </p>
              {c && <Meta c={c} />}
              <Join v={v} c={c} />
              <small>
                {c?.demo
                  ? "Demonstração do portal, sem certificação oficial."
                  : group
                    ? "Datas e local a combinar com a escola."
                    : c?.access === "request"
                      ? "A equipe da escola analisa o pedido de matrícula."
                      : "Acesso gratuito · Estude pelo celular ou pelo computador"}
              </small>
            </div>
          </div>
        </section>
        {c ? (
          <section className="wrap story courseAd">
            <div>
              <span className="eyebrow">Por dentro do curso</span>
              <h2>O que você vai estudar</h2>
              {[...new Set(c.lessons.map((l) => l.module))].map((m) => (
                <details className="program" key={m} open>
                  <summary>{m}</summary>
                  {c.lessons
                    .filter((l) => l.module === m)
                    .map((l) => (
                      <p key={l.id}>
                        <BookOpen size={16} />
                        {l.title}
                      </p>
                    ))}
                </details>
              ))}
              <a className="link row" href={"/cursos/" + c.slug}>
                Ver programa completo <ArrowRight size={16} />
              </a>
            </div>
            <div className="surface panel">
              <h3>Para quem é</h3>
              <p>
                {c.audience ||
                  "Pessoas interessadas em " + c.category.toLowerCase() + "."}
              </p>
              <h3>O que você precisa</h3>
              <p>{c.requirements || "Sem pré-requisitos."}</p>
              {c.exams.length > 0 && (
                <>
                  <h3>Como será a avaliação</h3>
                  {c.exams.map((x) => (
                    <p key={x.id}>
                      {x.title} · {x.module || "Final do curso"} · aprovação a
                      partir de {x.pass}/100.
                    </p>
                  ))}
                </>
              )}
              <h3>Certificado</h3>
              <p>{c.cert}</p>
            </div>
          </section>
        ) : (
          <section id="escolher" className="wrap story">
            <div className="spread">
              <div>
                <span className="eyebrow">Matrícula gratuita</span>
                <h2>Por onde você quer começar?</h2>
              </div>
              <a className="link row" href="/cursos">
                Todos os cursos <ArrowRight size={17} />
              </a>
            </div>
            <div className="three">
              {featured.map((c) => (
                <a
                  key={c.id}
                  className="surface adcourse"
                  href={"/cursos-gratuitos/" + c.slug}
                >
                  <img src={c.cover} alt="" />
                  <div>
                    <span className="category">
                      {c.mode} · {c.duration}
                    </span>
                    <h3>{c.title}</h3>
                    <p>{c.summary}</p>
                    <span className="link row">
                      Conhecer o curso <ArrowRight size={17} />
                    </span>
                  </div>
                </a>
              ))}
            </div>
            {!featured.length && (
              <p>
                A escola está preparando a próxima turma. Entre em contato para
                saber mais.
              </p>
            )}
            {v.demo && (
              <p>
                <small>
                  Catálogo de demonstração. Os exemplos servem para testar o
                  portal e não habilitam para atividades profissionais.
                </small>
              </p>
            )}
          </section>
        )}
        <section className="soft">
          <div className="wrap story">
            <span className="eyebrow">Como funciona</span>
            <h2>
              {group
                ? "Uma turma para a sua equipe"
                : "Da matrícula à última aula"}
            </h2>
            <div className="three">
              {(group
                ? [
                    [
                      "01",
                      "Apresente a equipe",
                      "Indique a cidade, as funções dos participantes e quantas pessoas vão estudar.",
                    ],
                    [
                      "02",
                      "Combine a turma",
                      "A escola analisa a disponibilidade e combina o formato do encontro com você.",
                    ],
                    [
                      "03",
                      "Prepare o encontro",
                      "Confirme local, horário e materiais com a equipe da EPREST antes de reunir o grupo.",
                    ],
                  ]
                : [
                    [
                      "01",
                      "Faça sua matrícula",
                      "Crie sua conta e confirme o e-mail. Abra o curso escolhido e clique em matricular ou solicite acesso à turma.",
                    ],
                    [
                      "02",
                      "Retome de onde parou",
                      "Marque as aulas concluídas e volte pelo portal. Abra o material de apoio ou envie uma dúvida diretamente da aula.",
                    ],
                    [
                      "03",
                      "Confira seu resultado",
                      "Se o curso tiver prova, veja a nota e os comentários em Provas. Ao cumprir todos os requisitos, a conclusão aparece no Histórico.",
                    ],
                  ]
              ).map(([n, title, text]) => (
                <div key={n}>
                  <span className="index">{n}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <Faq
          items={[
            [
              "Todos os cursos são gratuitos?",
              "Sim. A matrícula, as aulas e as provas são gratuitas. Algumas turmas precisam de liberação da escola ou de uma data combinada com a empresa.",
            ],
            [
              "Preciso participar de um encontro presencial?",
              "Confira a modalidade e os requisitos na página do curso. Na formação semipresencial, você estuda a teoria online e combina a etapa prática com a equipe.",
            ],
            [
              "Como funciona o certificado?",
              "Cada curso descreve sua política de certificado. Quando a solicitação estiver disponível, faça o pedido no Histórico após a conclusão. Os cursos de demonstração não emitem certificados oficiais.",
            ],
          ]}
        />
        <section className="wrap closing spread">
          <h2>
            {c
              ? group
                ? "Vamos organizar sua turma?"
                : "Pronto para começar?"
              : "Qual é a próxima habilidade que você quer desenvolver?"}
          </h2>
          <Join c={c} v={v} />
        </section>
      </main>
      <footer>
        <div className="wrap spread footbase">
          <Brand />
          <div className="row">
            <a href="/a-escola">A escola</a>
            <a href="/termos">Termos</a>
            <a href="/privacidade">Privacidade</a>
          </div>
        </div>
      </footer>
    </>
  );
}

export function School() {
  return (
    <>
      <section className="wrap story introStory">
        <div>
          <span className="eyebrow">Sobre a EPREST</span>
          <h1>Escola da Prevenção</h1>
          <p className="lead">
            Quem assume o próximo turno sabe onde encontrar a última inspeção? E
            quando muda a revisão de um projeto, como a equipe fica sabendo?
          </p>
          <p>
            É com perguntas como essas que aproximamos a sala de aula da rotina
            de quem trabalha na indústria, na construção e na gestão de equipes.
            A EPREST reúne cursos gratuitos de segurança do trabalho, engenharia
            e qualificação profissional.
          </p>
          <a href="/cursos" className="btn yellow">
            Explorar cursos <ArrowRight />
          </a>
        </div>
        <img
          alt="Grupo discutindo um exemplo em sala de aula, imagem ilustrativa"
          src="/fotos/equipe.webp"
        />
      </section>
      <section className="soft">
        <div className="wrap story">
          <span className="eyebrow">Nossa proposta</span>
          <h2>Como uma dúvida vira aprendizado</h2>
          <div className="three">
            <div>
              <MonitorPlay />
              <h3>Começar pela situação</h3>
              <p>
                Imagine receber dois desenhos da mesma peça. Em leitura de
                projetos, o ponto de partida é descobrir qual revisão está em
                uso e onde conferir essa informação.
              </p>
            </div>
            <div>
              <BookOpen />
              <h3>Voltar ao material</h3>
              <p>
                Vídeos, textos e guias de apoio permitem rever uma explicação.
                Se uma dúvida persistir, use o botão na própria aula. A equipe
                recebe a pergunta junto com o título da atividade.
              </p>
            </div>
            <div>
              <ClipboardCheck />
              <h3>Explicar uma decisão</h3>
              <p>
                Uma questão pode pedir a identificação de um registro. Outra
                pode pedir que você proponha uma mudança na rotina. Na resposta
                escrita, a equipe lê sua justificativa e devolve um comentário.
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="wrap story team">
        <div>
          <span className="eyebrow">Equipe pedagógica</span>
          <h2>Quem prepara os cursos</h2>
          <p>
            Experiência técnica e elaboração de materiais caminham juntas na
            EPREST. Conheça as áreas de atuação da equipe.
          </p>
        </div>
        <div>
          {[
            [
              "Walter Fonseca",
              "Direção e instrução",
              "Perícia e avaliação, auditoria, gestão, normas ISO e pedagogia empresarial.",
            ],
            [
              "Daniela Nogueira",
              "Instrução e segurança do trabalho",
              "Técnica em segurança do trabalho com atuação em auditoria ISO, NR-10 e NR-35.",
            ],
            [
              "Elda Fonseca",
              "Instrutora líder",
              "Perícia, contabilidade e formação de equipes em ambiente empresarial.",
            ],
            [
              "Amanda Klein",
              "Instrutora líder",
              "Elaboração dos materiais teóricos que acompanham as aulas.",
            ],
          ].map(([name, role, bio]) => (
            <div className="person" key={name}>
              <h3>{name}</h3>
              <span className="category">{role}</span>
              <p>{bio}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="wrap closing spread">
        <div>
          <h2>Vai estudar com sua equipe?</h2>
          <p>
            Conte o que a turma precisa aprender e em qual cidade ela trabalha.
          </p>
        </div>
        <a className="btn yellow" href="/empresas">
          Conhecer as modalidades <ArrowRight />
        </a>
      </section>
      <section className="wrap story">
        <h2>Fale com a escola</h2>
        <Contact />
      </section>
    </>
  );
}

export function Business({
  v,
  args,
}: {
  v: View;
  args: Record<string, string>;
}) {
  const [sent, setSent] = useState(false),
    job = useJob();
  return (
    <>
      <section className="wrap story introStory">
        <div>
          <span className="eyebrow">EPREST para empresas</span>
          <h1>Uma turma que cabe na rotina da sua equipe.</h1>
          <p className="lead">
            A equipe de manutenção trabalha em turnos? Os novos operadores estão
            em unidades diferentes? Conte como o trabalho acontece para
            combinarmos o formato da turma gratuita.
          </p>
          <a href="#turma" className="btn yellow">
            Solicitar uma turma <ArrowRight />
          </a>
        </div>
        <img src="/fotos/6.webp" alt="Equipe em conversa sobre prevenção" />
      </section>
      <section className="soft">
        <div className="wrap story">
          <span className="eyebrow">Formatos de ensino</span>
          <h2>Onde sua equipe vai estudar?</h2>
          <div className="three">
            <div>
              <MonitorPlay />
              <h3>Online</h3>
              <p>
                Para profissionais de turnos diferentes. Cada pessoa tem uma
                conta, avança no próprio ritmo e consulta os registros das aulas
                e das provas.
              </p>
            </div>
            <div>
              <UsersRound />
              <h3>Semipresencial</h3>
              <p>
                Os participantes estudam a teoria no portal. A escola combina
                com a empresa a data e o local da prática e registra a validação
                de cada aluno.
              </p>
            </div>
            <div>
              <MapPin />
              <h3>Na empresa</h3>
              <p>
                Para reunir a equipe no mesmo local. Informe a unidade, os
                horários e as atividades exercidas para que a escola avalie a
                possibilidade do encontro.
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="wrap story companyGrid" id="turma">
        <div>
          <span className="eyebrow">Planeje a turma</span>
          <h2>O que mudou no trabalho?</h2>
          <p>
            Uma nova máquina chegou, o setor cresceu ou a equipe precisa revisar
            os registros de EPI? Descreva a situação em poucas linhas. Se ainda
            não sabe o nome do curso, informe o assunto que quer trabalhar.
          </p>
          <p>
            A solicitação vai para a equipe da EPREST. Aguarde a confirmação da
            escola antes de reservar horários. Não é preciso enviar documentos
            ou listas de funcionários.
          </p>
          <Contact />
        </div>
        <div className="surface formpanel">
          {sent ? (
            <>
              <h2>Solicitação registrada</h2>
              <p>
                {v.demo
                  ? "O pedido está em Administração → Solicitações nesta instalação de teste."
                  : "A equipe recebeu os detalhes da turma no painel."}
              </p>
              <a className="link" href="/cursos">
                Explorar cursos
              </a>
            </>
          ) : (
            <form
              className="stack"
              onSubmit={(ev) => {
                ev.preventDefault();
                const d = Object.fromEntries(new FormData(ev.currentTarget));
                job.run(async () => {
                  await api("group", {
                    name: d.name,
                    email: d.email,
                    subject: d.subject,
                    message:
                      d.city + " • " + d.size + " participantes\n" + d.message,
                  });
                  setSent(true);
                });
              }}
            >
              <h2>Solicitar turma gratuita</h2>
              <Field label="Seu nome e empresa">
                <input name="name" required minLength={2} maxLength={130} />
              </Field>
              <Field label="E-mail para contato">
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={190}
                  defaultValue={v.user?.email}
                />
              </Field>
              <Field label="Curso ou assunto">
                <input
                  name="subject"
                  list="temas"
                  required
                  minLength={2}
                  maxLength={130}
                  defaultValue={args.curso}
                />
                <datalist id="temas">
                  {v.courses.map((c) => (
                    <option value={c.title} key={c.id} />
                  ))}
                </datalist>
              </Field>
              <div className="pair">
                <Field label="Cidade e estado">
                  <input
                    name="city"
                    required
                    maxLength={100}
                    placeholder="São Paulo, SP"
                  />
                </Field>
                <Field label="Nº de participantes">
                  <input
                    name="size"
                    type="number"
                    required
                    min={1}
                    max={99999}
                  />
                </Field>
              </div>
              <Field label="O que a equipe precisa aprender?">
                <textarea
                  name="message"
                  required
                  minLength={2}
                  maxLength={2500}
                  rows={4}
                />
              </Field>
              {job.note}
              <button disabled={job.busy} className="btn">
                Enviar solicitação
              </button>
            </form>
          )}
        </div>
      </section>
      <Faq
        items={[
          [
            "A empresa recebe uma conta de gestão?",
            "Cada participante acessa o próprio portal. A equipe da EPREST gerencia as matrículas e as validações. Se precisar acompanhar uma turma, indique essa necessidade na solicitação.",
          ],
          [
            "Como organizar uma turma com mais de um turno?",
            "Informe quantas pessoas há em cada turno e quais horários funcionam para a equipe. Assim a escola pode avaliar se vale separar os encontros ou combinar estudo online e prática.",
          ],
          [
            "Posso estudar sem participar de uma empresa?",
            "Sim. Acesse o catálogo e escolha um curso com matrícula individual. Algumas modalidades presenciais são organizadas por turma.",
          ],
        ]}
      />
    </>
  );
}
export function Policies({ terms }: { terms: boolean }) {
  const sections = terms
    ? [
        [
          "Seu acesso",
          "Os cursos são gratuitos. Use sua própria conta para que o progresso e as provas fiquem vinculados à sua matrícula. Mantenha a senha e os códigos de verificação em sigilo.",
        ],
        [
          "Aulas e avaliações",
          "A barra de progresso acompanha as aulas obrigatórias que você marcou como concluídas. Consulte a nota mínima e o limite de tentativas em cada prova. A equipe corrige as respostas escritas. Alguns cursos incluem validação de prática ou de atividade externa.",
        ],
        [
          "Histórico e certificados",
          "O registro de conclusão e a emissão de certificado são etapas distintas. Verifique as condições na página do curso. As atividades desta demonstração não geram certificado oficial nem habilitam para o trabalho.",
        ],
        [
          "Materiais e mensagens",
          "Use apenas materiais que você tenha autorização para publicar. Evite incluir dados de colegas ou documentos internos da empresa em perguntas e respostas.",
        ],
      ]
    : [
        [
          "O que fica registrado",
          "O portal registra nome, e-mail, senha protegida, matrículas, progresso, respostas, notas, comentários, solicitações e eventos de acesso. Os pedidos de turma incluem os dados de contato e as informações enviadas no formulário.",
        ],
        [
          "Quem consulta",
          "A equipe administrativa acompanha as matrículas, corrige provas e atende solicitações. O responsável pela instalação pode consultar registros de auditoria. Quando o envio de e-mails está configurado, o serviço de envio recebe o endereço e a mensagem.",
        ],
        [
          "Neste navegador",
          "Um cookie mantém a sessão por até 12 horas. O navegador guarda o tema escolhido e pode guardar o progresso à espera de sincronização. Saia da conta ao terminar em um dispositivo compartilhado.",
        ],
        [
          "Nesta versão local",
          "Os dados permanecem na instalação e em eventuais backups até a remoção pelo responsável. Use informações fictícias para testar. Para corrigir o nome, acesse Minha conta. Para outros pedidos procure quem administra esta instalação.",
        ],
      ];
  return (
    <section className="wrap page prose stack">
      <GraduationCap />
      <h1>{terms ? "Termos de uso" : "Privacidade"}</h1>
      <small>EPREST · Versão local para testes</small>
      {sections.map(([a, b]) => (
        <div key={a}>
          <h2>{a}</h2>
          <p>{b}</p>
        </div>
      ))}
      <Contact />
    </section>
  );
}
