"use client";
import { useState, useEffect } from "react";
import { Phone, Mail, MessageCircle, ShieldCheck } from "lucide-react";
import type { View } from "@/lib/model";
import {
  phoneMask,
  revision,
  certificateText,
  type PublicSettings,
} from "@/lib/shared";

export function WhatsApp({ s }: { s: PublicSettings }) {
  if (!s.whatsapp) return null;
  return (
    <a
      className="whatsapp"
      title="Fale com a EPREST pelo WhatsApp"
      aria-label="Abrir conversa com a EPREST no WhatsApp em nova janela"
      target="_blank"
      rel="noopener noreferrer"
      href={
        "https://wa.me/55" +
        s.whatsapp +
        "?text=" +
        encodeURIComponent(s.greeting)
      }
    >
      <MessageCircle size={30} strokeWidth={2} />
      <Phone size={14} fill="currentColor" />
    </a>
  );
}
export function Contact({ s }: { s: PublicSettings }) {
  return (
    <div className="contactLinks">
      {s.contactNote && <p>{s.contactNote}</p>}
      <a className="row link" href={"mailto:" + s.publicEmail}>
        <Mail size={16} />
        {s.publicEmail}
      </a>
      {s.publicPhone && (
        <a className="row link" href={"tel:+55" + s.publicPhone}>
          <Phone size={16} />
          {phoneMask(s.publicPhone)}
        </a>
      )}
    </div>
  );
}
const terms = [
  [
    "O que oferecemos",
    "A EPREST oferece cursos gratuitos de segurança do trabalho, engenharia e formação profissional. Consulte a modalidade, o conteúdo, a duração de referência, os requisitos e as atividades práticas de cada curso antes da matrícula. O contato para organizar uma turma depende de confirmação da escola. Não há pagamentos, assinaturas ou cobranças pelo portal. Se receber um pedido de pagamento em nome do site, procure a equipe pelo canal de atendimento.",
  ],
  [
    "Uso da conta",
    "Informe nome completo, CPF, e-mail e telefone próprios e atualizados. Guarde sua senha e seus códigos de verificação. A conta é individual. O login pelo Google também exige completar o cadastro na primeira entrada. Se você precisar de representação ou assistência para contratar, peça ao responsável que fale com a escola antes de informar dados.",
  ],
  [
    "Matrícula e conteúdo",
    "Alguns cursos têm acesso direto e outros dependem da escola. A equipe pode pedir informações para confirmar a turma. Uma matrícula conserva a versão do curso que estava publicada na entrada. O conteúdo pode ser revisto. A escola poderá interromper o acesso para manutenção ou correção de informações.",
  ],
  [
    "Aulas, avaliações e revisão",
    "Marque como concluídas somente as aulas que realizou. A barra mostra as aulas obrigatórias, sem atestar presença. Se houver prova, confira a nota mínima e o limite de tentativas antes de enviar. As objetivas são corrigidas pelo sistema, as escritas pela equipe. Cada questão tem o mesmo peso. A média é arredondada ao inteiro mais próximo. Para contestar uma nota ou pedir revisão humana, envie uma dúvida pela aula ou escreva à escola indicando o curso e a tentativa.",
  ],
  [
    "Conclusão e certificado",
    "A conclusão depende das aulas obrigatórias, da aprovação nas provas aplicáveis e das validações externas indicadas no curso. " +
      certificateText +
      " A equipe poderá pedir correções. A conclusão online, por si só, não autoriza a realização de atividades de risco.",
  ],
  [
    "Uso dos materiais e conduta",
    "Você pode usar as aulas e anexos para estudo individual. Não compartilhe sua conta, redistribua material sem autorização, simule presença, envie respostas de terceiros ou tente acessar informações de outra pessoa. Não inclua dados pessoais de terceiros ou documentos sigilosos em dúvidas e respostas.",
  ],
  [
    "Atendimento, suspensão e encerramento",
    "A escola pode suspender acessos em caso de fraude, uso indevido ou risco à conta. Para esclarecer o motivo, contestar uma medida ou solicitar o encerramento, envie mensagem pelo canal de contato. A exclusão remove o histórico ativo. Antes de pedir, guarde o que precisa e verifique as solicitações de certificado em andamento.",
  ],
  [
    "Condições de uso e alterações",
    "Use um navegador atualizado e conexão estável. Confirme a gravação de aulas e o envio das provas antes de fechar a tela. Alterações relevantes destas condições serão comunicadas pela escola. Permanecem preservados os direitos legais aplicáveis ao usuário. Dúvidas sobre o serviço podem ser encaminhadas aos contatos desta página.",
  ],
];
const privacy = [
  [
    "Matrícula e identificação",
    "No cadastro pedimos nome completo, CPF, telefone com DDD e e-mail. Precisamos desses dados para criar uma conta individual, evitar cadastros duplicados, confirmar o acesso, identificar pedidos de certificado e entrar em contato sobre sua participação. A verificação matemática do CPF não verifica quem é seu titular nem consulta a Receita Federal. A data de nascimento é solicitada ao pedir o certificado.",
  ],
  [
    "Acesso e autenticação",
    "No cadastro por e-mail, guardamos uma representação protegida da senha e códigos de verificação com validade limitada. Para gestores também usamos segundo fator. Se optar pelo Google, recebemos o identificador da conta, o e-mail verificado e o nome disponível. O portal não recebe a senha do Google. Registramos a versão e a data de aceite dos termos nos novos cadastros. Para reduzir abusos, limitamos as tentativas de acesso e de envio de formulários com identificadores derivados do endereço de rede ou do e-mail. Os contadores expiram em minutos e são limpos periodicamente. A hospedagem também pode manter registros técnicos de acesso para operação e segurança.",
  ],
  [
    "Estudo e acompanhamento",
    "Registramos cursos salvos, versão da matrícula, posição do vídeo, última página da apostila, aulas concluídas, datas, tentativas, respostas de prova, notas, comentários da equipe e eventuais referências de prática. As páginas das apostilas exibem um código da matrícula para identificar cópias. Usamos essas informações para retomar atividades e verificar a conclusão. Você pode pedir explicações e revisão humana da correção automática.",
  ],
  [
    "Certificados e atendimento",
    "Ao solicitar um certificado, você confirma nome, CPF, telefone, e-mail e nascimento. Juntamos esses dados ao curso e à data de conclusão da matrícula. A equipe consulta o pedido para analisar e organizar a emissão externa. Registramos o acesso administrativo aos dados. Ao solicitar uma turma, recebemos nome, empresa, telefone, e-mail, local, número de participantes e mensagem. Não envie documentos sensíveis em campos livres.",
  ],
  [
    "Por que usamos os dados",
    "Para oferecer o serviço pedido, a base prevista é a execução do vínculo educacional e dos procedimentos solicitados pelo titular. A proteção das contas, a prevenção de abusos e a auditoria podem se apoiar em interesse legítimo, após avaliação da necessidade, impacto e salvaguardas. Obrigações legais ou regulatórias e o exercício regular de direitos podem exigir registros específicos. Se um uso adicional depender de consentimento, a escola deverá solicitá-lo separadamente e permitir sua revogação.",
  ],
  [
    "Quem tem acesso",
    "Os alunos acessam o próprio portal. Admins e Owners acompanham matrículas, atendimento, provas e pedidos. Só Owners administram integrações e leem a caixa de entrada do provedor. A instalação usa armazenamento local ou infraestrutura contratada pela escola. Se habilitado, o Resend processa endereços, mensagens e situação de entrega. Google e WhatsApp são opções externas. Ao abri-las, os provedores podem tratar dados de conexão e da conta segundo suas políticas, inclusive fora do Brasil. As condições de transferência e os contratos devem ser avaliados pela escola conforme a instalação.",
  ],
  [
    "Proteção e retenção",
    "O CPF, o telefone de perfil, o nascimento e a ficha do certificado são protegidos por criptografia na base. Nome e e-mail são acessíveis para operação do portal. Sessões duram até 12 horas. Códigos valem 15 minutos. O histórico local de e-mails é limpo nos novos envios após 90 dias. A conta, matrículas, atividades, solicitações e auditoria permanecem na base ativa até exclusão ou revisão pela escola. Pedidos de turma sem conta, backups, mensagens no provedor e arquivos externos precisam de revisão separada. A escola pode manter registros necessários a obrigações legais ou à defesa de direitos pelo período aplicável. Se suspeitar de um incidente de segurança ou precisar de suporte de acessibilidade, informe a equipe pelo canal desta página.",
  ],
  [
    "Seus direitos",
    "Você pode pedir confirmação e acesso, correção, informações sobre compartilhamento, portabilidade quando aplicável, revisão de decisões automatizadas, anonimização, bloqueio ou eliminação de dados desnecessários ou tratados irregularmente. Também pode se opor a tratamento irregular, solicitar a eliminação de dados tratados com consentimento e revogar consentimento quando usado. Use o canal abaixo, de preferência com o e-mail cadastrado. Podemos pedir confirmação proporcional da identidade antes de divulgar ou alterar informações. Não envie sua senha. Também é possível peticionar à ANPD.",
  ],
  [
    "Crianças e adolescentes",
    "A escola deve considerar o melhor interesse de crianças e adolescentes. Antes de cadastrar um menor, procure o atendimento para avaliar a modalidade, as condições de participação e a necessidade de atuação de responsável legal. Se identificar cadastro indevido, peça a revisão por este canal.",
  ],
];
const cookies = [
  [
    "O que fica no navegador",
    "O portal usa um cookie para manter sua sessão e armazenamento local para lembrar o tema e a leitura deste aviso. Não instalamos pixels de anúncio, publicidade comportamental ou ferramentas de análise de terceiros nesta versão.",
  ],
  [
    "Sessão necessária • eprest",
    "Depois de entrar, o navegador recebe um identificador aleatório que permite ao servidor reconhecer a sessão. Ele é restrito ao site, marcado como HttpOnly, SameSite Lax e Secure em HTTPS. Expira em até 12 horas. O botão Sair encerra a sessão e remove o cookie. Bloquear esse item impede o acesso ao portal autenticado.",
  ],
  [
    "Preferência visual • eprest:theme",
    "Ao alternar entre os modos claro e escuro, guardamos a escolha no armazenamento local do navegador. Ela permanece até você trocá-la, apagar os dados do site ou usar o botão abaixo. Não usamos a preferência para identificar visitantes em outros sites.",
  ],
  [
    "Leitura do aviso • eprest:aviso",
    "Ao tocar em Entendi, o navegador guarda a versão do aviso no armazenamento local. Essa escolha só evita a repetição do aviso e não autoriza marketing. Use o botão abaixo para apagar as preferências.",
  ],
  [
    "Serviços externos",
    "O recurso de login do Google só é carregado ao escolher continuar com o Google. O WhatsApp abre em outro site ou aplicativo quando você toca no botão. Esses serviços podem usar seus próprios cookies e identificadores. As políticas dos respectivos provedores se aplicam a essas interações.",
  ],
  [
    "Suas opções",
    "Você pode excluir dados do site ou bloquear cookies nas configurações do navegador. Em um aparelho compartilhado, saia da conta ao terminar. Caso o portal passe a usar ferramentas opcionais de medição ou publicidade, a escola deverá revisar este aviso e oferecer as escolhas necessárias antes da ativação.",
  ],
];
export function Policies({ v }: { v: View }) {
  const [message, set] = useState(""),
    a = v.path[0],
    s = v.school;
  const pages = [
    ["termos", "Termos de uso"],
    ["privacidade", "Política de privacidade"],
    ["cookies", "Cookies e preferências"],
  ];
  return (
    <article className="wrap page legalPage">
      <div className="eyebrow">EPREST · Versão {revision}</div>
      <h1>{pages.find(([id]) => id === a)?.[1]}</h1>
      <p>
        Responsável pelo portal • {s.school}
        {s.cnpj && " · CNPJ " + s.cnpj}
      </p>
      <nav className="row">
        {pages.map(([id, label]) => (
          <a
            className="link"
            aria-current={id === a ? "page" : undefined}
            key={id}
            href={"/" + id}
          >
            {label}
          </a>
        ))}
      </nav>
      {v.demo && (
        <p className="notice warn">
          Ambiente de demonstração. Use somente dados fictícios. As contas de
          teste têm acesso direto e não há emissão de documentos oficiais.
        </p>
      )}
      {(a === "termos" ? terms : a === "privacidade" ? privacy : cookies).map(
        ([title, body]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ),
      )}
      {a === "cookies" && (
        <div>
          <button
            className="btn line"
            onClick={() => {
              try {
                localStorage.removeItem("eprest:theme");
                localStorage.removeItem("eprest:aviso");
                document.documentElement.dataset.theme = "light";
                set("Preferência removida.");
              } catch {
                set("Use as configurações do navegador para limpar os dados.");
              }
            }}
          >
            Limpar preferências deste navegador
          </button>
          <p role="status">{message}</p>
        </div>
      )}
      <section className="surface panel">
        <h3 className="row">
          <ShieldCheck />
          Atendimento de privacidade
        </h3>
        <a className="link" href={"mailto:" + s.privacy}>
          {s.privacy}
        </a>
        <Contact s={s} />
      </section>
      <p className="row">
        <a
          className="link"
          href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm"
          rel="noreferrer"
          target="_blank"
        >
          Lei Geral de Proteção de Dados ↗
        </a>
        <a
          className="link"
          href="https://www.gov.br/anpd/pt-br"
          target="_blank"
          rel="noreferrer"
        >
          ANPD ↗
        </a>
      </p>
    </article>
  );
}

export function CookieNote() {
  const [open, show] = useState(false);
  useEffect(() => {
    try {
      show(localStorage.getItem("eprest:aviso") !== revision);
    } catch {
      show(true);
    }
  }, []);
  if (!open) return null;
  return (
    <aside className="preferences" aria-label="Uso de cookies">
      <div className="wrap">
        <p>
          Usamos um cookie para manter sua sessão e guardamos suas preferências
          neste navegador. Não usamos rastreadores de publicidade.{" "}
          <a href="/cookies">Cookies e preferências</a>
        </p>
        <button
          type="button"
          className="btn line"
          onClick={() => {
            try {
              localStorage.setItem("eprest:aviso", revision);
            } catch {}
            show(false);
          }}
        >
          Entendi
        </button>
      </div>
    </aside>
  );
}
