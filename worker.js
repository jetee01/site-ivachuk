// Ivachuk TV 2.0 • Worker para GitHub e D1
const RAW_BASE =
  "https://raw.githubusercontent.com/jetee01/site-ivachuk/main/pages";

const groups = [
  "Interação",
  "Jogos e sorteios",
  "Canal e informações",
  "Redes e comunidade",
  "Setup e jogos",
  "Música",
];

const channel = "ivachuk";
const scope = "user:read:moderated_channels";

const ASSET_TYPES = {
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

// ==========================================
// RESPOSTAS DA API
// ==========================================

const json = (data, status = 200) => Response.json(data, { status, headers });

const error = (message, status) => json({ error: message }, status);

const cookie = (key, value, ttl) =>
  "__Host-" +
  key +
  "=" +
  value +
  "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
  ttl;

function redirect(location, ...cookies) {
  const h = new Headers({ ...headers, location });

  for (const c of cookies) {
    h.append("Set-Cookie", c);
  }

  return new Response(null, {
    status: 303,
    headers: h,
  });
}

// ==========================================
// IDENTIFICAÇÃO DO USUÁRIO NA TWITCH
// ==========================================

async function identity(token, client) {
  const res = await fetch("https://id.twitch.tv/oauth2/validate", {
    headers: {
      Authorization: "OAuth " + token,
    },
  });

  if (res.status === 401) return null;

  if (!res.ok) throw new Error("Erro ao validar token.");

  const user = await res.json();

  if (user.client_id !== client || !user.user_id || !user.login) {
    return null;
  }

  const login = user.login;

  // Identifica o proprietário do canal

  if (login === channel) {
    return {
      login,
      role: "Streamer",
    };
  }

  // Verifica a autorização concedida pela Twitch

  if (!user.scopes?.includes(scope)) {
    return {
      login,
      role: "Visitante",
    };
  }

  const params = new URLSearchParams({
    user_id: user.user_id,
    first: "100",
  });

  // Consulta os canais moderados pelo usuário

  for (let page = 0; page < 30; page++) {
    const response = await fetch(
      "https://api.twitch.tv/helix/moderation/channels?" + params,
      {
        headers: {
          "Client-Id": client,
          Authorization: "Bearer " + token,
        },
      },
    );

    if (!response.ok) {
      throw new Error("Erro ao consultar moderadores.");
    }

    const { data, pagination } = await response.json();

    if (data.some((c) => c.broadcaster_login === channel)) {
      return {
        login,
        role: "Moderador",
      };
    }

    if (!pagination?.cursor) {
      return {
        login,
        role: "Visitante",
      };
    }

    params.set("after", pagination.cursor);
  }

  throw new Error("Não foi possível verificar a moderação.");
}

// ==========================================
// CARREGAMENTO DOS ARQUIVOS DO GITHUB
// ==========================================

async function serveSite(path, method) {
  if (!["GET", "HEAD"].includes(method)) {
    return error("Método não permitido.", 405);
  }

  if (path === "/") path = "/index.html";
  if (path === "/dashboard" || path === "/dashboard/") {
    path = "/dashboard.html";
  }

  const page = path === "/index.html" || path === "/dashboard.html";
  const asset =
    path.startsWith("/_next/static/") ||
    path === "/icon.svg" ||
    path === "/favicon.ico";
  const mime = page
    ? "text/html; charset=utf-8"
    : ASSET_TYPES[path.slice(path.lastIndexOf(".")).toLowerCase()];

  if ((!page && !asset) || !mime) return error("Não encontrado.", 404);

  try {
    const source = await fetch(RAW_BASE + path, { method });
    if (!source.ok) {
      return error("GitHub HTTP " + source.status + " em pages" + path, 502);
    }

    let body = method === "HEAD" ? null : source.body;
    if (page && method === "GET") {
      const html = await source.text();
      body = html.replace(
        /<head>/i,
        `<head><script>
        if ("scrollRestoration" in history) history.scrollRestoration = "manual";
        window.addEventListener("pageshow", () => {
          requestAnimationFrame(() => {
            window.scrollTo({ top: 0, left: 0, behavior: "instant" });
          });
        });
      </script>`,
      );
    }

    return new Response(body, {
      headers: {
        "Content-Type": mime,
        "Cache-Control": page ? "no-store" : "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
      },
    });
  } catch (err) {
    console.error("serveSite", path, err.message);
    return error("Falha ao carregar pages" + path, 502);
  }
}
// Apenas dados públicos saem do Worker. O token de aplicação fica na memória.
let appToken, snapshot, pending;
async function helix(endpoint, token, client) {
  const r = await fetch("https://api.twitch.tv/helix/" + endpoint, {
    headers: { "Client-Id": client, Authorization: "Bearer " + token },
  });
  if (!r.ok) {
    if (r.status === 401 && token === appToken?.value) appToken = null;
    throw Error("Twitch " + r.status);
  }
  return (await r.json()).data[0];
}
async function profile(user, token, client) {
  try {
    const data = await helix("users", token, client);
    return {
      ...user,
      avatar: data?.profile_image_url || "",
      display: data?.display_name || user.login,
    };
  } catch {
    return { ...user, avatar: "", display: user.login };
  }
}
async function channelInfo(env) {
  const client = env.TWITCH_CLIENT_ID.trim();
  if (!appToken || appToken.until < Date.now()) {
    const r = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: client,
        client_secret: env.TWITCH_CLIENT_SECRET.trim(),
      }),
    });
    if (!r.ok) throw Error("Credenciais da Twitch");
    const t = await r.json();
    appToken = {
      value: t.access_token,
      until: Date.now() + (t.expires_in - 120) * 1000,
    };
  }
  const [owner, live] = await Promise.all(
    ["users?login=", "streams?user_login="].map((endpoint) =>
      helix(endpoint + channel, appToken.value, client),
    ),
  );
  if (!owner) throw Error("Canal indisponível");
  return {
    until: Date.now() + 45000,
    data: {
      display: owner.display_name,
      avatar: owner.profile_image_url,
      live: !!live,
      game: live?.game_name || "",
      viewers: live?.viewer_count ?? 0,
      title: live?.title || "",
    },
  };
}
async function publicChannel(env) {
  if (!snapshot || snapshot.until < Date.now()) {
    pending ??= channelInfo(env).finally(() => {
      pending = null;
    });
    snapshot = await pending;
  }
  return json(snapshot.data);
}

