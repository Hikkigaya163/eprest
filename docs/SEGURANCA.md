# EPREST v5.2 · Revisão dos 33 itens

**Decisão para a abertura** — A versão pode ser testada localmente com dados fictícios. Para abrir inscrições, valide primeiro o ambiente da VPS, os conteúdos e as obrigações da escola. Este roteiro registra o que o software faz e o que exige uma decisão humana. Ele não atesta conformidade jurídica, segurança absoluta ou acessibilidade integral.

## 1. Privacidade, direitos e experiência de uso

| Nº | Item da imagem | Como a v5.2 trata o assunto | Ação da escola |
| --- | --- | --- | --- |
| 1 | Política de privacidade | Em /privacidade, descreve identificação, finalidade, acesso, fornecedores, retenção e direitos. | Conferir as bases legais e os dados efetivamente tratados por cada provedor. |
| 2 | Termos de uso | /termos cobre acesso, avaliações, revisão, materiais, suspensão e solicitação de certificado. | Confirmar as regras de cada curso. Arquivar as versões publicadas. |
| 3 | Política de cookies | /cookies descreve a sessão de até 12 horas e as preferências locais. | Reavaliar ao instalar scripts ou trocar de infraestrutura. |
| 4 | Aviso de cookies | Aviso informativo com link e opção para limpar preferências. “Entendi” registra a leitura. | Não usar esse clique como autorização para anúncios ou métricas. |
| 5 | Reembolso | Os cursos são gratuitos, sem checkout, pagamento ou assinatura. Os termos informam a gratuidade. | Se surgir qualquer cobrança, revisar condições e textos antes da mudança. |
| 6 | Formulários | Cadastro por senha ou Google tem aceite de termos e ciência do aviso. A versão e a data são registradas no cadastro. O pedido de turma exige ciência da política. O certificado pede confirmação dos dados. | Associar cada finalidade a uma base legal. Obter autorização separada e revogável quando aplicável. |
| 7 | Necessidade dos dados | Nome, CPF, telefone e e-mail no cadastro. Nascimento na solicitação do certificado. CPF conferido por dígitos e duplicidade. | Justificar CPF e telefone para todos os cursos. Se a finalidade for só emitir certificados, adiar a coleta para o pedido. A conferência não comprova identidade. |
| 8 | Analytics | O pacote não inclui pixels publicitários nem análise de visitantes por terceiros. | Inspecionar também o que a hospedagem injeta. Bloquear tecnologias opcionais até a escolha adequada quando exigida. |
| 9 | Serviços externos | Fontes instaladas, mídia própria, Google carregado por escolha e WhatsApp por link. Resend processa e-mails se ativado. | Verificar contratos, localização, transferências internacionais e configurações dos serviços usados. |
| 10 | Acessibilidade | Navegação responsiva, foco visível, avisos, estrutura de títulos, suporte a WebVTT e atalhos de teclado. | Repetir os fluxos com leitor de tela, zoom de 200%, teclado e celular físico. Fornecer legendas e alternativas pertinentes. |
| 11 | Texto alternativo | Há descrições de imagens informativas e tratamento de ilustrações decorativas. As capas são acompanhadas do título. | Não colocar uma instrução essencial só na imagem. Repetir a informação no texto do curso. |
| 12 | Contraste | Temas claro e escuro com estilos de foco, links, seletores e mensagens. | Medir nos dois temas e ao alterar as capas. Para WCAG AA, verificar 4,5 para 1 no texto comum e 3 para 1 no texto grande e nos controles aplicáveis. |
| 13 | Formulários por teclado | Campos identificados, seleção de cargo por controle nativo e confirmação em diálogo. | Percorrer com Tab e Shift+Tab, confirmar por teclado, testar Escape, erros e retorno do foco. |
| 14 | Botões claros | Cargo atual e futuro, identificação do usuário e confirmação das ações críticas. | Testar com um aluno e um gestor novos. |
| 15 | Avaliações falsas | Sem depoimentos ou avaliações de clientes inventados. As provas são pedagógicas. | Publicar relatos reais só com autorização. |
| 16 | Dados da empresa | CNPJ 45.974.031/0001-81 e contato@grupoamgbrasil.com configuráveis pelo Owner. | Validar razão social, CNPJ, responsável e canal de privacidade. O nome de exibição inicial identifica a marca. |
| 17 | Uso de imagens e materiais | Fotos e conteúdo de exemplo são ilustrativos. | Manter prova de licença e autorizações de imagem, textos, PDFs e vídeos. Substituir qualquer material sem origem comprovada. |
| 18 | Leis locais | O projeto considera LGPD, acessibilidade, segurança e atendimento aos titulares. | Avaliar com assessoria a legislação aplicável, inclusive Marco Civil, requisitos educacionais, NRs específicas e eventual público menor de idade. |
| 19 | Riscos adicionais | O portal registra progresso e pedidos. A emissão é externa. Nenhum curso é considerado prova automática de aptidão. | Conferir responsável técnico, duração, avaliação, prática presencial, retenção e condições de emissão por curso antes de anunciar. |

## 2. Segurança da aplicação

