# Guia técnico da EPREST

## Estrutura

| Caminho | Responsabilidade |
| --- | --- |
| `app/[[...path]]/page.tsx` | Página dinâmica do Next.js, sessão, acesso às rotas e preparação dos dados. |
| `components/site.tsx` | Início, catálogo, detalhes do curso e conta. |
| `components/institution.tsx` | Campanhas, conteúdo institucional, preferências do tema e solicitação de turma. |
| `components/exams.tsx`, `lib/exams.ts` | Editor de questões, realização, avaliação, cálculo da média e registro das tentativas. |
| `components/portal.tsx` | Painel do aluno, sala de aula, sincronização, histórico e solicitações. |
| `components/admin.tsx` | Painel administrativo, matrículas, editor, prévia, publicações, envios e equipe. |
| `components/open-book.tsx`, `components/reader.tsx`, `components/article-reader.tsx`, `components/books.tsx` | Leitor, prévia e integração no editor. |
| `lib/books/`, `app/apostilas/`, `app/leitura/` | Conversão, armazenamento, validação de acesso, busca e renderização das páginas. |
| `components/drive.tsx`, `components/drive-kit.tsx`, `app/drive.css` | Arquivos, pastas e navegação da equipe. |
| `lib/books/manage.ts`, `lib/books/drive.ts` | Validação, persistência e montagem das aulas. |
| `components/ui.tsx`, `app/style.css`, `app/v2.css`, `app/v3.css`, `app/v4.css` | Componentes compartilhados, identidade visual e estilos responsivos. |
| `components/roles.tsx`, `components/launch.tsx` | Contas, confirmação de função e diagnóstico do Owner. |
| `lib/guards.ts`, `lib/http.ts`, `proxy.ts` | Segundo fator, limitação de requisições, origem e política de conteúdo. |
| `lib/files.ts`, `app/health/route.ts` | Validação de uploads e disponibilidade de banco e volume. |
| `deploy/`, `compose.yaml`, `Dockerfile` | VPS, inicialização do PostgreSQL, HTTPS, proxy e backup. |
| `lib/model.ts` | Tipos, validação de conteúdo com Zod, cálculo de progresso e regras de conclusão. |
| `lib/db.ts`, `lib/schema.sql` | Inicialização do PostgreSQL, sessões, consultas e preparação dos dados permitidos. |
| `lib/actions.ts`, `app/api/route.ts` | Operações de escrita e controle de acesso por função. |
| `app/upload/route.ts` | Recepção dos arquivos locais em partes de 2 MB. |
| `app/arquivo/[id]/route.ts` | Leitura privada com suporte a intervalos de bytes para vídeos. Apenas as capas são públicas. |
| `lib/seed.ts`, `exemplos/` | Cursos e ativos fictícios da demonstração. |
| `components/identity.tsx`, `lib/people.ts`, `lib/shared.ts` | Cadastro, Google, CPF, gestão de usuários, solicitações e tags. |
| `components/legal.tsx`, `components/settings.tsx` | Políticas, rodapé, WhatsApp, edição de configurações e central de e-mail. |
| `lib/vault.ts`, `lib/mail.ts` | Proteção de dados, mensagens e integração com o Resend. |
| `tests/portal.test.ts`, `tests/services.test.ts`, `tests/release.test.ts`, `tests/books.test.ts`, `tests/drive.test.ts` | Cenários automatizados com banco temporário. |
| `scripts/` | Inicialização local e backup com o servidor parado. |

## Escolhas de implementação

O projeto usa Next.js App Router, TypeScript, React, Node.js, Tailwind CSS, CSS próprio, ícones Lucide, fonte Montserrat Variable e componentes locais. A autenticação é implementada pelo servidor, com scrypt, cookie de sessão HttpOnly e segundo fator TOTP para os gestores cadastrados. Os acessos de demonstração são uma exceção explícita para testes. Não há permissões de instrutor.

O banco padrão é o PostgreSQL embarcado via PGlite. Módulos e aulas vivem em um documento JSON por versão. Cada matrícula referencia a versão original. A posição do vídeo e a confirmação de conclusão são gravadas no JSON de progresso com bloqueio da linha da matrícula durante a atualização. Matrículas, sessões, versões, arquivos, usuários, favoritos, solicitações e eventos têm tabelas próprias.

