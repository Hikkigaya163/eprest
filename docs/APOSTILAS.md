# Apostilas no portal EPREST v5

## Testar a leitura do aluno

1. Como Admin ou Owner, publique um curso de teste com uma apostila cadastrada pela equipe. Matricule uma conta de teste e libere o acesso.
2. Entre como aluno, abra **Meus cursos**, escolha o curso de teste e abra a aula que contém a apostila.
3. Abra o **Sumário** e escolha um capítulo. Use a lupa para procurar uma expressão do texto. A busca ignora acentos e indica as páginas encontradas.
4. Use as setas de navegação ou digite a página no campo inferior e pressione Enter. O botão de expansão abre o modo de leitura. A porcentagem redefine a largura depois do zoom. No celular, deslize a página ampliada na horizontal.
5. Volte ao portal e reabra a aula. A última página entregue fica registrada na matrícula. A equipe pode acompanhar a conclusão da aula em **Matrículas**. Uma página aberta não comprova leitura ou presença. A ação **Concluir aula** e as regras de prova e validação continuam independentes.

## Como a escola cadastra o conteúdo

O Admin e o Owner usam **Administração → Cursos → Novo curso** ou **Editar → 2. Conteúdo**.

| Objetivo | Ação |
| --- | --- |
| Importar materiais novos | Clique em **Importar apostilas** e selecione uma ou mais páginas de leitura em HTML. A v5 cria uma aula por arquivo e agrupa por módulo e número da apostila. |
| Usar uma aula existente | Abra a aula. Em **Apostila da aula**, escolha a edição disponível ou clique em **Importar HTML**. Cada aula tem um campo para apostila. |
| Verificar o resultado | Clique em **Prévia da apostila** para usar o leitor com a marca de prévia. Confira a sequência, avisos, imagens, tabelas, referências e créditos. |
| Atualizar uma edição | Use **Substituir HTML**, confira a prévia e salve o rascunho. Ao publicar a nova versão, as novas matrículas recebem a mudança. As anteriores permanecem na versão original. |
| Retirar uma apostila da aula | Clique em **Desvincular** e salve. O acervo conserva a edição para outros vínculos e para o histórico. |
| Localizar uma marca d’água | Em **Matrículas**, procure o código de oito caracteres exibido na página. Confira o curso e a versão antes de associar a marca a uma matrícula. O código parcial pode coincidir entre matrículas. |

Escolha **Salvar rascunho** para manter a organização das aulas. As conversões bem-sucedidas ficam disponíveis no seletor mesmo que o curso ainda não tenha sido salvo. Se um lote falhar, corrija o arquivo indicado e repita a importação. A equipe pode reutilizar as edições já processadas.

Na instalação privada, o catálogo começa vazio. Preencha a duração real, as condições de acesso, o programa e os requisitos de avaliação. Em **4. Regras**, escolha o acesso com aprovação se a escola precisar verificar cada matrícula. Confira o conteúdo em **5. Revisão** antes de publicar.

**Atenção aos anexos.** O campo de PDF da v4 continua oferecendo download a alunos autorizados. Deixe esse campo vazio quando a apostila for de leitura exclusiva. Nenhum dos oito materiais incluídos está vinculado como PDF. Revise também os links externos escolhidos pela equipe.

## Como preparar arquivos novos

- No **Modelo EPREST**, exporte a apostila individual usando **Baixar HTML**. Guarde a fonte editável em ambiente privado da escola. Selecione essa saída no painel. O índice, o próprio editor, arquivos ZIP e PDFs não são páginas de leitura.
- Use HTML em UTF-8 de até 4 MiB por arquivo, com imagens incorporadas em JPEG, PNG ou WebP. O importador aceita até 24 arquivos por lote, 120 capítulos, 600 páginas de leitura e 48 imagens de conteúdo por apostila, além da capa. As imagens podem ter até 16 megapixels cada.
- O formato utiliza um título principal, um artigo com identificador reader e seções com a classe chapter e título de segundo nível. São interpretados parágrafos, subtítulos, avisos, listas, figuras e tabelas regulares de até 24 colunas. Evite células mescladas e textos longos em uma única célula.
- O portal aplica uma apresentação própria. Estilos da página, scripts, formulários, controles de impressão, conferência de originais e filtros do editor ficam de fora. Os links de referência HTTPS aparecem no final da página. Confira o resultado na prévia.

## Proteção e limites

O servidor recebe o arquivo da equipe, converte seu conteúdo e descarta o HTML. O leitor solicita uma imagem WebP por página. O código da matrícula é desenhado na imagem pelo servidor. O sumário contém títulos e referências. A busca retorna somente números de página. O portal não oferece rota para baixar o HTML original.

Cada pedido do leitor exige sessão válida, origem permitida e autorização para a versão da aula. A suspensão impede novos pedidos de leitura. Uma aba já aberta verifica o acesso a cada minuto e limpa a página quando fica oculta. O portal pede ao navegador que não armazene as respostas e oculta a visualização normal de impressão.

Quem consegue ver uma página pode guardar a imagem recebida, capturar a tela ou fotografá-la. A marca ajuda na conferência. A proteção depende também de manter privados o pacote de instalação, o acervo, a base, os backups, as fontes editoriais e as contas de gestão. Entregue ao aluno apenas o acesso ao portal privado. Nunca disponibilize a demonstração local com seus botões de acesso rápido para uma turma real.

A página visual é uma imagem. A navegação tem rótulos e zoom, mas um leitor de tela não consegue narrar o texto completo da apostila. Combine atendimento e material acessível com a equipe da escola quando necessário.
