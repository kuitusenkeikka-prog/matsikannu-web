import { useState } from "react";
import { Check, Copy, ExternalLink, Plus, Send, Trash2, Users, X } from "lucide-react";

function extractMembers(match) {
  const raw = Array.isArray(match?.members)
    ? match.members
    : Array.isArray(match?.players)
      ? match.players
      : Array.isArray(match?.participants)
        ? match.participants
        : [];
  return raw
    .map((item) => (typeof item === "string" ? item : item?.nick || item?.name || ""))
    .filter(Boolean);
}

function normalizeDiscordUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port
    ) {
      return "";
    }
    const host = url.hostname.toLowerCase();
    const isShortInvite =
      host === "discord.gg" && /^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
    const isDiscordInvite =
      (host === "discord.com" || host === "www.discord.com") &&
      /^\/invite\/[A-Za-z0-9_-]+\/?$/i.test(url.pathname);
    const isValidInvite = isShortInvite || isDiscordInvite;
    return isValidInvite ? url.toString() : "";
  } catch {
    return "";
  }
}

function hasControlCharacters(value) {
  return [...value].some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127;
  });
}

function getGameTone(game) {
  const key = String(game || "").trim().toLowerCase();
  if (key === "cs2") {
    return {
      edge: "border-l-amber-300/70",
      badge: "border-amber-300/25 bg-amber-300/[0.08] text-amber-100",
    };
  }
  if (key === "lol") {
    return {
      edge: "border-l-sky-300/70",
      badge: "border-sky-300/25 bg-sky-300/[0.08] text-sky-100",
    };
  }
  if (key === "retro") {
    return {
      edge: "border-l-violet-300/70",
      badge: "border-violet-300/25 bg-violet-300/[0.08] text-violet-100",
    };
  }
  if (key === "valorant") {
    return {
      edge: "border-l-rose-300/70",
      badge: "border-rose-300/25 bg-rose-300/[0.08] text-rose-100",
    };
  }
  if (key === "rocket league") {
    return {
      edge: "border-l-cyan-300/70",
      badge: "border-cyan-300/25 bg-cyan-300/[0.08] text-cyan-100",
    };
  }
  if (key === "apex") {
    return {
      edge: "border-l-orange-300/70",
      badge: "border-orange-300/25 bg-orange-300/[0.08] text-orange-100",
    };
  }
  return {
    edge: "border-l-teal-300/50",
    badge: "border-teal-300/20 bg-teal-300/[0.06] text-teal-100",
  };
}

