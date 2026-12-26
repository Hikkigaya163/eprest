"use client";
import { CheckCircle2, ChevronRight, ClipboardCheck, Info } from "lucide-react";
import type { View } from "@/lib/model";
import { initial } from "@/lib/shared";
export function Launch({ v }: { v: View }) {
  const launch = v.launch!;
  const s = v.school;
  const list: [string, string, boolean, string][] = [
    [
      "Ambiente",
      v.hosted
        ? "Servidor em modo privado."
        : v.demo
          ? "Demonstração local com contas de teste."
          : "Instalação privada local.",
      v.hosted,
      "/admin/configuracoes",
    ],
    [
      "Identificação da escola",
      s.school === initial.school
        ? "Confira a razão social e os dados do rodapé."
        : s.school,
      Boolean(s.cnpj && s.privacy && s.school !== initial.school),
      "/admin/configuracoes",
    ],
    [
      "Cursos disponíveis",
      launch.count
        ? launch.count + " no catálogo público."
        : "Publique seu primeiro curso.",
      !!launch.count,
      "/admin/cursos",
    ],
    [
      "E-mail de acesso",
      launch.email
        ? "Remetente configurado. Confira a entrega."
        : "Ative o Resend antes de abrir inscrições.",
      launch.email,
      "/admin/emails",
    ],
    [
      "Teste de entrega",
      launch.delivered
        ? "Há um teste com entrega registrada."
        : "Envie um teste e consulte a entrega.",
      launch.delivered,
      "/admin/emails?aba=Envios",
    ],
    [
      "Avisos internos",
      launch.alerts
        ? "Destinatários definidos."
        : "Os pedidos ficam disponíveis no painel.",
      launch.alerts,
      "/admin/emails",
    ],
    [
      "WhatsApp · opcional",
      s.whatsapp ? "Botão disponível no site." : "O botão está oculto.",
      !!s.whatsapp,
      "/admin/configuracoes",
    ],
    [
      "Google · opcional",
      s.google
        ? "ID configurado. Valide com uma conta de teste."
        : "Cadastro externo desligado.",
      !!s.google,
      "/admin/configuracoes",
    ],
  ];
  return (
    <div className="stack">
      <p>
        Confira as configurações antes de convidar alunos. Cada item leva à área
        de ajuste. Esta tela não publica o site nem altera o domínio.
      </p>
      <div className="readyPanel">
        {list.map(([title, desc, ok, href]) => (
          <a href={href} className={ok ? "done" : ""} key={title}>
            {ok ? (
              <CheckCircle2 aria-label="Configurado" />
            ) : (
              <Info aria-label="Conferir" />
            )}
            <div>
              <b>{title}</b>
              <small>{desc}</small>
            </div>
            <ChevronRight size={17} />
          </a>
        ))}
      </div>
      <section className="surface panel stack">
        <h3 className="row">
          <ClipboardCheck />
          Conferência final
        </h3>
        <p>
          Faça uma matrícula de teste, complete uma prova e confirme se o pedido
          de certificado chega ao painel. Teste também a recuperação de senha e
          uma resposta por e-mail.
        </p>
        <p>
          Confira os direitos de uso das imagens e aulas, os requisitos de cada
          curso, as legendas, os dados da empresa e os prazos de retenção.
          Guarde um backup e teste a restauração em outra base.
        </p>
        <div className="row">
          <a className="link" href="/termos">
            Termos de uso
          </a>
          <a className="link" href="/privacidade">
            Privacidade
          </a>
          <a className="link" href="/cookies">
            Cookies
          </a>
          <a className="link" href="/cursos-gratuitos">
            Campanha
          </a>
        </div>
      </section>
    </div>
  );
}
