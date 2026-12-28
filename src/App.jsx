import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Gamepad2,
  Hash,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import useChannel from "./hooks/usechannel.js";
import MatchPoolPanel from "./components/MatchPoolPanel";
import Presentation from "./Presentation";
import AuthView from "./AuthView";
import { AUTH_API_BASE_URL } from "./lib/auth-api";

const CHANNELS = ["#matsi", "#cs2", "#lol", "#retro"];
const EMPTY_NOTIFICATIONS = Object.freeze([]);

function formatTime(ts) {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString("fi-FI", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dedupeConsecutiveRoomJoins(messages) {
  return messages.filter((message, index) => {
    const previous = messages[index - 1];
    const isRoomJoin =
      message.type === "system" &&
      typeof message.text === "string" &&
      / liittyi kanavalle\.?$/i.test(message.text);
    return (
      !isRoomJoin ||
      previous?.type !== "system" ||
      previous.text !== message.text ||
      previous.room !== message.room
    );
  });
}

function playNotificationTone(kind) {
  if (typeof window === "undefined") return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = kind === "mention" ? 880 : 660;
    volume.gain.setValueAtTime(0.035, context.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.16);
    oscillator.connect(volume);
    volume.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.16);
    oscillator.onended = () => context.close();
  } catch {
    // Audio may be unavailable or blocked by the browser's autoplay policy.
  }
}

export default function App() {
  const pathname =
    typeof window === "undefined" ? "/" : window.location.pathname.replace(/\/+$/, "") || "/";
  if (pathname === "/esittely") return <Presentation />;
  if (pathname === "/kirjaudu") return <AuthView />;
  return <IrcWorkspace />;
}

