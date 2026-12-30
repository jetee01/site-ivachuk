# Ivachuk TV 2.0

Catálogo público e painel de moderação em português do Brasil. O Cloudflare Worker entrega o site compilado da pasta pages na branch main de jetee01/site-ivachuk. As sessões e os comandos ficam no D1. A Twitch fornece o perfil, os canais moderados e os dados da live.

## Atualizar a instalação existente

1. No Cloudflare D1, abra ivachuk-comandos → Console e execute somente o conteúdo de migrations/0002.sql. Ele cria command_history e um índice. Pode ser executado novamente sem apagar dados. Não rode 0001.sql na instalação atual. Os 55 comandos iniciais e as sessões já estão cadastrados.
2. No Worker ivacomandos, guarde uma cópia da versão em uso. Em Edit Code, substitua todo o conteúdo pelo worker.js deste pacote e publique com Deploy. O arquivo é autônomo e não exige importações, ASSETS, Wrangler nem novos Secrets. O novo Worker também aceita a interface 1.0 durante a atualização.
3. Na raiz do repositório público [jetee01/site-ivachuk](https://github.com/jetee01/site-ivachuk), use Add file → Upload files. Extraia o ZIP e arraste o conteúdo da pasta extraída para a raiz. Faça o commit na main. Não envie o ZIP nem crie outra pasta acima de pages. Mantenha os arquivos antigos de pages/_next/static durante a atualização para atender navegadores que ainda tenham o HTML anterior em cache.
4. Confirme que pages/index.html, pages/dashboard.html e pages/_next/static estão no GitHub. O GitHub pode levar alguns minutos para atualizar o cache. Recarregue a página com Ctrl + F5.
5. Entre pelo [painel](https://ivacomandos.kasdlnfd.workers.dev/dashboard). Com uma conta de moderação, adicione um comando temporário, edite a categoria e remova o comando. Confira o histórico e a [lista pública](https://ivacomandos.kasdlnfd.workers.dev/). Essas operações ficam registradas.

O arquivo worker.js no repositório é uma cópia do código. Alterar esse arquivo no GitHub, por si só, não muda o Worker publicado. Alterações apenas em pages são buscadas automaticamente.

## Configuração já existente

- Banco D1 ivachuk-comandos com binding DB em Production.
- Secrets TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET do mesmo aplicativo confidencial. Não publique os valores.
- URL de retorno exata na Twitch `https://ivacomandos.kasdlnfd.workers.dev/auth/callback`.
- Escopo user:read:moderated_channels. O Worker valida a sessão e as permissões no servidor antes de cada gravação ou consulta ao histórico.
- As sessões duram no máximo quatro horas. A limpeza ocorre no login e ao abrir o painel. O agendamento do Worker é opcional.

## Uso

O público pode pesquisar, filtrar, copiar e alternar entre cards e tabela. O botão do banner abre o player da Twitch com áudio inicialmente desativado. É possível minimizá-lo, expandi-lo ou fechá-lo. O status, o jogo e a audiência usam dados públicos da Twitch com cache temporário. Se a consulta falhar, o banner não inventa números nem indica que o canal está offline.

O painel libera a edição para o streamer ivachuk e moderadores atuais. A tela de categorias organiza as seis categorias existentes e abre o catálogo filtrado. Na edição, é possível alterar o nome e a categoria. O cadastro aceita um ponto de exclamação seguido de até 32 letras, números ou sublinhados, inclusive letras acentuadas. As alterações atualizam o catálogo do site. As respostas no chat continuam sob controle do bot.

O histórico registra nome de usuário, URL da foto, data, ação, comando e categoria a partir da adoção da versão 2.0. Acesso exclusivo da moderação e do streamer. As contagens diárias usam o horário de Cuiabá. O histórico não inclui alterações feitas diretamente no console SQL. As configurações visuais são individuais e ficam no navegador.

## Desenvolvimento

Use Node.js 24. O site compilado já está em pages. Para mudanças futuras nos fontes, execute na raiz do projeto:

```sh
cd next-app
npm ci
npm run build
cd ..
node test.mjs
```

O build exporta a interface para pages. Envie os novos arquivos compilados junto com os fontes. O teste usa SQLite em memória e respostas simuladas do GitHub e da Twitch. Não acessa o banco publicado. A pasta migrations contém o histórico do esquema para testes e novas instalações. Apenas um banco totalmente vazio precisa de 0001.sql antes de 0002.sql.

## Diagnóstico

- Se /api/commands falhar, confira o binding DB e a tabela commands.
- Se /api/channel falhar, confira os dois Secrets do aplicativo Twitch.
- Se o catálogo abrir e o histórico falhar, confirme a tabela com SELECT COUNT(*) FROM command_history no D1. Zero é esperado antes da primeira alteração.
- Para erro de login, use uma nova tentativa em /auth/login. Não reutilize nem divulgue a URL de retorno com o código da Twitch.
- Se o site exibir erro 502 de arquivo, confira a pasta pages na main e o acesso público ao repositório.
