# Roteiro de teste local

Use dados fictícios. Registre a versão, data, cenário e observações em cada rodada. Use a conta de estudante em uma janela e a de gestão em outra sessão do navegador.

| Teste | Resultado esperado | Resultado observado |
| --- | --- | --- |
| Pesquisar NR10 sem fazer login | A busca encontra NR-10 e abre a página pública. | |
| Combinar categoria e modalidade | Só aparecem cursos correspondentes. Limpar filtros restaura o catálogo. | |
| Salvar um curso | O item aparece em Salvos e pode ser removido. | |
| Iniciar uma matrícula aberta | A sala de aula abre. Repetir a ação não gera matrícula duplicada. | |
| Solicitar acesso restrito | A aula só fica disponível depois da aprovação do gestor. | |
| Assistir ao vídeo e pausar | Ao voltar, o vídeo retoma no ponto já sincronizado. | |
| Concluir uma de quatro aulas obrigatórias | O card mostra 25%. Revisar a aula não soma progresso. | |
| Cadastrar uma aula como opcional | A aula não altera o total de obrigatórias. | |
| Completar as aulas com prática pendente | A barra indica 100% e o histórico aguarda o registro da prática. | |
| Registrar evidência de prática | O curso é concluído e a ação consta em Auditoria. | |
| Suspender o acesso e recarregar | O aluno perde acesso às aulas privadas e mantém seu histórico. | |
| Enviar dúvida e responder pelo painel | A resposta aparece em Solicitações do aluno correto. | |
| Tentar editar um curso como aluno | O aluno volta à área permitida. | |
| Duplicar curso e salvar rascunho | A cópia só aparece no painel até ser publicada. | |
| Abrir Administração → Drive como Admin e Owner | Os dois perfis podem criar, editar e consultar coleções. | |
| Abrir o Drive como visitante e aluno | O visitante vai à entrada, o aluno volta ao portal e as consultas à API são negadas. | |
| Criar uma coleção com dois módulos e três apostilas | O módulo com duas apostilas mantém os dois itens e a ordem escolhida após recarregar. | |
| Mover uma apostila, renomear o módulo e criar um curso | A organização e o título são copiados para o editor. A publicação exige confirmação. | |
| Selecionar duas vezes a mesma coleção em Conteúdo | As aulas e os arquivos não se repetem. | |
| Editar a coleção em duas abas | O salvamento de uma revisão antiga é recusado. | |
| Arquivar uma coleção e depois restaurá-la | A pasta sai do seletor e volta após restauração. Cursos já criados permanecem intactos. | |
| Criar apostila no Drive e salvar rascunho | O rascunho aparece no criador do curso para Admin e Owner. | |
| Usar uma edição como modelo e montar uma tabela | A prévia exibe a tabela e mantém o padrão visual. A edição original permanece intacta. | |
| Atualizar uma coleção usada por dois cursos | A prévia lista os dois. Apenas o curso marcado recebe a mudança após confirmar. | |
| Incluir turma em andamento após trocar uma edição | A página disponível, o progresso, o vídeo e as tentativas são preservados. Aulas novas entram como opcionais para esta turma. | |
| Repetir a atualização ou concluir em outra janela | A revisão em dia fica desabilitada. A prévia desatualizada é recusada. | |
| Iniciar com uma base nova | Nenhuma apostila vem cadastrada. A gestão consegue importar um material de teste. | |
| Abrir uma aula com apostila usando uma matrícula de teste e clicar em Abrir apostila | O HTML abre em outra aba. A aula permanece aberta. | |
| Ir a outro capítulo, aguardar a posição salva e reabrir pela aula | O portal retoma a leitura na mesma matrícula e mantém a aula pendente. | |
| Buscar uma palavra sem acentos e alterar o tamanho do texto no sumário | O leitor destaca a palavra e redimensiona o texto. | |
| Usar favorito, copiar o link, atualizar ou voltar pelo histórico | Mesmo com a conta ativa, a página não mostra a apostila e pede nova abertura pela aula. | |
| Sair da conta com o leitor aberto | O material desaparece. O endereço direto sem sessão leva à entrada. | |
| Voltar à aba após a sessão expirar ou perder a conexão | A apostila permanece oculta. O portal exige uma nova abertura. | |
| Suspender a matrícula com uma página aberta | O próximo pedido é negado e a aba aberta oculta a página no próximo controle de acesso. | |
| Importar apostila nova em Conteúdo e abrir a prévia | A gestão confere a página com marca de prévia e consegue salvar sem PDF. | |
| Verificar a aba de rede na aula com apostila | A URL não contém credenciais. O leitor recebe capa, sumário e blocos do capítulo por POST com armazenamento desabilitado. O HTML editorial fica privado. | |
| Enviar vídeo, PDF ou legenda | A gestão consegue abrir o arquivo. O aluno acessa apenas depois da liberação. | |
| Publicar uma nova versão | A conclusão de uma versão anterior permanece intacta. | |
| Alternar o tema e recarregar | A preferência é mantida no catálogo, no portal e na administração. | |
| Abrir uma campanha individual sem login | A página mostra o curso correto, com acesso gratuito e cadastro vinculado ao curso. | |
| Criar uma prova objetiva sem gabarito | O rascunho é aceito. A publicação pede ajuste. | |
| Concluir o módulo de NR-35 | A objetiva fica disponível e a prova final aguarda os demais requisitos. | |
| Enviar uma prova mista | O resultado fica em correção. O sistema impede envio simultâneo da mesma tentativa. | |
| Corrigir uma questão escrita | O aluno recebe nota, média e comentário. A correção automática fica preservada. | |
| Esgotar as tentativas | A prova permanece sem aprovação e o sistema impede um novo envio. | |
| Concluir as aulas com prova pendente | O portal exibe 100% das aulas e mantém o curso fora do histórico até a aprovação. | |
| Pedir uma turma gratuita | O responsável encontra os dados em Solicitações. | |
| Login e seletores no tema escuro | Login sem indicação de tamanho mínimo. Uma seta em cada campo de categoria, modalidade e ordenação. | |
| Criar conta | Documento com dígitos inválidos, repetido em outra conta ou telefone incompleto impedem o cadastro. | |
| Solicitar certificado de Comunicação de riscos | Curso e conclusão vêm da matrícula. O pedido aparece tanto para Admin como para Owner, sem gerar arquivo. | |
| Devolver para correção | O aluno revisa e reenvia no mesmo pedido. A equipe confere e atualiza o andamento. | |
| Bloquear e reativar conta comum | A sessão anterior é invalidada e o aluno pode entrar novamente após a reativação. | |
| Excluir conta descartável em base isolada | O sistema pede o e-mail. A própria conta e perfis de demonstração são protegidos. | |
| Cadastrar, renomear e excluir tag | A busca acompanha as alterações. Excluir a tag preserva cursos e matrículas. | |
| Publicar curso com capa própria | Imagem visível no catálogo, detalhe e anúncio. | |
| Editar contato, privacidade e WhatsApp | Rodapé e políticas refletem os novos dados. Número vazio oculta o botão. | |
| Simular envio e consultar Entrada | Apenas o Owner pode operar a central. Nenhuma mensagem sai da demonstração. | |
| Conferir Google em ambiente privado configurado | Novo aluno informa dados obrigatórios e confirma os termos. Novo acesso à conta concluída abre o portal. | |
| Conferir Resend em domínio de teste autorizado | Verificar entrega, responder pelo destinatário, consultar a entrada e testar a resposta pelo painel. | |
| Abrir no celular e navegar por teclado | Leitura, foco, menus e formulários acessíveis no modo claro e escuro, inclusive com WhatsApp ativo. | |
| Mudar João de Aluno para Admin como Carlos | O seletor aparece no celular e no computador. A pessoa perde a sessão anterior. Ao recarregar, o novo cargo continua salvo. | |
| Restaurar cargos como Carlos | João e Marina voltam a Aluno, Rafael a Admin e Carlos permanece Owner. | |
| Tentar alterar a própria função | A tela identifica a conta protegida e não exibe seletor para ela. | |
| Conferir Publicação | Apenas o Owner vê os itens e cada atalho leva à tela indicada. | |
| Limpar preferências de cookies | O aviso pode voltar a aparecer. Nenhum serviço de publicidade é ativado ao confirmar a leitura. | |
| Verificar o servidor em HTTPS | Acesso sem sessão a /admin redireciona ao login. Não aparecem botões de teste. A rota /health indica disponibilidade. | |
| Confirmar como gestor privado | A ação sensível exige código novo do aplicativo autenticador. Um código usado não vale para a ação seguinte. | |
| Parar e reiniciar o servidor | Rascunhos, matrículas, progresso e anexos continuam disponíveis. | |
| Restaurar cópia com servidor parado | A conta de teste abre a mesma aula com progresso salvo. | |

## Piloto sugerido após a revisão interna

Convidar dez alunos e dois gestores. Medir se pelo menos oito alunos chegam à primeira aula em até três minutos, se todos retomam o conteúdo em outro aparelho conectado ao mesmo servidor homologado e se ambos os gestores publicam um exemplo sem suporte. Qualquer perda de histórico, autorização incorreta ou conclusão indevida exige correção antes da abertura. A instalação padrão atende apenas ao computador local.
