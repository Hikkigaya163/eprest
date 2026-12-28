# EPREST 5.3 · Instalação em VPS Linux com Docker

Use uma extração limpa do ZIP, dentro de uma pasta privada fora da raiz pública do servidor. Não copie `dados`, `dados-privados`, `backups`, `.env.local`, `.next` ou `node_modules` do Windows. O portal da VPS começa vazio, com um Owner. Cadastre os cursos oficiais diretamente nesse ambiente. Uma eventual importação de dados de alunos ou do Google Drive exige trabalho separado.

A instalação começa sem apostilas. O banco da escola guarda as edições. Mantenha os arquivos de origem fora do Git e da imagem Docker. O diretório público é somente `public`. O proxy deve encaminhar a página `/apostila` e os pedidos POST de `/apostilas` e `/leitura` ao aplicativo sem cache. Depois de entrar com a conta de gestão, siga [o guia de apostilas](APOSTILAS.md). As coleções, os módulos, as edições importadas e as posições de leitura entram no backup do PostgreSQL.

O serviço **web** usa Node.js 24 e ffprobe, **db** usa PostgreSQL 17 e **gateway** usa Caddy com HTTPS automático. O aplicativo não é um site de arquivos estáticos. Os volumes **sql** e **media** guardam banco e arquivos dos cursos. Certificados TLS usam volumes próprios. Os nomes recebem o prefixo do projeto Compose. Mantenha o mesmo nome entre atualizações. O padrão é `eprest`.

## 1. Preparar sem alterar o site atual

- Use Docker Engine atualizado com o plugin Docker Compose v2 recente e suporte a `--wait`. Os exemplos usam um terminal Linux na pasta `eprest` que contém o arquivo `compose.yaml`. Confira `docker version`, `docker compose version`, `docker compose ls` e `df -h`. Reserve espaço para os vídeos, o build e as cópias. Se já houver um projeto eprest, escolha outro nome com `export COMPOSE_PROJECT_NAME=eprest_cursos` e preserve-o em todas as operações.
- Para homologação, escolha um subdomínio próprio e mantenha o acesso restrito à equipe no proxy ou firewall. Use DNS apontando para a VPS. Remova registros IPv6 incorretos do subdomínio. Não altere o domínio principal nem os registros MX da escola para testar.
- Use apenas uma das opções da seção 3. O modo Caddy precisa das portas públicas 80 e 443 disponíveis. Se já existe proxy, prefira a opção B. A porta 5432 do banco permanece interna. Proteja SSH, limite usuários com Docker e mantenha a hora sincronizada para o autenticador.
- A variável `EPREST_INDEX=0` envia instruções para evitar indexação. Ela não impede acesso ou cadastro. Se precisar de homologação fechada, restrinja a entrada. Garanta que o método de emissão TLS continue funcionando.

## 2. Gerar credenciais na própria VPS

Troque o domínio e o e-mail nos exemplos antes de executar. Use um e-mail de gestão que a escola controla. Os comandos abaixo dispensam uma instalação do Node na VPS.

```sh
cd /opt/eprest
umask 077
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/app" -w /app \
  node:24-bookworm-slim node scripts/configure.mjs cursos.seudominio.com.br owner@seudominio.com.br
chmod 600 .env.docker
```

Se já tem Node 24, basta executar `node scripts/configure.mjs cursos.seudominio.com.br owner@seudominio.com.br`. Use apenas um dos métodos. O gerador não sobrescreve arquivo existente.

Guarde em cofre a senha de primeiro acesso e a configuração. A chave **EPREST_DATA_KEY** é essencial para os perfis, fichas de certificado, autenticadores e chave de e-mail. Se ela se perder, o backup do banco será insuficiente. Separe uma cópia protegida da chave em local diferente dos backups. Não compartilhe o conteúdo de `.env.docker` nem a saída completa de `docker compose config`. Use a opção silenciosa `-q`.

## 3. Escolher a entrada HTTPS

### Opção A · Caddy incluído e portas livres

O Caddy atende o domínio definido em `EPREST_HOST`. Nenhuma porta do web ou do banco fica publicada diretamente.

```sh
export COMPOSE_FILE=compose.yaml
docker compose --env-file .env.docker config -q
docker compose --env-file .env.docker run --rm --no-deps --entrypoint caddy gateway validate --config /etc/caddy/Caddyfile
docker compose --env-file .env.docker up -d --build --wait db web
docker compose --env-file .env.docker exec -T web npm run preflight
docker compose --env-file .env.docker up -d --wait
```