export default function MatchPoolPanel({
  matches = [],
  currentNick = "vieras",
  onCreateMatch,
  onJoinMatch,
  onLeaveMatch,
  onDeleteMatch,
  onPostInvite,
  onClose,
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [game, setGame] = useState("CS2");
  const [customGame, setCustomGame] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [discordUrl, setDiscordUrl] = useState("");
  const [voicePreset, setVoicePreset] = useState("");
  const [customVoiceLabel, setCustomVoiceLabel] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(5);
  const [formError, setFormError] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const cleanDiscord = normalizeDiscordUrl(discordUrl);
    if (discordUrl.trim() && !cleanDiscord) {
      setFormError("Syötä kelvollinen discord.gg/... tai discord.com/invite/... -linkki.");
      return;
    }

    const customGameName = customGame.trim();
    if (game === "Muu" && customGameName.length > 16) {
      setFormError("Pelin nimi voi sisältää enintään 16 merkkiä.");
      return;
    }
    const cleanGame =
      game === "Muu" ? customGameName.slice(0, 16) || "CS2" : game;

    const cleanVoiceLabel = (voicePreset === "Muu" ? customVoiceLabel : voicePreset).trim();
    if (
      cleanVoiceLabel.length > 40 ||
      hasControlCharacters(cleanVoiceLabel)
    ) {
      setFormError("Puhekanavan nimi on virheellinen tai liian pitkä (enintään 40 merkkiä).");
      return;
    }

    setFormError("");
    onCreateMatch?.({
      game: cleanGame,
      title: title.trim(),
      note: note.trim(),
      discordUrl: cleanDiscord || undefined,
      voiceLabel: cleanVoiceLabel || undefined,
      maxPlayers: Number(maxPlayers) || 5,
    });

    setGame("CS2");
    setCustomGame("");
    setTitle("");
    setNote("");
    setDiscordUrl("");
    setVoicePreset("");
    setCustomVoiceLabel("");
    setMaxPlayers(5);
    setFormOpen(false);
  };

  const handleCopy = async (matchId, url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(matchId);
      setTimeout(() => setCopiedId((prev) => (prev === matchId ? null : prev)), 1500);
    } catch {
      // Clipboard ei käytettävissä
    }
  };

  const selectedMatch = matches.find((match) => match.id === selectedMatchId);
  const selectedMembers = selectedMatch ? extractMembers(selectedMatch) : [];
  const selectedDiscordUrl = selectedMatch
    ? normalizeDiscordUrl(selectedMatch.discordUrl)
    : "";
  const selectedPlayerCount = selectedMatch
    ? typeof selectedMatch.players === "number"
      ? selectedMatch.players
      : selectedMembers.length || 1
    : 0;

  return (
    <aside className="fixed inset-0 z-40 flex h-dvh min-h-0 w-full flex-col border-l border-white/10 bg-[#0b1016] text-slate-100 sm:relative sm:inset-auto sm:z-auto sm:h-auto sm:w-80 sm:shrink-0">
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-teal-300" />
          <h2 className="text-sm font-semibold text-white">Avoimet matsit</h2>
          <span className="rounded-full bg-teal-500/15 px-2 py-0.5 text-xs font-semibold text-teal-200">
            {matches.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label="Sulje matsipooli"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="shrink-0 border-b border-white/10 p-3">
        {!formOpen ? (
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-500/15 px-3 py-2 text-xs font-semibold text-teal-200 ring-1 ring-teal-400/30 hover:bg-teal-500/25"
          >
            <Plus className="h-4 w-4" />
            Uusi matsi
          </button>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="max-h-[min(58dvh,34rem)] space-y-2 overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-[#080c10] p-3"
          >
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Peli"
                value={game}
                onChange={(e) => {
                  setGame(e.target.value);
                  if (formError) setFormError("");
                }}
                className="w-24 rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
              >
                {["CS2", "LoL", "Retro", "Valorant", "Rocket League", "Apex", "Muu"].map(
                  (option) => (
                    <option value={option} key={option}>
                      {option}
                    </option>
                  ),
                )}
              </select>
              {game === "Muu" && (
                <input
                  type="text"
                  aria-label="Oma peli"
                  value={customGame}
                  onChange={(e) => {
                    setCustomGame(e.target.value);
                    if (formError) setFormError("");
                  }}
                  placeholder="Pelin nimi"
                  className="w-24 rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
                  maxLength={16}
                />
              )}
              <select
                aria-label="Pelaajamäärä"
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
                className="w-20 rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
              >
                {[2, 3, 4, 5, 6, 8, 10, 16].map((count) => (
                  <option value={count} key={count}>
                    {count}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Matsin otsikko"
              className="w-full rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
              maxLength={60}
            />

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Lisätiedot (valinnainen)"
              className="w-full rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
              maxLength={100}
            />

            <input
              type="url"
              value={discordUrl}
              onChange={(e) => {
                setDiscordUrl(e.target.value);
                if (formError) setFormError("");
              }}
              placeholder="Discord-kutsu (https://discord.gg/...)"
              className="w-full rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
              maxLength={160}
            />

            <select
              aria-label="Puhekanava / aula"
              value={voicePreset}
              onChange={(e) => {
                setVoicePreset(e.target.value);
                if (formError) setFormError("");
              }}
              className="w-full rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
            >
              {["", "Lobby 1", "Lobby 2", "Puhe 1", "Puhe 2", "Muu"].map((option) => (
                <option value={option} key={option || "none"}>
                  {option || "Ei puhekanavaa"}
                </option>
              ))}
            </select>
            {voicePreset === "Muu" && (
              <input
                type="text"
                aria-label="Oma puhekanava / aula"
                value={customVoiceLabel}
                onChange={(e) => {
                  setCustomVoiceLabel(e.target.value);
                  if (formError) setFormError("");
                }}
                placeholder="Puhekanavan nimi"
                className="w-full rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
                maxLength={40}
              />
            )}

            {formError && <p className="text-[11px] text-rose-300">{formError}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setFormError("");
                  setFormOpen(false);
                }}
                className="rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:text-white"
              >
                Peruuta
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-teal-400"
              >
                Luo
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain p-3">
        {matches.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">Ei avoimia matseja.</p>
        ) : (
          matches.map((match) => {
            const members = extractMembers(match);
            const playerCount =
              typeof match.players === "number" ? match.players : members.length || 1;
            const max = match.maxPlayers || 5;
            const isOwner =
              match.owner && match.owner.toLowerCase() === currentNick.toLowerCase();
            const isMember = members.some(
              (m) => m.toLowerCase() === currentNick.toLowerCase()
            );
            const isFull = playerCount >= max;
            const safeDiscordUrl = normalizeDiscordUrl(match.discordUrl);
            const gameTone = getGameTone(match.game);

            return (
              <div
                key={match.id}
                role="group"
                tabIndex={0}
                aria-label={`Avaa aulan tiedot: ${match.title}`}
                onClick={(event) => {
                  if (event.target.closest("button, a")) return;
                  setSelectedMatchId(match.id);
                }}
                onKeyDown={(event) => {
                  if (
                    event.target === event.currentTarget &&
                    (event.key === "Enter" || event.key === " ")
                  ) {
                    event.preventDefault();
                    setSelectedMatchId(match.id);
                  }
                }}
                data-game={String(match.game || "Peli").toLowerCase()}
                className={`cursor-pointer rounded-xl border border-l-2 border-white/10 bg-[#080c10] p-3 ${gameTone.edge} hover:border-r-teal-400/40 hover:border-t-teal-400/30 hover:border-b-teal-400/30 focus:outline-none focus:ring-1 focus:ring-teal-400/40`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${gameTone.badge}`}
                  >
                    {match.game || "Peli"}
                  </span>
                  <span
                    className={`text-xs ${
                      String(match.owner || "").toLowerCase().startsWith("vieras_")
                        ? "text-slate-500"
                        : "text-slate-400"
                    }`}
                  >
                    {match.owner}
                  </span>
                </div>

                <h3 className="mt-2 text-sm font-semibold text-white">{match.title}</h3>
                {match.note && <p className="mt-0.5 text-xs text-slate-400">{match.note}</p>}

                {(safeDiscordUrl || match.voiceLabel) && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {safeDiscordUrl && (
                      <>
                        <a
                          href={safeDiscordUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex items-center gap-1 rounded-md border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/25"
                        >
                          Discord
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void handleCopy(match.id, safeDiscordUrl);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[11px] text-slate-300 hover:bg-white/[0.1]"
                          title="Kopioi Discord-linkki"
                        >
                          {copiedId === match.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-300" />
                              Kopioitu
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Kopioi
                            </>
                          )}
                        </button>
                      </>
                    )}
                    {match.voiceLabel && (
                      <span className="rounded bg-white/[0.05] px-2 py-0.5 text-[11px] text-slate-300">
                        {match.voiceLabel}
                      </span>
                    )}
                  </div>
                )}

                {members.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {members.map((member) => {
                      const isSelf = member.toLowerCase() === currentNick.toLowerCase();
                      return (
                        <span
                          key={member}
                          className={`rounded px-1.5 py-0.5 text-[11px] ${
                            isSelf
                              ? "bg-teal-500/20 font-semibold text-teal-200 ring-1 ring-teal-400/30"
                              : "bg-white/[0.06] text-slate-300"
                          }`}
                        >
                          {member}
                          {isSelf ? " (sinä)" : ""}
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between gap-2">
                  <span
                    aria-label={`${playerCount} / ${max} pelaajaa${isFull ? ", täynnä" : ""}`}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs ${
                      isFull
                        ? "border-amber-300/20 bg-amber-300/[0.05] text-amber-100"
                        : "border-white/[0.07] bg-white/[0.025] text-slate-300"
                    }`}
                  >
                    <Users className="h-3 w-3 text-slate-500" />
                    {playerCount}/{max}
                    {isFull && (
                      <span className="font-sans text-[9px] font-semibold uppercase tracking-wide">
                        täynnä
                      </span>
                    )}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {isMember ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onLeaveMatch?.(match.id);
                        }}
                        className="rounded-lg border border-rose-300/20 bg-rose-300/[0.04] px-2.5 py-1 text-xs font-medium text-rose-100 hover:border-rose-300/35 hover:bg-rose-300/[0.08]"
                      >
                        Poistu
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isFull}
                        onClick={(event) => {
                          event.stopPropagation();
                          onJoinMatch?.(match.id);
                        }}
                        className="rounded-lg border border-teal-300/25 bg-teal-300/[0.08] px-2.5 py-1 text-xs font-semibold text-teal-100 hover:bg-teal-300/[0.14] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Liity
                      </button>
                    )}

                    {isOwner && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onDeleteMatch?.(match.id);
                        }}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                        title="Poista matsi"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {selectedMatch && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
          onClick={() => setSelectedMatchId(null)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setSelectedMatchId(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="lobby-details-title"
            className="max-h-[min(92dvh,48rem)] w-full max-w-md space-y-4 overflow-y-auto overscroll-contain rounded-t-2xl border border-white/10 bg-[#0b1016] p-4 text-slate-100 shadow-2xl sm:rounded-2xl sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">
                  {selectedMatch.game || "Peli"}
                </p>
                <h2 id="lobby-details-title" className="mt-1 text-lg font-semibold text-white">
                  {selectedMatch.title}
                </h2>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setSelectedMatchId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                aria-label="Sulje aulan tiedot"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedMatch.note && (
              <p className="text-sm text-slate-300">{selectedMatch.note}</p>
            )}

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Järjestäjä</dt>
                <dd className="mt-0.5 text-slate-200">{selectedMatch.owner}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Pelaajia</dt>
                <dd className="mt-0.5 text-slate-200">
                  {selectedPlayerCount}/{selectedMatch.maxPlayers || 5}
                </dd>
              </div>
            </dl>

            {selectedMembers.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-xs font-medium text-slate-400">Mukana</h3>
                <div className="flex flex-wrap gap-1.5">
                  {selectedMembers.map((member) => {
                    const isSelf = member.toLowerCase() === currentNick.toLowerCase();
                    return (
                      <span
                        key={member}
                        className={`rounded px-2 py-1 text-xs ${
                          isSelf
                            ? "bg-teal-500/20 font-semibold text-teal-200 ring-1 ring-teal-400/30"
                            : "bg-white/[0.06] text-slate-300"
                        }`}
                      >
                        {member}
                        {isSelf ? " (sinä)" : ""}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {selectedDiscordUrl ? (
                <>
                  <a
                    href={selectedDiscordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
                  >
                    Discord
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopy(selectedMatch.id, selectedDiscordUrl)}
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-xs text-slate-300 hover:bg-white/[0.1]"
                    title="Kopioi Discord-linkki"
                  >
                    {copiedId === selectedMatch.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-300" />
                        Kopioitu
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Kopioi
                      </>
                    )}
                  </button>
                </>
              ) : (
                <span className="text-xs text-slate-500">Ei Discord-kutsua</span>
              )}
              {selectedMatch.voiceLabel && (
                <span className="rounded bg-white/[0.05] px-2 py-1 text-xs text-slate-300">
                  {selectedMatch.voiceLabel}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={!onPostInvite}
              onClick={() => {
                onPostInvite?.({
                  ...selectedMatch,
                  discordUrl: selectedDiscordUrl,
                });
                setSelectedMatchId(null);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Postaa kutsu kanavalle
            </button>
          </section>
        </div>
      )}
    </aside>
  );
}
