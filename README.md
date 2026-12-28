# EPREST · Escola da Prevenção

Portal local em português com catálogo, sala de aula e gestão. A demonstração funciona sem Docker, sem conta de nuvem e sem chaves de API. A primeira instalação baixa as dependências do npm. As imagens, fontes, o vídeo curto, as legendas e o PDF de teste estão no projeto ou nas dependências.

## Versão 5.3 • Criador e atualização de cursos

**Instalação sem apostilas.** O Drive começa vazio. A escola mantém os materiais no banco do portal, fora do Git, dos pacotes de instalação e da imagem Docker. A atualização preserva as edições já cadastradas no banco.

- Em **Administração → Drive** ou **Cursos → Novo curso → 2. Conteúdo**, clique em **Criar apostila**. Comece em branco ou use uma apostila como modelo. Salve rascunhos e teste a prévia no leitor EPREST antes de finalizar.
- Na coleção, use **Editar conteúdo** para revisar a apostila. Em **Atualizar cursos**, confira a prévia, marque os cursos e decida se quer incluir as matrículas em andamento. Uma atualização não publica rascunhos.
- Para manter o percentual de quem já está matriculado, as novas aulas entram como opcionais nessas turmas e as removidas continuam disponíveis. Conclusões ficam na versão original. Materiais de cursos antigos com correspondência completa aparecem como possíveis vínculos para confirmação.

## Drive de apostilas

Entre como **Owner** ou **Admin** em **Administração → Drive**. O Drive é o acervo privado da escola dentro do EPREST. Funciona com o banco do portal, sem conta de armazenamento externa.

1. Clique em **Nova coleção**, dê um nome à pasta e escolha uma cor.
2. Use **Novo módulo** para criar a divisão que quiser. Em cada módulo, clique em **+ Apostilas** para selecionar várias apostilas existentes ou importar novos arquivos HTML. Para aproveitar a organização original, use **Adicionar apostilas → Organizar pelos módulos do HTML**.
3. Ordene módulos e apostilas com as setas. O lápis da apostila permite mudar o título da aula ou movê-la para outro módulo. As mudanças são salvas no Drive a cada operação.
4. Clique em **Criar curso** dentro da coleção ou, no editor, use **2. Conteúdo → Selecionar coleção → Adicionar coleção**. Revise as aulas e clique em **Salvar rascunho**. Publicar é uma ação separada. A equipe decide quando repassar mudanças aos cursos.

O botão **Abrir apostila** abre a leitura em HTML em outra aba. Cada abertura usa uma autorização de uso único ligada à sessão e à matrícula. Um favorito, uma URL compartilhada ou uma recarga não recuperam a leitura. Volte à aula e use o botão de novo para retomar a posição salva. Ao sair da conta, o portal encerra as leituras abertas no mesmo navegador.

Mantenha o código, o banco e os backups privados. O leitor recebe o conteúdo por capítulo. O arquivo HTML original não fica disponível no portal. Um aluno autorizado ainda consegue copiar texto e imagens exibidos ou capturar a tela. Um PDF anexado à parte permite download.

[Guia de apostilas, proteção e limites](docs/APOSTILAS.md)

## Windows e VPS com Docker