Verifique o DNS e o certificado no navegador. O primeiro provisionamento de HTTPS pode demorar. Confira o log de gateway se necessário.

### Opção B · Proxy já instalado no host

O arquivo adicional desliga o Caddy do pacote e publica a aplicação apenas em `127.0.0.1:3080`. Se a porta estiver ocupada, acrescente `EPREST_PROXY_PORT=3081` ao arquivo `.env.docker` e mude também a porta no proxy.

```sh
export COMPOSE_FILE=compose.yaml:compose.proxy.yaml
docker compose --env-file .env.docker config -q
docker compose --env-file .env.docker up -d --build --wait
docker compose --env-file .env.docker exec -T web npm run preflight
curl -fsS http://127.0.0.1:3080/health
```

Use [o exemplo de Nginx](../deploy/nginx-location.conf) no servidor HTTPS do domínio. Preserve o Host original, defina o protocolo HTTPS e substitua X-Real-IP pelo IP validado do cliente. Não aceite o valor enviado pelo visitante. Os POSTs precisam chegar com a origem exata indicada em EPREST_URL. Aceite requisições de 5 MB para envio em partes. Preserve Range e as respostas 206 dos vídeos. Desative cache de páginas autenticadas, API e arquivos privados. Valide com `nginx -t` antes de recarregar. Configure o redirecionamento de HTTP para HTTPS, o certificado e sua renovação no proxy.

Se o proxy também roda em contêiner, o loopback dele não aponta para o host. Use uma rede Docker externa compartilhada **somente entre o proxy e web**. No lugar da opção de porta, crie um arquivo `compose.rede.yaml` com o conteúdo abaixo, ajustando o nome da rede externa existente.

```yaml
services:
  gateway:
    profiles: ["caddy-interno"]
  web:
    networks:
      default: {}
      entrada:
        aliases: ["eprest-portal"]
networks:
  entrada:
    external: true
    name: nome_da_rede_do_proxy
```

Nesse caso use `export COMPOSE_FILE=compose.yaml:compose.rede.yaml`, execute os comandos de validação e inicialização da opção B e aponte o proxy para `http://eprest-portal:3000`. Use o teste HTTPS do passo 4 em vez do teste via loopback. Restrinja os participantes dessa rede a serviços confiáveis.

**Em cada nova sessão de terminal**, volte à pasta do projeto e repita o mesmo `export COMPOSE_FILE=...` da opção escolhida. Preserve também COMPOSE_PROJECT_NAME se personalizou o nome. Vale para backups e atualizações.

## 4. Conferir o ambiente e abrir o painel

```sh
docker compose --env-file .env.docker ps
curl -fsS https://cursos.seudominio.com.br/health
```

O resultado esperado é `{"ok":true}`. Essa rota testa o banco e a permissão na pasta de mídia. Use `docker compose --env-file .env.docker logs --tail=80 web db` em caso de falha. Na opção A, confira também `docker compose --env-file .env.docker logs --tail=80 gateway`. Remova dados sensíveis antes de compartilhar qualquer trecho.

1. Entre por **Área do aluno** com OWNER_EMAIL e OWNER_PASSWORD. Não deve haver contas de teste. Configure o aplicativo autenticador, guarde uma recuperação segura dele e confirme o primeiro código. A recuperação de senha por e-mail não substitui o segundo fator.
2. Salve a senha em cofre. Remova a linha OWNER_PASSWORD de `.env.docker` e rode `docker compose --env-file .env.docker up -d --no-deps --force-recreate --wait web`. A conta persiste no banco. Remover a variável não muda a senha armazenada. Teste nova entrada.
3. Abra **Publicação** como Owner. Em **Configurações**, confirme razão social, CNPJ, responsável, contato, rodapé, e-mail de privacidade e WhatsApp opcional. O WhatsApp fica oculto enquanto o número estiver em branco.
4. Configure o domínio e a chave do Resend em **E-mails**. Confirme o remetente, destinatários, entrada em subdomínio dedicado e endereço de resposta. Teste envio, entrega, resposta, cadastro e recuperação. Sem provedor ativo, a VPS não exibe nem imprime códigos de cadastro ou recuperação. Consulte [Gestão](GESTAO.md). Se usar Google, autorize a origem HTTPS exata no cliente e teste também a conclusão do cadastro.
5. Cadastre um segundo gestor de confiança com conta individual e segundo fator. Publique um curso piloto com capa, aula, vídeo, legenda e prova. Teste como aluno, corrija uma questão escrita e confira o pedido de certificado. Verifique que um segundo aluno só vê seu próprio histórico. Revise [os 33 itens](SEGURANCA.md) e [o aceite](ACEITE.md).
6. Só abra o acesso depois da revisão. Para permitir indexação das páginas públicas, use `EPREST_INDEX=1` e recrie web com o comando do passo 2. Ao trocar o domínio, ajuste EPREST_HOST, DNS, proxy, HTTPS e origens do Google. Recrie os serviços via `docker compose --env-file .env.docker up -d --wait`.

