import { useState } from "react";
import { Check, Copy, ExternalLink, Plus, Trash2, Users, X } from "lucide-react";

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
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "https:") return "";
    const host = url.hostname.toLowerCase();
    const isDiscordInvite =
      host === "discord.gg" ||
      ((host === "discord.com" || host === "www.discord.com") &&
        url.pathname.toLowerCase().startsWith("/invite/"));
    return isDiscordInvite ? url.toString() : "";
  } catch {
    return "";
  }
}

export default function MatchPoolPanel({
  matches = [],
  currentNick = "vieras",
  onCreateMatch,
  onJoinMatch,
  onLeaveMatch,
  onDeleteMatch,
  onClose,
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [game, setGame] = useState("CS2");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [discordUrl, setDiscordUrl] = useState("");
  const [voiceLabel, setVoiceLabel] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(5);
  const [urlError, setUrlError] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const cleanDiscord = normalizeDiscordUrl(discordUrl);
    if (discordUrl.trim() && !cleanDiscord) {
      setUrlError("Syötä kelvollinen discord.gg/... tai discord.com/invite/... -linkki.");
      return;
    }

    setUrlError("");
    onCreateMatch?.({
      game: game.trim() || "CS2",
      title: title.trim(),
      note: note.trim(),
      discordUrl: cleanDiscord || undefined,
      voiceLabel: voiceLabel.trim() || undefined,
      maxPlayers: Number(maxPlayers) || 5,
    });

    setTitle("");
    setNote("");
    setDiscordUrl("");
    setVoiceLabel("");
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

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-white/10 bg-[#0b1016] text-slate-100">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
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

      <div className="border-b border-white/10 p-3">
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
            className="space-y-2 rounded-xl border border-white/10 bg-[#080c10] p-3"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={game}
                onChange={(e) => setGame(e.target.value)}
                placeholder="Peli (CS2, LoL...)"
                className="w-24 rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
                maxLength={16}
              />
              <input
                type="number"
                min={2}
                max={16}
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(e.target.value)}
                className="w-20 rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
              />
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
                if (urlError) setUrlError("");
              }}
              placeholder="Discord-kutsu (https://discord.gg/...)"
              className="w-full rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
              maxLength={160}
            />

            <input
              type="text"
              value={voiceLabel}
              onChange={(e) => setVoiceLabel(e.target.value)}
              placeholder="Puhekanava / aula (valinnainen, esim. Lobby 2)"
              className="w-full rounded-lg border border-white/15 bg-[#0b1016] px-2.5 py-1.5 text-xs text-white"
              maxLength={40}
            />

            {urlError && <p className="text-[11px] text-rose-300">{urlError}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setUrlError("");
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

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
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

            return (
              <div
                key={match.id}
                className="rounded-xl border border-white/10 bg-[#080c10] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded bg-teal-500/15 px-2 py-0.5 text-[11px] font-semibold text-teal-200">
                    {match.game || "Peli"}
                  </span>
                  <span className="text-xs text-slate-400">{match.owner}</span>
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
                          className="inline-flex items-center gap-1 rounded-md border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/25"
                        >
                          Discord
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy(match.id, safeDiscordUrl)}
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
                  <span className="font-mono text-xs text-slate-300">
                    {playerCount}/{max}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {isMember ? (
                      <button
                        type="button"
                        onClick={() => onLeaveMatch?.(match.id)}
                        className="rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-xs text-slate-200 hover:bg-white/[0.1]"
                      >
                        Poistu
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isFull}
                        onClick={() => onJoinMatch?.(match.id)}
                        className="rounded-lg bg-teal-500/20 px-2.5 py-1 text-xs font-semibold text-teal-200 hover:bg-teal-500/30 disabled:opacity-40"
                      >
                        Liity
                      </button>
                    )}

                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => onDeleteMatch?.(match.id)}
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
    </aside>
  );
}
