# Ivachuk TV · Painel de comandos

A página / inclui o link Painel. Em /dashboard, clique em Entrar com a Twitch e autorize a consulta dos canais que você modera. O streamer ivachuk e os moderadores atuais podem criar e remover comandos. Todos podem consultar o catálogo. Os 55 comandos iniciais estão na primeira migração. Para enviar respostas no chat é necessário configurar o bot separadamente.

## Primeira publicação

Use Node.js 24 e execute os comandos na pasta que contém worker.js. A pasta pages já contém o site compilado. O Worker agora entrega esses arquivos diretamente com Workers Static Assets. Publicar apenas o HTML ou copiar só o worker.js não inclui o banco e as rotas de autenticação.

1. Entre no Cloudflare e crie o banco.

```sh
npx wrangler@4 login
npx wrangler@4 d1 create ivachuk-comandos
```

2. Em wrangler.jsonc, substitua SUBSTITUA_PELO_UUID pelo database_id retornado. Mantenha apenas um vínculo DB caso o assistente ofereça editar o arquivo. O nome padrão cria um Worker chamado ivachuk-comandos. Para usar outro nome, ajuste o campo name antes da publicação.

```sh
npx wrangler@4 d1 migrations apply ivachuk-comandos --remote
npx wrangler@4 deploy
```

3. No [console da Twitch](https://dev.twitch.tv/console/apps), registre um aplicativo confidencial. Em OAuth Redirect URLs, use a URL HTTPS publicada seguida de /auth/callback, por exemplo https://ivachuk-comandos.SEUSUBDOMINIO.workers.dev/auth/callback. Use sempre esse mesmo domínio para iniciar o login. Gere o Client Secret.
4. Execute cada comando separadamente e cole o valor correspondente no prompt. Não inclua segredos no Git ou no código do navegador.

```sh
npx wrangler@4 secret put TWITCH_CLIENT_ID
npx wrangler@4 secret put TWITCH_CLIENT_SECRET
```

5. Abra /dashboard e teste com um moderador e um visitante. O painel pede user:read:moderated_channels e confere o cargo no servidor em cada alteração. A sessão dura até quatro horas. Sair remove a sessão do D1. Restrinja o acesso ao banco, pois ele armazena tokens de sessão da Twitch. Um agendamento remove sessões expiradas a cada hora.

## Manutenção

Para testar localmente a lógica do Worker com SQLite em memória e Twitch simulada, execute `node test.mjs`. Para recompilar após alterações na interface, execute os comandos abaixo. Não reaplique o SQL manualmente.

```sh
cd next-app
npm ci
npm run build
cd ..
npx wrangler@4 deploy
```

O catálogo público atualiza ao abrir, ao voltar à aba e a cada minuto enquanto estiver visível. Use Atualizar para buscar mudanças de outros moderadores no painel.
