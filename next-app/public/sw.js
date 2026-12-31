self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    url.origin === location.origin &&
    e.request.mode === "navigate" &&
    !/^\/(api|auth|obs)/.test(url.pathname)
  ) {
    e.respondWith(
      fetch(e.request).catch(
        () =>
          new Response(
            '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="background:#100d0e;color:white;font:18px system-ui;padding:8vw"><h1>Ivachuk<span style="color:#ff304c">.TV</span></h1>Sem conexão. Reconecte-se para atualizar o canal.<p><a style="color:#ff687c" href="/">Tentar novamente</a></p></body></html>',
            { headers: { "Content-Type": "text/html;charset=utf-8" } },
          ),
      ),
    );
  }
});