## 5. Backup e restauração

O script a seguir faz uma parada breve do serviço web durante a cópia consistente. Use uma janela sem alunos fazendo provas ou enviando arquivos. Ele cria um dump do PostgreSQL e um arquivo compactado da pasta files. Confere se é possível listar os dois, gera SHA256SUMS e solicita a retomada de web. Não cria nem envia uma cópia da chave.

```sh
sh deploy/backup.sh
docker compose --env-file .env.docker ps
```

Verifique a saúde após a retomada. Programe a execução em horário combinado com a escola, preservando as variáveis do projeto e impedindo execuções simultâneas. Proteja os arquivos em `backups/`, criptografe a cópia externa, monitore falhas e defina retenção. Um backup apenas na VPS não cobre perda do servidor.

**Ensaio em projeto isolado** — Use a mesma versão do código e outro nome de projeto, com volumes novos e sem tráfego público. Mantenha a chave original em arquivo protegido. Nunca execute os comandos de restauração sobre a base em uso. Os comandos abaixo limpam objetos da base de destino antes de restaurar. Confirme que o nome de ensaio é novo, que o backup é confiável e que o ambiente de ensaio tem acesso restrito. Desative saídas para os provedores reais no ambiente isolado.

```sh
export COMPOSE_PROJECT_NAME=eprest_ensaio_01
export COMPOSE_FILE=compose.yaml
pasta="$PWD/backups/SUBSTITUA_PELA_DATA"
(cd "$pasta" && sha256sum -c SHA256SUMS) || exit 1
docker compose --env-file .env.docker build web
docker compose --env-file .env.docker up -d --wait db
docker compose --env-file .env.docker exec -T db pg_restore -U eprest_ops -d eprest --exit-on-error --single-transaction --clean --if-exists < "$pasta/eprest.dump"
docker compose --env-file .env.docker run --rm -T --no-deps --entrypoint tar web -C /var/lib/eprest -xzf - < "$pasta/arquivos.tar.gz"
docker compose --env-file .env.docker up -d --wait web
docker compose --env-file .env.docker exec -T web node -e "fetch('http://127.0.0.1:3000/health').then(r=>r.text()).then(console.log)"
```

Confira o conteúdo e as contagens do banco, uma ficha protegida e um vídeo em acesso restrito. O ensaio não sobe o gateway. Ao terminar, pare apenas o projeto de ensaio e proteja seus volumes. Saia desse terminal antes de operar a instalação principal. Em emergência, restaure em ambiente novo, valide antes de redirecionar o tráfego e revogue sessões restauradas se houver risco de reutilização indevida.

## 6. Atualizações e falhas

1. Faça e verifique o backup antes da troca. Preserve versão anterior do código, configuração, chave, diretório e nome de projeto. Extraia a nova versão em outra pasta. Não atualize a versão principal do PostgreSQL sem plano de migração.
2. Na nova pasta, restaure a configuração protegida, o arquivo de rede se aplicável e as variáveis de projeto. Confira o Compose com `config -q`. Execute `docker compose --env-file .env.docker up -d --build --wait`. Confira /health, login, envio e leitura de um vídeo. Se a migração exigir reversão, use a cópia anterior num projeto separado. **Não execute down -v nos dados da escola.**
3. Se o banco não iniciar, confira o disco e os logs. As credenciais do banco são aplicadas no primeiro uso de um volume vazio. Editar as senhas do arquivo não troca a senha de uma base já inicializada. Não gere uma chave nova para corrigir uma falha de leitura.
4. Se o login retornar erro de origem, confira domínio, X-Real-IP e Host. Se o vídeo parar, confira disco, Range e o tempo de resposta do proxy. Se a entrega falhar, consulte o remetente verificado, os DNS de envio e o registro do provedor.

Referências técnicas • [Docker Compose](https://docs.docker.com/compose/), [Caddy](https://caddyserver.com/docs/automatic-https), [Next.js em servidor próprio](https://nextjs.org/docs/app/guides/self-hosting) e [cliente Google](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