async function route(req, env) {
  const { pathname: path, origin, searchParams: q } = new URL(req.url);

  const method = req.method;

  // Arquivos do site e dashboard

  if (!path.startsWith("/auth/") && !path.startsWith("/api/")) {
    return serveSite(path, method);
  }

  // Banco de dados Cloudflare D1

  const sql = (query, ...args) =>
    args.length ? env.DB.prepare(query).bind(...args) : env.DB.prepare(query);

  // Leitura dos cookies

  const read = (key) =>
    (req.headers.get("Cookie") || "")
      .split(/;\s*/)
      .find((x) => x.startsWith("__Host-" + key + "="))
      ?.split("=")[1];

  const sid = read("sid") || "";

  // Proteção das operações administrativas

  if (
    method !== "GET" &&
    (req.headers.get("Origin") !== origin ||
      req.headers.get("X-Painel") !== "1")
  ) {
    return error("Origem inválida.", 403);
  }

  // ==========================================
  // LISTAGEM PÚBLICA DOS COMANDOS
  // ==========================================

  if (path === "/api/commands" && method === "GET") {
    const result = await sql(
      `SELECT
        name,
        category,
        'Everyone' AS permission
      FROM commands
      ORDER BY name`,
    ).all();

    return json(result.results);
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  if (path === "/auth/logout" && method === "POST") {
    await sql("DELETE FROM sessions WHERE id=?", sid).run();

    const res = json({ ok: true });

    res.headers.append("Set-Cookie", cookie("sid", "", 0));

    return res;
  }

  if (path === "/api/channel" && method === "GET") return publicChannel(env);
  const client = env.TWITCH_CLIENT_ID?.trim();

  const redirect_uri = origin + "/auth/callback";

  // ==========================================
  // CALLBACK DA TWITCH
  // ==========================================

  if (path === "/auth/callback" && method === "GET") {
    let etapa = "estado";
    const falha = (status) =>
      Response.json(
        { erro: "Login não concluído", etapa, status },
        {
          status,
          headers: {
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
          },
        },
      );
    try {
      if (
        !q.get("state") ||
        q.get("state") !== read("state") ||
        !q.get("code")
      ) {
        return falha(400);
      }
      etapa = "configuracao";
      if (!client || !env.TWITCH_CLIENT_SECRET || !env.DB) return falha(500);
      etapa = "twitch";
      const res = await fetch("https://id.twitch.tv/oauth2/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: client.trim(),
          client_secret: env.TWITCH_CLIENT_SECRET.trim(),
          grant_type: "authorization_code",
          code: q.get("code"),
          redirect_uri,
        }).toString(),
      });
      if (!res.ok) {
        const info = await res.json().catch(() => ({}));
        const reason = String(info.message || "").toLowerCase();
        etapa =
          "twitch_" +
          res.status +
          "_" +
          (reason.includes("secret")
            ? "secret"
            : reason.includes("redirect")
              ? "callback"
              : reason.includes("code")
                ? "codigo"
                : "autorizacao");
        return falha(502);
      }
      const { access_token, expires_in } = await res.json();
      const ttl = Math.min(14400, Math.floor(expires_in));
      if (!access_token || !(ttl > 0)) return falha(502);

      etapa = "sessao";
      const id = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join("");

      etapa = "D1";
      await env.DB.batch([
        sql("DELETE FROM sessions WHERE expires<=? OR id=?", Date.now(), sid),
        sql(
          "INSERT INTO sessions (id, token, expires) VALUES (?, ?, ?)",
          id,
          access_token,
          Date.now() + ttl * 1000,
        ),
      ]);

      etapa = "redirecionamento";
      const h = new Headers({
        Location: origin + "/dashboard",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      });
      const flags = "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=";
      h.append("Set-Cookie", "__Host-state=" + flags + "0");
      h.append("Set-Cookie", "__Host-sid=" + id + flags + ttl);
      return new Response(null, { status: 303, headers: h });
    } catch (e) {
      console.error("Callback", etapa, e.name);
      return falha(500);
    }
  }

  // ==========================================
  // VERIFICAÇÃO DE SESSÃO
  // ==========================================

  const session =
    sid &&
    (await sql(
      "SELECT token FROM sessions WHERE id=? AND expires>?",
      sid,
      Date.now(),
    ).first());

  const user = session ? await identity(session.token, client) : null;

  // Informações do usuário conectado

  if (path === "/api/me" && method === "GET") {
    return json({
      user: user ? await profile(user, session.token, client) : null,
    });
  }

  // ==========================================
  // CONTROLE DE PERMISSÕES
  // ==========================================

  if (!user) {
    return error("Entre novamente pela Twitch.", 401);
  }

  if (user.role !== "Moderador" && user.role !== "Streamer") {
    return error(
      "Apenas moderadores e o streamer podem alterar os comandos.",
      403,
    );
  }

  if (path === "/api/history" && method === "GET") {
    const before = Number(q.get("before")) || Number.MAX_SAFE_INTEGER;
    const now = new Date();
    // Dia civil de Cuiabá. O offset atual é UTC−4.
    const day = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Cuiaba",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const start = Date.parse(day + "T00:00:00-04:00");
    const items = await sql(
      "SELECT * FROM command_history WHERE id < ? ORDER BY id DESC LIMIT 51",
      before,
    ).all();
    const stats = await sql(
      "SELECT COUNT(CASE WHEN action='POST' THEN 1 END) AS added,COUNT(CASE WHEN action='DELETE' THEN 1 END) AS removed FROM command_history WHERE at_ms>=?",
      start,
    ).first();
    return json({
      items: items.results.slice(0, 50),
      more: items.results.length > 50,
      stats,
    });
  }
  if (path !== "/api/commands" || !["POST", "PATCH", "DELETE"].includes(method))
    return error("Rota inválida.", 404);
  const body = await req.json().catch(() => null);
  const clean = (s) =>
    typeof s === "string" ? s.trim().normalize("NFC").toLowerCase() : "";
  const name = clean(body?.name),
    old = method === "PATCH" ? clean(body?.previous) : name;
  if (![old, name].every((n) => /^![\p{L}\p{N}_]{1,32}$/u.test(n)))
    return error("Nome inválido. Use letras, números ou _.", 400);
  const cat = body.category;
  if (method !== "DELETE" && !groups.includes(cat))
    return error("Categoria inválida.", 400);
  const actor = await profile(user, session.token, client);
  const common = [Date.now(), actor.login, actor.avatar, method];
  const log =
    "INSERT INTO command_history(at_ms,actor,avatar,action,name,category,old_name,old_category) ";
  let batch;
  if (method === "POST") {
    batch = [
      sql(
        log +
          "SELECT ?,?,?,?,?,?,NULL,NULL WHERE NOT EXISTS(SELECT 1 FROM commands WHERE name=?)",
        ...common,
        name,
        cat,
        name,
      ),
      sql(
        "INSERT OR IGNORE INTO commands(name,category) VALUES(?,?)",
        name,
        cat,
      ),
    ];
  } else {
    const expected =
      typeof body.previousCategory === "string" ? body.previousCategory : null;
    const cond = " WHERE name=? AND (? IS NULL OR category=?)";
    const args = [old, expected, expected];
    if (method === "DELETE")
      batch = [
        sql(
          log +
            "SELECT ?,?,?,?,name,category,name,category FROM commands" +
            cond,
          ...common,
          ...args,
        ),
        sql("DELETE FROM commands" + cond, ...args),
      ];
    else {
      const where =
        cond +
        " AND (name<>? OR category<>?) AND NOT EXISTS(SELECT 1 FROM commands WHERE name=? AND name<>?)";
      args.push(name, cat, name, old);
      batch = [
        sql(
          log + "SELECT ?,?,?,?,?,?,name,category FROM commands" + where,
          ...common,
          name,
          cat,
          ...args,
        ),
        sql(
          "UPDATE commands SET name=?,category=?" + where,
          name,
          cat,
          ...args,
        ),
      ];
    }
  }
  // O D1 executa o par como uma transação. Uma falha desfaz ambas as instruções.
  const [, result] = await env.DB.batch(batch);
  if (!result.meta.changes)
    return error(
      method === "POST"
        ? "Esse comando já existe."
        : "Nome em uso, registro alterado ou nenhuma mudança. Atualize a lista.",
      409,
    );
  return json({ ok: true }, method === "POST" ? 201 : 200);
}

