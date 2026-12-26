# EPREST · Escola da Prevenção

Portal local em português com catálogo, sala de aula e gestão. A demonstração funciona sem Docker, sem conta de nuvem e sem chaves de API. A primeira instalação baixa as dependências do npm. As imagens, fontes, o vídeo curto, as legendas e o PDF de teste estão no projeto ou nas dependências.

## Início rápido no Windows

1. Instale o [Node.js 24](https://nodejs.org/) com npm. Verifique com `node -v`. O projeto aceita Node.js a partir de 22.14.
2. Extraia todo o ZIP em uma pasta local com permissão de escrita, de preferência em um caminho curto, como `C:\Projetos\eprest`. Evite pastas sincronizadas enquanto o banco estiver aberto.
3. Abra **INICIAR-WINDOWS.cmd**. Na primeira vez, aguarde a instalação. Mantenha a janela aberta durante o uso.
4. Acesse [http://127.0.0.1:3000](http://127.0.0.1:3000). O primeiro carregamento cria o banco e pode levar alguns segundos.
5. Para parar, volte à janela e pressione **Ctrl+C**.

## Início pelo terminal

Abra um terminal na pasta que contém `package.json`. Funciona no Windows, Linux e macOS com Node compatível.

```sh
npm ci
npm run dev
```

No PowerShell, se a política de scripts bloquear o npm, use `npm.cmd ci` e `npm.cmd run dev`. Se a porta 3000 estiver ocupada, use `npm run dev -- --port 3001` e abra o endereço indicado pelo terminal. Mantenha uma única instância usando a pasta de dados.

## O que testar primeiro

No cabeçalho, selecione **Área do aluno**. Em **Testar a versão local**, clique em um dos três perfis. O menu com o primeiro nome permite sair e entrar com outro perfil. Para comparar dois perfis ao mesmo tempo, use uma janela normal e uma anônima. Os dois navegadores precisam acessar o mesmo servidor.

| Perfil de teste | Roteiro de dois minutos |
| --- | --- |
| Aluno | Abra Meus cursos. Há um exemplo em 50%, um ainda não iniciado e um concluído. Comece NR-06, veja o vídeo, conclua a aula, abra o PDF e volte ao portal. Confira o percentual. |
| Admin | Entre em Cursos, clique em Novo curso, adicione os dados e crie uma aula. Salve o rascunho, confira a prévia e publique na etapa Revisão. Acesse Matrículas e confira o pedido pendente. |
| Owner | Além das funções administrativas, veja Equipe e Auditoria. Em Matrículas, filtre por aluno ou curso e exporte o CSV. |
| Visitante | Busque por NR10, filtre as modalidades ou envie um orçamento fictício. O pedido aparece em Solicitações no painel local. |

**Exemplo de fluxo completo** — Abra o curso Rotinas de inspeção como aluno e solicite acesso. Em outra janela, abra Admin, Matrículas e libere o pedido. Atualize a janela do aluno. O curso deve abrir. Para consultar uma solicitação de certificado, use Comunicação de riscos em Portal, Histórico.

O catálogo vem com nove ofertas ilustrativas e exemplos de aulas. Os temas, preços, cargas horárias e nomes das pessoas de teste são dados de demonstração. As imagens de capa são ilustrativas. A marca gráfica é uma proposta para a reformulação. Não há aulas reais importadas do Drive. O vídeo de 24 segundos é uma apresentação visual, sem narração.

## Cadastro e gestão

- O cadastro cria um aluno com perfil privado. Use um e-mail fictício no modo de demonstração. O código de confirmação ou recuperação aparece na tela e no terminal. Nesse modo não há envio externo. As contas de demonstração entram apenas pelos botões de teste.
- Para criar outro gestor, cadastre um aluno e use a conta Owner em Equipe. Ao alterar a função, as sessões do usuário terminam. No próximo login, o gestor deve configurar um aplicativo autenticador TOTP. O owner nunca pode remover a própria função. Os perfis demonstrativos são fixos.
- Não existe acesso de instrutor. A equipe administrativa pode registrar uma referência de evidência de aprovação fornecida fora do sistema.
- As aulas podem incluir texto, MP4 ou WebM até 2 GB, PDF até 40 MB e legenda WebVTT de até 8 MB. Para maior compatibilidade, use vídeo MP4 H.264 com áudio AAC. A capa aceita JPEG, PNG ou WebP até 8 MB. Não há transcodificação local. Aguarde o indicador de envio e teste o arquivo antes de publicar. Em caso de cancelamento ou falha, selecione o arquivo de novo.
- O rascunho é salvo pelo botão **Salvar rascunho**. Salve antes de sair. As alterações da grade entram em vigor ao publicar. Uma nova versão só muda as novas matrículas. As anteriores conservam sua versão. Arquivar retira a oferta do catálogo e mantém o histórico.
- A matrícula pode ser direta ou exigir liberação. Cursos exclusivamente presenciais direcionam a orçamento. Os pedidos são registrados no painel. Cobranças, avaliações, prática e assinaturas acontecem fora do portal. A conclusão de aulas depende da ação do aluno. A barra mede o conteúdo, sem comprovar presença ou tempo regulamentar.
- O vídeo salva a posição em intervalos de 15 segundos durante a reprodução e em pausas. Se a rede cair, mantenha a aba aberta até reaparecer a confirmação de gravação. Não há funcionamento offline garantido.
- Para organização, use módulos consecutivos, com o mesmo nome nas aulas do grupo. Um curso online deve ter ao menos uma aula obrigatória. O último módulo pode conter material opcional.

## Onde ficam os dados

O modo padrão usa PostgreSQL embarcado via PGlite. O servidor guarda os dados em `dados/pg` e os uploads em `dados/files`. A pasta `exemplos` é necessária para os materiais de demonstração. Os envios interrompidos podem deixar arquivos parciais no disco. O projeto não remove anexos antigos automaticamente.

Para criar uma cópia, pare o servidor com Ctrl+C e execute `npm run backup`. A cópia local é gravada em `backups`. Para restaurar, com o servidor parado, preserve a pasta atual com outro nome e copie o diretório do backup para o nome original. Confira se a pasta restaurada contém `pg` e `files` diretamente. Reinicie e confirme progresso e anexos. Guarde a cópia com proteção equivalente à da pasta original, pois contém o banco completo.

Para reiniciar os exemplos, pare o servidor e renomeie `dados` para outro nome. A próxima abertura cria uma base nova. Nunca envie pastas de dados, backups ou arquivos de ambiente a terceiros.

## Instalação privada separada para testes

O ambiente de demonstração dá acesso administrativo com um clique. **Não o exponha na rede ou na internet e não use dados reais nele.** O servidor escuta no computador local por padrão. Rodar a compilação de produção não desliga o modo de demonstração.

Para testar com uma base em branco, pare o servidor. Copie `.env.example` para `.env.local`, altere `EPREST_DEMO` para `0` e defina `OWNER_EMAIL` e `OWNER_PASSWORD` com uma senha exclusiva de no mínimo 12 caracteres. O primeiro acesso cria o proprietário no banco separado `dados-privados`. As variáveis de criação do proprietário são usadas apenas na primeira inicialização. Depois, guarde a senha e remova-a do arquivo. Use o login convencional, escaneie o QR com um autenticador e confirme o código atual.

Sem Resend configurado, mensagens e códigos do modo privado saem no terminal local. Para testar o envio real, use somente destinatários autorizados e configure `RESEND_API_KEY` e `MAIL_FROM` de um domínio verificado. O modo de demonstração ignora a chave. Uma conexão PostgreSQL separada pode ser configurada com `DATABASE_URL`, conforme o guia técnico.

## Verificação e desenvolvimento

```sh
npm run typecheck
npm test
npm run build
npm start
```

Os testes usam uma pasta temporária independente e desativam o envio de e-mails. Para validar o pacote otimizado, encerre o modo de desenvolvimento antes de usar `npm start`. Se o Windows mostrar erro de acesso a arquivos, confira se não existe outro processo usando a pasta e se o ZIP foi extraído por completo.

Consulte [o guia técnico e a preparação para hospedagem](docs/TECNICO.md) e [o roteiro de aceite](docs/ACEITE.md). A instalação atual é local e não substitui o site existente.