O servidor é Node.js nos dois ambientes. A VPS usa PostgreSQL 17 em outro contêiner. A pasta de dados precisa estar em disco persistente. Use apenas uma instância com PGlite. As consultas passam pelo servidor, que aplica autorização e usa a conexão proprietária. A segurança por linha está habilitada para negar acesso direto a papéis sem políticas. O proprietário das tabelas pode ignorá-la. Não exponha a conexão ou o esquema para navegadores.

A grade publicada é uma cópia do conteúdo. A edição posterior cria outro rascunho. Uma restrição única impede nova matrícula no mesmo curso pelo mesmo aluno. Para treinamentos recorrentes, será necessário modelar uma edição ou turma e alterar essa regra. Na versão atual, a mudança de função de um aluno para gestor suspende a navegação como aluno enquanto ele continuar gestor.

## Dados da versão 2

A inicialização converte a antiga opção de contato empresarial para `group`, remove o campo legado de preço e acrescenta uma lista vazia de provas a quem não a possuía. As consultas de migração são idempotentes. Nenhuma prova é adicionada a uma matrícula antiga.

Cada versão guarda a lista de provas no campo `exams`. A chave do módulo é o nome usado nas aulas. A prova final tem módulo vazio. O gabarito e os critérios privados são omitidos nas telas de aluno. O catálogo recebe apenas os dados gerais das avaliações. O servidor só envia enunciados ao participante com acesso à prova ou a uma tentativa própria.

A tabela `exam_attempts` vincula matrícula, prova, tentativa sequencial, respostas, notas, resultado, comentário, data e responsável pela correção. A gravação usa transação com bloqueio da matrícula, validação da sequência e restrição de unicidade. Questões objetivas valem zero ou cem. Uma nota nula aguarda a equipe. A média das questões é arredondada para o inteiro mais próximo antes da comparação com a nota mínima. A atualização do progresso, o envio, a correção e o registro externo respeitam os requisitos da versão original.

A v4 reduz as consultas conforme a tela. Listas administrativas como a de matrículas ainda carregam todos os resultados disponíveis. Antes de escalar, paginar resultados e respostas, limitar o conteúdo retornado por tela e medir o desempenho com arquivos e matrículas em volume.

## Drive na versão 5.3

O endereço `/admin/drive` usa o controle de acesso da área administrativa. A página de uma coleção está em `/admin/drive/{id}`. A ação `drive` na API exige sessão válida de Admin ou Owner em cada requisição. A consulta retorna títulos e identificadores para gestão. A entrega dos capítulos segue o fluxo de leitura protegido.

As coleções são criadas pela gestão no Drive. O portal usa as tabelas do banco e inicia sem coleções em uma base nova.

As tabelas `drive_collections`, `drive_modules` e `drive_items` armazenam metadados, ordem e referências a `booklets`. Chaves estrangeiras separam os vínculos da edição original. Alterações usam uma transação, verificação de revisão e bloqueio da linha da coleção para evitar sobrescrever o trabalho de outro gestor. O Drive registra operações na auditoria. Arquivar uma coleção oculta a pasta do seletor sem remover as apostilas. Os três conjuntos de dados entram no backup do banco.

Ao criar ou editar um curso, o seletor consulta as coleções ativas e confirma a revisão da escolha antes de gerar as aulas. Os títulos e módulos ficam gravados na estrutura do curso. A edição da apostila é referenciada pelo identificador imutável. Cada aula da coleção guarda em `origin` o identificador do item, módulo, revisão e valores originais para detectar personalizações. A aplicação retira esses campos e o identificador da edição das respostas públicas e do aluno.

A ação `syncDrive` separa prévia e confirmação. A confirmação verifica a revisão da coleção e a assinatura do estado dos cursos e matrículas. Bloqueia as linhas em ordem, compara o estado e gera versões independentes a partir de cada plano de estudos anterior. Só a versão indicada por `courses.version` entra no catálogo. O próximo número de versão é alocado pelo maior número do curso, incluindo as versões reservadas para as turmas. O processo troca a versão das matrículas elegíveis sem regravar o progresso. A alteração do curso, a cópia das posições de leitura, a invalidação das autorizações da edição anterior e a auditoria fazem parte da mesma transação.

Na migração, `drive_baseline` e `legacy_courses` registram as estruturas e versões anteriores para sugerir vínculos. O marcador `link-5.3` impede nova captura na reinicialização. As coleções e versões antigas são preservadas.

