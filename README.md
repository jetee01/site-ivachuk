# Ivachuk TV 3.3

Site público e painel de moderação em Next.js. O Cloudflare Worker entrega a pasta pages do GitHub, consulta a Twitch e usa o banco D1 existente. O pacote já inclui a interface compilada.

## Acessos ao site

Em Meu perfil → Acessos ao site, moderadores do canal e o próprio streamer podem buscar pelo login Twitch. O Worker verifica a permissão a cada consulta. A lista é atualizada a cada 30 segundos enquanto o perfil está visível. Os horários usam o fuso de Cuiabá.

Conectado indica atividade nos últimos dois minutos em pelo menos uma sessão válida do site. Abas em segundo plano podem aparecer como desconectadas. O status não representa presença na Twitch. Último login é o horário da autenticação mais recente, mantido mesmo após sair. Uma sessão iniciada na versão antiga aparece sem registro anterior até o próximo login. O histórico anterior de contas ausentes não pode ser recuperado. A autorização isolada da conta que responde pelo bot não cria um login no painel.

O D1 guarda uma linha por conta em account_access e dados temporários por sessão em site_presence. Restrinja o acesso ao D1 e informe os usuários de que a moderação pode consultar os acessos.

## Atualização para a 3.3

Se já usa a 3.2, pule diretamente para o passo 5. Não há novas migrações, Secrets ou Bindings.

Se já usa a 3.1, faça backup e pule diretamente para o passo 4. Não repita a 0004.sql.

Se já usa a 3.0, faça backup do D1 e do Worker e pule para o passo 3. Se usa a 2.x, comece no passo 1.

Guarde o código do Worker atual e o commit do site. Faça um backup do D1 antes da atualização. Combine uma pausa nas edições entre a migração e a troca do Worker para evitar alterações na tabela antiga após a cópia.

1. Em D1 → ivachuk-comandos → Console, verifique se commands, sessions e command_history existem. A instalação 2.x já tem as três. Caso falte somente command_history, execute migrations/0002.sql primeiro. Não rode 0001.sql no banco existente.
2. Execute migrations/0003.sql completo. O script cria tabelas e views, copia o catálogo existente e mantém as tabelas anteriores. Compare os totais imediatamente após a primeira instalação com a consulta abaixo.
3. Execute migrations/0004.sql uma única vez no mesmo D1. O script adiciona a coluna chat em edits e prepara as tabelas do bot. Não execute se a coluna já existir.
4. Execute migrations/0005.sql no D1 antes de trocar o Worker.
5. No Worker ivacomandos → Edit Code, cole todo o worker.js e publique. Mantenha DB, TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET em Production. O callback continua em https://ivacomandos.kasdlnfd.workers.dev/auth/callback. Não publique credenciais.
6. Extraia o ZIP. Envie seu conteúdo para a raiz da branch main de jetee01/site-ivachuk. Confira se existem pages/index.html, pages/dashboard.html, pages/404.html e pages/_next/static. Faça um commit com os arquivos juntos. Mantenha os arquivos estáticos da versão anterior enquanto o GitHub atualiza o cache. A cópia de worker.js no GitHub não atualiza o Worker publicado.
7. Acesse / e /dashboard pelo endereço do Worker, recarregue com Ctrl + F5 e teste um comando temporário. Confira o histórico. Depois de publicar a 3.3, use o painel para alterar comandos. A tabela commands é a origem da migração e não recebe as novas alterações. Um retorno à 2.x deixaria as alterações da 3.x fora do catálogo antigo.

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

Os registros de edições ficam em edits. As views latest, inventory e timeline fornecem versões atuais e o histórico combinado. A tabela sessions mantém os tokens no servidor. Restrinja o acesso ao D1. Somente pessoas de confiança devem poder alterar o repositório, pois o Worker serve o código da branch main. O Cron Trigger é opcional para limpar sessões expiradas.

Teste em Node.js 24 com node test.mjs na raiz. O teste usa SQLite em memória, dados simulados e os arquivos locais de pages. Para uma mudança de interface, execute npm ci e npm run build dentro de next-app e envie a pasta pages gerada junto com os fontes. Para uma instalação em banco vazio use 0001.sql, 0002.sql, 0003.sql, 0004.sql e 0005.sql nessa ordem.
