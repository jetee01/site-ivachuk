# Ivachuk TV 7.0

Site público e painel de moderação em Next.js. O Cloudflare Worker entrega a pasta pages do GitHub, consulta a Twitch e usa o banco D1 existente. O pacote já inclui a interface compilada.

## Como atualizar da versão 6.0

1. Guarde a versão publicada e uma cópia do D1. O backup da Central mantém o formato 4.0 e cobre catálogo, aparência, categorias, respostas, contadores e programação. Para guardar pontos, resgates, perfis, cargos e lives, faça backup do banco completo.
2. Abra o console do D1 ivachuk-comandos e execute apenas migrations/0009.sql. A migração cria os marcadores e apaga a autorização do Spotify no banco. Pode ser reaplicada.
3. Publique worker.js como módulo no Worker ivacomandos. Mantenha a vinculação DB, os Secrets TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET e um único Cron Trigger de um minuto, `* * * * *`.
4. Extraia o ZIP. Coloque o conteúdo na raiz da branch main de jetee01/site-ivachuk. A pasta pages inclui a versão compilada e os arquivos de instalação e OBS. Preserve temporariamente os recursos estáticos antigos durante a atualização. Não publique credenciais nem exportações do D1.
5. Abra /dashboard pelo endereço do Worker. Confira Central da Live → Sistema e faça um teste com uma recompensa de baixo custo. A agenda usa a programação pública já cadastrada no canal da Twitch.

## Momentos e organização da live • 7.0

- No Modo Streamer, use Organizar para ocultar blocos ou selecionar Foco no jogo. Esse modo mantém Live, Chat, Momentos e Contadores. Mostrar todos volta a exibir os blocos disponíveis para sua conta. A ordem e a visibilidade ficam no navegador. Preferências da 6.0 são aproveitadas.
- Enquanto o Cron detectar a live, use Marcar agora ou Há 30 s para registrar um momento com título opcional. O horário é relativo ao início da transmissão, com limite de 500 marcadores por live. A marcação retroativa começa no mínimo em 00:00:00. Nenhum vídeo é criado ou publicado.
- Em Transmissões, selecione a live para conferir as notas e exportar um TXT em ordem cronológica. O arquivo contém horário, título e login do autor. Apenas a equipe com a permissão Central tem acesso. O autor ou o streamer pode apagar um marcador. Essas notas ficam no D1 e não estão no backup da Central.
- O Spotify saiu do Worker e do painel. Se tiver configurado SPOTIFY_CLIENT_ID ou SPOTIFY_CLIENT_SECRET, remova esses Secrets apenas do Worker ivacomandos depois da atualização. A migração apaga os tokens locais. Para cancelar a autorização externa, remova o acesso do aplicativo na conta do provedor. Os comandos antigos são preservados, mas respostas contendo $(song), $(artist) ou $(queue) são ignoradas pelo bot. Abra o editor para trocar essas variáveis. Comandos de música com texto simples continuam disponíveis.

## Estúdio e Modo Streamer

