import { useEffect, useMemo, useRef, useState } from "react";
import {
  Gamepad2,
  Hash,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Settings,
  ShieldCheck,
  Trophy,
  Users,
  Volume2,
  X,
} from "lucide-react";
import useChannel from "./hooks/usechannel.js";
import MatchPoolPanel from "./components/MatchPoolPanel";

const CHANNELS = ["#matsi", "#cs2", "#lol", "#retro"];

const DEMO_MATCHES = [
  {
    id: "d1",
    game: "CS2",
    title: "Premier, rentoa peliä",
    note: "~10–15k rating · mikki plussaa",
    players: 3,
    maxPlayers: 5,
    owner: "jere",
    members: ["jere", "mika", "teemu"],
  },
  {
    id: "d2",
    game: "LoL",
    title: "ARAM & chill",
    note: "Ei tryhardia, kaikki tervetulleita",
    players: 2,
    maxPlayers: 5,
    owner: "vilma",
    members: ["vilma", "sneaky"],
  },
  {
    id: "d3",
    game: "CS2",
    title: "FACEIT-grindiä",
    note: "Level 7+ · tavoitteena voitto",
    players: 4,
    maxPlayers: 5,
    owner: "zeus",
    members: ["zeus", "a", "b", "c"],
  },
  {
    id: "d4",
    game: "Retro",
    title: "Age of Empires II",
    note: "2v2 · nostalgiaa ja hyvää seuraa",
    players: 1,
    maxPlayers: 4,
    owner: "sam",
    members: ["sam"],
  },
];

