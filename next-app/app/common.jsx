"use client";
import { TimeLive, link } from "./extras";
import { useEffect, useState, useRef } from "react";
import {
  Gamepad2,
  Eye,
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
  "#ff5365",
  "#ff967e",
  "#ffb5b8",
  "#f08188",
  "#ffb296",
  "#ff8a9d",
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
export function Brand({ theme }) {
  return (
    <a className="brand" href="/">
      <img
        src={link(theme?.logo) || "/icon.svg"}
        alt=""
        width="34"
        height="34"
      />
      IVACHUK<span>.TV</span>
    </a>
  );
}
export function Profile({ user, logout, panel, openProfile }) {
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
        <button
          onClick={() => {
            ref.current.open = false;
            openProfile();
          }}
        >
          <ShieldCheck />
          Meu perfil
        </button>
        <span className={"role " + user.role}>
          <ShieldCheck />
          {user.badge || user.role}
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
export function Category({ name, cats, icons, colors }) {
  const i = cats.indexOf(name),
    Icon = icons[i] || Info;
  return (
    <span className="category" style={{ "--tone": colors[i] || colors[0] }}>
      <Icon />
      {name}
    </span>
  );
}
export function Hero({ channel, theme, reduce }) {
  const [mode, setMode] = useState("off");
  const live = channel?.live;
  const [chat, setChat] = useState(false);
  const [cinema, wide] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (mode !== "full") return;
    ref.current?.scrollIntoView({
      block: "center",
      behavior: reduce ? "instant" : "smooth",
    });
    function key(e) {
      if (e.key === "Escape") wide(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [mode, reduce]);
  return (
    <>
      <section
        className={"hero " + (theme.static || reduce ? "still" : "")}
        id="live"
        onPointerMove={(e) => {
          if (!theme.static && !reduce)
            e.currentTarget.style.setProperty(
              "--shift",
              (e.clientX / innerWidth - 0.5) * 15 + "px",
            );
        }}
      >
        <Landscape />
        {link(theme.banner) && (
          <img className="customBanner" src={link(theme.banner)} alt="" />
        )}
        <div className="embers" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i
              key={i}
              style={{
                left: 45 + ((i * 13) % 55) + "%",
                animationDelay: -i * 0.93 + "s",
              }}
            />
          ))}
        </div>
        <div className="intro">
          <div className="flex items-center gap-3">
            <Avatar user={channel} />
            <strong>{channel?.display || "Ivachuk"}</strong>
            <span className={live ? "live badge" : "badge"}>
              {live ? "Ao vivo" : live === false ? "Offline" : "Twitch"}
            </span>
            {channel?.followers != null && (
              <small className="follows">
                {channel.followers.toLocaleString("pt-BR")} seguidores
              </small>
            )}
          </div>
          <h1>
            Comandos do <i>chat</i>
          </h1>
          {live ? (
            <div className="streamInfo">
              {live && channel.cover && (
                <img
                  className="cover"
                  src={channel.cover}
                  alt=""
                  onError={(e) => (e.target.hidden = true)}
                />
              )}
              {channel.title?.trim() && (
                <p className="streamTitle" dir="auto">
                  {channel.title.trim()}
                </p>
              )}
              <div className="streamMeta">
                <TimeLive channel={channel} />
                {channel.game && (
                  <span>
                    <Gamepad2 aria-hidden="true" />
                    {channel.game}
                  </span>
                )}
                <span>
                  <Eye aria-hidden="true" />
                  {channel.viewers.toLocaleString("pt-BR")}{" "}
                  {channel.viewers === 1 ? "espectador" : "espectadores"}
                </span>
              </div>
            </div>
          ) : (
            <p>
              {(!live && channel && theme.offline) ||
                "Copie um comando e cole no chat do Ivachuk na Twitch."}
            </p>
          )}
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
        <section
          ref={ref}
          className={
            "video " + mode + (cinema && mode === "full" ? " cinema" : "")
          }
        >
          <div className="flex items-center gap-2">
            <Radio />
            {mode === "full" && (
              <>
                <button aria-pressed={chat} onClick={() => setChat(!chat)}>
                  Chat
                </button>
                <button aria-pressed={cinema} onClick={() => wide(!cinema)}>
                  {cinema ? "Sair do cinema" : "Cinema"}
                </button>
              </>
            )}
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
          <div className={"watch " + (mode === "full" && chat ? "split" : "")}>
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
            {mode === "full" && chat && (
              <iframe
                title="Chat da Twitch"
                src={
                  "https://www.twitch.tv/embed/ivachuk/chat?darkpopout&parent=" +
                  encodeURIComponent(location.hostname)
                }
              />
            )}
          </div>
        </section>
      )}
    </>
  );
}