function IrcWorkspace() {
  const ws = useChannel("#matsi");

  const [demoMode, setDemoMode] = useState(false);
  const [poolOpen, setPoolOpen] = useState(true);
  const [input, setInput] = useState("");
  const [editingTopic, setEditingTopic] = useState(false);
  const [topicDraft, setTopicDraft] = useState("");
  const [nickModalOpen, setNickModalOpen] = useState(false);
  const [nickDraft, setNickDraft] = useState("");
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [railPanel, setRailPanel] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [accountUser, setAccountUser] = useState(null);
  const [accountStatus, setAccountStatus] = useState("checking");
  const [profileError, setProfileError] = useState("");

  const feedEndRef = useRef(null);
  const railRootRef = useRef(null);
  const lastSoundedNotificationRef = useRef(null);

  const currentNick = demoMode ? "sam" : ws.nick || "vieras";
  const currentRoom = demoMode ? "#matsi" : ws.room;
  const activeDm = demoMode ? null : ws.activeDm;
  const matches = demoMode ? [] : ws.matches;
  const dms = demoMode ? {} : ws.dms;
  const unreadDms = demoMode ? {} : ws.unreadDms;
  const unreadMentions = demoMode ? 0 : ws.unreadMentions;
  const unreadDmCount = Object.values(unreadDms).reduce(
    (total, count) => total + (Number(count) || 0),
    0
  );
  const unreadNotificationCount = demoMode ? 0 : ws.unreadNotificationCount;
  const notifications = demoMode ? EMPTY_NOTIFICATIONS : ws.notifications;
  const unreadActivityCount = unreadMentions;
  const users = demoMode
    ? [
        { nick: "MatsiBot", role: "op" },
        { nick: "sam", role: "normal" },
        { nick: "jere", role: "normal" },
      ]
    : ws.users;

  const dmPeers = [...new Set([...Object.keys(dms || {}), ...(activeDm ? [activeDm] : [])])];
  const activeMessages = activeDm ? dms[activeDm] || [] : ws.messages;
  const visibleMessages = activeDm
    ? activeMessages
    : dedupeConsecutiveRoomJoins(activeMessages);

  const currentTopic = activeDm
    ? "Yksityinen keskustelu"
    : ws.topic || "Ei aihetta asetettu.";

  useEffect(() => {
    let active = true;
    fetch(`${AUTH_API_BASE_URL}/api/auth/me`, { credentials: "include" })
      .then(async (response) => {
        let data = {};
        try {
          data = await response.json();
        } catch {
          data = {};
        }
        if (!response.ok) {
          throw new Error(data.error || "Tilin tilaa ei voitu tarkistaa.");
        }
        return data;
      })
      .then((data) => {
        if (!active) return;
        const authenticatedUser = data.authenticated ? data.user : null;
        setAccountUser(authenticatedUser);
        setAccountStatus(authenticatedUser ? "authenticated" : "guest");
      })
      .catch((error) => {
        if (!active) return;
        setAccountStatus("error");
        setProfileError(
          error instanceof TypeError
            ? "Tilitietoja ei voitu ladata. Tarkista yhteys."
            : error.message,
        );
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const latest = notifications[notifications.length - 1];
    if (!latest || latest.id === lastSoundedNotificationRef.current) return;
    lastSoundedNotificationRef.current = latest.id;
    if (soundEnabled && ["mention", "join"].includes(latest.kind)) {
      playNotificationTone(latest.kind);
    }
  }, [notifications, soundEnabled]);

  useEffect(() => {
    if (!railPanel) return undefined;
    const handlePointerDown = (event) => {
      if (!railRootRef.current?.contains(event.target)) setRailPanel(null);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setRailPanel(null);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [railPanel]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, activeDm, currentRoom]);

  const handleSelectChannel = (ch) => {
    if (!demoMode) ws.joinRoom(ch);
  };

  const handleOpenDm = (peer) => {
    if (!peer || demoMode) return;
    ws.openDm(peer);
  };

  const toggleRailPanel = (panel) => {
    const opening = railPanel !== panel;
    if (panel === "notifications" && opening && !demoMode) {
      ws.markNotificationsRead();
    }
    setRailPanel(opening ? panel : null);
  };

  const handleLogout = async () => {
    setProfileError("");
    try {
      const response = await fetch(`${AUTH_API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      let data = {};
      try {
        data = await response.json();
      } catch {
        data = {};
      }
      if (!response.ok) {
        throw new Error(data.error || "Uloskirjautuminen ei onnistunut.");
      }
      setAccountUser(null);
      setAccountStatus("guest");
      setRailPanel(null);
    } catch (error) {
      setProfileError(
        error instanceof TypeError
          ? "Uloskirjautuminen ei onnistunut. Tarkista yhteys."
          : error.message,
      );
    }
  };

  const handlePostInvite = (match) => {
    if (demoMode || ws.status !== "connected") return;
    const members = Array.isArray(match.members) ? match.members : [];
    const playerCount =
      typeof match.players === "number" ? match.players : members.length || 1;
    const summary = [
      `🎮 ${match.game}: ${match.title}`,
      `${playerCount}/${match.maxPlayers || 5} pelaajaa`,
      `Järjestäjä: ${match.owner}`,
      match.note ? `Lisätiedot: ${match.note}` : "",
      members.length ? `Mukana: ${members.join(", ")}` : "",
      match.voiceLabel ? `Puhekanava: ${match.voiceLabel}` : "",
      match.discordUrl ? `Discord: ${match.discordUrl}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    ws.sendChat(summary);
  };

  const handleCloseDm = (peer, e) => {
    e?.stopPropagation();
    if (!demoMode && ws.activeDm === peer) ws.setActiveDm(null);
  };

  const handleSend = (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || demoMode) return;

    if (text.toLowerCase().startsWith("/nick ")) {
      ws.setNickName(text.slice(6).trim());
      setInput("");
      return;
    }
    if (text.toLowerCase().startsWith("/join ")) {
      ws.joinRoom(text.slice(6).trim());
      setInput("");
      return;
    }
    if (text.toLowerCase().startsWith("/msg ")) {
      const parts = text.slice(5).trim().split(/\s+/);
      const target = parts[0];
      const body = parts.slice(1).join(" ").trim();
      if (target && body) {
        ws.openDm(target);
        ws.sendDm(target, body);
      }
      setInput("");
      return;
    }
    if (text.toLowerCase().startsWith("/topic ") && !activeDm) {
      ws.updateTopic(text.slice(7).trim());
      setInput("");
      return;
    }

    if (activeDm) ws.sendDm(activeDm, text);
    else ws.sendChat(text);
    setInput("");
  };

  const saveTopic = (e) => {
    e.preventDefault();
    if (!demoMode && !activeDm) ws.updateTopic(topicDraft);
    setEditingTopic(false);
  };

  const saveNick = (e) => {
    e.preventDefault();
    if (!demoMode && nickDraft.trim()) ws.setNickName(nickDraft.trim());
    setNickModalOpen(false);
  };

  const visibleUsers = showAllUsers ? users : users.slice(0, 8);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#080c10] text-slate-100">
      <div ref={railRootRef} className="relative z-50 h-full shrink-0">
        <nav
          aria-label="Päänavigaatio"
          className="flex h-full w-14 flex-col items-center border-r border-white/10 bg-[#06090d] py-3"
        >
          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setRailPanel(null);
                handleSelectChannel("#matsi");
              }}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300 ring-1 ring-teal-400/30"
              title="Matsikannu"
              aria-label="Matsikannu, etusivu"
            >
              <Trophy className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRailPanel(null);
                if (activeDm) handleSelectChannel(currentRoom || "#matsi");
              }}
              aria-label={
                unreadActivityCount
                  ? `Kanavat, ${unreadActivityCount} lukematonta mainintaa`
                  : "Kanavat"
              }
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl ${
                !activeDm ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5"
              }`}
              title="Kanavat"
            >
              <MessageSquare className="h-5 w-5" />
              {unreadActivityCount > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                  {unreadActivityCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setRailPanel(null);
                setPoolOpen((v) => !v);
              }}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-teal-300 hover:bg-white/5"
              title="Avoimet matsit"
              aria-label={`Avoimet matsit, ${matches.length}`}
            >
              <Gamepad2 className="h-5 w-5" />
              {matches.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 rounded-full bg-teal-400 px-1 text-[10px] font-bold text-slate-950">
                  {matches.length}
                </span>
              )}
            </button>
            <span className="my-1 h-px w-7 bg-white/10" />
            <button
              type="button"
              data-rail-trigger="dm"
              onClick={() => toggleRailPanel("dm")}
              aria-label={
                unreadDmCount
                  ? `Yksityisviestit, ${unreadDmCount} lukematonta`
                  : "Yksityisviestit"
              }
              aria-expanded={railPanel === "dm"}
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl ${
                railPanel === "dm"
                  ? "bg-sky-400/15 text-sky-200"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
              title="Yksityisviestit"
            >
              <MessageCircle className="h-5 w-5" />
              {unreadDmCount > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                  {unreadDmCount}
                </span>
              )}
            </button>
            <button
              type="button"
              data-rail-trigger="notifications"
              onClick={() => toggleRailPanel("notifications")}
              aria-label={
                unreadNotificationCount
                  ? `Ilmoitukset, ${unreadNotificationCount} lukematonta`
                  : "Ilmoitukset"
              }
              aria-expanded={railPanel === "notifications"}
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl ${
                railPanel === "notifications"
                  ? "bg-amber-400/15 text-amber-200"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
              title="Ilmoitukset"
            >
              <Bell className="h-5 w-5" />
              {unreadNotificationCount > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-950">
                  {unreadNotificationCount}
                </span>
              )}
            </button>
          </div>

          <div className="mt-auto flex flex-col items-center gap-2.5 pt-4">
            <button
              type="button"
              onClick={() => setSoundEnabled((enabled) => !enabled)}
              aria-label={soundEnabled ? "Mykistä ilmoitusäänet" : "Ota ilmoitusäänet käyttöön"}
              aria-pressed={soundEnabled}
              title={soundEnabled ? "Ilmoitusäänet päällä" : "Ilmoitusäänet pois"}
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                soundEnabled ? "text-slate-400 hover:bg-white/5" : "text-amber-200 hover:bg-white/5"
              }`}
            >
              {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setRailPanel(null);
                setNickDraft(currentNick);
                setNickModalOpen(true);
              }}
              aria-label="Asetukset"
              title="Asetukset"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white"
            >
              <Settings className="h-5 w-5" />
            </button>
            <button
              type="button"
              data-rail-trigger="profile"
              onClick={() => toggleRailPanel("profile")}
              aria-label={`Profiili: ${currentNick}`}
              aria-expanded={railPanel === "profile"}
              title="Profiili"
              className={`relative flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold ${
                railPanel === "profile"
                  ? "border-teal-300/60 bg-teal-300/15 text-teal-100"
                  : "border-white/15 bg-white/5 text-slate-200"
              }`}
            >
              {currentNick.slice(0, 2).toUpperCase()}
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#06090d] ${
                  !demoMode && ws.status === "connected" ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
            </button>
          </div>
        </nav>

        {railPanel === "dm" && (
          <section
            role="dialog"
            aria-label="Yksityisviestit"
            className="fixed left-16 top-4 flex max-h-[calc(100dvh-2rem)] w-72 max-w-[calc(100vw-5rem)] flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0c121a] shadow-2xl shadow-black/50"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h2 className="text-sm font-semibold text-white">Yksityisviestit</h2>
              <button
                type="button"
                aria-label="Sulje yksityisviestit"
                onClick={() => setRailPanel(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {dmPeers.length ? (
              <div className="overflow-y-auto p-2">
                {dmPeers.map((peer) => (
                  <button
                    key={peer}
                    type="button"
                    aria-label={`Avaa keskustelu käyttäjän ${peer} kanssa`}
                    onClick={() => {
                      handleOpenDm(peer);
                      setRailPanel(null);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm text-slate-200 hover:bg-white/[0.06]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Lock className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                      <span className="truncate">{peer}</span>
                    </span>
                    {(unreadDms[peer] || 0) > 0 && (
                      <span className="ml-3 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                        {unreadDms[peer]}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <p className="px-4 py-5 text-xs leading-5 text-slate-400">
                Ei avoimia yksityiskeskusteluja vielä.
              </p>
            )}
          </section>
        )}

        {railPanel === "notifications" && (
          <section
            role="dialog"
            aria-label="Ilmoitukset"
            className="fixed left-16 top-4 flex max-h-[calc(100dvh-2rem)] w-80 max-w-[calc(100vw-5rem)] flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0c121a] shadow-2xl shadow-black/50"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h2 className="text-sm font-semibold text-white">Ilmoitukset</h2>
              <button
                type="button"
                aria-label="Sulje ilmoitukset"
                onClick={() => setRailPanel(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {notifications.length ? (
              <div className="overflow-y-auto p-2">
                {[...notifications].reverse().map((notification) => (
                  <article
                    key={notification.id}
                    className={`rounded-lg px-3 py-2.5 ${
                      notification.read ? "text-slate-400" : "bg-amber-400/[0.06] text-slate-200"
                    }`}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-200">
                      {notification.kind === "mention"
                        ? "Maininta"
                        : notification.kind === "full"
                          ? "Aula täynnä"
                          : notification.kind === "join"
                            ? "Käyttäjä liittyi"
                            : "Aulakutsu"}
                    </p>
                    <p className="mt-1 break-words text-xs leading-5">{notification.text}</p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      {notification.room} · {formatTime(notification.ts)}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="px-4 py-5 text-xs leading-5 text-slate-400">
                Ei uusia ilmoituksia. Maininnat, aulakutsut ja täyttyneet aulat näkyvät täällä.
              </p>
            )}
          </section>
        )}

        {railPanel === "profile" && (
          <section
            role="dialog"
            aria-label="Profiili"
            className="fixed bottom-3 left-16 max-h-[calc(100dvh-1.5rem)] w-72 max-w-[calc(100vw-5rem)] overflow-y-auto rounded-xl border border-white/10 bg-[#0c121a] p-4 shadow-2xl shadow-black/50"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-white">{currentNick}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                  <UserRound className="h-3.5 w-3.5" />
                  {accountStatus === "checking"
                    ? "Tarkistetaan tiliä..."
                    : accountStatus === "authenticated"
                      ? `Tili · ${accountUser?.username}`
                      : accountStatus === "error"
                        ? "Tilitietoja ei saatavilla"
                        : "Vieras"}
                </p>
              </div>
              <button
                type="button"
                aria-label="Sulje profiili"
                onClick={() => setRailPanel(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {profileError && (
              <p role="alert" className="mt-3 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-xs text-rose-200">
                {profileError}
              </p>
            )}
            {accountStatus === "authenticated" && accountUser ? (
              <>
                <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">Steam</p>
                  <p className="mt-1 break-words text-xs text-slate-200">
                    {accountUser.steamPersona ||
                      (accountUser.steamId ? "Steam liitetty" : "Ei liitetty")}
                  </p>
                </div>
                <a
                  href="/kirjaudu"
                  className="mt-3 block rounded-lg border border-white/10 px-3 py-2 text-center text-xs text-slate-300 hover:bg-white/[0.05]"
                >
                  {accountUser.steamId ? "Hallitse tiliä" : "Linkitä Steam"}
                </a>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs text-rose-200 hover:bg-rose-400/[0.08]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Kirjaudu ulos
                </button>
              </>
            ) : (
              <a
                href="/kirjaudu"
                className="mt-4 block rounded-lg bg-teal-300 px-3 py-2.5 text-center text-xs font-semibold text-slate-950 hover:bg-teal-200"
              >
                Kirjaudu tai luo tili
              </a>
            )}
          </section>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b1016] px-4 py-2.5">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-base font-bold text-white">matsikannu</h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-xs">
                <span
                  className={`h-2 w-2 rounded-full ${
                    demoMode
                      ? "bg-amber-400"
                      : ws.status === "connected"
                        ? "bg-emerald-400"
                        : "bg-rose-400"
                  }`}
                />
                {demoMode
                  ? "Esittelytila"
                  : ws.status === "connected"
                    ? "Yhdistetty"
                    : ws.status === "connecting"
                      ? "Yhdistetään..."
                      : "Katkennut"}
              </span>
            </div>
            <p className="text-xs text-slate-400">IRC, mutta paremmalla porukalla.</p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/esittely"
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/[0.06]"
            >
              Esittely
            </a>
            <button
              type="button"
              onClick={() => setDemoMode((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-slate-300"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Esittelytila
            </button>
            {!demoMode && ws.status === "disconnected" && (
              <button
                type="button"
                onClick={ws.reconnect}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-400/40 bg-teal-500/15 px-2.5 py-1.5 text-xs text-teal-200"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Yhdistä uudelleen
              </button>
            )}
            <button
              type="button"
              onClick={() => setPoolOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg border border-teal-400/40 bg-teal-500/15 px-3 py-1.5 text-xs font-medium text-teal-200"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              Avoimet matsit
            </button>
          </div>
        </header>

        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#090d12] px-4 py-2">
          {CHANNELS.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => handleSelectChannel(ch)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium ${
                !activeDm && currentRoom === ch
                  ? "bg-teal-500/15 text-teal-200 ring-1 ring-teal-400/40"
                  : "text-slate-400 hover:bg-white/[0.05]"
              }`}
            >
              <Hash className="h-3.5 w-3.5 opacity-70" />
              {ch.replace(/^#/, "")}
              {currentRoom === ch && unreadMentions > 0 && (
                <span
                  aria-label={`${unreadMentions} lukematonta mainintaa`}
                  className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-950"
                >
                  @{unreadMentions}
                </span>
              )}
            </button>
          ))}

          {dmPeers.map((peer) => (
            <div
              key={peer}
              onClick={() => handleOpenDm(peer)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && handleOpenDm(peer)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs text-sky-200"
            >
              <Lock className="h-3 w-3" />
              <span>{peer}</span>
              {(unreadDms[peer] || 0) > 0 && (
                <span className="rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                  {unreadDms[peer]}
                </span>
              )}
              <button type="button" onClick={(e) => handleCloseDm(peer, e)}>
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() => {
              const target = prompt("Kenen kanssa avataan DM?");
              if (target?.trim()) handleOpenDm(target.trim());
            }}
            className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="border-b border-white/10 bg-[#0c1118] px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {activeDm ? (
                <Lock className="h-4 w-4 text-sky-300" />
              ) : (
                <Hash className="h-4 w-4 text-teal-300" />
              )}
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {activeDm ? activeDm : currentRoom}
                </h2>
                <p className="text-xs text-slate-400">
                  {activeDm ? "Yksityinen keskustelu" : "Yhteisön pelikanava"}
                </p>
              </div>
            </div>

            {activeDm ? (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Users className="h-3.5 w-3.5" />
                <span>2</span>
                <Volume2 className="h-3.5 w-3.5" />
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-1.5 text-xs">
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Users className="h-3.5 w-3.5" />
                  Mukana ({users.length}):
                </span>
                {visibleUsers.map((u) => {
                  const nickName = typeof u === "string" ? u : u.nick;
                  const role = typeof u === "string" ? "normal" : u.role;
                  const isBot = nickName === "MatsiBot";
                  const isSelf = nickName?.toLowerCase() === currentNick.toLowerCase();
                  return (
                    <button
                      key={nickName}
                      type="button"
                      disabled={isBot || isSelf}
                      onClick={() => handleOpenDm(nickName)}
                      className={`rounded-md px-2 py-0.5 ${
                        isSelf
                          ? "bg-teal-500/15 text-teal-200 ring-1 ring-teal-400/30"
                          : isBot
                            ? "bg-white/[0.03] text-slate-400"
                            : "bg-white/[0.05] text-slate-200 hover:bg-white/[0.12]"
                      }`}
                    >
                      {role === "op" ? `@${nickName}` : nickName}
                      {isSelf ? " (sinä)" : ""}
                    </button>
                  );
                })}
                {users.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setShowAllUsers((v) => !v)}
                    className="rounded-md bg-white/[0.04] px-2 py-0.5 text-slate-300"
                  >
                    {showAllUsers ? "Piilota" : `+${users.length - 8}`}
                  </button>
                )}
              </div>
            )}
          </div>

          {!activeDm && (
            <div className="mt-2.5">
              {editingTopic ? (
                <form onSubmit={saveTopic} className="flex gap-2">
                  <input
                    type="text"
                    value={topicDraft}
                    onChange={(e) => setTopicDraft(e.target.value)}
                    className="flex-1 rounded-lg border border-white/15 bg-[#080c10] px-3 py-1.5 text-xs text-white"
                    maxLength={140}
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-medium text-slate-950"
                  >
                    Tallenna
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setTopicDraft(currentTopic);
                    setEditingTopic(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 text-left text-xs"
                >
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                    Aihe
                  </span>
                  <span className="text-slate-200">{currentTopic}</span>
                </button>
              )}
            </div>
          )}
        </div>

        <main className="flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-1.5">
            {visibleMessages.map((m, index) => {
              const messageKey = `${m.id || `${m.type}-${m.ts || "no-time"}`}-${index}`;
              if (m.type === "system") {
                return (
                  <div
                    key={messageKey}
                    className="flex items-baseline gap-3 py-0.5 text-xs text-slate-400"
                  >
                    <span className="w-11 shrink-0 font-mono text-[11px] text-slate-500">
                      {formatTime(m.ts)}
                    </span>
                    <span className="text-teal-400">→</span>
                    <span>{m.text}</span>
                  </div>
                );
              }

              const sender = m.type === "dm" ? m.from : m.nick;
              const isSelf = sender?.toLowerCase() === currentNick.toLowerCase();
              return (
                <div
                  key={messageKey}
                  className="flex items-baseline gap-3 py-1 text-sm"
                >
                  <span className="w-11 shrink-0 font-mono text-[11px] text-slate-500">
                    {formatTime(m.ts)}
                  </span>
                  <button
                    type="button"
                    onClick={() => !isSelf && handleOpenDm(sender)}
                    className={`shrink-0 font-semibold ${
                      isSelf ? "text-teal-300" : "text-sky-300 hover:underline"
                    }`}
                  >
                    &lt;{sender}&gt;
                  </button>
                  <span className="break-words text-slate-100">{m.text}</span>
                </div>
              );
            })}
            <div ref={feedEndRef} />
          </div>
        </main>

        <footer className="border-t border-white/10 bg-[#0b1016] px-4 py-3">
          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#070b0f] px-3 py-2"
          >
            <span className="rounded-md bg-white/[0.06] px-2 py-1 font-mono text-xs text-slate-300">
              {activeDm ? `DM: ${activeDm}` : currentRoom}
            </span>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                activeDm ? `Viesti käyttäjälle ${activeDm}...` : `Viesti kanavalle ${currentRoom}...`
              }
              className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950"
            >
              Lähetä
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="mt-1.5 flex items-center justify-between px-1 font-mono text-[11px] text-slate-500">
            <span>/nick · /join · /msg · /topic · !add · !list · !join · !leave · !del · !who</span>
            <span>{currentNick}</span>
          </div>
        </footer>
      </div>

      {poolOpen && (
        <>
          <button
            type="button"
            aria-label="Sulje matsipoolin tausta"
            onClick={() => setPoolOpen(false)}
            className="fixed inset-0 z-30 bg-black/65 sm:hidden"
          />
          <MatchPoolPanel
            matches={matches}
            currentNick={currentNick}
            onCreateMatch={(p) => !demoMode && ws.addMatch(p)}
            onJoinMatch={(id) => !demoMode && ws.joinMatch(id)}
            onLeaveMatch={(id) => !demoMode && ws.leaveMatch(id)}
            onDeleteMatch={(id) => !demoMode && ws.deleteMatch(id)}
            onPostInvite={
              !demoMode && !activeDm && ws.status === "connected"
                ? handlePostInvite
                : undefined
            }
            onClose={() => setPoolOpen(false)}
          />
        </>
      )}

      {nickModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={saveNick}
            className="w-full max-w-sm space-y-3 rounded-2xl border border-white/15 bg-[#0d1218] p-5"
          >
            <h3 className="text-sm font-semibold text-white">Vaihda nimimerkki</h3>
            <input
              type="text"
              value={nickDraft}
              onChange={(e) => setNickDraft(e.target.value)}
              maxLength={20}
              disabled={demoMode}
              className="w-full rounded-lg border border-white/15 bg-[#080c10] px-3 py-2 text-sm text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNickModalOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-400"
              >
                Sulje
              </button>
              <button
                type="submit"
                disabled={demoMode}
                className="rounded-lg bg-teal-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950"
              >
                Tallenna
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