| Nº | Cenário da imagem | Medida ou decisão |
| --- | --- | --- |
| 1 | Abrir /admin | A página valida a sessão e o cargo no servidor. A API também exige autorização nas ações protegidas. |
| 2 | Trocar ID na URL | Matrícula, prova, pedido, anexo e histórico têm verificações no servidor. O aluno acessa seus próprios registros. Capas públicas são uma exceção intencional. |
| 3 | Chave no navegador | Chaves de dados, banco e Resend ficam no servidor. O identificador público do cliente Google é esperado. O Owner informa uma nova chave do provedor por HTTPS e o painel não devolve a chave salva. |
| 4 | Alterar preço | Não há preço nem cobrança. |
| 5 | Pedido falso | Não há pedido de compra. O servidor determina conclusão, data, curso e elegibilidade do certificado. Um índice evita pedidos duplicados por matrícula. Contato de empresa é uma solicitação pública sujeita a confirmação humana. |
| 6 | Pagamento falso | Não há pagamento ou liberação por webhook financeiro. |
| 7 | Cupom repetido | Não há cupons ou descontos. |
| 8 | Acesso administrativo pelo login | Novos cadastros são de aluno. Gestores usam senha e aplicativo autenticador. Só Owner troca cargos. Mudanças encerram sessões e geram auditoria. A instalação da VPS rejeita o modo de teste. |
| 9 | Descobrir código | O frontend é visível por natureza. Gabaritos e segredos permanecem restritos. Códigos de e-mail duram 15 minutos, têm uso único, verificação protegida e limites de tentativas. O mesmo intervalo de código do autenticador não pode ser reutilizado. |
| 10 | IA ignorar instruções | Não há assistente de IA ou processamento de prompts no portal. |
| 11 | Script no conteúdo | Textos exibidos pelo React, caixa de entrada em texto simples, política de conteúdo com valor aleatório por resposta, origem verificada e requisições com limite de tamanho. |
| 12 | Arquivo disfarçado | Upload somente por gestor, limites por tipo, validação da assinatura e do conteúdo. Capas são recodificadas, PDFs passam por leitura estrutural e vídeos na VPS por ffprobe. Revisão dos materiais e antivírus continuam recomendados. |
| 13 | .env no Git | Exclusões para arquivos secretos, dados e backups. Contexto do Docker limitado. O gerador recusa sobrescrever a configuração existente. Revisar os arquivos antes de cada commit. Se houver vazamento, tratar como incidente e revogar os segredos afetados. |
| 14 | Consultas ao banco | Consultas com parâmetros, papel da aplicação separado da administração e banco sem porta publicada no Compose. O servidor decide o acesso por usuário. O papel proprietário do esquema tem privilégios sobre os próprios dados. |

## 3. Rotina do responsável

- **Antes da abertura** — Documentar para cada categoria de dados a finalidade, base legal, pessoas com acesso, prazo, descarte, destino, atendimento de direitos e responsável. Configurar o proxy para registrar só o necessário. Analisar a incidência do art. 15 do Marco Civil e, se aplicável, implementar a guarda dos registros de acesso pelo prazo legal, em ambiente seguro. Eventos do painel e contadores de tentativas não substituem esses registros.
- **A cada mudança** — Conferir privilégios, validar autorização do novo gestor por canal conhecido, testar um pedido de certificado, revisar fornecedores e termos. Limitar acesso de operadores a backups e banco. Planejar a revogação de acesso de quem sair da equipe.
- **Mensalmente ou ao mudar o risco** — Atualizar o host, as imagens e as dependências após teste. Conferir disco, cópias externas, restauração, domínio e entrega de e-mail. Revisar registros vencidos e pedidos de titulares. A exclusão na aplicação não apaga cópias externas, mensagens já entregues ou arquivos guardados em outros sistemas.
- **Em incidente** — Conter o problema, preservar evidências com acesso restrito, registrar momento, causa provável, dados e pessoas afetadas. Acionar o responsável de privacidade imediatamente para avaliar o risco e cumprir comunicações e prazos aplicáveis. Não enviar dados pessoais em tickets públicos.

## 4. Evidência de validação

O roteiro inclui testes automatizados do portal e do leitor em bases descartáveis. Use `npm run typecheck`, `npm test` e `npm run build` ao atualizar. As integrações de Google e Resend nos testes usam simulação. Verifique a execução de Docker, a emissão de TLS, os provedores reais e a restauração de backups no ambiente de destino. Este roteiro não inclui pentest externo nem auditoria formal de acessibilidade.

## Proteção adicional das apostilas

Somente Owner e Admin podem consultar o Drive, enviar arquivos e alterar coleções. O servidor verifica os perfis, e o aluno recebe apenas a leitura permitida pela matrícula. Mantenha privados o código de instalação, as coleções processadas, o banco e seus backups. Não hospede a pasta do projeto em uma raiz estática nem forneça a demonstração aos alunos. O navegador monta o texto em HTML por capítulo. Cada abertura exige um código de uso único ligado à sessão, entregue pela aula ou pela prévia administrativa. O endereço sozinho não dá acesso. O servidor valida a sessão e a autorização em cada pedido de conteúdo. A saída revoga as autorizações daquela sessão. Capturas e cópias das páginas visíveis são possíveis. O HTML editorial fica fora das rotas de arquivos. Veja [Apostilas no portal](APOSTILAS.md).

## Referências para revisão

- [LGPD, em especial arts. 6, 7, 14, 18, 37, 46 e 48](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) e [Marco Civil da Internet](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm).
- [Guia da ANPD sobre cookies](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/anonimizado___guia_de_cookies.pdf) e [incidentes de segurança](https://www.gov.br/anpd/pt-br/assuntos/incidente-de-seguranca).
- [Lei Brasileira de Inclusão, art. 63](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm) e [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
- OWASP sobre [autorização](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [autenticação](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) e [arquivos](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