O endpoint privado `POST /estudio` recebe JSON estruturado de Admin ou Owner, com verificação da origem, controle de revisão e limite de 16 MB por envio. O servidor valida cada bloco e decodifica as imagens WebP antes de aceitar um rascunho em `book_drafts` ou criar uma edição em `booklets`. A prévia do criador usa o componente de leitura com os dados locais. A entrega aos alunos continua sujeita ao serviço de leitura.

## Leitura protegida

A rota POST `/apostilas` aceita somente gestores autenticados. O parse5 interpreta a estrutura em memória. O importador converte os blocos reconhecidos e o Sharp valida e recodifica as imagens embutidas. O processo não executa código do arquivo e não busca imagens externas. A base armazena edições em `booklets`, páginas e texto para busca em `book_pages`, e a posição da matrícula em `reading_places`. Um identificador de conteúdo evita importar repetidamente a mesma edição. As páginas são gravadas na mesma transação da edição. Os dados pedagógicos são legíveis por quem administra o banco.

O campo opcional `book` da aula identifica uma edição. A página pública omite o campo. A sala do aluno recebe apenas o indicador de disponibilidade. A nova coluna `booklets.presentation` guarda os dados de apresentação. Edições antigas sem cabeçalho continuam usando os dados disponíveis no banco.

1. O botão abre `/apostila` sem parâmetros. Sem sessão, a página redireciona para `/entrar`. O documento inicial não contém a apostila.
2. As abas conferem a janela e a origem exata nos eventos de `postMessage`. A aula pede `preparar` por POST em `/leitura`. O servidor resolve a edição pela versão da matrícula ativa. A prévia exige Admin ou Owner.
3. A aula transmite o código exclusivamente à nova janela. O leitor usa `iniciar` para trocá-lo por uma autorização, em transação, até 30 segundos após a emissão. A nova autorização fica na memória da aba e exige o cookie da mesma sessão. Os dois segredos são aleatórios. A tabela `reading_access` armazena somente seus resumos, em sequência. A exclusão da sessão remove os registros por cascata.
4. O servidor confere a origem, a sessão e os direitos sobre a edição em cada consulta. A abertura entrega metadados, capa e sumário. A ação `capitulo` entrega os blocos de um capítulo. `buscar` retorna índices de trechos. `posicao` registra o trecho sincronizado para a matrícula, exceto na prévia. `verificar` confere o acesso a cada 10 segundos de visibilidade e ao retornar à aba. `fechar` libera a autorização.
5. A aba oculta esconde o conteúdo até a revalidação. O navegador recebe um aviso de encerramento de sessão entre abas pelo BroadcastChannel ou por evento de armazenamento local, sem dados da conta. Os controles de impressão, o isolamento do componente e os atalhos limitam cópias casuais. O conteúdo de um capítulo recebido pode ser gravado pelo aluno.

A API de leitura aceita até 150 pedidos por conta a cada minuto, incluindo até 25 aberturas, 45 capítulos e 30 buscas. O importador aceita 30 operações em cinco minutos por gestor. Mantenha as dependências opcionais de plataforma do Sharp. A marca visual usa os oito primeiros caracteres da matrícula e está sujeita a coincidências.

Os materiais ficam fora do repositório e das imagens Docker. Guarde os originais em um local privado e importe o conteúdo pelo portal. Os testes geram dados fictícios em uma base temporária.

## Dados da versão 3

A inicialização acrescenta colunas e tabelas de forma idempotente. Os dados pessoais novos são opcionais na estrutura de contas anteriores. Os formulários de novas contas de aluno exigem nome, e-mail, CPF e telefone. O Owner inicial de uma instalação privada vem do ambiente. A primeira solicitação de certificado exige também nascimento. A matrícula determina o curso e a conclusão. Um índice único impede pedidos duplicados por matrícula. A equipe pode devolver o pedido para correção. A ficha criptografada fica separada dos campos de listagem. A consulta dos dados gera evento de auditoria. Alterar o cadastro não altera retroativamente uma ficha.

O identificador de busca de CPF usa HMAC-SHA-256. A ficha, dados de perfil e eventual chave Resend do painel usam AES-256-GCM com contexto por registro. A chave local é criada na pasta de dados e conferida na abertura da base. Nome e e-mail de operação, mensagens livres, informações de turma, histórico de envios e dados pedagógicos são legíveis para o servidor. A criptografia de campos não protege contra acesso simultâneo ao banco e à chave. Proteja o disco e os backups. A perda da chave impede a leitura dos registros protegidos. Não a substitua sem uma migração dos dados.

