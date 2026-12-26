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
| Enviar vídeo, PDF ou legenda | A gestão consegue abrir o arquivo. O aluno acessa apenas depois da liberação. | |
| Publicar uma nova versão | A conclusão de uma versão anterior permanece intacta. | |
| Enviar orçamento | O responsável encontra os dados em Solicitações. | |
| Gerenciar equipe | Apenas o owner pode alterar funções de outras contas convencionais. | |
| Parar e reiniciar o servidor | Rascunhos, matrículas, progresso e anexos continuam disponíveis. | |
| Restaurar cópia com servidor parado | A conta de teste abre a mesma aula com progresso salvo. | |

## Piloto sugerido após a revisão interna

Convidar dez alunos e dois gestores. Medir se pelo menos oito alunos chegam à primeira aula em até três minutos, se todos retomam o conteúdo em outro aparelho conectado ao mesmo servidor homologado e se ambos os gestores publicam um exemplo sem suporte. Qualquer perda de histórico, autorização incorreta ou conclusão indevida exige correção antes da abertura. A instalação padrão atende apenas ao computador local.