- Quem está na 4.0 deve aplicar 0007.sql antes de 0008.sql. Se a 5.0 já estiver instalada, aplique 0008.sql e depois 0009.sql. Confira se pages/dashboard.html, pages/index.html e pages/_next chegaram ao GitHub. A interface é estática e o Worker usa os arquivos publicados na branch main. Alterações em worker.js precisam ser publicadas também na Cloudflare.
- Entre com Ivachuk. Em Estúdio, autorize a Twitch com a conta do canal. O retorno continua em https://ivacomandos.kasdlnfd.workers.dev/auth/callback. A autorização de envio do Bot da Twitch é separada. A versão 6 pede controle de mensagens, banimentos e Escudo e leitura de seguidores, inscrições e bits. Essas permissões são opcionais para o restante do painel. O Worker mantém tokens de acesso e renovação em grant6 no D1. Restrinja o acesso ao banco e às cópias de segurança.
- Em Bot da Twitch, mantenha a conexão autorizada e ativa. Em Estúdio, configure os textos e salve. Ative individualmente os eventos de seguidores, inscrições novas, raids e bits. Atualize as conexões para confirmar. Desative os eventos antes de desconectar a Twitch. Boas-vindas se aplicam à primeira mensagem elegível observada por conta na live detectada pelo Cron. Alertas e boas-vindas dividem um limite de dez envios em 30 segundos. O log registra os eventos mesmo com textos em branco.
- Em Equipe, conceda Moderação do chat e Modo Escudo somente aos moderadores escolhidos. Cada um deve autorizar a própria conta em Moderação. As ações usam o token pessoal. O estado do Escudo indica o último pedido confirmado pelo painel. Alterações feitas diretamente na Twitch podem não aparecer. Confira as regras de Escudo do canal antes de usar.
- Filtros e monitor vêm desligados. Comece em Só registrar. O filtro testa trechos de texto, links com http, https, www ou discord.gg, tamanho e três repetições em 15 segundos. Isenta a conta que responde, o streamer e moderadores identificados pelas insígnias. O banimento é manual. A moderação vê as 40 últimas mensagens dos cinco minutos recentes quando o monitor está ligado e as 100 últimas ações do painel. Monitor ou filtro de repetições podem guardar texto por cinco minutos mais o intervalo até a próxima limpeza do Cron. Avise a comunidade. Sem Cron a limpeza fica pendente. O histórico de ações inclui conta, motivo e resultado e fica no D1 até manutenção manual.
- Crie até dez metas. Seguidores e inscrições usam os totais informados pela Twitch a cada cinco minutos quando disponíveis. Uma falha pode manter a última contagem. Metas manuais são atualizadas no Estúdio. Sessões permite ao streamer encerrar uma sessão específica do site.
- No painel, Alt + S abre o Modo Streamer. Use Organizar, ajuste a largura e ordem de cada bloco e clique em Concluir. A ordem e largura ficam neste navegador por conta. A altura pode ser ajustada pela borda durante a sessão. O chat é incorporado da Twitch e pode exigir login separado. Use Tela cheia no segundo monitor. O painel contém dados internos. Compartilhe apenas a janela do jogo ou os overlays individuais no OBS.
- Ctrl + K abre busca e personalização dos atalhos Alt + letra. Os acessos são filtrados pelas permissões da conta. O sino traz os 35 eventos recentes e compartilha a marca de leitura local com a Central.
- Em Comandos, use o menu de variáveis e altere os exemplos do simulador sem enviar ao chat. A janela opcional de resposta usa o horário de Cuiabá, inclui o horário inicial e exclui o final. Pode virar a meia-noite. Em Histórico, compare até cem revisões de um comando.
- Desempenho mostra usos de comandos aceitos por dia, visitas, mapa por dia da semana e hora, e comparação das lives observadas. O mapa inicia com os usos ainda presentes na instalação, depois mantém até 90 dias de consulta. Os registros detalhados permanecem com a retenção anterior. O pico é amostrado, e não representa audiência média. O monitor faz consultas periódicas. Confira o consumo de D1, Workers e APIs em canais com tráfego alto.

## Novidades 5.0

