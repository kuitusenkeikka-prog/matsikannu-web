import { useState } from "react";
import { Plus, Trash2, Users, X, ArrowUpRight, LogOut } from "lucide-react";

const GAME_STYLES = {
  CS2: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  LoL: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  Retro: "bg-violet-500/15 text-violet-300 border-violet-500/30",
};

export default function MatchPoolPanel({
  matches = [],
  currentNick = "",
  onJoinMatch,
  onLeaveMatch,
  onCreateMatch,
  onDeleteMatch,
  onClose,
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [game, setGame] = useState("CS2");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(5);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    onCreateMatch?.({
      game,
      title: cleanTitle,
      note: note.trim(),
      maxPlayers: Number(maxPlayers) || 5,
    });
    setTitle("");
    setNote("");
    setFormOpen(false);
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-white/10 bg-[#0d1218] text-slate-100">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">Avoimet matsit</span>
          <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-xs font-medium text-slate-200">
            {matches.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label="Sulje matsipooli"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        <button
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-teal-400/30 bg-teal-500/15 px-3 py-2 text-sm font-medium text-teal-200 hover:bg-teal-500/25"
        >
          <Plus className="h-4 w-4" />
          Uusi matsi
        </button>

        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3"
          >
            <div className="grid grid-cols-2 gap-2">
              <select
                value={game}
                onChange={(e) => setGame(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#090d12] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="CS2">CS2</option>
                <option value="LoL">LoL</option>
                <option value="Retro">Retro</option>
              </select>
              <input
                type="number"
                min={2}
                max={10}
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#090d12] px-2.5 py-1.5 text-xs text-white"
                placeholder="Max"
              />
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Matsin otsikko (esim. Premier 5-stack)"
              className="w-full rounded-lg border border-white/10 bg-[#090d12] px-2.5 py-1.5 text-xs text-white"
              maxLength={60}
            />
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Lisätieto (valinnainen)"
              className="w-full rounded-lg border border-white/10 bg-[#090d12] px-2.5 py-1.5 text-xs text-white"
              maxLength={100}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:text-white"
              >
                Peruuta
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-500 px-3 py-1 text-xs font-medium text-slate-950 hover:bg-teal-400"
              >
                Luo
              </button>
            </div>
          </form>
        )}

        {matches.map((match) => {
          const members = Array.isArray(match.members) ? match.members : [];
          const isOwner =
            currentNick &&
            match.owner?.toLowerCase() === currentNick.toLowerCase();
          const isMember =
            currentNick &&
            members.some((n) => n.toLowerCase() === currentNick.toLowerCase());
          const isFull = match.players >= match.maxPlayers;

          return (
            <div
              key={match.id}
              className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                    GAME_STYLES[match.game] || GAME_STYLES.CS2
                  }`}
                >
                  {match.game}
                </span>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span>{match.owner}</span>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => onDeleteMatch?.(match.id)}
                      className="rounded p-0.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                      title="Poista matsi"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-white">{match.title}</h3>
                {match.note && (
                  <p className="mt-0.5 text-xs text-slate-400">{match.note}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  <span>
                    {match.players}/{match.maxPlayers}
                  </span>
                  <div className="flex gap-1">
                    {Array.from({ length: match.maxPlayers }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 w-1.5 rounded-full ${
                          i < match.players ? "bg-emerald-400" : "bg-white/15"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {isMember && !isOwner ? (
                  <button
                    type="button"
                    onClick={() => onLeaveMatch?.(match.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/10"
                  >
                    <LogOut className="h-3 w-3" />
                    Poistu
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isFull || isMember}
                    onClick={() => onJoinMatch?.(match.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isMember ? "Mukana" : isFull ? "Täynnä" : "Liity"}
                    {!isFull && !isMember && <ArrowUpRight className="h-3 w-3" />}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}