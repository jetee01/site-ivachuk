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
    webmanifest: "application/manifest+json",
    html: "text/html; charset=utf-8",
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
    (path.startsWith("/_next/static/") ||
      [
        "/icon.svg",
        "/app192.png",
        "/app512.png",
        "/manifest.webmanifest",
        "/sw.js",
        "/obs.html",
      ].includes(path)) &&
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
      "Cache-Control":
        type && path !== "/sw.js" ? "public,max-age=3600" : "no-store",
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
const modScope =
  "moderator:manage:banned_users moderator:manage:chat_messages moderator:manage:shield_mode";
const studioScope =
  modScope + " moderator:read:followers channel:read:subscriptions bits:read";
const eventKinds = ["follow", "subscribe", "raid", "cheer"];
const clean6 = (s, n = 180) =>
  String(s || "")
    .trim()
    .slice(0, n);
const has6 = (v, scope) => scope.split(" ").every((k) => v.scopes?.includes(k));
function window6(rule, at = Date.now()) {
  if (!rule.from || !rule.until) return true;
  const time = new Date(at - 14400000).toISOString().slice(11, 16);
  return rule.from < rule.until
    ? time >= rule.from && time < rule.until
    : time >= rule.from || time < rule.until;
}
async function storeGrant(env, service, uid, t, old) {
  check(t.access_token && (t.refresh_token || old), "Autorize novamente.", 403);
  await db4(env)
    .sql(
      "INSERT OR REPLACE INTO grant6 VALUES(?,?,?,?,?)",
      service,
      uid,
      t.access_token,
      t.refresh_token || old,
      Date.now() + t.expires_in * 1000,
    )
    .run();
}
async function refresh6(env, key, grant) {
  const sp = key === "spotify";
  const r = await fetch(
    sp ? "https://accounts.spotify.com/api/token" : auth + "token",
    {
      method: "POST",
      headers: sp
        ? {
            Authorization:
              "Basic " +
              btoa(env.SPOTIFY_CLIENT_ID + ":" + env.SPOTIFY_CLIENT_SECRET),
          }
        : {},
      body: new URLSearchParams({
        ...grant,
        ...(sp
          ? {}
          : {
              client_id: env.TWITCH_CLIENT_ID,
              client_secret: env.TWITCH_CLIENT_SECRET,
            }),
      }),
    },
  );
  check(r.ok, "Renove a autorização de " + key + ".", 403);
  return r.json();
}
async function grant6(env, key) {
  const g = await db4(env).one("SELECT * FROM grant6 WHERE service=?", key);
  check(g, "Conecte " + key + " primeiro.", 403);
  if (g.expires < Date.now() + 90000) {
    const t = await refresh6(env, key, {
      grant_type: "refresh_token",
      refresh_token: g.refresh,
    });
    await storeGrant(env, key, g.uid, t, g.refresh);
    g.access = t.access_token;
  }
  return g;
}
async function music6(env) {
  const g = await grant6(env, "spotify");
  const r = await fetch("https://api.spotify.com/v1/me/player/queue", {
    headers: { Authorization: "Bearer " + g.access },
  });
  check(r.ok, "Fila indisponível. Confira o acesso do Spotify.", 502);
  const x = r.status === 204 ? {} : await r.json();
  const song = (s) =>
    s
      ? {
          title: s.name,
          artist:
            s.artists?.map((a) => a.name).join(", ") || s.show?.name || "",
          url: s.external_urls?.spotify,
        }
      : null;
  return {
    now: song(x.currently_playing),
    queue: (x.queue || []).slice(0, 10).map(song).filter(Boolean),
  };
}
async function request6(env, token, path, method = "GET", body) {
  const r = await fetch("https://api.twitch.tv/helix/" + path, {
    method,
    headers: {
      "Client-Id": env.TWITCH_CLIENT_ID,
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  check(
    r.ok,
    "Twitch HTTP " + r.status + ". Confira o cargo, a autorização e o alvo.",
    r.status === 401 ? 403 : 400,
  );
  return r.status === 204 ? {} : r.json();
}
async function punish6(env, actor, token, mid, bid, b, person) {
  const { sql, log } = db4(env),
    a = b.action,
    reason = clean6(b.reason, 300),
    duration = Number(b.duration || 0);
  check(["timeout", "ban", "unban", "delete", "shield", "normal"].includes(a));
  const shield = a === "shield" || a === "normal",
    del = a === "delete";
  const query = "?broadcaster_id=" + bid + "&moderator_id=" + mid;
  if (!shield) {
    check(
      person?.id && person.id !== bid && person.id !== mid,
      "Selecione outra conta.",
      400,
    );
    check(reason, "Informe o motivo.");
  }
  if (del)
    check(
      typeof b.message === "string" && /^[a-z0-9-]{1,100}$/i.test(b.message),
      "Escolha a mensagem.",
    );
  if (a === "timeout")
    check(
      Number.isInteger(duration) && duration >= 1 && duration <= 1209600,
      "Duração inválida.",
    );
  const target = shield ? channel : person.login;
  const audit = (status) =>
    sql(
      "INSERT INTO actions6(stamp,actor,action,target,duration,reason,status) VALUES(?,?,?,?,?,?,?)",
      Date.now(),
      actor,
      a,
      target,
      a === "timeout" ? duration : 0,
      reason,
      status,
    ).run();
  try {
    if (shield)
      await request6(env, token, "moderation/shield_mode" + query, "PUT", {
        is_active: a === "shield",
      });
    else if (del)
      await request6(
        env,
        token,
        "moderation/chat" +
          query +
          "&message_id=" +
          encodeURIComponent(b.message),
        "DELETE",
      );
    else if (a === "unban")
      await request6(
        env,
        token,
        "moderation/bans" + query + "&user_id=" + person.id,
        "DELETE",
      );
    else
      await request6(env, token, "moderation/bans" + query, "POST", {
        data: {
          user_id: person.id,
          reason,
          ...(a === "timeout" ? { duration } : {}),
        },
      });
  } catch (e) {
    await audit("Falhou");
    throw e;
  }
  await audit("Confirmado");
  if (shield)
    await sql("UPDATE studio6 SET shield=?", a === "shield" ? 1 : 0).run();
  if (del) await sql("DELETE FROM chat6 WHERE id=?", b.message).run();
  await log(actor, a + " · " + target);
}
async function say6(env, cfg, text, vars) {
  if (!text || !cfg?.enabled || !cfg.sub) return;
  const message = Array.from(
    text
      .replace(/\$\((\w+)\)/g, (m, k) => (Object.hasOwn(vars, k) ? vars[k] : m))
      .trim(),
  )
    .slice(0, 440)
    .join("");
  if (!message || /^[!./]/.test(message)) return;
  const now = Date.now(),
    { sql } = db4(env);
  const claim = await sql(
    "INSERT OR IGNORE INTO seen6 SELECT ?,? WHERE EXISTS(SELECT 1 FROM robot WHERE enabled=1 AND sub=?) AND (SELECT count(*) FROM seen6 WHERE stamp>? AND id LIKE 'send:%')<10",
    "send:" + rand(),
    now,
    cfg.sub,
    now - 30000,
  ).run();
  if (!claim.meta.changes) return;
  const [r] = await twitch(env, "chat/messages", "POST", {
    broadcaster_id: cfg.broadcaster,
    sender_id: cfg.sender,
    message,
    for_source_only: true,
  });
  if (!r.is_sent) await report(env, cfg, "Mensagem de evento bloqueada");
}
async function chat6(env, cfg, e) {
  const { sql, one, log } = db4(env);
  if (!e.message_id || !e.message?.text) return;
  const now = Date.now(),
    text = e.message.text.trim(),
    uid = e.chatter_user_id,
    login = e.chatter_user_login || e.chatter_user_name;
  const guard =
    uid === cfg.broadcaster ||
    e.badges?.some((x) => ["moderator", "broadcaster"].includes(x.set_id));
  const st = JSON.parse((await one("SELECT settings FROM studio6")).settings);
  if (st.monitor || st.filter) {
    const r = await sql(
      "INSERT OR IGNORE INTO seen6 VALUES(?,?)",
      "chat:" + e.message_id,
      now,
    ).run();
    if (!r.meta.changes) return;
    if (st.monitor || (st.filter && st.repeat))
      await sql(
        "INSERT OR IGNORE INTO chat6 VALUES(?,?,?,?,?,?)",
        e.message_id,
        now,
        uid,
        login,
        text.slice(0, 550),
        guard ? 1 : 0,
      ).run();
  }
  if (st.filter && !guard) {
    const lower = text.toLowerCase();
    const reason = st.terms?.some((x) => lower.includes(x))
      ? "Termo bloqueado"
      : st.links && /(https?:\/\/|www\.|discord\.gg\/)/i.test(text)
        ? "Link"
        : st.length && Array.from(text).length > st.length
          ? "Mensagem longa"
          : st.repeat &&
              (
                await one(
                  "SELECT count(*) n FROM chat6 WHERE uid=? AND lower(body)=lower(?) AND stamp>?",
                  uid,
                  text,
                  now - 15000,
                )
              ).n >= 3
            ? "Repetição"
            : "";
    if (reason) {
      if (st.response === "log") await log("Filtro", reason + " · @" + login);
      else {
        const g = await grant6(env, "twitch");
        check(g.uid === cfg.broadcaster);
        await punish6(
          env,
          "Filtro",
          g.access,
          g.uid,
          g.uid,
          {
            action: st.response,
            message: e.message_id,
            reason,
            duration: st.seconds,
          },
          { id: uid, login },
        );
        return;
      }
    }
  }
  if (text.startsWith("!")) await respond(env, cfg, e);
  if (st.welcome) {
    const result = await sql(
      "INSERT OR IGNORE INTO seen6 SELECT 'hello:'||start||':'||?,? FROM current5",
      uid,
      now,
    ).run();
    if (result.meta.changes)
      await say6(env, cfg, st.welcome, { user: login, channel });
  }
}
async function alert6(env, cfg, hook, type, s, e, id, challenge, ctx) {
  const { sql, one, log } = db4(env),
    kind = hook.kind;
  check(
    s.type === "channel." + kind &&
      (s.condition.broadcaster_user_id ||
        s.condition.to_broadcaster_user_id) === hook.broadcaster &&
      (!hook.sub || s.id === hook.sub),
    "Evento desconhecido.",
    403,
  );
  if (type === "webhook_callback_verification") {
    await sql(
      "UPDATE hooks6 SET sub=?,status='ativo' WHERE secret=?",
      s.id,
      hook.secret,
    ).run();
    return new Response(challenge, {
      headers: { "Content-Type": "text/plain" },
    });
  }
  if (type === "revocation") {
    await sql("DELETE FROM hooks6 WHERE secret=?", hook.secret).run();
    await log("Twitch", "Permissão revogada · " + kind);
  }
  if (
    type === "notification" &&
    hook.sub === s.id &&
    (
      await sql(
        "INSERT OR IGNORE INTO seen6 VALUES(?,?)",
        "event:" + id,
        Date.now(),
      ).run()
    ).meta.changes
  ) {
    const user = e.is_anonymous
      ? "Anônimo"
      : e.user_name || e.from_broadcaster_user_name || "Comunidade";
    const amount = e.bits || e.viewers || e.tier || "";
    const settings = JSON.parse(
      (await one("SELECT settings FROM studio6")).settings,
    );
    await log("Twitch", kind + " · " + user + " " + amount);
    const job = say6(env, cfg, settings[kind], { user, amount, channel }).catch(
      () => log("Bot", "Erro no alerta " + kind),
    );
    if (ctx?.waitUntil) ctx.waitUntil(job);
    else await job;
  }
  return new Response(null, { status: 204 });
}
async function hook6(env, user, origin, kind, remove) {
  check(eventKinds.includes(kind));
  const { sql, one } = db4(env),
    old = await one("SELECT * FROM hooks6 WHERE kind=?", kind);
  if (old?.sub)
    await twitch(
      env,
      "eventsub/subscriptions?id=" + encodeURIComponent(old.sub),
      "DELETE",
    );
  await sql("DELETE FROM hooks6 WHERE kind=?", kind).run();
  if (remove) return;
  await grant6(env, "twitch");
  const secret = rand(),
    id = user.id;
  await sql(
    "INSERT INTO hooks6 VALUES(?,?,?,NULL,'pendente')",
    kind,
    secret,
    id,
  ).run();
  try {
    const [s] = await twitch(env, "eventsub/subscriptions", "POST", {
      type: "channel." + kind,
      version: kind === "follow" ? "2" : "1",
      condition:
        kind === "raid"
          ? { to_broadcaster_user_id: id }
          : {
              broadcaster_user_id: id,
              ...(kind === "follow" ? { moderator_user_id: id } : {}),
            },
      transport: {
        method: "webhook",
        secret,
        callback: origin + "/api/events6/" + kind,
      },
    });
    await sql("UPDATE hooks6 SET sub=? WHERE secret=?", s.id, secret).run();
  } catch (e) {
    await sql("DELETE FROM hooks6 WHERE secret=?", secret).run();
    throw e;
  }
}
async function studio6(env, user, t, sid, b, get, q, origin) {
  const { sql, one, all, log } = db4(env),
    mode = get ? q.get("view") : b.action,
    owner = user.role === "Streamer",
    can = (k) => user.rights.includes(k),
    now = Date.now(),
    today = Math.floor((now - 14400000) / 86400000);
  const st = await one("SELECT * FROM studio6"),
    settings = JSON.parse(st.settings);
  const goals = JSON.parse(st.goals).map((g) => ({
    ...g,
    value: g.type === "manual" ? g.value : st[g.type],
  }));
  if (get) {
    if (mode === "alerts")
      return json(await all("SELECT * FROM events4 ORDER BY id DESC LIMIT 35"));
    if (mode === "stats" && can("central")) {
      const n = [1, 7, 30, 90].includes(+q.get("days")) ? +q.get("days") : 7;
      return json({
        today,
        heat: await all("SELECT * FROM heat6 WHERE day>=?", today - n + 1),
        traffic: await all(
          "SELECT day,n FROM metrics WHERE k='visit' AND day>=?",
          today - n + 1,
        ),
        lives: await all(
          "SELECT start,title,peak,ended,seen,coalesce((SELECT sum(hits) FROM totals5 t WHERE t.start=l.start),0) hits FROM lives5 l WHERE start>=? ORDER BY start DESC LIMIT 100",
          new Date((today - n + 1) * 86400000 + 14400000).toISOString(),
        ),
      });
    }
    if (mode === "changes" && can("commands"))
      return json(
        await all(
          "SELECT id,prev,at_ms,actor,name,label,description,example,state,chat FROM edits WHERE uid=? ORDER BY id DESC LIMIT 100",
          q.get("uid") || "",
        ),
      );
    if (mode === "sessions" && owner)
      return json(
        await all(
          "SELECT d.id,d.stamp,p.seen_at,s.expires,a.login,s.id=? current FROM sessions s JOIN devices6 d ON d.sid=s.id LEFT JOIN site_presence p ON p.sid=s.id LEFT JOIN account_access a ON a.owner=p.owner WHERE s.expires>? ORDER BY p.seen_at DESC",
          sid,
          now,
        ),
      );
    if (mode === "mod" && can("moderate"))
      return json({
        shield: st.shield,
        monitor: !!settings.monitor,
        actions: await all("SELECT * FROM actions6 ORDER BY id DESC LIMIT 100"),
        messages: settings.monitor
          ? await all(
              "SELECT id,stamp,login,body,protected FROM chat6 WHERE stamp>? ORDER BY stamp DESC LIMIT 40",
              now - 300000,
            )
          : [],
      });
    if (mode === "music" && can("central")) return json(await music6(env));
    if (mode === "live" && can("central"))
      return json({
        goals,
        shield: st.shield,
        peak:
          (await one("SELECT peak FROM lives5 JOIN current5 USING(start)"))
            ?.peak || 0,
      });
    if (mode === "config" && owner)
      return json({
        settings,
        goals: JSON.parse(st.goals),
        services: await all("SELECT service FROM grant6"),
        hooks: await all("SELECT kind,status FROM hooks6"),
      });
    check(false, "Sem acesso.", 403);
  }
  if (mode === "adjust" && can("bot")) {
    check(b.delta === 1 || b.delta === -1);
    const r = await sql(
      "INSERT INTO bot_hits SELECT ?,uid,?,max(0,min(999999999,coalesce(n,0)+?)),1 FROM chat_rules WHERE uid=? AND state=1 AND instr(chat,'$(count)')>0",
      rand(),
      now,
      b.delta,
      b.uid,
    ).run();
    check(r.meta.changes);
    await log(
      user.login,
      "Ajustou contador " +
        (await one("SELECT name FROM latest WHERE uid=?", b.uid)).name +
        " em " +
        b.delta,
    );
    return json({ ok: true });
  }
  if (
    ["delete", "ban", "unban", "timeout", "shield", "normal"].includes(mode)
  ) {
    check(
      can("moderate") && user.modAuth,
      "Autorize a moderação com sua conta.",
      403,
    );
    const [c] = await twitch(env, "users?login=" + channel);
    check(c?.id);
    let person;
    if (mode === "delete") {
      const x = await one(
        "SELECT * FROM chat6 WHERE id=? AND stamp>?",
        b.message,
        now - 300000,
      );
      check(x && !x.protected && settings.monitor, "Mensagem não disponível.");
      person = { id: x.uid, login: x.login };
    } else if (!["shield", "normal"].includes(mode)) {
      check(/^[a-z0-9_]{1,25}$/i.test(b.login || ""));
      [person] = await twitch(env, "users?login=" + b.login);
    }
    await punish6(env, user.login, t, user.id, c.id, b, person);
    return json({ ok: true });
  }
  check(owner, "Somente o streamer.", 403);
  if (mode === "revoke") {
    const r = await sql(
      "DELETE FROM sessions WHERE id IN(SELECT sid FROM devices6 WHERE id=?)",
      b.id,
    ).run();
    check(r.meta.changes, "Sessão encerrada.");
  } else if (mode === "config") {
    const f = b.settings;
    check(
      f &&
        ["log", "delete", "timeout"].includes(f.response) &&
        Number.isInteger(f.length) &&
        f.length >= 0 &&
        f.length <= 500 &&
        Number.isInteger(f.seconds) &&
        f.seconds >= 1 &&
        f.seconds <= 3600,
    );
    if (f.filter && f.response !== "log") await grant6(env, "twitch");
    const out = {
      monitor: !!f.monitor,
      filter: !!f.filter,
      repeat: !!f.repeat,
      links: !!f.links,
      length: f.length,
      seconds: f.seconds,
      response: f.response,
      terms: clean6(f.terms, 3000)
        .toLowerCase()
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 100),
    };
    for (const k of ["welcome", ...eventKinds]) {
      out[k] = clean6(f[k], 400);
      check(
        !/^[!./]/.test(out[k]),
        "As mensagens não podem começar com !, / ou ponto.",
      );
    }
    await sql("UPDATE studio6 SET settings=?", JSON.stringify(out)).run();
    if (!out.monitor && !(out.filter && out.repeat))
      await sql("DELETE FROM chat6").run();
  } else if (mode === "goals") {
    check(Array.isArray(b.goals) && b.goals.length <= 10);
    const list = b.goals.map((g) => {
      check(
        ["manual", "followers", "subs"].includes(g.type) &&
          clean6(g.name, 60) &&
          Number.isSafeInteger(g.target) &&
          g.target > 0 &&
          Number.isSafeInteger(g.value) &&
          g.value >= 0,
      );
      return {
        name: clean6(g.name, 60),
        type: g.type,
        target: g.target,
        value: g.value,
      };
    });
    await sql("UPDATE studio6 SET goals=?", JSON.stringify(list)).run();
  } else if (mode === "hook") {
    await hook6(env, user, origin, b.kind, b.remove);
  } else if (mode === "unlink") {
    check(["spotify", "twitch"].includes(b.service));
    if (b.service === "twitch")
      check(
        !(await one("SELECT 1 FROM hooks6")),
        "Desative os eventos da Twitch primeiro.",
      );
    await sql("DELETE FROM grant6 WHERE service=?", b.service).run();
    if (b.service === "twitch")
      await sql(
        "UPDATE studio6 SET followers=NULL,subs=NULL,settings=json_set(settings,'$.filter',0)",
      ).run();
  } else check(false);
  await log(user.login, "Estúdio · " + mode + " " + (b.kind || ""));
  return json({ ok: true });
}
async function counts6(env) {
  const { sql, one } = db4(env);
  if (!(await one("SELECT 1 FROM grant6 WHERE service='twitch'"))) return;
  const g = await grant6(env, "twitch");
  for (const [col, path] of [
    ["followers", "channels/followers"],
    ["subs", "subscriptions"],
  ]) {
    const r = await request6(
      env,
      g.access,
      path + "?first=1&broadcaster_id=" + g.uid,
    ).catch(() => null);
    if (Number.isInteger(r?.total))
      await sql("UPDATE studio6 SET " + col + "=?", r.total).run();
  }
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
  const { aliases = [], choices = [], game = "", auto = false } = x;
  check(
    Array.isArray(aliases) &&
      aliases.length <= 10 &&
      new Set(aliases).size === aliases.length &&
      aliases.every(
        (a) =>
          typeof a === "string" &&
          /^![\p{L}\p{N}_]{1,32}$/u.test(a) &&
          a === a.toLowerCase(),
      ),
    "Confira os aliases.",
  );
  check(
    Array.isArray(choices) &&
      choices.length <= 8 &&
      choices.every(
        (a) =>
          typeof a === "string" &&
          a.trim() &&
          a.length <= 400 &&
          !/^[!./]/.test(a.trim()),
      ) &&
      typeof game === "string" &&
      game.length <= 120,
    "Confira as respostas e o jogo.",
  );
  const from = x.from || "",
    until = x.until || "";
  check(
    (!from && !until) ||
      ([from, until].every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) &&
        from !== until),
    "Confira a janela de horário.",
  );
  return {
    from,
    until,
    reply: reply.trim(),
    access,
    delay,
    aliases,
    choices,
    game: game.trim(),
    auto: !!auto,
  };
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
  const path = new URL(req.url).pathname;
  const hook =
    path === chatPath
      ? null
      : await db4(env).one(
          "SELECT * FROM hooks6 WHERE kind=?",
          path.split("/").pop(),
        );
  const secret = path === chatPath ? cfg?.secret : hook?.secret;
  check(secret, "Sem conexão.", 403);
  const enc = new TextEncoder(),
    rawBody = await req.text();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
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
  if (hook) return alert6(env, cfg, hook, type, s, e, id, challenge, ctx);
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
    e.message?.text?.trim()
  ) {
    const job = chat6(env, cfg, e).catch(() =>
      report(env, cfg, "Falha no envio. Confira o acesso do bot e o canal."),
    );
    if (ctx?.waitUntil) ctx.waitUntil(job);
    else await job;
  }
  return new Response(null, { status: 204 });
}
const report = async (env, cfg, msg) => {
  if (!msg.startsWith("Enviado")) await db4(env).log("Bot", msg);
  return env.DB.prepare("UPDATE robot SET report=?,stamp=? WHERE sub=?")
    .bind(msg, Date.now(), cfg.sub)
    .run();
};
async function respond(env, cfg, e) {
  const [word, ...args] = e.message.text.trim().split(/\s+/);
  const name = word.normalize("NFC").toLowerCase();
  if (!/^![\p{L}\p{N}_]{1,32}$/u.test(name) || !e.message_id) return;
  const { sql } = db4(env);
  await sql(
    "INSERT OR IGNORE INTO entries4 SELECT id,?,? FROM draws4 WHERE winner IS NULL AND word=?",
    e.chatter_user_id,
    e.chatter_user_login || e.chatter_user_name,
    name,
  ).run();
  const c = await env.DB.prepare(
    "SELECT * FROM chat_rules WHERE state=1 AND id IN(SELECT id FROM names4 WHERE word=?)",
  )
    .bind(name)
    .first();
  if (!c?.chat || !window6(JSON.parse(c.chat))) return;
  const {
    reply: base,
    access,
    delay,
    auto,
    choices = [],
    game,
  } = JSON.parse(c.chat);
  const reply = [base, ...choices][
    Math.floor(Math.random() * (choices.length + 1))
  ];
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
  let stream;
  if (auto || game || /\$\((game|title|viewers|uptime)\)/.test(reply)) {
    [stream] = await twitch(env, "streams?user_id=" + cfg.broadcaster);
    if (game && stream?.game_name?.toLowerCase() !== game.toLowerCase()) return;
    if (auto) await resetStream(env, stream);
  }
  const now = Date.now(),
    inc = [base, ...choices].some((x) => x.includes("$(count)")) ? 1 : 0;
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
  await sql(
    "INSERT OR IGNORE INTO usage4 VALUES(?,?,?,?)",
    e.message_id,
    now,
    e.chatter_user_login || e.chatter_user_name,
    c.name,
  ).run();
  await sql(
    `INSERT INTO profiles5(uid,login,earned,balance,minute) SELECT ?,?,1,1,? WHERE EXISTS(SELECT 1 FROM current5) ON CONFLICT(uid) DO UPDATE SET login=excluded.login,earned=earned+1,balance=balance+1,minute=excluded.minute WHERE minute<excluded.minute`,
    e.chatter_user_id,
    e.chatter_user_login || e.chatter_user_name,
    Math.floor(now / 60000),
  ).run();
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
    const s = stream;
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
  if (/\$\((song|artist|queue)\)/.test(reply)) {
    const m = await music6(env).catch(() => null);
    Object.assign(vars, {
      song: m?.now?.title || "indisponível",
      artist: m?.now?.artist || "indisponível",
      queue:
        m?.queue
          ?.slice(0, 3)
          .map((x) => x.title)
          .join(", ") || "fila indisponível",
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

function db4(env) {
  const sql = (s, ...a) =>
    a.length ? env.DB.prepare(s).bind(...a) : env.DB.prepare(s);
  return {
    sql,
    one: (...a) => sql(...a).first(),
    all: async (...a) => (await sql(...a).all()).results,
    log: (actor, detail) =>
      sql(
        "INSERT INTO events4(stamp,actor,detail) VALUES(?,?,?)",
        Date.now(),
        actor,
        detail,
      ).run(),
  };
}
const timerOK = (t) =>
  typeof t.body === "string" &&
  t.body.trim() &&
  !/^[!./]/.test(t.body.trim()) &&
  t.body.length <= 400 &&
  Number.isInteger(t.minutes) &&
  t.minutes >= 2 &&
  t.minutes <= 1440;
async function resetStream(env, s) {
  if (!s?.started_at) return;
  const { sql } = db4(env),
    k = s.started_at;
  await env.DB.batch([
    sql("UPDATE lives5 SET ended=seen WHERE ended IS NULL AND start<?", k),
    sql(
      "INSERT INTO lives5 VALUES(?,?,?,?,?,NULL) ON CONFLICT(start) DO UPDATE SET seen=excluded.seen,title=excluded.title,game=excluded.game,peak=max(peak,excluded.peak),ended=NULL",
      k,
      s.title || channel,
      s.game_name || "",
      Date.now(),
      s.viewer_count || 0,
    ),
    sql(
      `INSERT OR IGNORE INTO bot_hits SELECT 'live:'||?||':'||uid,uid,?,0,1 FROM latest WHERE state>=0 AND json_extract(chat,'$.auto')=1 AND (SELECT stream FROM clock4 WHERE id=1)<?`,
      k,
      Date.now(),
      k,
    ),
    sql(
      "INSERT INTO events4(stamp,actor,detail) SELECT ?,'Twitch',? WHERE (SELECT stream FROM clock4 WHERE id=1)<?",
      Date.now(),
      "Live iniciada · " + s.title,
      k,
    ),
    sql("UPDATE clock4 SET stream=? WHERE id=1 AND stream<?", k, k),
  ]);
}
async function tick(env) {
  const { sql, one, log } = db4(env),
    now = Date.now();
  await sql("UPDATE clock4 SET stamp=? WHERE id=1", now).run();
  const [s] = await twitch(env, "streams?user_login=" + channel);
  if (!s)
    return sql("UPDATE lives5 SET ended=? WHERE ended IS NULL", now).run();
  await resetStream(env, s);
  const cfg = await one(
    "SELECT * FROM robot WHERE enabled=1 AND sub IS NOT NULL",
  );
  if (!cfg) return;
  const t = await one(
    `UPDATE timers4 SET last=? WHERE id=(SELECT id FROM timers4 WHERE enabled=1 AND max(last,?)+minutes*60000<=? ORDER BY last,id LIMIT 1) AND NOT EXISTS(SELECT 1 FROM timers4 WHERE last>?) AND EXISTS(SELECT 1 FROM robot WHERE enabled=1 AND sub=?) RETURNING *`,
    now,
    Date.parse(s.started_at),
    now,
    now - 50000,
    cfg.sub,
  );
  if (!t) return;
  const [r] = await twitch(env, "chat/messages", "POST", {
    broadcaster_id: cfg.broadcaster,
    sender_id: cfg.sender,
    message: t.body,
    for_source_only: true,
  });
  await log(
    "Bot",
    (r.is_sent ? "Enviou" : "Falha ao enviar") +
      " mensagem programada #" +
      t.id,
  );
}
async function central(env, user, b, get, q) {
  const { sql, one, all, log } = db4(env),
    now = Date.now(),
    actor = user.login;
  const cfg = await one(
    "SELECT login,enabled,status,sub,report FROM robot WHERE id=1",
  );
  const clock = await one("SELECT * FROM clock4");
  const action = b.action;
  const owner = user.role === "Streamer";
  if (get) {
    if (q.has("check")) {
      const test = async (f) => {
        try {
          return !!(await f());
        } catch {
          return false;
        }
      };
      const [github, api, bot] = await Promise.all([
        test(
          async () =>
            (await fetch(raw + "/dashboard.html", { method: "HEAD" })).ok,
        ),
        test(async () => (await twitch(env, "users?login=" + channel))[0]),
        test(
          async () =>
            cfg.sub &&
            (
              await twitch(
                env,
                "eventsub/subscriptions?id=" + encodeURIComponent(cfg.sub),
              )
            )[0]?.status === "enabled",
        ),
      ]);
      return json({
        Cloudflare: true,
        D1: true,
        GitHub: github,
        Twitch: api,
        EventSub: bot,
        Cron: now - clock.stamp < 180000,
      });
    }
    if (q.has("backup")) {
      check(owner, "Somente o streamer.", 403);
      return json({
        version: 4,
        tags: await all("SELECT label,color,icon FROM tags"),
        commands: await all(
          "SELECT i.name,i.category,i.description,i.example,i.state,c.chat,c.n FROM inventory i JOIN chat_rules c ON c.id=i.id WHERE i.state>=0",
        ),
        timers: await all("SELECT body,minutes,enabled FROM timers4"),
        theme: JSON.parse(
          (await one("SELECT body FROM design WHERE id=1"))?.body || "null",
        ),
      });
    }
    const since = now - 604800000;
    return json({
      bot: {
        login: cfg.login,
        enabled: cfg.enabled,
        status: cfg.status,
        connected: !!cfg.sub,
        report: cfg.report,
      },
      timers: await all("SELECT * FROM timers4 ORDER BY id"),
      draw: await one(
        "SELECT *, (SELECT count(*) FROM entries4 WHERE draw=d.id) total FROM draws4 d ORDER BY id DESC LIMIT 1",
      ),
      events: await all("SELECT * FROM events4 ORDER BY id DESC LIMIT 60"),
      counters: await all(
        "SELECT uid,name,coalesce(n,0) n FROM chat_rules WHERE state=1 AND instr(chat,'$(count)')>0 ORDER BY name",
      ),
      recent: await all(
        "SELECT stamp,actor,command FROM usage4 ORDER BY stamp DESC LIMIT 20",
      ),
      total: (
        await one(
          "SELECT count(*) n FROM usage4 WHERE stamp>=?",
          Number(q.get("start")) || now,
        )
      ).n,
      stats: await Promise.all(
        [
          "command",
          "actor",
          "strftime('%H',stamp/1000,'unixepoch','-4 hours')",
        ].map((k) =>
          all(
            "SELECT " +
              k +
              " label,count(*) n FROM usage4 WHERE stamp>=? GROUP BY 1 ORDER BY n DESC,label LIMIT 8",
            since,
          ),
        ),
      ),
    });
  }
  let note;
  if (action === "timer") {
    check(
      timerOK(b),
      "Use uma mensagem simples e um intervalo de 2 a 1440 minutos.",
    );
    const r = await sql(
      "INSERT INTO timers4(body,minutes,enabled,last) SELECT ?,?,1,0 WHERE (SELECT count(*) FROM timers4)<20",
      b.body.trim(),
      b.minutes,
    ).run();
    check(r.meta.changes, "Limite de 20 mensagens.");
    note = "Criou mensagem programada";
  } else if (action === "toggle" || action === "remove") {
    const r = await sql(
      action === "remove"
        ? "DELETE FROM timers4 WHERE id=?"
        : "UPDATE timers4 SET enabled=1-enabled WHERE id=?",
      b.id,
    ).run();
    check(r.meta.changes);
    note =
      (action === "remove" ? "Excluiu" : "Alternou") + " mensagem #" + b.id;
  } else if (action === "open") {
    check(cfg.enabled && cfg.sub, "Ative o bot antes de abrir o sorteio.");
    check(
      typeof b.title === "string" &&
        b.title.trim() &&
        b.title.length <= 90 &&
        /^![a-z0-9_]{1,32}$/.test(b.word),
      "Confira título e palavra de entrada.",
    );
    await sql(
      "INSERT INTO draws4(title,word,opened) VALUES(?,?,?)",
      b.title.trim(),
      b.word,
      now,
    ).run();
    note = "Abriu sorteio " + b.title + " · " + b.word;
  } else if (action === "draw" || action === "cancel") {
    const result = await one(
      "UPDATE draws4 SET winner=" +
        (action === "cancel"
          ? "''"
          : "(SELECT login FROM entries4 WHERE draw=draws4.id ORDER BY random() LIMIT 1)") +
        " WHERE id=? AND winner IS NULL AND (?=1 OR EXISTS(SELECT 1 FROM entries4 WHERE draw=draws4.id)) RETURNING *",
      b.id,
      action === "cancel" ? 1 : 0,
    );
    check(result, "Sorteio encerrado ou sem participantes.");
    note = result.winner
      ? "Vencedor de " + result.title + " · @" + result.winner
      : "Cancelou " + result.title;
  } else if (action === "restore") {
    check(owner, "Somente o streamer.", 403);
    const x = b.data;
    check(
      x?.version === 4 &&
        Array.isArray(x.tags) &&
        x.tags.length &&
        x.tags.length <= 100 &&
        Array.isArray(x.commands) &&
        x.commands.length <= 2000 &&
        Array.isArray(x.timers) &&
        x.timers.length <= 20 &&
        x.timers.every(timerOK),
      "Backup inválido.",
    );
    const batch = [];
    for (const g of x.tags) {
      check(
        typeof g.label === "string" &&
          g.label.trim() &&
          g.label.length <= 100 &&
          /^#[a-f0-9]{6}$/i.test(g.color) &&
          Number.isInteger(g.icon) &&
          g.icon >= 0 &&
          g.icon < 12,
      );
    }
    if (x.theme) {
      check(
        /^#[a-f0-9]{6}$/i.test(x.theme.color) &&
          ["logo", "banner", "instagram", "youtube", "discord"].every(
            (k) => !x.theme[k] || /^https:\/\//i.test(x.theme[k]),
          ) &&
          JSON.stringify(x.theme).length < 5000,
      );
      batch.push(
        sql(
          "INSERT OR REPLACE INTO design VALUES(1,?)",
          JSON.stringify(x.theme),
        ),
      );
    }
    batch.push(
      sql(
        `INSERT INTO tags(label,color,icon) SELECT value->>'label',value->>'color',value->>'icon' FROM json_each(?) WHERE true ON CONFLICT(label) DO UPDATE SET color=excluded.color,icon=excluded.icon`,
        JSON.stringify(x.tags),
      ),
    );
    const names = new Set();
    const rows = x.commands.map((c) => {
      check(
        /^![\p{L}\p{N}_]{1,32}$/u.test(c.name) &&
          c.name === c.name.toLowerCase() &&
          !names.has(c.name) &&
          x.tags.some((t) => c.category === t.label) &&
          [0, 1].includes(c.state),
      );
      names.add(c.name);
      const chat = c.chat ? rules(JSON.parse(c.chat)) : null;
      check(!chat?.aliases.includes(c.name));
      return {
        uid: rand(),
        name: c.name,
        category: c.category,
        d: String(c.description || "").slice(0, 180),
        e: String(c.example || "").slice(0, 100),
        state: c.state,
        chat: chat ? JSON.stringify(chat) : null,
        n: Number.isSafeInteger(c.n) ? c.n : 0,
      };
    });
    for (let i = 0; i < rows.length; i += 20) {
      const part = JSON.stringify(rows.slice(i, i + 20));
      batch.push(
        sql(
          `INSERT INTO edits(uid,prev,name,tag,label,description,example,state,actor,avatar,at_ms,chat) SELECT coalesce(l.uid,j.value->>'uid'),coalesce(l.id,0),j.value->>'name',t.id,t.label,j.value->>'d',j.value->>'e',j.value->>'state',?,'',?,j.value->>'chat' FROM json_each(?) j JOIN tags t ON t.label=(j.value->>'category') LEFT JOIN latest l ON l.name=(j.value->>'name') AND l.state>=0`,
          actor,
          now,
          part,
        ),
        sql(
          `INSERT INTO bot_hits SELECT lower(hex(randomblob(24))),l.uid,?,j.value->>'n',1 FROM json_each(?) j JOIN latest l ON l.name=(j.value->>'name') WHERE l.state>=0 AND l.chat IS NOT NULL`,
          now,
          part,
        ),
      );
    }
    batch.push(
      sql("DELETE FROM timers4"),
      sql(
        "INSERT INTO timers4(body,minutes,enabled,last) SELECT value->>'body',value->>'minutes',0,0 FROM json_each(?)",
        JSON.stringify(x.timers),
      ),
    );
    await env.DB.batch(batch);
    note = "Restaurou backup · " + rows.length + " comandos";
  } else check(false);
  await log(actor, note);
  return json({ ok: true });
}

let app, live;
const rights5 = [
  "commands",
  "bot",
  "central",
  "access",
  "shop",
  "obs",
  "moderate",
];
const media5 = new Map();
async function media(env, kind, q) {
  const days = [1, 7, 30].includes(+q.get("days")) ? +q.get("days") : 7;
  const key = kind + days,
    now = Date.now();
  if (media5.get(key)?.until > now) return json(media5.get(key).data);
  const [u] = await twitch(env, "users?login=" + channel);
  let data;
  if (kind === "agenda") {
    try {
      const schedule = await twitch(
        env,
        "schedule?broadcaster_id=" + u.id + "&first=20",
      );
      data = schedule.segments
        .filter(
          (x) =>
            !x.canceled_until &&
            Date.parse(x.start_time) > now &&
            !(
              schedule.vacation &&
              Date.parse(x.start_time) >=
                Date.parse(schedule.vacation.start_time) &&
              Date.parse(x.start_time) < Date.parse(schedule.vacation.end_time)
            ),
        )
        .map((x) => ({
          start: x.start_time,
          title: x.title,
          game: x.category?.name,
        }));
    } catch (e) {
      if (
        !(e instanceof Response) ||
        !(await e.clone().json()).error.includes("404")
      )
        throw e;
      data = [];
    }
  } else {
    data = [];
    for (let i = 0; i < days; i += 7) {
      const args = new URLSearchParams({
        broadcaster_id: u.id,
        first: "100",
        started_at: new Date(
          now - Math.min(i + 7, days) * 86400000,
        ).toISOString(),
        ended_at: new Date(now - i * 86400000).toISOString(),
      });
      const list = await twitch(env, "clips?" + args);
      for (const x of list)
        if (!data.some((y) => y.url === x.url))
          data.push({
            url: x.url,
            title: x.title,
            image: x.thumbnail_url,
            views: x.view_count,
            start: x.created_at,
          });
    }
  }
  media5.set(key, { data, until: now + 180000 });
  return json(data);
}
async function five(env, user, b, get, q) {
  const { sql, one, all, log } = db4(env),
    now = Date.now();
  const mode = get ? q.get("tab") : b.action,
    uid = user?.id,
    login = user?.login;
  const can = (k) => user?.rights?.includes(k);
  if (get && mode === "ranking")
    return json(
      await all(
        "SELECT login,bio,color,earned FROM profiles5 WHERE visible=1 AND earned>0 ORDER BY earned DESC,login LIMIT 100",
      ),
    );
  if (get && mode === "store")
    return json({
      items: await all("SELECT * FROM rewards5 WHERE active=1 ORDER BY cost"),
      self: user ? await one("SELECT * FROM profiles5 WHERE uid=?", uid) : null,
      orders: user
        ? await all(
            "SELECT * FROM orders5 WHERE uid=? ORDER BY id DESC LIMIT 50",
            uid,
          )
        : [],
    });
  check(user, "Entre com a Twitch.", 401);
  if (get) {
    if (mode === "profile")
      return json({
        self: await one("SELECT * FROM profiles5 WHERE uid=?", uid),
        favorites: await all(
          "SELECT l.name FROM stars s JOIN latest l ON s.uid=l.uid WHERE s.owner=? AND l.state=1 ORDER BY l.name",
          uid,
        ),
      });
    if (mode === "history" && can("central"))
      return json({
        lives: await all("SELECT * FROM lives5 ORDER BY start DESC LIMIT 100"),
        stats: await all(
          "SELECT * FROM totals5 WHERE start=? ORDER BY hits DESC",
          q.get("start") || "",
        ),
      });
    if (mode === "manage" && can("shop"))
      return json({
        items: await all("SELECT * FROM rewards5 ORDER BY id DESC"),
        orders: await all(
          "SELECT * FROM orders5 ORDER BY status='Pendente' DESC,id DESC LIMIT 200",
        ),
      });
    if (mode === "team" && user.role === "Streamer")
      return json(await all("SELECT * FROM roles5 ORDER BY login"));
    if (mode === "obs" && can("obs"))
      return json({
        key: (await one("SELECT token FROM obs5")).token,
        counters: await all(
          "SELECT uid,name FROM chat_rules WHERE state=1 AND instr(chat,'$(count)')>0",
        ),
      });
    check(false, "Sem permissão.", 403);
  }
  const title = String(b.title || "")
    .trim()
    .slice(0, 85);
  let note;
  if (mode === "profile") {
    check(/^#[0-9a-f]{6}$/i.test(b.color));
    await sql(
      "INSERT INTO profiles5(uid,login,bio,color,visible) VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET login=excluded.login,bio=excluded.bio,color=excluded.color,visible=excluded.visible",
      uid,
      login,
      String(b.bio || "")
        .trim()
        .slice(0, 140),
      b.color,
      b.visible ? 1 : 0,
    ).run();
    return json({ ok: true });
  }
  if (mode === "redeem") {
    check(
      typeof b.request === "string" && /^[a-z0-9-]{16,64}$/i.test(b.request),
    );
    const r = await sql(
      "INSERT OR IGNORE INTO orders5(uid,login,title,cost,stamp,request) SELECT ?,?,title,cost,?,? FROM rewards5 WHERE id=? AND active=1 AND cost=? AND cost<=(SELECT balance FROM profiles5 WHERE uid=?)",
      uid,
      login,
      now,
      uid + ":" + b.request,
      b.id,
      b.cost,
      uid,
    ).run();
    check(
      r.meta.changes,
      "Saldo insuficiente, item indisponível ou pedido repetido.",
      409,
    );
    return json({ ok: true });
  }
  if (mode === "team") {
    check(user.role === "Streamer", "Somente o streamer.", 403);
    check(
      /^[a-z0-9_]{1,25}$/.test(b.login) &&
        b.login !== channel &&
        Array.isArray(b.rights) &&
        b.rights.every((x) => rights5.includes(x)),
    );
    if (b.remove) await sql("DELETE FROM roles5 WHERE uid=?", b.uid).run();
    else {
      const [who] = await twitch(env, "users?login=" + b.login);
      check(
        who?.id && who.login === b.login && title,
        "Confira o login e o cargo.",
      );
      await sql(
        "INSERT OR REPLACE INTO roles5 VALUES(?,?,?,?)",
        who.id,
        who.login,
        title,
        JSON.stringify(b.rights),
      ).run();
    }
    note = "Atualizou permissões de @" + b.login;
  } else if (mode === "alert" || mode === "rotate") {
    check(
      can("obs") && (mode !== "rotate" || user.role === "Streamer"),
      "Sem permissão.",
      403,
    );
    if (mode === "rotate") await sql("UPDATE obs5 SET token=?", rand()).run();
    else {
      check(title);
      await sql("UPDATE obs5 SET message=?,stamp=?", title, now).run();
    }
    note = mode === "rotate" ? "Renovou links OBS" : "Exibiu alerta no OBS";
  } else {
    check(can("shop"), "Sem permissão.", 403);
    if (mode === "reward") {
      check(
        title && Number.isInteger(b.cost) && b.cost > 0 && b.cost <= 1000000,
      );
      await sql(
        "INSERT INTO rewards5(title,cost) VALUES(?,?)",
        title,
        b.cost,
      ).run();
      note = "Criou recompensa " + title;
    } else if (mode === "switch") {
      await sql("UPDATE rewards5 SET active=1-active WHERE id=?", b.id).run();
      note = "Alterou recompensa #" + b.id;
    } else if (mode === "settle") {
      check(["Entregue", "Cancelado"].includes(b.status));
      const r = await sql(
        "UPDATE orders5 SET status=?,handled=? WHERE id=? AND status='Pendente'",
        b.status,
        login,
        b.id,
      ).run();
      check(r.meta.changes, "Pedido já finalizado.", 409);
      note = "Resgate #" + b.id + " · " + b.status;
    } else check(false);
  }
  await log(login, note);
  return json({ ok: true });
}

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
    const purpose = q.has("studio")
      ? "S"
      : q.has("mod")
        ? "M"
        : q.has("sender")
          ? "B"
          : q.has("channelbot")
            ? "C"
            : "L";
    const state = purpose + rand();
    return go(
      auth +
        "authorize?" +
        new URLSearchParams({
          client_id: client,
          redirect_uri,
          response_type: "code",
          scope:
            purpose === "S"
              ? scope + " " + studioScope
              : purpose === "M"
                ? scope + " " + modScope
                : purpose === "B"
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
      if (q.get("state")[0] === "S") {
        check(
          v.login === channel && has6(v, studioScope),
          "Autorize com Ivachuk.",
          403,
        );
        await storeGrant(env, "twitch", v.user_id, t);
      }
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
  if (get && p === "/api/obs") {
    const o = await one(
      "SELECT message,stamp FROM obs5 WHERE token=?",
      req.headers.get("X-Overlay") || "",
    );
    check(o, "Link inválido.", 403);
    if (q.has("counter"))
      return json(
        (await one(
          "SELECT name,coalesce(n,0) n FROM chat_rules WHERE uid=? AND state=1 AND instr(chat,'$(count)')>0",
          q.get("counter"),
        )) || {},
      );
    if (q.has("winner"))
      return json(
        (await one(
          "SELECT detail message,stamp FROM events4 WHERE detail LIKE 'Vencedor de %' ORDER BY id DESC LIMIT 1",
        )) || {},
      );
    return json(o);
  }
  if (get && ["/api/agenda", "/api/clips"].includes(p))
    return media(env, p.slice(5), q);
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
        const custom =
          role === "Moderador"
            ? await one("SELECT * FROM roles5 WHERE uid=?", v.user_id)
            : null;
        user = {
          rights:
            role === "Streamer"
              ? rights5
              : role !== "Moderador"
                ? []
                : custom
                  ? JSON.parse(custom.rights)
                  : rights5.slice(0, 4),
          modAuth: has6(v, modScope),
          badge: custom?.title || role,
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
  const can = (k) => admin && user.rights.includes(k);
  if (get && p === "/auth/spotify") {
    check(user?.role === "Streamer", "Somente Ivachuk.", 403);
    check(
      env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET,
      "Configure os Secrets do Spotify.",
    );
    const redirect_uri = origin + "/auth/spotify";
    if (q.has("error")) return go("/dashboard", cookie("sp", "", 0));
    if (!q.has("code")) {
      const state = rand();
      return go(
        "https://accounts.spotify.com/authorize?" +
          new URLSearchParams({
            response_type: "code",
            client_id: env.SPOTIFY_CLIENT_ID,
            redirect_uri,
            scope: "user-read-playback-state",
            state,
          }),
        cookie("sp", state, 600),
      );
    }
    check(read("sp") && q.get("state") === read("sp"), "Estado inválido.", 403);
    await storeGrant(
      env,
      "spotify",
      user.id,
      await refresh6(env, "spotify", {
        grant_type: "authorization_code",
        code: q.get("code"),
        redirect_uri,
      }),
    );
    return go("/dashboard", cookie("sp", "", 0));
  }
  if (p === "/api/six" && (get || m === "POST")) {
    check(admin, "Acesso restrito.", 403);
    return studio6(env, user, t, sid, b, get, q, origin);
  }
  if (p === "/api/five" && (get || m === "POST"))
    return five(env, user, b, get, q);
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
      (can("commands") || can("bot")) && q.has("admin") ? 0 : 1,
    );
    if ((can("commands") || can("bot")) && q.has("admin")) {
      const map = new Map(
        (await all("SELECT * FROM chat_rules")).map((c) => [c.id, c]),
      );
      for (const r of rows) {
        const c = map.get(r.id);
        r.chat = JSON.parse(c?.chat || "null");
        r.count = c?.n || 0;
      }
    }
    const aliases = await all("SELECT id,word FROM names4");
    for (const r of rows)
      r.aliases = aliases
        .filter((a) => a.id === r.id && a.word !== r.name)
        .map((a) => a.word);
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
  const required = {
    "/api/access": "access",
    "/api/commands": "commands",
    "/api/tag": "commands",
    "/api/reject": "commands",
    "/api/bot": "bot",
    "/api/central": "central",
  }[p];
  check(
    !required || can(required),
    "O seu cargo não inclui esta permissão.",
    403,
  );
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
  if (p === "/api/bot" && (get || m === "POST")) {
    const r = await botPanel(env, b, origin, sql, user, get);
    if (!get)
      await db4(env).log(
        login,
        {
          enable: "Ativou o bot",
          pause: "Pausou o bot",
          connect: "Conectou o chat",
          disconnect: "Desconectou o chat",
          reset:
            "Ajustou contador " +
            (await one("SELECT name FROM latest WHERE uid=?", b.uid || ""))
              ?.name +
            " para " +
            b.value,
          account: "Configurou conta " + b.login,
        }[b.action],
      );
    return r;
  }
  if (p === "/api/central" && (get || m === "POST"))
    return central(env, user, b, get, q);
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
    check(
      !chat || !JSON.parse(chat).aliases?.includes(name),
      "O alias deve ser diferente do comando.",
    );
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
      if (
        new URL(req.url).pathname === chatPath ||
        new URL(req.url).pathname.startsWith("/api/events6/")
      )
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
    const { log, sql } = db4(env);
    try {
      await tick(env);
    } catch {
      await log("Bot", "Falha no agendamento. Confira a Twitch e o bot.");
    }
    await sql("DELETE FROM chat6 WHERE stamp<?", Date.now() - 300000).run();
    if (new Date().getUTCMinutes() % 5 === 0)
      await counts6(env).catch(() =>
        log("Estúdio", "Confira a autorização das metas."),
      );
    if (new Date().getUTCMinutes() === 0) {
      await sql(
        "DELETE FROM seen6 WHERE stamp<?",
        Date.now() - 7 * 86400000,
      ).run();
      await sql(
        "DELETE FROM heat6 WHERE day<?",
        Math.floor((Date.now() - 14400000) / 86400000) - 90,
      ).run();
      await cleanup(env);
      for (const t of ["usage4", "events4"])
        await sql(
          "DELETE FROM " + t + " WHERE stamp<?",
          Date.now() - 30 * 86400000,
        ).run();
      await sql(
        "DELETE FROM entries4 WHERE draw IN(SELECT id FROM draws4 WHERE winner IS NOT NULL)",
      ).run();
    }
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