- Ranking exibe até 100 contas por pontos ganhos e permite ocultar o perfil em Meu perfil → Personalizar perfil. Informe os participantes de que o ranking mostra o login por padrão. Biografia e cor são opcionais. Avatar e banner vêm da Twitch. O perfil reúne saldo, favoritos, estatísticas e histórico individual. O registro privado de quem entrou no site continua separado.
- A galeria consulta até 100 clipes por intervalo de sete dias e ordena os resultados por data ou visualizações. Períodos de 24 horas, sete dias ou 30 dias. Agenda mostra os próximos horários em Cuiabá. A busca de comandos aceita aliases, acentos e pequenos erros.
- A instalação usa manifesto e service worker. Abra o site em HTTPS e use Instalar quando disponível ou a opção do navegador para adicionar à tela inicial. A página de falta de conexão não guarda informações da conta. Os recursos ao vivo exigem internet.
- O indicador no cabeçalho acompanha a conexão. As preferências de movimento e o botão compacto ficam no painel. Arraste os quatro cartões da visão geral ou use as setas. A ordem fica salva por conta no navegador.
- O bot concede um ponto por conta por minuto de relógio com pelo menos um comando aceito em live detectada. O Cron deve estar ativo. O ranking usa o acumulado em vez do saldo e as pontuações começam na instalação. Não há conversão para dinheiro nem sincronização de pontos nativos da Twitch.
- Em Recompensas, crie itens e marque as entregas manuais. Pausar retira o item da loja. Cancelar um pedido pendente estorna o custo uma única vez. O espectador acompanha até 50 pedidos na Loja. O painel exibe até 200 pedidos priorizando os pendentes.
- Em Equipe, o streamer define um nome de cargo e acessos por conta. A conta precisa continuar sendo moderadora real do canal. Os acessos padrão são comandos, bot, Central e consulta de acessos. Loja, moderação do chat e OBS exigem concessão explícita. Remover a personalização volta aos padrões. Para restringir tudo, salve o cargo sem permissões. A visão geral e o histórico de edições permanecem disponíveis à moderação. Apenas o streamer autoriza o canal, seleciona a conta do bot, gerencia cargos, aparência, backups e renovação dos links OBS.
- Em Overlays OBS, copie a URL da fonte desejada para uma fonte Navegador no OBS, com 900 × 180. Os contadores usam comandos ativos com $(count). Vencedor e alerta manual aparecem por 12 segundos. As fontes consultam os dados a cada três segundos enquanto ativas. Mantenha as URLs privadas. Após retirar acesso de quem recebeu um link, renove os links e substitua as URLs no OBS.
- Transmissões exibe até 100 lives a partir da instalação. Clique na live para consultar usos por comando e último valor dos contadores. A duração e o pico são estimativas observadas pelo agendador. Períodos sem Cron podem produzir lacunas. Cron e fontes OBS consomem requisições e operações do D1.

## Central da Live

Para atualizar a partir da 3.3, salve uma cópia do Worker e do banco D1. Aplique migrations/0006.sql e depois migrations/0007.sql e migrations/0008.sql e 0009.sql no console do D1 ivachuk-comandos. Publique worker.js no Worker ivacomandos e envie o conteúdo do ZIP à raiz da branch main do repositório jetee01/site-ivachuk. Mantenha a pasta pages e seus arquivos _next. Os Secrets, o callback OAuth, a vinculação DB e as permissões da versão 3.3 continuam os mesmos.

Configure um único Cron Trigger no Worker com a expressão `* * * * *`. O agendador consulta o estado da live, registra o início de uma nova transmissão, zera os contadores marcados, verifica as mensagens devidas e faz manutenção periódica. Sem Cron, não há envios periódicos. O primeiro uso de um contador automático também verifica a nova live.