export default {
  async fetch(req, env, ctx) {
    try {
      const url = new URL(req.url);
      if (url.pathname === "/auth/login" && req.method === "GET") {
        const client = env.TWITCH_CLIENT_ID?.trim();
        if (!client || !env.TWITCH_CLIENT_SECRET?.trim()) {
          return Response.json(
            { error: "Confira os dois Secrets da Twitch em Production." },
            { status: 500 },
          );
        }

        const state = Array.from(
          crypto.getRandomValues(new Uint8Array(32)),
          (n) => n.toString(16).padStart(2, "0"),
        ).join("");

        const params = new URLSearchParams({
          client_id: client,
          redirect_uri: url.origin + "/auth/callback",
          response_type: "code",
          scope: "user:read:moderated_channels",
          state,
          force_verify: "true",
        });

        return new Response(null, {
          status: 303,
          headers: {
            Location: "https://id.twitch.tv/oauth2/authorize?" + params,
            "Set-Cookie":
              "__Host-state=" +
              state +
              "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600",
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
          },
        });
      }

      // Limpeza de sessões expiradas

      if (ctx && url.pathname === "/dashboard" && env.DB) {
        ctx.waitUntil(
          env.DB.prepare("DELETE FROM sessions WHERE expires<=?")
            .bind(Date.now())
            .run(),
        );
      }

      return await route(req, env);
    } catch (err) {
      console.error("Erro no Worker:", err.message);

      if (new URL(req.url).pathname === "/auth/callback") {
        return redirect("/dashboard?erro=login");
      }

      return error("Serviço indisponível. Tente novamente.", 503);
    }
  },

  // Limpeza automática caso exista um Cron Trigger

  async scheduled(event, env) {
    await env.DB.prepare("DELETE FROM sessions WHERE expires<=?")
      .bind(Date.now())
      .run();
  },
};