**Primeiro teste** — Extraia em uma pasta nova. Para aproveitar os dados da v5.2, v5.1, v5, v4 ou v3, leia a seção de atualização antes de iniciar. Para explorar sem dados antigos, abra **INICIAR-WINDOWS.cmd** e acesse [a entrada local](http://127.0.0.1:3000/entrar). Use **Owner Carlos → Contas e cargos**. Escolha um novo cargo para João, confirme e recarregue. Para desfazer todas as alterações nos perfis de exemplo, clique em **Restaurar cargos de teste** como Carlos. Sua própria função fica protegida.

**Depois do teste** — Comece a VPS a partir de uma extração limpa. Consulte [Docker na VPS](docs/VPS-DOCKER.md) e [revisão dos 33 itens de segurança e privacidade](docs/SEGURANCA.md). O painel **Owner → Publicação** mostra o que falta conferir. A base da VPS começa sem contas de exemplo, cursos ou matrículas. Suba os cursos definitivos no ambiente privado da VPS. Não há importador automático de dados locais para o PostgreSQL do servidor.

[Guia de gestão da escola](docs/GESTAO.md) · [Roteiro de testes](docs/ACEITE.md) · [Guia técnico](docs/TECNICO.md)

**Para testar o certificado em uma base nova**, entre em **Área do aluno → Aluno → Certificados → Comunicação de riscos**. Confira os dados de exemplo e envie. Saia pelo nome do aluno, entre como **Admin** ou **Owner** e abra **Certificados**. O portal recebe e acompanha o pedido. A emissão e a entrega são externas.

**Para configurar a escola**, entre como **Owner → Configurações**. Atualize o rodapé, os dados da escola e o número do WhatsApp. Em **E-mails**, faça um teste de envio e consulte a entrada simulada. Em **Tags**, crie uma opção e depois abra **Cursos → Novo curso** para selecionar a tag e enviar uma capa.

## Atualização de uma instalação anterior

**Da v5.2, v5.1 ou v5 para a v5.3**, siga os passos abaixo antes da primeira inicialização. Apostilas importadas anteriormente aparecem em **Drive → Apostilas** e podem ser adicionadas às coleções. A atualização mantém os vínculos, as versões e as posições salvas. Materiais próprios já convertidos usam os dados que a v5 guardou. Para incluir nos seus materiais os novos destaques e subtítulos, importe novamente o HTML da escola em uma nova edição.

Todos os cursos são gratuitos. A marca e o texto usam Montserrat, instalada com o projeto. O botão de lua ou sol muda a aparência do site inteiro e guarda a escolha neste navegador.

**Para testar com dados novos**, extraia o ZIP em outra pasta e inicie com a base nova. Sua instalação anterior pode ficar intacta. Para aproveitar os dados anteriores, siga o procedimento abaixo antes de abrir o novo site.

1. Encerre o servidor antigo com **Ctrl+C**. No terminal da pasta antiga, rode `npm.cmd run backup` no Windows ou `npm run backup` nos demais sistemas. Guarde a cópia e mantenha a pasta original.
2. Extraia o ZIP em uma pasta nova. Copie a pasta antiga `dados` inteira para a nova pasta `eprest`, ao lado de `package.json`. A estrutura deve ficar `eprest/dados/pg` e `eprest/dados/files`. No modo privado, copie `dados-privados` e também o seu `.env.local`. Se usa `EPREST_DATA`, revise o caminho para que a nova instalação aponte para uma cópia separada. Não mescle duas bases já iniciadas.
3. Inicie a nova cópia conforme o roteiro abaixo. O portal atualiza as tabelas e cria a chave local. Confira aulas, anexos, matrículas, notas e conclusões. A partir da versão 3, preserve também o arquivo oculto `.eprest-key` da pasta de dados ou a chave externa que configurou. Na v4, os segredos antigos de autenticação são protegidos na primeira abertura. Códigos pendentes de cadastro ou senha devem ser solicitados novamente. Não copie `node_modules` ou `.next` entre instalações. Se precisar voltar, pare o servidor novo e use a pasta original intacta.
4. Confira as matrículas e o progresso no banco atualizado. Os materiais novos devem ser cadastrados no painel de gestão.
5. As provas de exemplo só entram em uma **base nova**. O sistema preserva as provas cadastradas. Não adiciona avaliações a cursos antigos. As matrículas existentes continuam vinculadas à versão em que o aluno entrou. Para testar uma atualização, matricule um segundo aluno ou publique uma cópia do curso.

Esses passos se aplicam ao banco local padrão. Se você configurou um PostgreSQL externo, faça backup do banco e dos anexos separadamente e teste com uma cópia. Não use a conexão do banco antigo nas duas instalações.

## Início rápido no Windows

1. Instale o [Node.js 24](https://nodejs.org/) com npm. Verifique com `node -v`. O projeto aceita Node.js a partir de 22.14.
2. Extraia todo o ZIP em uma pasta local com permissão de escrita, de preferência em um caminho curto, como `C:\Projetos\eprest`. Evite pastas sincronizadas enquanto o banco estiver aberto.
3. Abra **INICIAR-WINDOWS.cmd**. Na primeira vez, aguarde a instalação e a compilação. As próximas aberturas reutilizam a versão compilada. Mantenha a janela aberta durante o uso.
4. Acesse [http://127.0.0.1:3000](http://127.0.0.1:3000). O primeiro carregamento cria o banco e pode levar alguns segundos.
5. Para parar, volte à janela e pressione **Ctrl+C**.

## Início pelo terminal

Abra um terminal na pasta que contém `package.json`. Funciona no Windows, Linux e macOS com Node compatível.

```sh
npm ci
npm run build
npm start
```

No PowerShell, use `npm.cmd` se a política de scripts bloquear o comando `npm`. Depois de compilar, basta `npm start` para abrir novamente. Se a porta 3000 estiver ocupada, defina `$env:PORT = "3001"` no PowerShell antes de iniciar. Mantenha uma única instância usando a pasta de dados.

Para desenvolver, use `npm run dev`. A recompilação automática pode atualizar as abas e encerrar uma leitura aberta. Para testar o acesso das apostilas, use o modo compilado acima. Após alterações ao código, pare o servidor e rode `npm run build` novamente.

## O que testar primeiro

No cabeçalho, selecione **Área do aluno**. Em **Testar a versão local**, clique em uma das quatro contas. O menu com o primeiro nome permite sair e entrar com outro perfil. Para comparar dois perfis ao mesmo tempo, use uma janela normal e uma anônima. Os dois navegadores precisam acessar o mesmo servidor.

| Perfil de teste | Roteiro de dois minutos |
| --- | --- |
| Aluno | Abra Meus cursos. Há um exemplo em 50%, um ainda não iniciado e um concluído. Comece NR-06, veja o vídeo, conclua a aula, abra o PDF e volte ao portal. Confira o percentual. |
| Aluno João | Teste uma segunda matrícula ou use este perfil para conferir a alteração de cargos. |
| Admin | Entre em Cursos, clique em Novo curso, adicione os dados e crie uma aula. Salve o rascunho, confira a prévia e publique na etapa Revisão. Acesse Matrículas e confira o pedido pendente. |
| Owner | Além das funções administrativas, veja Contas e cargos, Configurações, Tags, E-mails e Auditoria. Em Matrículas, filtre por aluno ou curso e exporte o CSV. |
| Visitante | Busque por NR10, filtre as modalidades ou solicite uma turma gratuita de teste. O pedido aparece em Solicitações no painel local. |

**Exemplo de fluxo completo** — Abra o curso Rotinas de inspeção como aluno e solicite acesso. Em outra janela, abra Admin, Matrículas e libere o pedido. Atualize a janela do aluno. O curso deve abrir. Para consultar uma solicitação de certificado, use Comunicação de riscos em Portal, Certificados.

A demonstração traz nove ofertas ilustrativas. Os temas, cargas horárias e nomes das pessoas de teste são dados de demonstração. As imagens de capa são ilustrativas. A marca gráfica é uma proposta para a reformulação. Não há aulas reais importadas do Google Drive. O vídeo de 24 segundos é uma apresentação visual, sem narração.

## Provas e correção

**Roteiro pronto na base nova**

1. Abra **Área do aluno → Aluno → Provas**. Na demonstração de NR-35, as duas aulas da Introdução já estão marcadas como concluídas. Abra a prova do módulo e selecione a alternativa sobre anotar uma dúvida. Envie para ver a correção automática.
2. Clique em **Continuar curso** e conclua as duas aulas restantes. Na prova final, indique o local de armazenamento e o responsável, escreva sua proposta de duas melhorias e envie. A tentativa fica **Em correção**.
3. Em outra sessão do navegador, use **Admin** ou **Owner**. Abra **Administração → Provas → A corrigir**. Dê uma nota inteira de 0 a 100 a cada resposta dissertativa, escreva um comentário e publique. Confira a aba **Corrigidas**.
4. Atualize o portal do aluno e abra **Provas → Ver tentativa**. Se a objetiva estiver correta e a dissertativa receber 90, a média será 95. Após a aprovação, confira também o **Histórico**.

**Como criar uma prova**

- Acesse **Administração → Cursos → Editar → 3. Provas → Adicionar prova** ou use o atalho em **Administração → Provas**.
- Informe o título e selecione o final de um módulo ou do curso inteiro. Para criar as duas avaliações, repita **Adicionar prova**. O módulo precisa de pelo menos uma aula obrigatória. Caso renomeie o módulo, atualize a seleção da prova.
- A nota mínima inicial é 70/100 e as tentativas começam ilimitadas. Ajuste esses valores por prova. Com limite, a última reprovação encerra as tentativas naquela matrícula. A versão atual não permite reabrir tentativas esgotadas.
- Escolha **Questão objetiva** para escrever de duas a oito alternativas e marcar uma correta. Para respostas livres, use **Questão dissertativa**. Os critérios de correção são opcionais e privados da equipe. Você pode misturar os dois tipos na mesma prova. Cada questão vale o mesmo. O sistema arredonda a média para o ponto inteiro mais próximo.
- Use **Salvar rascunho** durante a edição. Em **Revisão**, confira os avisos e clique em **Publicar curso**. Uma prova publicada é obrigatória para a conclusão. Para oferecer um curso sem prova, deixe a etapa vazia.
- A prova de módulo abre depois das aulas obrigatórias daquele módulo. O aluno pode continuar estudando outros módulos enquanto aguarda uma correção. A prova final exige todas as aulas obrigatórias e todas as provas de módulo aprovadas. A barra mede aulas e pode chegar a 100% antes da aprovação. A conclusão também respeita eventuais validações externas.
- As respostas só são gravadas ao enviar a prova. A correção publicada é definitiva nesta versão. Confirme a nota antes de publicar e evite sair da página com respostas ou comentários sem enviar.

## Páginas de anúncios e da escola

- [Campanha geral](http://127.0.0.1:3000/cursos-gratuitos) apresenta a seleção de cursos gratuitos e leva aos programas individuais.
- [Exemplo de campanha de NR-35](http://127.0.0.1:3000/cursos-gratuitos/nr-35) usa a capa, o título, a programação e os requisitos da versão publicada. O cadastro e o login convencionais devolvem o visitante ao curso escolhido para confirmar a matrícula. No painel **Cursos**, clique em **Anúncio** ao lado de qualquer curso publicado para ver seu link.
- [A escola](http://127.0.0.1:3000/a-escola) apresenta a proposta e a equipe. [Para empresas](http://127.0.0.1:3000/empresas) recebe os pedidos de turmas gratuitas em **Administração → Solicitações**. Em cursos para empresas com aulas obrigatórias, o participante usa **Já tenho turma · Pedir acesso** na página do curso para solicitar sua matrícula individual.
- Os links locais só funcionam na máquina com o servidor ativo. Antes de veicular anúncios, revise os dados da escola, os termos, as imagens ilustrativas, o conteúdo e os requisitos reais. Depois de hospedar a versão privada, use o domínio público com o mesmo caminho. O projeto não inclui pixels de publicidade nem envia conversões para plataformas externas.

## Cadastro e gestão

- O cadastro cria um aluno com perfil privado. Use um e-mail fictício no modo de demonstração. O código de confirmação ou recuperação aparece na tela de teste. Nesse modo não há envio externo. As contas de demonstração entram apenas pelos botões de teste.
- Para criar outro gestor, cadastre um aluno e use a conta Owner em Contas e cargos. Ao alterar a função, as sessões do usuário terminam. No próximo login, o gestor deve configurar um aplicativo autenticador TOTP. O owner nunca pode remover a própria função. Carlos pode restaurar os cargos de exemplo. Apenas a demonstração permite entrar por esses botões. Em uma base privada, use um código novo do aplicativo autenticador para alterar cargos, bloquear, excluir ou mudar configurações.
- Não existe acesso de instrutor. A equipe administrativa pode registrar uma referência de evidência de aprovação fornecida fora do sistema.
- As aulas podem incluir uma apostila do Modelo EPREST de até 4 MiB, texto, MP4 ou WebM até 2 GB, PDF até 40 MB e legenda WebVTT de até 8 MB. Para maior compatibilidade, use vídeo MP4 H.264 com áudio AAC. A capa aceita JPEG, PNG ou WebP até 8 MB. Não há transcodificação local. Aguarde o indicador de envio e teste o arquivo antes de publicar. Em caso de cancelamento ou falha, selecione o arquivo de novo.
- O rascunho é salvo pelo botão **Salvar rascunho**. Salve antes de sair. As alterações da grade entram em vigor ao publicar. Publicar no editor altera a oferta para novas matrículas. Apenas a ação de atualização pelo Drive permite incluir matrículas anteriores vinculadas. Arquivar retira a oferta do catálogo e mantém o histórico.
- A matrícula pode ser direta ou exigir liberação. A organização de turmas para empresas fica registrada no painel. A equipe pode exigir comprovação de uma prática ou avaliação externa além das provas online. A conclusão de aulas depende da ação do aluno. A barra mede o conteúdo, sem comprovar presença ou tempo regulamentar.
- O vídeo salva a posição em intervalos de 15 segundos durante a reprodução e em pausas. Se a rede cair, mantenha a aba aberta até reaparecer a confirmação de gravação. Não há funcionamento offline garantido.
- Para organização, use módulos consecutivos, com o mesmo nome nas aulas do grupo. Um curso online deve ter ao menos uma aula obrigatória. O último módulo pode conter material opcional.

## Onde ficam os dados

O modo padrão usa PostgreSQL embarcado via PGlite. O servidor guarda os dados em `dados/pg` e os uploads em `dados/files`. A pasta `exemplos` é necessária para os materiais de demonstração. Os envios interrompidos podem deixar arquivos parciais no disco. O projeto não remove anexos antigos automaticamente.

Para criar uma cópia, pare o servidor com Ctrl+C e execute `npm run backup`. A cópia local é gravada em `backups`. Para restaurar, com o servidor parado, preserve a pasta atual com outro nome e copie o diretório do backup para o nome original. Confira se a pasta restaurada contém `pg`, `files` e a chave local `.eprest-key` da mesma instalação. Se usa uma chave de ambiente, preserve-a separadamente. Reinicie e confirme progresso e anexos. Guarde a cópia com proteção equivalente à da pasta original, pois contém o banco completo.

Para reiniciar os exemplos, pare o servidor e renomeie `dados` para outro nome. A próxima abertura cria uma base nova. Nunca envie pastas de dados, backups ou arquivos de ambiente a terceiros.

## Instalação privada separada para testes

O ambiente de demonstração dá acesso administrativo com um clique. **Não o exponha na rede ou na internet e não use dados reais nele.** O servidor escuta no computador local por padrão. O comando `npm start` testa a compilação otimizada em 127.0.0.1 e aceita demonstração. O Docker usa a entrada de produção, que recusa o modo de demonstração.

Para testar com uma base em branco, pare o servidor. Copie `.env.example` para `.env.local`, altere `EPREST_DEMO` para `0` e defina `OWNER_EMAIL` e `OWNER_PASSWORD` com uma senha exclusiva de no mínimo 12 caracteres. O primeiro acesso cria o proprietário no banco separado `dados-privados`. As variáveis de criação do proprietário são usadas apenas na primeira inicialização. Depois, guarde a senha e remova-a do arquivo. Use o login convencional, escaneie o QR com um autenticador e confirme o código atual.

No modo privado local, com o envio real desligado, os códigos aparecem apenas no terminal e as outras mensagens são simuladas. Para testar Google e Resend, siga o [guia do Owner](docs/GESTAO.md). Use apenas destinatários autorizados. A demonstração desativa essas integrações. Uma conexão PostgreSQL separada pode ser configurada com `DATABASE_URL`, conforme o guia técnico.

## Verificação e desenvolvimento

```sh
npm run typecheck
npm test
npm run build
npm start
```

Os testes usam uma pasta temporária independente e desativam o envio de e-mails. Para validar o pacote otimizado, encerre o modo de desenvolvimento antes de usar `npm start`. Se o Windows mostrar erro de acesso a arquivos, confira se não existe outro processo usando a pasta e se o ZIP foi extraído por completo.

Consulte [o guia técnico e a preparação para hospedagem](docs/TECNICO.md) e [o roteiro de aceite](docs/ACEITE.md). O pacote inclui o ambiente Docker. Nenhuma publicação ocorre ao iniciar a demonstração ou abrir o painel.
