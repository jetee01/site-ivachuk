const raw = "https://raw.githubusercontent.com/jetee01/site-ivachuk/main/pages";
const auth = "https://id.twitch.tv/oauth2/",
  scope = "user:read:moderated_channels",
  channel = "ivachuk";
const H = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const json = (x, status = 200) => Response.json(x, { status, headers: H });
function check(ok, error = "Dados inválidos.", status = 400) {
  if (!ok) throw json({ error }, status);
}
const rand = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
const cookie = (k, v, t) =>
  "__Host-" +
  k +
  "=" +
  v +
  "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" +
  t;
function go(Location, ...cookies) {
  const headers = new Headers({ ...H, Location });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 303, headers });
}
async function site(path, method) {
  check(["GET", "HEAD"].includes(method), "Método inválido", 405);
  const types = {
    js: "application/javascript",
    css: "text/css",
    svg: "image/svg+xml",
    woff2: "font/woff2",
    png: "image/png",
    jpg: "image/jpeg",
    webp: "image/webp",
    json: "application/json",
  };
  const page =
    path === "/" || path === "/index.html"
      ? "/index.html"
      : /^\/dashboard(\/|\.html)?$/.test(path)
        ? "/dashboard.html"
        : "";
  const ext = path.split(".").pop();
  const type =
    (path.startsWith("/_next/static/") || path === "/icon.svg") &&
    Object.hasOwn(types, ext) &&
    types[ext];
  const file = page || (type ? path : "/404.html");
  const r = await fetch(raw + file, { method });
  check(r.ok, "GitHub " + r.status + " em pages" + file, 502);
  let body = method === "HEAD" ? null : r.body;
  if (body && !type)
    body = (await r.text()).replace(
      "<head>",
      '<head><script>history.scrollRestoration="manual";addEventListener("pageshow",()=>requestAnimationFrame(()=>scrollTo(0,0)))</script>',
    );
  return new Response(body, {
    status: page || type ? 200 : 404,
    headers: {
      "Content-Type": type || "text/html; charset=utf-8",
      "Cache-Control": type ? "public,max-age=3600" : "no-store",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
const chatType = "channel.chat.message",
  botPermissions = "user:read:chat user:write:chat user:bot";
const chatPath = "/api/eventsub";
let chatToken;
async function twitch(env, path, method = "GET", body) {
  const client = env.TWITCH_CLIENT_ID.trim();
  if (!chatToken || chatToken.until < Date.now()) {
    const r = await fetch(auth + "token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: client,
        client_secret: env.TWITCH_CLIENT_SECRET.trim(),
        grant_type: "client_credentials",
      }),
    });
    check(r.ok, "Confira as credenciais da Twitch.", 502);
    const t = await r.json();
    chatToken = {
      value: t.access_token,
      until: Date.now() + 1000 * (t.expires_in - 90),
    };
  }
  const r = await fetch("https://api.twitch.tv/helix/" + path, {
    method,
    headers: {
      "Client-Id": client,
      Authorization: "Bearer " + chatToken.value,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) chatToken = null;
  if (method === "DELETE" && (r.ok || r.status === 404)) return;
  check(
    r.ok,
    r.status === 409
      ? "Já existe uma assinatura de chat para essa conta. Confira a conexão."
      : "Twitch HTTP " +
          r.status +
          ". Confira as autorizações do canal e do bot.",
    502,
  );
  return (await r.json()).data;
}
const rules = (x) => {
  if (!x) return null;
  const { reply, access, delay } = x;
  check(
    typeof reply === "string" &&
      reply.trim() &&
      reply.length <= 400 &&
      !/^[./!]/.test(reply.trim()),
    "Use texto simples de até 400 caracteres, sem começar com !, / ou ponto.",
  );
  check(
    ["all", "sub", "vip", "mod", "owner"].includes(access) &&
      Number.isInteger(delay) &&
      delay >= 0 &&
      delay <= 3600,
    "Confira o acesso e o intervalo de 0 a 3600 segundos.",
  );
  return { reply: reply.trim(), access, delay };
};
async function botPanel(env, b, origin, sql, user, get) {
  const cfg = await sql("SELECT * FROM robot WHERE id=1").first();
  const owner = user.role === "Streamer";
  if (get) {
    const { login, broadcaster, granted, enabled, status, report, stamp } = cfg;
    return json({
      login,
      channel: !!broadcaster,
      granted,
      enabled,
      status,
      report,
      stamp,
      connected: !!cfg.sub,
    });
  }
  if (b.action === "reset") {
    check(
      Number.isSafeInteger(b.value) && b.value >= 0 && b.value <= 999999999,
    );
    const r = await sql(
      "INSERT INTO bot_hits SELECT ?,uid,?,?,1 FROM latest WHERE uid=? AND state>=0",
      rand(),
      Date.now(),
      b.value,
      b.uid,
    ).run();
    check(r.meta.changes, "Comando inexistente.", 404);
    return json({ ok: true });
  }
  if (b.action === "account") {
    check(owner, "Somente o streamer.", 403);
    check(
      cfg.broadcaster === user.id && !cfg.sub,
      "Autorize o canal e desconecte a assinatura anterior.",
    );
    check(
      typeof b.login === "string" && /^[a-zA-Z0-9_]{1,25}$/.test(b.login),
      "Informe o login da conta do bot.",
    );
    const [bot] = await twitch(env, "users?login=" + b.login);
    check(
      bot && bot.id !== user.id,
      "Escolha uma conta Twitch separada existente.",
    );
    await sql(
      "UPDATE robot SET sender=?,login=?,granted=0,enabled=0,secret=NULL,status='aguardando',report='' WHERE id=1 AND sub IS NULL",
      bot.id,
      bot.login,
    ).run();
  } else if (b.action === "connect") {
    check(
      cfg.broadcaster && cfg.granted && cfg.sender && !cfg.sub,
      "Confira as duas autorizações e a assinatura.",
    );
    const secret = rand();
    const locked = await sql(
      "UPDATE robot SET secret=?,enabled=0,status='verificando',stamp=? WHERE id=1 AND sender=? AND granted=1 AND sub IS NULL AND (status!='verificando' OR stamp<?)",
      secret,
      Date.now(),
      cfg.sender,
      Date.now() - 60000,
    ).run();
    check(locked.meta.changes, "Conexão em andamento.", 409);
    try {
      const [sub] = await twitch(env, "eventsub/subscriptions", "POST", {
        type: chatType,
        version: "1",
        condition: {
          broadcaster_user_id: cfg.broadcaster,
          user_id: cfg.sender,
        },
        transport: { method: "webhook", callback: origin + chatPath, secret },
      });
      await sql(
        "UPDATE robot SET sub=? WHERE id=1 AND secret=?",
        sub.id,
        secret,
      ).run();
    } catch (e) {
      await sql(
        "UPDATE robot SET status='falha' WHERE id=1 AND secret=? AND sub IS NULL",
        secret,
      ).run();
      throw e;
    }
  } else if (b.action === "disconnect") {
    check(cfg.sub, "O bot já está desconectado.", 409);
    await sql("UPDATE robot SET enabled=0 WHERE id=1").run();
    if (cfg.sub)
      await twitch(
        env,
        "eventsub/subscriptions?id=" + encodeURIComponent(cfg.sub),
        "DELETE",
      );
    await sql(
      "UPDATE robot SET sub=NULL,secret=NULL,status='desconectado' WHERE id=1 AND sub=?",
      cfg.sub,
    ).run();
  } else if (b.action === "pause" || b.action === "enable") {
    if (b.action === "enable") {
      check(
        cfg.sub && cfg.broadcaster && cfg.sender && cfg.granted,
        "Conecte o bot primeiro.",
      );
      const [s] = await twitch(
        env,
        "eventsub/subscriptions?id=" + encodeURIComponent(cfg.sub),
      );
      check(
        s?.status === "enabled" &&
          s.condition.user_id === cfg.sender &&
          s.condition.broadcaster_user_id === cfg.broadcaster,
        "Verificação pendente ou revogada. Atualize ou reconecte.",
        409,
      );
    }
    await sql(
      "UPDATE robot SET enabled=?,status=CASE WHEN ?=1 THEN 'conectado' ELSE status END WHERE id=1 AND sub IS ?",
      b.action === "enable" ? 1 : 0,
      b.action === "enable" ? 1 : 0,
      cfg.sub,
    ).run();
  } else check(false);
  return json({ ok: true });
}
async function eventsub(req, env, ctx) {
  const h = (k) => req.headers.get("Twitch-Eventsub-Message-" + k) || "";
  const id = h("Id"),
    time = h("Timestamp"),
    sig = h("Signature"),
    type = h("Type");
  check(
    req.method === "POST" &&
      id &&
      Math.abs(Date.now() - Date.parse(time)) < 600000 &&
      /^sha256=[0-9a-f]{64}$/.test(sig),
    "Evento inválido.",
    403,
  );
  const cfg = await env.DB.prepare("SELECT * FROM robot WHERE id=1").first();
  check(cfg?.secret, "Sem conexão.", 403);
  const enc = new TextEncoder(),
    rawBody = await req.text();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(cfg.secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const bytes = Uint8Array.from(sig.slice(7).match(/../g), (v) =>
    parseInt(v, 16),
  );
  check(
    await crypto.subtle.verify(
      "HMAC",
      key,
      bytes,
      enc.encode(id + time + rawBody),
    ),
    "Assinatura inválida.",
    403,
  );
  const { subscription: s, event: e, challenge } = JSON.parse(rawBody);
  check(
    s?.type === chatType &&
      s.condition?.broadcaster_user_id === cfg.broadcaster &&
      s.condition.user_id === cfg.sender &&
      (!cfg.sub || s.id === cfg.sub),
    "Assinatura desconhecida.",
    403,
  );
  if (type === "webhook_callback_verification") {
    await env.DB.prepare(
      "UPDATE robot SET sub=?,status='conectado' WHERE secret=?",
    )
      .bind(s.id, cfg.secret)
      .run();
    return new Response(challenge, {
      headers: { "Content-Type": "text/plain" },
    });
  }
  if (type === "revocation")
    await env.DB.prepare(
      "UPDATE robot SET enabled=0,granted=0,status='revogado',report=? WHERE secret=?",
    )
      .bind(s.status, cfg.secret)
      .run();
  if (
    type === "notification" &&
    cfg.enabled &&
    cfg.sub === s.id &&
    e?.broadcaster_user_id === cfg.broadcaster &&
    e.chatter_user_id !== cfg.sender &&
    (!e.source_broadcaster_user_id ||
      e.source_broadcaster_user_id === cfg.broadcaster) &&
    e.message?.text?.trim().startsWith("!")
  ) {
    const job = respond(env, cfg, e).catch(() =>
      report(env, cfg, "Falha no envio. Confira o acesso do bot e o canal."),
    );
    if (ctx?.waitUntil) ctx.waitUntil(job);
    else await job;
  }
  return new Response(null, { status: 204 });
}
const report = (env, cfg, msg) =>
  env.DB.prepare("UPDATE robot SET report=?,stamp=? WHERE sub=?")
    .bind(msg, Date.now(), cfg.sub)
    .run();
async function respond(env, cfg, e) {
  const [word, ...args] = e.message.text.trim().split(/\s+/);
  const name = word.normalize("NFC").toLowerCase();
  if (!/^![\p{L}\p{N}_]{1,32}$/u.test(name) || !e.message_id) return;
  const c = await env.DB.prepare(
    "SELECT * FROM chat_rules WHERE state=1 AND name=?",
  )
    .bind(name)
    .first();
  if (!c?.chat) return;
  const { reply, access, delay } = JSON.parse(c.chat);
  const badge = (k) => e.badges?.some((x) => x.set_id === k);
  const owner = e.chatter_user_id === cfg.broadcaster;
  if (!(
    owner ||
    access === "all" ||
    (access !== "owner" && badge("moderator")) ||
    (access === "vip" && badge("vip")) ||
    (access === "sub" && (badge("subscriber") || badge("founder")))
  ))
    return;
  const now = Date.now(),
    inc = reply.includes("$(count)") ? 1 : 0;
  const row = await env.DB.prepare(
    `INSERT OR IGNORE INTO bot_hits(msg,uid,stamp,n)
 SELECT ?,uid,?,COALESCE(n,0)+? FROM chat_rules WHERE id=? AND state=1
 AND EXISTS(SELECT 1 FROM robot WHERE sub=? AND enabled=1)
 AND NOT EXISTS(SELECT 1 FROM bot_hits WHERE uid=? AND stamp>? AND reset=0)
 AND (SELECT COUNT(*) FROM bot_hits WHERE stamp>? AND reset=0)<18 RETURNING n`,
  )
    .bind(
      e.message_id,
      now,
      inc,
      c.id,
      cfg.sub,
      c.uid,
      now - delay * 1000,
      now - 30000,
    )
    .first();
  if (!row) return;
  const user = e.chatter_user_name || e.chatter_user_login;
  const vars = {
    user,
    channel,
    target: args[0]?.replace(/^@/, "") || user,
    args: args.join(" "),
    count: row.n,
    command: name,
  };
  if (/\$\((game|title|viewers|uptime)\)/.test(reply)) {
    const [s] = await twitch(env, "streams?user_id=" + cfg.broadcaster);
    const minutes = s
      ? Math.floor((now - Date.parse(s.started_at)) / 60000)
      : 0;
    Object.assign(vars, {
      game: s?.game_name || "offline",
      title: s?.title || "offline",
      viewers: s?.viewer_count || 0,
      uptime: s
        ? Math.floor(minutes / 60) + "h " + (minutes % 60) + "min"
        : "offline",
    });
  }
  const message = Array.from(
    reply
      .replace(/\$\((\w+)\)/g, (m, k) => (Object.hasOwn(vars, k) ? vars[k] : m))
      .replace(/\s+/g, " ")
      .trim(),
  )
    .slice(0, 450)
    .join("");
  if (!message || /^[!./]/.test(message)) return;
  const [result] = await twitch(env, "chat/messages", "POST", {
    broadcaster_id: cfg.broadcaster,
    sender_id: cfg.sender,
    message,
    for_source_only: true,
  });
  await report(
    env,
    cfg,
    result.is_sent
      ? "Enviado: " + name
      : "Bloqueado: " + (result.drop_reason?.code || name),
  );
}

let app, live;
async function run(req, env) {
  const { pathname: p, origin, searchParams: q } = new URL(req.url),
    m = req.method;
  if (!/^\/(api|auth)\//.test(p)) return site(p, m);
  const get = m === "GET",
    now = Date.now(),
    day = Math.floor((now - 14400000) / 86400000);
  if (!get)
    check(
      req.headers.get("Origin") === origin &&
        req.headers.get("X-Painel") === "1",
      "Origem inválida",
      403,
    );
  const sql = (s, ...a) =>
    a.length ? env.DB.prepare(s).bind(...a) : env.DB.prepare(s);
  const one = (...a) => sql(...a).first(),
    all = async (...a) => (await sql(...a).all()).results;
  const read = (k) =>
    (req.headers.get("cookie") || "")
      .split(/;\s*/)
      .find((x) => x.startsWith("__Host-" + k + "="))
      ?.split("=")[1] || "";
  const sid = read("sid"),
    client = env.TWITCH_CLIENT_ID?.trim(),
    secret = env.TWITCH_CLIENT_SECRET?.trim(),
    redirect_uri = origin + "/auth/callback";
  async function token(fields) {
    check(client && secret, "Confira os Secrets da Twitch.", 500);
    const r = await fetch(auth + "token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: client,
        client_secret: secret,
        ...fields,
      }).toString(),
    });
    check(r.ok, "Twitch OAuth " + r.status + ". Inicie outro login.", 502);
    return r.json();
  }
  async function helix(path, t) {
    const r = await fetch("https://api.twitch.tv/helix/" + path, {
      headers: { "Client-Id": client, Authorization: "Bearer " + t },
    });
    if (r.status === 401 && app?.value === t) app = null;
    check(r.ok, "Twitch API " + r.status, 502);
    return r.json();
  }
  if (p === "/auth/login" && get) {
    check(client && secret, "Confira os Secrets da Twitch.", 500);
    const purpose = q.has("sender") ? "B" : q.has("channelbot") ? "C" : "L";
    const state = purpose + rand();
    return go(
      auth +
        "authorize?" +
        new URLSearchParams({
          client_id: client,
          redirect_uri,
          response_type: "code",
          scope:
            purpose === "B"
              ? botPermissions
              : purpose === "C"
                ? scope + " channel:bot"
                : q.has("followers")
                  ? scope + " moderator:read:followers"
                  : scope,
          state,
          force_verify: "true",
        }),
      cookie("state", state, 600),
    );
  }
  if (p === "/auth/callback" && get) {
    const code = q.get("code"),
      clear = cookie("state", "", 0);
    if (!code || !read("state") || read("state") !== q.get("state"))
      return go("/dashboard?erro=login", clear);
    const t = await token({
        grant_type: "authorization_code",
        code,
        redirect_uri,
      }),
      id = rand(),
      ttl = Math.min(14400, Math.floor(t.expires_in));
    check(t.access_token && ttl > 0, "Sessão inválida.", 502);
    {
      const validation = await fetch(auth + "validate", {
        headers: { Authorization: "OAuth " + t.access_token },
      });
      check(validation.ok, "Autorização inválida.", 403);
      const v = await validation.json();
      check(
        v.client_id === client && v.user_id && v.login,
        "Conta inválida.",
        403,
      );
      if (q.get("state")[0] === "B") {
        const cfg = await one("SELECT sender FROM robot WHERE id=1");
        check(
          v.user_id === cfg?.sender &&
            botPermissions.split(" ").every((x) => v.scopes?.includes(x)),
          "Use a conta separada escolhida pelo streamer.",
          403,
        );
        await sql("UPDATE robot SET granted=1 WHERE sender=?", v.user_id).run();
        return new Response(
          "Bot autorizado. Volte ao painel do streamer, atualize e clique em Conectar.",
          { headers: { ...H, "Content-Type": "text/plain; charset=utf-8" } },
        );
      }
      if (q.get("state")[0] === "C") {
        check(
          v.login === channel && v.scopes?.includes("channel:bot"),
          "Autorize com a conta Ivachuk.",
          403,
        );
        await sql("UPDATE robot SET broadcaster=? WHERE id=1", v.user_id).run();
      }
      await env.DB.batch([
        sql(
          "INSERT INTO account_access VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET login=excluded.login,signed_at=excluded.signed_at WHERE account_access.signed_at IS NULL OR excluded.signed_at>=account_access.signed_at",
          v.user_id,
          v.login,
          now,
        ),
        sql("INSERT OR IGNORE INTO members VALUES(?,?)", v.user_id, now),
        sql("DELETE FROM sessions WHERE expires<=? OR id=?", now, sid),
        sql(
          "INSERT INTO sessions(id,token,expires) VALUES(?,?,?)",
          id,
          t.access_token,
          now + ttl * 1000,
        ),
        sql("INSERT INTO site_presence VALUES(?,?,?)", id, v.user_id, now),
      ]);
    }
    return go("/dashboard", clear, cookie("sid", id, ttl));
  }
  if (p === "/auth/logout" && m === "POST") {
    await sql("DELETE FROM sessions WHERE id=?", sid).run();
    const r = json({ ok: true });
    r.headers.append("Set-Cookie", cookie("sid", "", 0));
    return r;
  }
  if (p === "/api/channel" && get) {
    if (live?.until > now) return json(live.data);
    if (!app || app.until <= now) {
      const t = await token({ grant_type: "client_credentials" });
      app = { value: t.access_token, until: now + (t.expires_in - 120) * 1000 };
    }
    const api = (s) => helix(s, app.value);
    const [owner] = (await api("users?login=" + channel)).data;
    const [stream, followers, clips] = await Promise.all([
      api("streams?user_login=" + channel),
      api("channels/followers?broadcaster_id=" + owner.id + "&first=1").catch(
        () => null,
      ),
      api(
        "clips?broadcaster_id=" +
          owner.id +
          "&first=100&started_at=" +
          encodeURIComponent(new Date(now - 604800000).toISOString()),
      ).catch(() => null),
    ]);
    const s = stream.data[0];
    const data = {
      display: owner.display_name,
      avatar: owner.profile_image_url,
      live: !!s,
      title: s?.title || "",
      game: s?.game_name || "",
      viewers: s?.viewer_count || 0,
      started: s?.started_at,
      followers:
        followers?.total ??
        (await one("SELECT CAST(body AS INTEGER) n FROM design WHERE id=2"))?.n,
      cover: s?.game_id
        ? "https://static-cdn.jtvnw.net/ttv-boxart/" +
          s.game_id +
          "-144x192.jpg"
        : "",
      clips: clips?.data
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 6)
        .map((c) => ({ url: c.url, image: c.thumbnail_url, title: c.title })),
    };
    live = { data, until: now + 45000 };
    return json(data);
  }
  if (p === "/api/commands" && get)
    return json(
      await all("SELECT * FROM inventory WHERE state=1 ORDER BY name"),
    );
  const b = get ? {} : await req.json().catch(() => null);
  check(b && typeof b === "object");
  if (p === "/api/count" && m === "POST") {
    const k = b.uid || "visit";
    check(
      k === "visit" ||
        (await one("SELECT id FROM latest WHERE uid=? AND state=1", k)),
    );
    await sql(
      "INSERT INTO metrics VALUES(?,?,1) ON CONFLICT(day,k) DO UPDATE SET n=n+1",
      day,
      k,
    ).run();
    return json({ ok: true });
  }
  let user = null;
  const t =
    sid &&
    (await one("SELECT token FROM sessions WHERE id=? AND expires>?", sid, now))
      ?.token;
  const pulse = p === "/api/presence" && m === "POST";
  if (t) {
    const r = await fetch(auth + "validate", {
      headers: { Authorization: "OAuth " + t },
    });
    if (r.ok) {
      const v = await r.json();
      if (v.client_id === client && v.user_id && v.login) {
        if (pulse || (get && p === "/api/me")) {
          await env.DB.batch([
            sql(
              "INSERT INTO account_access(owner,login) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET login=excluded.login WHERE account_access.login<>excluded.login",
              v.user_id,
              v.login,
            ),
            sql(
              "INSERT INTO site_presence SELECT id,?,? FROM sessions WHERE id=? AND expires>? ON CONFLICT(sid) DO UPDATE SET seen_at=excluded.seen_at WHERE site_presence.seen_at<excluded.seen_at-15000",
              v.user_id,
              now,
              sid,
              now,
            ),
          ]);
          if (pulse) return json({ ok: true });
        }
        let role = v.login === channel ? "Streamer" : "Visitante";
        if (role === "Visitante" && v.scopes?.includes(scope)) {
          let after = "";
          do {
            const a = await helix(
              "moderation/channels?" +
                new URLSearchParams({
                  user_id: v.user_id,
                  first: "100",
                  ...(after ? { after } : {}),
                }),
              t,
            );
            if (a.data.some((x) => x.broadcaster_login === channel)) {
              role = "Moderador";
              break;
            }
            after = a.pagination?.cursor;
          } while (after);
        }
        const u = (await helix("users", t).catch(() => null))?.data[0];
        if (
          p === "/api/me" &&
          role === "Streamer" &&
          v.scopes?.includes("moderator:read:followers")
        ) {
          const f = await helix(
            "channels/followers?first=1&broadcaster_id=" + v.user_id,
            t,
          ).catch(() => null);
          if (Number.isInteger(f?.total)) {
            await sql(
              "INSERT OR REPLACE INTO design VALUES(2,?)",
              String(f.total),
            ).run();
            if (live) live.data.followers = f.total;
          }
        }
        user = {
          login: v.login,
          id: v.user_id,
          role,
          display: u?.display_name || v.login,
          avatar: u?.profile_image_url || "",
          banner: u?.offline_image_url || "",
        };
      }
    } else {
      check(r.status === 401, "Twitch indisponível.", 502);
      await sql("DELETE FROM sessions WHERE id=?", sid).run();
    }
  }
  const owner = user?.id || "",
    admin = user && user.role !== "Visitante";
  if (p === "/api/me" && get) {
    if (user) {
      let member = await one("SELECT since FROM members WHERE owner=?", owner);
      if (!member)
        await sql(
          "INSERT OR IGNORE INTO members VALUES(?,?)",
          owner,
          now,
        ).run();
      user.since = member?.since || now;
    }
    return json({ user });
  }
  if (p === "/api/data" && get) {
    const tags = await all("SELECT * FROM tags ORDER BY id");
    const theme = JSON.parse(
      (await one("SELECT body FROM design WHERE id=1"))?.body || "{}",
    );
    const stars = user
      ? (await all("SELECT uid FROM stars WHERE owner=?", owner)).map(
          (x) => x.uid,
        )
      : [];
    const ideas = await all(
      "SELECT id,name,detail,score,EXISTS(SELECT 1 FROM votes v WHERE v.idea=p.id AND v.owner=?) voted FROM pending p ORDER BY score DESC,id DESC LIMIT 100",
      owner,
    );
    const rows = await all(
      "SELECT * FROM inventory WHERE state>=? ORDER BY name",
      admin && q.has("admin") ? 0 : 1,
    );
    if (admin && q.has("admin")) {
      const map = new Map(
        (await all("SELECT * FROM chat_rules")).map((c) => [c.id, c]),
      );
      for (const r of rows) {
        const c = map.get(r.id);
        r.chat = JSON.parse(c?.chat || "null");
        r.count = c?.n || 0;
      }
    }
    return json({ tags, theme, stars, ideas, rows });
  }
  check(user, "Entre com a Twitch.", 401);
  const { login, avatar } = user;
  const nameOK = (n) =>
    typeof n === "string" && /^![\p{L}\p{N}_]{1,32}$/u.test(n);
  const text = (s, l = 180) =>
    String(s ?? "")
      .trim()
      .slice(0, l);
  const write = async (...a) => {
    const r = await sql(...a).run();
    check(
      r.meta.changes,
      "Registro indisponível, duplicado ou em uso. Atualize a página.",
      409,
    );
    return json({ ok: true });
  };
  if (p === "/api/star" && m === "POST")
    return b.on
      ? write(
          "INSERT OR IGNORE INTO stars SELECT ?,uid FROM latest WHERE uid=? AND state=1",
          owner,
          b.uid,
        )
      : write("DELETE FROM stars WHERE owner=? AND uid=?", owner, b.uid);
  if (p === "/api/vote" && m === "POST")
    return b.on
      ? write(
          "INSERT OR IGNORE INTO votes SELECT ?,id FROM pending WHERE id=?",
          owner,
          b.id,
        )
      : write("DELETE FROM votes WHERE owner=? AND idea=?", owner, b.id);
  if (p === "/api/ideas" && m === "POST") {
    b.name = text(b.name, 40).toLowerCase();
    check(nameOK(b.name) && text(b.detail));
    return write(
      "INSERT INTO ideas(owner,name,detail,stamp) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM pending WHERE name=?) AND (SELECT count(*) FROM pending WHERE owner=?)<5 AND NOT EXISTS(SELECT 1 FROM latest WHERE name=? AND state>=0)",
      owner,
      b.name,
      text(b.detail),
      now,
      b.name,
      owner,
      b.name,
    );
  }
  if (p === "/api/profile" && get)
    return json({
      items: await all(
        "SELECT * FROM timeline WHERE actor=? ORDER BY id DESC LIMIT 50",
        login,
      ),
      counts: await all(
        "SELECT action,count(*) n FROM timeline WHERE actor=? GROUP BY action",
        login,
      ),
    });
  check(admin, "Acesso restrito à moderação.", 403);
  if (p === "/api/access" && get) {
    const term = (q.get("q") || "")
      .trim()
      .toLowerCase()
      .replace(/^@/, "")
      .slice(0, 32);
    const page = Math.min(
      1000000,
      Math.max(0, parseInt(q.get("page"), 10) || 0),
    );
    const rows = await all(
      `WITH active AS (
      SELECT DISTINCT p.owner FROM site_presence p JOIN sessions s ON s.id=p.sid
      WHERE p.seen_at>=? AND s.expires>?
    ) SELECT a.login,a.signed_at AS lastLogin,active.owner IS NOT NULL AS online
      FROM account_access a LEFT JOIN active ON active.owner=a.owner
      WHERE instr(lower(a.login),?)>0
      ORDER BY online DESC,lastLogin DESC,a.login,a.owner LIMIT 21 OFFSET ?`,
      now - 120000,
      now,
      term,
      page * 20,
    );
    return json({ items: rows.slice(0, 20), more: rows.length > 20 });
  }
  if (p === "/api/bot" && (get || m === "POST"))
    return botPanel(env, b, origin, sql, user, get);
  if (p === "/api/history" && get) {
    const items = await all(
      "SELECT * FROM timeline WHERE id<? ORDER BY id DESC LIMIT 51",
      Number(q.get("before")) || Number.MAX_SAFE_INTEGER,
    );
    const stats = await one(
      "SELECT count(CASE WHEN action='POST' THEN 1 END) added,count(CASE WHEN action='DELETE' THEN 1 END) removed FROM timeline WHERE at_ms>=?",
      day * 86400000 + 14400000,
    );
    return json({
      items: items.slice(0, 50),
      more: items.length > 50,
      stats,
      day,
      traffic: await all(
        "SELECT day,n FROM metrics WHERE day>? AND k='visit'",
        day - 14,
      ),
      mods: await all(
        "SELECT actor,count(*) n FROM timeline GROUP BY actor ORDER BY n DESC LIMIT 8",
      ),
      trash: await all(
        "SELECT * FROM inventory WHERE state=-1 ORDER BY id DESC",
      ),
    });
  }
  if (p === "/api/theme" && m === "POST") {
    check(user.role === "Streamer", "Somente o streamer.", 403);
    check(
      /^#[a-f0-9]{6}$/i.test(b.color) &&
        [b.logo, b.banner, b.instagram, b.youtube, b.discord].every(
          (x) => !x || /^https:\/\//i.test(x),
        ) &&
        JSON.stringify(b).length < 5000,
    );
    return write(
      "INSERT OR REPLACE INTO design VALUES(1,?)",
      JSON.stringify(b),
    );
  }
  if (p === "/api/reject" && m === "POST")
    return write(
      "UPDATE ideas SET rejected=1 WHERE id=? AND id IN(SELECT id FROM pending)",
      b.id,
    );
  if (p === "/api/tag") {
    if (m === "DELETE")
      return write(
        "DELETE FROM tags WHERE id=? AND (SELECT COUNT(*) FROM tags)>1 AND NOT EXISTS(SELECT 1 FROM latest WHERE tag=? AND state>=0)",
        b.id,
        b.id,
      );
    check(
      m === "POST" &&
        text(b.label, 32) &&
        /^#[a-f0-9]{6}$/i.test(b.color) &&
        Number.isInteger(b.icon) &&
        b.icon >= 0 &&
        b.icon < 12,
    );
    return write(
      "INSERT INTO tags(id,label,color,icon) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET label=excluded.label,color=excluded.color,icon=excluded.icon",
      b.id || null,
      text(b.label, 32),
      b.color,
      b.icon,
    );
  }
  check(
    p === "/api/commands" && ["POST", "DELETE", "PATCH"].includes(m),
    "Rota inválida",
    404,
  );
  const list = b.items || [b];
  check(
    Array.isArray(list) && list.length && list.length <= 75,
    "Use de 1 a 75 comandos por lote.",
  );
  const tags = await all("SELECT * FROM tags");
  const batch = [],
    current = await all("SELECT * FROM latest");
  for (let x of list) {
    check(x && typeof x === "object");
    const undo = x.undo;
    let old =
      m === "POST"
        ? null
        : current.find(
            (c) => c.name === (x.previous || x.name) && c.state >= 0,
          );
    if (x.undo) {
      old = current.find((c) => c.id === undo);
      check(old, "Esta alteração já foi substituída.", 409);
      x = old.prev
        ? await one("SELECT * FROM edits WHERE id=?", old.prev)
        : { ...old, state: -1 };
      x = {
        ...x,
        category:
          tags.find((g) => g.id === x.tag)?.label ||
          tags.find((g) => g.id === old.tag)?.label ||
          tags[0].label,
        idea: null,
      };
    } else if (m !== "POST")
      check(
        old && (!x.id || x.id === old.id),
        "Comando alterado. Atualize.",
        409,
      );
    const uid = old?.uid || rand(),
      name = text(x.name, 40).toLowerCase(),
      tag = tags.find(
        (g) => g.label === x.category || (!x.category && g.id === old?.tag),
      );
    check(nameOK(name) && tag, "Verifique o nome e a categoria.");
    const value = undo
      ? x.state
      : m === "DELETE"
        ? -1
        : (x.state ?? old?.state) === 0
          ? 0
          : 1;
    const idea = x.idea || null;
    const chat = undo
      ? x.chat
      : idea
        ? null
        : Object.hasOwn(x, "chat")
          ? x.chat
            ? JSON.stringify(rules(x.chat))
            : null
          : old?.chat || null;
    batch.push(
      sql(
        "INSERT INTO edits(uid,prev,name,tag,label,description,example,state,actor,avatar,at_ms,idea,chat) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM latest WHERE name=? AND uid<>? AND state>=0) AND (? IS NULL OR EXISTS(SELECT 1 FROM pending WHERE id=?)) AND EXISTS(SELECT 1 FROM tags WHERE id=?)",
        uid,
        old?.id || 0,
        name,
        tag.id,
        tag.label,
        text(x.description ?? old?.description),
        text(x.example ?? old?.example ?? name, 100),
        value,
        login,
        avatar,
        now,
        idea,
        chat,
        name,
        uid,
        idea,
        idea,
        tag.id,
      ),
    );
  }
  const results = await env.DB.batch(batch);
  const changed = results.filter((r) => r.meta.changes).length;
  check(changed || b.items, "Nome em uso ou sugestão encerrada.", 409);
  return json(
    { changed, skipped: list.length - changed },
    m === "POST" ? 201 : 200,
  );
}
export default {
  async fetch(req, env, ctx) {
    try {
      if (new URL(req.url).pathname === chatPath)
        return await eventsub(req, env, ctx);
      if (ctx && env.DB && new URL(req.url).pathname === "/dashboard")
        ctx.waitUntil(cleanup(env));
      return await run(req, env);
    } catch (e) {
      if (e instanceof Response) return e;
      if (/unique/i.test(e.message))
        return json({ error: "Registro duplicado ou alterado." }, 409);
      return json(
        { error: "Serviço indisponível. Confira o D1 e a conexão." },
        503,
      );
    }
  },
  async scheduled(_, env) {
    await cleanup(env);
  },
};

async function cleanup(env) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires<=?").bind(Date.now()),
    env.DB.prepare(
      "DELETE FROM bot_hits WHERE stamp<? AND rowid NOT IN (SELECT MAX(rowid) FROM bot_hits GROUP BY uid)",
    ).bind(Date.now() - 86400000),
  ]);
}