- Ao vivo reúne transmissão, chat incorporado da Twitch, estado do bot, comandos, sorteio e contadores. O chat depende de a Twitch permitir o carregamento no navegador. A seta abre o chat externo. Os demais dados da Central são consultados a cada 12 segundos na aba visível. O banner do canal mantém a atualização da versão anterior.
- Em Comandos, edite uma mensagem principal e até oito alternativas, uma por linha. Há até dez aliases por comando, separados por vírgula ou espaço. Os aliases usam as mesmas permissões, o mesmo contador e o mesmo intervalo da resposta principal. Informe o nome da categoria da Twitch para restringir um comando a esse jogo. Se qualquer resposta tiver $(count), cada uso aceito incrementa uma vez. Para criar um contador, crie um comando e inclua $(count) na resposta. Para uso manual, restrinja à moderação.
- Em Mensagens, programe até 20 textos fixos de 2 a 1440 minutos. O bot precisa estar ativo e o canal ao vivo. A primeira mensagem aguarda o intervalo desde o início da live. No máximo uma mensagem programada por execução, com prioridade para a menos recente. Não há compensação de envios perdidos.
- Sorteios permite uma inscrição por conta Twitch por rodada e um sorteio aberto por vez. Divulgue a palavra de entrada no chat. O resultado fica visível para moderação e deve ser anunciado pelo responsável. Use uma palavra exclusiva para evitar disparar respostas normais em paralelo.
- Estatísticas considera usos aceitos pelo bot nos últimos sete dias, inclusive se a entrega posterior for bloqueada. Mostra os oito primeiros em cada gráfico. Horário de Cuiabá. A lista de atividade recente contém até 20 comandos. Notificações agrupa os últimos 60 eventos internos, incluindo ações do bot, alterações e sugestões. Marcar como lidas afeta o navegador atual. A tabela de eventos e os usos de comandos são limpos após 30 dias pelo Cron. Informe a comunidade sobre esse registro. O monitor e a proteção contra repetições da 6.0 podem armazenar mensagens temporariamente.
- Sistema testa os serviços. Cron aparece operacional quando recebeu execução nos últimos três minutos. A resposta do Worker e do D1 é necessária para carregar o painel. Se ele não abrir, verifique os logs da Cloudflare.
- Apenas o streamer exporta e restaura o backup 4.0. Inclui comandos ativos e desativados, respostas, categorias, contadores, aparência e mensagens programadas. Restaura por nome, preservando itens adicionais do catálogo. A programação é substituída e fica pausada. Se houver conflito de aliases, libere os nomes antes da restauração. Use arquivos próprios de até 5 MB, 2.000 comandos e 100 categorias. O JSON não é uma cópia integral do D1. Não inclui credenciais, autorizações, sessões, históricos, lixeira ou sorteios. Faça backup antes de restaurar.

## Acessos ao site

Em Meu perfil → Acessos ao site, moderadores do canal e o próprio streamer podem buscar pelo login Twitch. O Worker verifica a permissão a cada consulta. A lista é atualizada a cada 30 segundos enquanto o perfil está visível. Os horários usam o fuso de Cuiabá.

Conectado indica atividade nos últimos dois minutos em pelo menos uma sessão válida do site. Abas em segundo plano podem aparecer como desconectadas. O status não representa presença na Twitch. Último login é o horário da autenticação mais recente, mantido mesmo após sair. Uma sessão iniciada na versão antiga aparece sem registro anterior até o próximo login. O histórico anterior de contas ausentes não pode ser recuperado. A autorização isolada da conta que responde pelo bot não cria um login no painel.

O D1 guarda uma linha por conta em account_access e dados temporários por sessão em site_presence. Restrinja o acesso ao D1 e informe os usuários de que a moderação pode consultar os acessos.

## Atualização de versões anteriores à 3.3

Se já usa a 3.2, pule diretamente para o passo 5. Aplique 0006.sql, 0007.sql e 0008.sql e 0009.sql antes da publicação.

Se já usa a 3.1, faça backup e pule diretamente para o passo 4. Não repita a 0004.sql.

Se já usa a 3.0, faça backup do D1 e do Worker e pule para o passo 3. Se usa a 2.x, comece no passo 1.

Guarde o código do Worker atual e o commit do site. Faça um backup do D1 antes da atualização. Combine uma pausa nas edições entre a migração e a troca do Worker para evitar alterações na tabela antiga após a cópia.

