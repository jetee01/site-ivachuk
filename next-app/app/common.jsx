"use client";
import { useEffect, useState, useRef } from "react";
import {
  MessageCircle,
  Dices,
  Info,
  Users,
  Monitor,
  Music,
  ShieldCheck,
  ChevronDown,
  ArrowUpRight,
  LogOut,
  PanelsTopLeft,
  Play,
  Minus,
  ExternalLink,
  Radio,
  X,
} from "lucide-react";
import groups from "./categories.json";
import Landscape from "./Landscape";
export const cats = groups;
export const icons = [MessageCircle, Dices, Info, Users, Monitor, Music];
export const colors = [
  "#c4a1ff",
  "#65d9f5",
  "#80aaff",
  "#63e5b4",
  "#ffbc70",
  "#f88abc",
];
export const twitch = "https://www.twitch.tv/ivachuk";
export async function api(path, method = "GET", body) {
  const res = await fetch(path, {
    method,
    cache: "no-store",
    headers: { "X-Painel": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok)
    throw Object.assign(
      new Error(data.error || "Falha ao consultar o servidor."),
      { status: res.status },
    );
  return data;
}
export function Avatar({ user }) {
  return user?.avatar ? (
    <img
      className="avatar"
      src={user.avatar}
      alt=""
      referrerPolicy="no-referrer"
    />
  ) : (
    <b className="avatar">
      {(user?.login || user?.actor || "I")[0].toUpperCase()}
    </b>
  );
}
export function Brand() {
  return (
    <a className="brand" href="/">
      <img src="/icon.svg" alt="" width="34" height="34" />
      IVACHUK<span>.TV</span>
    </a>
  );
}
export function Profile({ user, logout, panel }) {
  const ref = useRef(null);
  useEffect(() => {
    function close(e) {
      if (ref.current && !ref.current.contains(e.target))
        ref.current.open = false;
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return user ? (
    <details
      className="profile"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape") ref.current.open = false;
      }}
    >
      <summary>
        <Avatar user={user} />
        <strong>{user.display || user.login}</strong>
        <ChevronDown />
      </summary>
      <div className="popup">
        <strong>@{user.login}</strong>
        <span className={"role " + user.role}>
          <ShieldCheck />
          {user.role}
        </span>
        <a href={panel ? "/" : "/dashboard"}>
          <PanelsTopLeft />
          {panel ? "Ver catálogo" : "Painel"}
        </a>
        <button onClick={logout}>
          <LogOut />
          Sair
        </button>
      </div>
    </details>
  ) : (
    <a href="/auth/login" className="primary">
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path
          fillRule="evenodd"
          d="M4 1h19v14l-6 6h-5l-4 3v-3H2V5zm2 2v14h5v3l3-3h4l3-3V3zm5 4h2v6h-2zm5 0h2v6h-2z"
        />
      </svg>
      Entrar<span className="desktop">com a Twitch</span>
    </a>
  );
}
export function Category({ name }) {
  const i = cats.indexOf(name),
    Icon = icons[i] || Info;
  return (
    <span className="category" style={{ "--tone": colors[i] || colors[0] }}>
      <Icon />
      {name}
    </span>
  );
}
export function Hero({ channel }) {
  const [mode, setMode] = useState("off");
  const live = channel?.live;
  return (
    <>
      <section className="hero" id="live">
        <Landscape />
        <div className="intro">
          <div className="flex items-center gap-3">
            <Avatar user={channel} />
            <strong>{channel?.display || "Ivachuk"}</strong>
            <span className={live ? "live badge" : "badge"}>
              {live ? "Ao vivo" : live === false ? "Offline" : "Twitch"}
            </span>
          </div>
          <h1>
            Comandos do <i>chat</i>
          </h1>
          <p>
            {live
              ? [
                  channel.game,
                  channel.viewers.toLocaleString("pt-BR") + " espectadores",
                ]
                  .filter(Boolean)
                  .join("  ·  ")
              : "Copie um comando e cole no chat do Ivachuk na Twitch."}
          </p>
          <div className="flex gap-3 flex-wrap">
            <button
              className="primary"
              onClick={() => setMode(mode === "full" ? "mini" : "full")}
            >
              <Play fill="currentColor" />
              {mode === "full"
                ? "Minimizar player"
                : mode === "mini"
                  ? "Expandir player"
                  : live
                    ? "Assistir agora"
                    : "Abrir player"}
            </button>
            <a
              href={twitch}
              target="_blank"
              rel="noopener noreferrer"
              className="ghost"
            >
              Ver canal <ArrowUpRight />
            </a>
          </div>
        </div>
      </section>
      {mode !== "off" && (
        <section className={"video " + mode}>
          <div className="flex items-center gap-2">
            <Radio />
            <strong>{channel?.title || "Ivachuk na Twitch"}</strong>
            <a
              href={twitch}
              target="_blank"
              rel="noreferrer"
              aria-label="Abrir na Twitch"
            >
              <ExternalLink />
            </a>
            <button
              aria-label={
                mode === "mini" ? "Expandir player" : "Minimizar player"
              }
              onClick={() => setMode(mode === "mini" ? "full" : "mini")}
            >
              {mode === "mini" ? <PanelsTopLeft /> : <Minus />}
            </button>
            <button aria-label="Fechar player" onClick={() => setMode("off")}>
              <X />
            </button>
          </div>
          <iframe
            title="Twitch • Ivachuk"
            src={
              "https://player.twitch.tv/?channel=ivachuk&parent=" +
              encodeURIComponent(location.hostname) +
              "&autoplay=true&muted=true"
            }
            allow="autoplay; fullscreen"
            allowFullScreen
          />
        </section>
      )}
    </>
  );
}