O catálogo usa IDs de tags. Ao excluir uma tag, referências que restarem em documentos de versões antigas são ignoradas. A tabela de configurações usa revisão para detectar edições concorrentes. As notificações são síncronas, sem fila de reenvio. O histórico local é consultado manualmente. O titular da chave do Resend precisa ter permissão para as operações selecionadas. As integrações reais devem ser validadas antes da abertura. Consulte [o procedimento de gestão](GESTAO.md).

## Configuração opcional

| Variável no arquivo .env.local | Função |
| --- | --- |
| EPREST_DEMO | 1 para exemplos locais ou 0 para base privada separada. |
| EPREST_DATA | Caminho opcional de dados e uploads. Não reutilizar entre modos. |
| OWNER_EMAIL e OWNER_PASSWORD | Proprietário inicial ao criar a base privada. Usar uma senha única e proteger o arquivo. |
| DATABASE_URL | Conexão com banco PostgreSQL dedicado. Desliga o modo de demonstração. |
| EPREST_DATA_KEY | Com DATABASE_URL, obrigatória desde a primeira abertura. Use 32 bytes aleatórios em 64 caracteres hexadecimais, estáveis e armazenados em cofre. Com banco local deixe em branco para usar a chave do diretório. |
| RESEND_API_KEY e MAIL_FROM | Alternativa à chave e ao remetente no painel. Se ambos forem informados no primeiro uso privado, o envio começa ativo. As configurações gravadas no painel prevalecem. Remover uma chave do painel volta a usar a chave do ambiente, se existir. |

Para testar com PostgreSQL externo, use um banco de desenvolvimento vazio e uma conexão direta com suporte a `options=-c search_path=eprest` e permissão para criar o esquema `eprest`. O servidor inicializa as tabelas privadas. Para backups externos, use o recurso do provedor ou pg_dump e faça uma cópia independente dos uploads. A conexão externa não migra o banco local e os arquivos permanecem no disco do servidor. Na VPS, o serviço db cria o esquema previamente e o usuário do aplicativo não tem permissão de criar bancos.

## Versão 4 e operação na VPS

O modo local usa `npm run dev` ou `npm start` após compilar. A entrada de produção usa `node scripts/start.mjs` ou `npm run serve` com variáveis já injetadas. A imagem final roda como usuário node. Os exemplos, as dependências de desenvolvimento e o banco local ficam fora da imagem final. O primeiro acesso a /health cria ou atualiza a base. A migração exige uma cópia de segurança e uma janela sem outra instância gravando.

O banco guarda limites de frequência com expiração e o último intervalo TOTP aceito por gestor. O segredo TOTP de cadastros anteriores passa pela proteção de campos na abertura. Os códigos temporários de e-mail ficam associados à operação e ao destinatário usando HMAC. Se atualizar o portal com uma confirmação em andamento, solicite um código novo. O servidor exige um proxy que substitua X-Real-IP e preserve o domínio do visitante. A política de conteúdo usa um nonce por página.

A validação das capas decodifica e regrava JPEG, PNG e WebP como WebP, até 24 milhões de pixels na entrada. O portal lê a estrutura dos PDFs, rejeita determinados recursos ativos e entrega o PDF como anexo. Vídeos usam inspeção adicional com ffprobe na VPS. As verificações não garantem que todo arquivo é seguro. Mantenha as ferramentas atualizadas. Dimensione disco e tráfego pelos vídeos. Use um servidor de aplicação com o volume local. Múltiplas réplicas exigem armazenamento compartilhado e coordenação das migrações.

Siga [VPS com Docker](VPS-DOCKER.md), [segurança e privacidade](SEGURANCA.md) e o [roteiro de testes](ACEITE.md). Para conferir dependências, use `npm audit --omit=dev`. Revise e teste atualizações antes de substituir o lockfile.

## Limites da entrega

A versão local não contém assinatura digital, emissão automática de certificados, aulas oficiais, sincronização com o Google Drive nem hospedagem. Não há verificação de tempo mínimo de exibição ou identidade de participante para capacitação regulamentada. O painel permite registrar manualmente a evidência de avaliação ou prática realizada fora do site. O arquivo de teste automatizado usa o executor de testes do Node. O fluxo no GitHub Actions valida compilação e testes, sem publicar o projeto.
