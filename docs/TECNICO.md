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
| `components/ui.tsx`, `app/style.css`, `app/v2.css` | Componentes compartilhados, identidade visual e estilos responsivos. |
| `lib/model.ts` | Tipos, validação de conteúdo com Zod, cálculo de progresso e regras de conclusão. |
| `lib/db.ts`, `lib/schema.sql` | Inicialização do PostgreSQL, sessões, consultas e preparação dos dados permitidos. |
| `lib/actions.ts`, `app/api/route.ts` | Operações de escrita e controle de acesso por função. |
| `app/upload/route.ts` | Recepção dos arquivos locais em partes de 2 MB. |
| `app/arquivo/[id]/route.ts` | Leitura privada com suporte a intervalos de bytes para vídeos. Apenas as capas são públicas. |
| `lib/seed.ts`, `exemplos/` | Cursos e ativos fictícios da demonstração. |
| `tests/portal.test.ts` | Cenários automatizados com banco temporário. |
| `scripts/` | Inicialização local e backup com o servidor parado. |

## Escolhas de implementação

O projeto usa Next.js App Router, TypeScript, React, Node.js, Tailwind CSS, CSS próprio, ícones Lucide, fonte Montserrat Variable e componentes locais. A autenticação é própria da versão local, com scrypt, cookie de sessão HttpOnly e segundo fator TOTP para os gestores cadastrados. Os acessos de demonstração são uma exceção explícita para testes. Não há permissões de instrutor.

O banco padrão é o PostgreSQL embarcado via PGlite. Módulos e aulas vivem em um documento JSON por versão. Cada matrícula referencia a versão original. A posição do vídeo e a confirmação de conclusão são gravadas no JSON de progresso com bloqueio da linha da matrícula durante a atualização. Matrículas, sessões, versões, arquivos, usuários, favoritos, solicitações e eventos têm tabelas próprias.

Os dois modos rodam um servidor Node local. A pasta de dados precisa estar em disco persistente. Use apenas uma instância com PGlite. As consultas passam pelo servidor, que aplica autorização e usa a conexão proprietária. A segurança por linha está habilitada para negar acesso direto a papéis sem políticas. O proprietário das tabelas pode ignorá-la. Não exponha a conexão ou o esquema para navegadores.

A grade publicada é uma cópia do conteúdo. A edição posterior cria outro rascunho. Uma restrição única impede nova matrícula no mesmo curso pelo mesmo aluno. Para treinamentos recorrentes, será necessário modelar uma edição ou turma e alterar essa regra. Na versão atual, a mudança de função de um aluno para gestor suspende a navegação como aluno enquanto ele continuar gestor.

## Dados da versão 2

A inicialização converte a antiga opção de contato empresarial para `group`, remove o campo legado de preço e acrescenta uma lista vazia de provas a quem não a possuía. As consultas de migração são idempotentes. Nenhuma prova é adicionada a uma matrícula antiga.

Cada versão guarda a lista de provas no campo `exams`. A chave do módulo é o nome usado nas aulas. A prova final tem módulo vazio. O gabarito e os critérios privados são omitidos nas telas de aluno. O catálogo recebe apenas os dados gerais das avaliações. O servidor só envia enunciados ao participante com acesso à prova ou a uma tentativa própria.

A tabela `exam_attempts` vincula matrícula, prova, tentativa sequencial, respostas, notas, resultado, comentário, data e responsável pela correção. A gravação usa transação com bloqueio da matrícula, validação da sequência e restrição de unicidade. Questões objetivas valem zero ou cem. Uma nota nula aguarda a equipe. A média das questões é arredondada para o inteiro mais próximo antes da comparação com a nota mínima. A atualização do progresso, o envio, a correção e o registro externo respeitam os requisitos da versão original.

Na versão local, a lista de gestão ainda carrega os registros de toda a base. Antes de escalar, paginar resultados e respostas, limitar o conteúdo retornado por tela e medir o desempenho com arquivos e matrículas em volume.