1. Em D1 → ivachuk-comandos → Console, verifique se commands, sessions e command_history existem. A instalação 2.x já tem as três. Caso falte somente command_history, execute migrations/0002.sql primeiro. Não rode 0001.sql no banco existente.
2. Execute migrations/0003.sql completo. O script cria tabelas e views, copia o catálogo existente e mantém as tabelas anteriores. Compare os totais imediatamente após a primeira instalação com a consulta abaixo.
3. Execute migrations/0004.sql uma única vez no mesmo D1. O script adiciona a coluna chat em edits e prepara as tabelas do bot. Não execute se a coluna já existir.
4. Execute migrations/0005.sql no D1 antes de trocar o Worker.
5. Execute migrations/0006.sql, migrations/0007.sql e migrations/0008.sql e 0009.sql e configure o Cron conforme indicado acima. No Worker ivacomandos → Edit Code, cole todo o worker.js e publique. Mantenha DB, TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET em Production. O callback continua em https://ivacomandos.kasdlnfd.workers.dev/auth/callback. Não publique credenciais.
6. Extraia o ZIP. Envie seu conteúdo para a raiz da branch main de jetee01/site-ivachuk. Confira se existem pages/index.html, pages/dashboard.html, pages/404.html e pages/_next/static. Faça um commit com os arquivos juntos. Mantenha os arquivos estáticos da versão anterior enquanto o GitHub atualiza o cache. A cópia de worker.js no GitHub não atualiza o Worker publicado.
7. Acesse / e /dashboard pelo endereço do Worker, recarregue com Ctrl + F5 e teste um comando temporário. Confira o histórico. Depois de publicar a 5.0, use o painel para alterar comandos. A tabela commands é a origem da migração e não recebe as novas alterações. Um retorno à 2.x deixaria as alterações da 3.x fora do catálogo antigo.

~~~sql
SELECT (SELECT COUNT(*) FROM commands) AS anterior,
       (SELECT COUNT(*) FROM inventory) AS atualizado;
~~~

## Bot da Twitch

O bot começa pausado. Os comandos existentes ficam sem resposta automática. O streamer autoriza o canal, escolhe a conta e coordena a autorização com a segunda conta. Após as duas autorizações, moderadores também podem conectar, ativar, pausar, reconectar e desconectar o bot. A reconexão pausa os envios até uma nova ativação. A desconexão mantém as contas cadastradas. Se uma autorização for revogada, o streamer precisa refazer a configuração.

1. Abra https://ivacomandos.kasdlnfd.workers.dev/dashboard como Ivachuk. Em Bot da Twitch, clique em Autorizar Ivachuk. Volte à aba após o login.
2. Informe o login de uma segunda conta Twitch que você controla e clique em Salvar conta.
3. Clique em Copiar link de autorização. Abra o link em janela anônima e entre com a segunda conta. Volte ao painel original e atualize a conexão.
4. Clique em Conectar. Aguarde a confirmação da Twitch. O Worker recebe os eventos em /api/eventsub, que deve estar acessível em HTTPS sem bloqueios ou desafios de navegador. O segredo da assinatura fica no D1. Não compartilhe o banco nem publique backups.
5. Em Comandos, edite um único comando para testar. Desative a mesma resposta em outros bots. Salve a mensagem, confira a permissão e habilite o comando. Volte a Bot da Twitch e clique em Ativar bot. Para interromper os envios use Pausar bot. Para trocar de conta, desconecte antes.
6. Se a Twitch revogar o acesso, desconecte e refaça as autorizações. Confira o último evento no painel para diagnosticar envios bloqueados.

### Exemplo para a moderação

Em !mortes, escolha Moderação e streamer, 5 segundos e a mensagem `$(channel) já morreu $(count) vezes na live!`. Cada uso aceito soma um, mesmo se o envio posterior falhar. A contagem é manual e continua entre lives. Clique no valor do contador para zerar ou corrigir.

As variáveis $(user), $(channel), $(command), $(target) e $(args) representam quem escreveu, canal, comando, primeiro argumento sem @ e todos os argumentos. O alvo padrão é quem escreveu. $(game), $(title), $(viewers) e $(uptime) consultam a transmissão. Evite repetir texto livre do chat em respostas públicas. O intervalo é por comando para o canal inteiro. O bot limita o total a 18 usos aceitos em 30 segundos. A prévia usa dados fictícios.

