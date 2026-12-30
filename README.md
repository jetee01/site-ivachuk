# Ivachuk TV 3.0

Site público e painel de moderação em Next.js. O Cloudflare Worker entrega a pasta pages do GitHub, consulta a Twitch e usa o banco D1 existente. O pacote já inclui a interface compilada.

## Atualização da 2.0 ou 2.1

Guarde o código do Worker atual e o commit do site. Faça um backup do D1 antes da atualização. Combine uma pausa nas edições entre a migração e a troca do Worker para evitar alterações na tabela antiga após a cópia.

1. Em D1 → ivachuk-comandos → Console, verifique se commands, sessions e command_history existem. A instalação 2.x já tem as três. Caso falte somente command_history, execute migrations/0002.sql primeiro. Não rode 0001.sql no banco existente.
2. Execute migrations/0003.sql completo. O script cria tabelas e views, copia o catálogo existente e mantém as tabelas anteriores. Compare os totais imediatamente após a primeira instalação com a consulta abaixo.
3. No Worker ivacomandos → Edit Code, cole todo o worker.js e publique. Mantenha DB, TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET em Production. O callback continua em https://ivacomandos.kasdlnfd.workers.dev/auth/callback. Não publique credenciais.
4. Extraia o ZIP. Envie seu conteúdo para a raiz da branch main de jetee01/site-ivachuk. Confira se existem pages/index.html, pages/dashboard.html, pages/404.html e pages/_next/static. Faça um commit com os arquivos juntos. Mantenha os arquivos estáticos da versão anterior enquanto o GitHub atualiza o cache. A cópia de worker.js no GitHub não atualiza o Worker publicado.
5. Acesse / e /dashboard pelo endereço do Worker, recarregue com Ctrl + F5 e teste um comando temporário. Confira o histórico. Depois de publicar a 3.0, use o painel para alterar comandos. A tabela commands é a origem da migração e não recebe as novas alterações. Um retorno à 2.x deixaria as alterações da 3.0 fora do catálogo antigo.

~~~sql
SELECT (SELECT COUNT(*) FROM commands) AS anterior,
       (SELECT COUNT(*) FROM inventory) AS atualizado;
~~~

## O que muda

- O banner mostra título, jogo, capa, público e duração quando disponíveis. A Twitch fornece os dados da transmissão. As estrelas, partículas e a lua têm animações que podem ser reduzidas. O player tem chat, modo cinema e miniatura flutuante. A página mostra até seis clipes recentes entre os resultados da Twitch dos últimos sete dias.
- Se o total de seguidores público não estiver disponível, o streamer pode usar Aparência → Autorizar contador de seguidores. Esse login opcional pede moderator:read:followers. O site guarda apenas a contagem, atualizada quando o streamer acessa o site com essa permissão. O login normal continua usando user:read:moderated_channels. Dados externos indisponíveis são omitidos.
- Ctrl + K abre a busca. Favoritos e votos usam o identificador da conta Twitch. Na seção Comunidade, cada conta pode manter até cinco sugestões pendentes e um voto por sugestão. A lista mostra até 100 propostas classificadas por votos. Quando um moderador aprova, a sugestão vira um comando na categoria escolhida.
- Os textos iniciais de ajuda são sugestões editoriais baseadas nos nomes dos comandos. Confira as descrições e exemplos com o bot do canal. A edição é feita em Comandos → lápis. O catálogo não configura o bot, não envia mensagens ao chat e não monitora comandos digitados no chat.
- A tela de comandos aceita renomear, trocar categoria, alterar descrição e exemplo, habilitar, desabilitar ou remover. O selo Novo dura sete dias. A lixeira permite restaurar. O histórico permite desfazer a alteração mais recente de cada comando feita na 3.0. O histórico 2.x fica disponível para consulta. As restaurações também ficam registradas. Se o nome tiver sido reutilizado, libere-o antes de restaurar.
- A seleção simultânea atende até 75 comandos. A exportação JSON inclui os comandos ativos e inativos, sem sessões, usuários ou lixeira. A importação recebe um array de até 2.000 registros, no máximo 2 MB, em lotes de 40. Crie as categorias de destino primeiro. Nomes existentes são ignorados. Se um lote falhar, os anteriores podem já ter sido importados. Use o formato de exemplo abaixo.
- O streamer pode personalizar cores, brilho, animações, fundo, densidade, mensagem offline, notícias, redes, banner e logotipo. Imagens personalizadas usam URLs HTTPS públicas. O padrão é preto e vermelho. O menu Configurações guarda preferências do dispositivo.
- Visitas são carregamentos do catálogo, não visitantes únicos. Cópias são eventos registrados pelo site após a ação de copiar. São contadores indicativos e podem incluir repetições. A comparação usa o dia corrente em Cuiabá e os seis anteriores, contra os sete dias precedentes. O ranking de moderação usa o histórico acumulado. O perfil mostra a primeira visita autenticada na versão 3.0 e até 50 ações recentes. Os favoritos seguem o comando ao renomear.

~~~json
[{"name":"!exemplo","category":"Interação","description":"Exemplo de comando","example":"!exemplo @nome","state":1}]
~~~

## Dados e manutenção

Os registros de edições ficam em edits. As views latest, inventory e timeline fornecem versões atuais e o histórico combinado. A tabela sessions mantém os tokens no servidor. Restrinja o acesso ao D1. Somente pessoas de confiança devem poder alterar o repositório, pois o Worker serve o código da branch main. O Cron Trigger é opcional para limpar sessões expiradas.

Teste em Node.js 24 com node test.mjs na raiz. O teste usa SQLite em memória, dados simulados e os arquivos locais de pages. Para uma mudança de interface, execute npm ci e npm run build dentro de next-app e envie a pasta pages gerada junto com os fontes. Para uma instalação em banco vazio use 0001.sql, 0002.sql e 0003.sql nessa ordem.