## Configuração opcional

| Variável no arquivo .env.local | Função |
| --- | --- |
| EPREST_DEMO | 1 para exemplos locais ou 0 para base privada separada. |
| EPREST_DATA | Caminho opcional de dados e uploads. Não reutilizar entre modos. |
| OWNER_EMAIL e OWNER_PASSWORD | Proprietário inicial ao criar a base privada. Usar uma senha única e proteger o arquivo. |
| DATABASE_URL | Conexão com banco PostgreSQL dedicado. Desliga o modo de demonstração. |
| RESEND_API_KEY e MAIL_FROM | Envio opcional de códigos e respostas pelo servidor, somente com demonstração desligada. |

Para testar com PostgreSQL externo, use um banco de desenvolvimento vazio e uma conexão direta com suporte a `options=-c search_path=eprest` e permissão para criar o esquema `eprest`. O servidor inicializa as tabelas privadas. Para backups externos, use o recurso do provedor ou pg_dump e faça uma cópia independente dos uploads. A conexão externa não migra o banco local e os arquivos permanecem no disco do servidor. A integração com ambiente externo ainda requer validação.

## Antes da hospedagem

- [ ] Desligar a demonstração, remover atalhos de teste e validar contas reais em homologação. Nunca migrar sessões, códigos, senhas ou dados fictícios. Definir um processo de recuperação do segundo fator.
- [ ] Escolher a hospedagem Node e o PostgreSQL gerenciado. Se a escolha for Supabase Auth, migrar identidade, sessões e políticas por usuário. A opção PostgreSQL deste projeto não instala Supabase Auth.
- [ ] Antes de usar infraestrutura sem disco persistente, substituir uploads locais por Storage privado e Cloudflare Stream. Implementar envio direto, retomada, conferência de processamento e URLs curtas assinadas. O código impede execução nos ambientes Vercel e Cloudflare Pages sinalizados enquanto a versão depender de disco local.
- [ ] Validar tamanho e conteúdo dos arquivos e implantar varredura, quotas, limpeza de arquivos órfãos e controle de consumo. As verificações locais de assinatura do arquivo e extensão de uso não substituem uma análise de segurança.
- [ ] Definir revisão e edição das páginas institucionais, meios de contato e suporte. Revisar termos, finalidade, bases legais, retenção, acesso por perfis e tratamento de dados pessoais com a escola.
- [ ] Configurar e testar o e-mail, remover qualquer simulação em tela e saída de mensagens no terminal em produção. Adotar limitação distribuída de tentativas, chaves em cofre, proteção de segredos de segundo fator, reautenticação em ações sensíveis e monitoramento sem dados pessoais.
- [ ] Conferir com o responsável técnico as condições de cada curso, avaliações, identificação dos participantes, atividades práticas obrigatórias, registros, documentos e assinaturas. A solicitação de certificado registra uma demanda, sem emitir um documento.
- [ ] Inventariar, revisar e enviar manualmente um lote piloto do Drive. Validar a correspondência de cada vídeo, PDF, legenda e matrícula. Só restringir os links anteriores depois de validar o novo acesso com os alunos.
- [ ] Testar recebimento de pedidos de turma, domínio e HTTPS, redirecionamentos antigos, cópias e restauração, carga, acessibilidade e fluxo em navegadores reais. Remover a diretiva de não indexação apenas nas páginas públicas prontas para lançamento.
- [ ] Registrar os resultados do piloto. Corrigir falhas críticas antes de ampliar o acesso.

## Limites da entrega

A versão local não contém assinatura digital, emissão automática de certificados, aulas oficiais, importação automatizada do Drive nem hospedagem. Não há verificação de tempo mínimo de exibição ou identidade de participante para capacitação regulamentada. O painel permite registrar manualmente a evidência de avaliação ou prática realizada fora do site. O arquivo de teste automatizado usa o executor de testes do Node. O fluxo no GitHub Actions valida compilação e testes, sem publicar o projeto.