## Recursos do site e do painel

- O banner mostra título, jogo, capa, público e duração quando disponíveis. A Twitch fornece os dados da transmissão. As estrelas, partículas e a lua têm animações que podem ser reduzidas. O player tem chat, modo cinema e miniatura flutuante. A página mostra até seis clipes recentes entre os resultados da Twitch dos últimos sete dias.
- Se o total de seguidores público não estiver disponível, o streamer pode usar Aparência → Autorizar contador de seguidores. Esse login opcional pede moderator:read:followers. O site guarda apenas a contagem, atualizada quando o streamer acessa o site com essa permissão. O login normal continua usando user:read:moderated_channels. Dados externos indisponíveis são omitidos.
- Ctrl + K abre a busca. Favoritos e votos usam o identificador da conta Twitch. Na seção Comunidade, cada conta pode manter até cinco sugestões pendentes e um voto por sugestão. A lista mostra até 100 propostas classificadas por votos. Quando um moderador aprova, a sugestão vira um comando na categoria escolhida.
- Os textos iniciais de ajuda são sugestões editoriais baseadas nos nomes dos comandos. Confira as descrições e exemplos com o bot do canal. A edição é feita em Comandos → lápis. A descrição e o exemplo são públicos. Só o campo Mensagem automática configura a resposta do bot.
- A tela de comandos aceita renomear, trocar categoria, alterar descrição e exemplo, habilitar, desabilitar ou remover. O selo Novo dura sete dias. A lixeira permite restaurar. O histórico permite desfazer a alteração mais recente de cada comando feita na 3.0. O histórico 2.x fica disponível para consulta. As restaurações também ficam registradas. Se o nome tiver sido reutilizado, libere-o antes de restaurar.
- A seleção simultânea atende até 75 comandos. A exportação JSON inclui os comandos ativos e inativos, sem sessões, usuários ou lixeira. A importação recebe um array de até 2.000 registros, no máximo 2 MB, em lotes de 40. Crie as categorias de destino primeiro. Nomes existentes são ignorados. Se um lote falhar, os anteriores podem já ter sido importados. Use o formato de exemplo abaixo.
- O streamer pode personalizar cores, brilho, animações, fundo, densidade, mensagem offline, notícias, redes, banner e logotipo. Imagens personalizadas usam URLs HTTPS públicas. O padrão é preto e vermelho. O menu Configurações guarda preferências do dispositivo.
- Visitas são carregamentos do catálogo, não visitantes únicos. Cópias são eventos registrados pelo site após a ação de copiar. São contadores indicativos e podem incluir repetições. A comparação usa o dia corrente em Cuiabá e os seis anteriores, contra os sete dias precedentes. O ranking de moderação usa o histórico acumulado. O perfil mostra a primeira visita autenticada registrada e até 50 ações recentes. Os favoritos seguem o comando ao renomear.

~~~json
[{"name":"!exemplo","category":"Interação","description":"Exemplo de comando","example":"!exemplo @nome","state":1}]
~~~

## Dados e manutenção

Os registros de edições ficam em edits. As views latest, inventory e timeline fornecem versões atuais e o histórico combinado. A tabela sessions mantém os tokens no servidor. Restrinja o acesso ao D1. Somente pessoas de confiança devem poder alterar o repositório, pois o Worker serve o código da branch main. O Cron Trigger também limpa sessões expiradas.

Teste em Node.js 24 com node test.mjs na raiz. O teste usa SQLite em memória, dados simulados e os arquivos locais de pages. Para uma mudança de interface, execute npm ci e npm run build dentro de next-app e envie a pasta pages gerada junto com os fontes. Para uma instalação em banco vazio use 0001.sql, 0002.sql, 0003.sql, 0004.sql, 0005.sql, 0006.sql, 0007.sql e 0008.sql e 0009.sql nessa ordem.