function formatTime(ts) {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString("fi-FI", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function App() {
  const ws = useChannel("#matsi");

  const [demoMode, setDemoMode] = useState(false);
  const [poolOpen, setPoolOpen] = useState(true);
  const [input, setInput] = useState("");
  const [editingTopic, setEditingTopic] = useState(false);
  const [topicDraft, setTopicDraft] = useState("");
  const [nickModalOpen, setNickModalOpen] = useState(false);
  const [nickDraft, setNickDraft] = useState("");

  const [demoNick] = useState("sam");
  const [demoRoom, setDemoRoom] = useState("#matsi");
  const [demoActiveDm, setDemoActiveDm] = useState("jere");
  const [demoMatches, setDemoMatches] = useState(DEMO_MATCHES);
  const [demoDms, setDemoDms] = useState({
    jere: [
      {
        id: "dm-init-1",
        from: "jere",
        to: "sam",
        text: "Moikka, ehditkö yhden Premierin?",
        ts: Date.now() - 120_000,
      },
    ],
  });
  const [demoMessages, setDemoMessages] = useState([
    {
      id: "sys-1",
      type: "system",
      room: "#matsi",
      nick: "MatsiBot",
      text: "Esittelytila käytössä — viestit ja matsit näkyvät vain tässä selaimessa.",
      ts: Date.now() - 60_000,
    },
  ]);

  const feedEndRef = useRef(null);

  const currentNick = demoMode ? demoNick : ws.nick || "vieras";
  const currentRoom = demoMode ? demoRoom : ws.room;
  const activeDm = demoMode ? demoActiveDm : ws.activeDm;
  const matches = demoMode ? demoMatches : ws.matches;
  const dms = demoMode ? demoDms : ws.dms;
  const unreadDms = demoMode ? {} : ws.unreadDms;
  const users = demoMode
    ? [
        { nick: "MatsiBot", role: "op" },
        { nick: "sam", role: "normal" },
        { nick: "jere", role: "normal" },
      ]
    : ws.users;

  const dmPeers = useMemo(() => {
    const keys = new Set(Object.keys(dms || {}));
    if (activeDm) keys.add(activeDm);
    return [...keys];
  }, [dms, activeDm]);

  const activeMessages = useMemo(() => {
    if (activeDm) return dms[activeDm] || [];
    if (demoMode) return demoMessages.filter((m) => m.room === currentRoom);
    return ws.messages;
  }, [activeDm, dms, demoMode, demoMessages, currentRoom, ws.messages]);

  const currentTopic = activeDm
    ? "Yksityinen keskustelu"
    : demoMode
      ? "Yleinen peliseura"
      : ws.topic || "Ei aihetta asetettu.";

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, activeDm, currentRoom]);

  const handleSelectChannel = (ch) => {
    if (demoMode) {
      setDemoActiveDm(null);
      setDemoRoom(ch);
      return;
    }
    ws.joinRoom(ch);
  };

  const handleOpenDm = (peer) => {
    if (!peer) return;
    if (demoMode) {
      setDemoActiveDm(peer);
      setDemoDms((prev) => ({ ...prev, [peer]: prev[peer] || [] }));
      return;
    }
    ws.openDm(peer);
  };

  const handleCloseDm = (peer, e) => {
    e?.stopPropagation();
    if (demoMode) {
      if (demoActiveDm === peer) setDemoActiveDm(null);
      setDemoDms((prev) => {
        const next = { ...prev };
        delete next[peer];
        return next;
      });
      return;
    }
    if (ws.activeDm === peer) ws.setActiveDm(null);
  };

  const handleSend = (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;

    if (text.toLowerCase().startsWith("/nick ")) {
      const nextNick = text.slice(6).trim();
      if (nextNick && !demoMode) ws.setNickName(nextNick);
      setInput("");
      return;
    }

    if (text.toLowerCase().startsWith("/join ")) {
      const nextRoom = text.slice(6).trim();
      if (nextRoom) handleSelectChannel(nextRoom);
      setInput("");
      return;
    }

    if (text.toLowerCase().startsWith("/msg ")) {
      const parts = text.slice(5).trim().split(/\s+/);
      const target = parts[0];
      const body = parts.slice(1).join(" ").trim();
      if (target && body) {
        handleOpenDm(target);
        if (demoMode) {
          setDemoDms((prev) => ({
            ...prev,
            [target]: [
              ...(prev[target] || []),
              { id: crypto.randomUUID(), from: demoNick, to: target, text: body, ts: Date.now() },
            ],
          }));
        } else {
          ws.sendDm(target, body);
        }
      }
      setInput("");
      return;
    }

    if (text.toLowerCase().startsWith("/topic ") && !activeDm && !demoMode) {
      ws.updateTopic(text.slice(7).trim());
      setInput("");
      return;
    }

    if (activeDm) {
      if (demoMode) {
        setDemoDms((prev) => ({
          ...prev,
          [activeDm]: [
            ...(prev[activeDm] || []),
            { id: crypto.randomUUID(), from: demoNick, to: activeDm, text, ts: Date.now() },
          ],
        }));
      } else {
        ws.sendDm(activeDm, text);
      }
      setInput("");
      return;
    }

    if (demoMode) {
      setDemoMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), type: "chat", room: demoRoom, nick: demoNick, text, ts: Date.now() },
      ]);
    } else {
      ws.sendChat(text);
    }
    setInput("");
  };

  const handleCreateMatch = (payload) => {
    if (demoMode) {
      setDemoMatches((prev) => [
        {
          id: `d-${Date.now()}`,
          game: payload.game,
          title: payload.title,
          note: payload.note || "",
          players: 1,
          maxPlayers: payload.maxPlayers || 5,
          owner: demoNick,
          members: [demoNick],
        },
        ...prev,
      ]);
      return;
    }
    ws.addMatch(payload);
  };

  const handleJoinMatch = (id) => {
    if (demoMode) {
      setDemoMatches((prev) =>
        prev.map((m) => {
          if (m.id !== id || m.players >= m.maxPlayers) return m;
          if (m.members.includes(demoNick)) return m;
          const members = [...m.members, demoNick];
          return { ...m, members, players: members.length };
        })
      );
      return;
    }
    ws.joinMatch(id);
  };

  const handleLeaveMatch = (id) => {
    if (demoMode) {
      setDemoMatches((prev) =>
        prev.map((m) => {
          if (m.id !== id) return m;
          const members = m.members.filter((n) => n !== demoNick);
          return { ...m, members, players: Math.max(1, members.length) };
        })
      );
      return;
    }
    ws.leaveMatch(id);
  };

  const handleDeleteMatch = (id) => {
    if (demoMode) {
      setDemoMatches((prev) => prev.filter((m) => m.id !== id));
      return;
    }
    ws.deleteMatch(id);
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

  const statusLabel = demoMode
    ? "Esittelytila"
    : ws.status === "connected"
      ? "Yhdistetty"
      : ws.status === "connecting"
        ? "Yhdistetään..."
        : "Katkennut";

  const statusDotClass = demoMode
    ? "bg-amber-400"
    : ws.status === "connected"
      ? "bg-emerald-400"
      : "bg-rose-400";

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#080c10] text-slate-100">
      <nav className="flex w-14 shrink-0 flex-col items-center justify-between border-r border-white/10 bg-[#06090d] py-3">
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectChannel("#matsi")}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300 ring-1 ring-teal-400/30 hover:bg-teal-500/25"
            title="Matsikannu"
          >
            <Trophy className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeDm) handleSelectChannel(currentRoom || "#matsi");
            }}
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              !activeDm ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"
            }`}
            title="Kanavat"
          >
            <MessageSquare className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setPoolOpen((v) => !v)}
            className={`relative flex h-10 w-10 items-center justify-center rounded-xl ${
              poolOpen ? "bg-teal-500/15 text-teal-300" : "text-slate-400 hover:bg-white/5 hover:text-white"
            }`}
            title="Avoimet matsit"
          >
            <Gamepad2 className="h-5 w-5" />
            {matches.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 rounded-full bg-teal-400 px-1 text-[10px] font-bold text-slate-950">
                {matches.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setNickDraft(currentNick);
              setNickModalOpen(true);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-xs font-bold text-slate-200 hover:bg-white/10"
            title={`Nimimerkki: ${currentNick}`}
          >
            {currentNick.slice(0, 2).toUpperCase()}
          </button>
        </div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b1016] px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-base font-bold tracking-tight text-white">matsikannu</h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-xs text-slate-200">
                  <span className={`h-2 w-2 rounded-full ${statusDotClass}`} />
                  {statusLabel}
                </span>
              </div>
              <p className="text-xs text-slate-400">IRC, mutta paremmalla porukalla.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDemoMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                demoMode
                  ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                  : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]"
              }`}
              title="Vaihda palvelinyhteyden ja paikallisen esittelytilan välillä"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Esittelytila
            </button>

            <button
              type="button"
              onClick={() => setPoolOpen((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                poolOpen
                  ? "border-teal-400/40 bg-teal-500/15 text-teal-200"
                  : "border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/[0.08]"
              }`}
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              Avoimet matsit
            </button>

            <button
              type="button"
              onClick={() => {
                setNickDraft(currentNick);
                setNickModalOpen(true);
              }}
              className="rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-slate-300 hover:bg-white/[0.08] hover:text-white"
              title="Asetukset / Nimimerkki"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#090d12] px-4 py-2">
          {CHANNELS.map((ch) => {
            const active = !activeDm && currentRoom === ch;
            return (
              <button
                key={ch}
                type="button"
                onClick={() => handleSelectChannel(ch)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-teal-500/15 text-teal-200 ring-1 ring-teal-400/40"
                    : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-200"
                }`}
              >
                <Hash className="h-3.5 w-3.5 opacity-70" />
                {ch.replace(/^#/, "")}
              </button>
            );
          })}

          {dmPeers.length > 0 && <div className="mx-1 h-4 w-px bg-white/10" />}

          {dmPeers.map((peer) => {
            const active = activeDm === peer;
            const badge = unreadDms[peer] || 0;
            return (
              <div
                key={peer}
                onClick={() => handleOpenDm(peer)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && handleOpenDm(peer)}
                className={`group inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-sky-500/15 text-sky-200 ring-1 ring-sky-400/40"
                    : "border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]"
                }`}
              >
                <Lock className="h-3 w-3 opacity-75" />
                <span>{peer}</span>
                {badge > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => handleCloseDm(peer, e)}
                  className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label={`Sulje DM ${peer}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => {
              const target = prompt("Kenen kanssa avataan DM?");
              if (target?.trim()) handleOpenDm(target.trim());
            }}
            className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
            title="Avaa DM"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="border-b border-white/10 bg-[#0c1118] px-5 py-3">
          <div className="flex items-center justify-between gap-3">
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
              <div className="flex flex-wrap items-center justify-end gap-1.5 text-xs text-slate-400">
                <span className="mr-0.5 inline-flex items-center gap-1 text-slate-400">
                  <Users className="h-3.5 w-3.5" />
                  <span>Mukana ({users.length}):</span>
                </span>
                {users.map((u) => {
                  const nickName = typeof u === "string" ? u : u.nick;
                  const role = typeof u === "string" ? "normal" : u.role;
                  const isBot = nickName === "MatsiBot";
                  const isSelf = nickName?.toLowerCase() === currentNick.toLowerCase();
                  const label = role === "op" ? `@${nickName}` : nickName;

                  return (
                    <button
                      key={nickName}
                      type="button"
                      disabled={isBot || isSelf}
                      onClick={() => handleOpenDm(nickName)}
                      className={`rounded-md px-2 py-0.5 transition ${
                        isSelf
                          ? "bg-teal-500/15 text-teal-200 ring-1 ring-teal-400/30"
                          : isBot
                            ? "bg-white/[0.03] text-slate-400"
                            : "bg-white/[0.05] text-slate-200 hover:bg-white/[0.12]"
                      }`}
                      title={
                        isSelf
                          ? "Sinä"
                          : isBot
                            ? "Botti"
                            : `Avaa DM käyttäjälle ${nickName}`
                      }
                    >
                      {label}
                      {isSelf ? " (sinä)" : ""}
                    </button>
                  );
                })}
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
                  className="flex w-full items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 text-left text-xs hover:border-white/20"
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
          {activeDm && activeMessages.length <= 1 && (
            <div className="mb-6 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
                <MessageSquare className="h-5 w-5" />
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Vain teidän kahden kesken
              </p>
              <h3 className="mt-1 text-xl font-bold text-white">Moikka, {activeDm}.</h3>
              <p className="mt-1 text-xs text-slate-400">
                Tästä alkaa yksityinen keskustelunne.
                {demoMode ? " Esittelytilan viestit tallentuvat vain tähän selaimeen." : ""}
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            {activeMessages.map((m) => {
              if (m.type === "system") {
                return (
                  <div key={m.id} className="flex items-baseline gap-3 py-0.5 text-xs text-slate-400">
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
                <div key={m.id} className="flex items-baseline gap-3 py-1 text-sm">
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
            className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#070b0f] px-3 py-2 focus-within:border-teal-400/50"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-teal-400"
            >
              Lähetä
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="mt-1.5 flex items-center justify-between px-1 font-mono text-[11px] text-slate-500">
            <span>
              /nick · /join · /msg · /topic · !add · !list · !join · !leave · !del · !who
            </span>
            <span>{currentNick}</span>
          </div>
        </footer>
      </div>

      {poolOpen && (
        <MatchPoolPanel
          matches={matches}
          currentNick={currentNick}
          onCreateMatch={handleCreateMatch}
          onJoinMatch={handleJoinMatch}
          onLeaveMatch={handleLeaveMatch}
          onDeleteMatch={handleDeleteMatch}
          onClose={() => setPoolOpen(false)}
        />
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
              className="w-full rounded-lg border border-white/15 bg-[#080c10] px-3 py-2 text-sm text-white disabled:opacity-50"
            />
            {demoMode && (
              <p className="text-xs text-amber-300">
                Esittelytilassa nimimerkki on lukittu muotoon `sam`.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNickModalOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:text-white"
              >
                Sulje
              </button>
              <button
                type="submit"
                disabled={demoMode}
                className="rounded-lg bg-teal-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 disabled:opacity-50"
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
