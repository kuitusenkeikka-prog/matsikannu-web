import { Users, X } from "lucide-react";
import ThemeToggle from "@/components/irc/ThemeToggle";
import { ROOMS, ROOM_COMMANDS, roomById } from "@/lib/irc";

function normalizeRoomId(room) {
  if (!room) return "matsi";
  return room.startsWith("#") ? room.slice(1).toLowerCase() : room.toLowerCase();
}

export default function TopicBar({
  room,
  topic,
  activeThread,
  threads = {},
  dmPeers = {},
  unread = {},
  userCount,
  onToggleUsers,
  onJoinRoom,
  onSelectThread,
  onCloseThread,
}) {
  const currentId = normalizeRoomId(room);
  const current = roomById(currentId);
  const currentThread = activeThread ?? `#${currentId}`;
  const dmKeys = Object.keys(threads).filter((key) => key.startsWith("dm:"));

  const activeTopic = currentThread.startsWith("dm:")
    ? `Yksityiskeskustelu: @${dmPeers[currentThread] || currentThread.slice(3)}`
    : topic || current.topic;

  return (
    <header className="flex h-8 shrink-0 items-center gap-2 border-b border-irc-border bg-irc-panel px-2 sm:px-3">
      <nav
        className="irc-scroll flex shrink-0 items-center gap-1.5 overflow-x-auto"
        aria-label="Huoneet ja yksityisviestit"
      >
        {ROOMS.map((item) => {
          const threadKey = `#${item.id}`;
          const active =
            currentThread === threadKey ||
            (!currentThread.startsWith("dm:") && item.id === current.id);
          const count = unread[threadKey] ?? 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onJoinRoom(item.id)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-1 px-0.5 text-[12px] transition-colors ${
                active ? "font-bold text-irc-green" : "text-irc-dim hover:text-irc-text"
              }`}
            >
              <span>#{item.id}</span>
              {count > 0 && (
                <span className="rounded bg-irc-green/20 px-1 text-[10px] font-semibold text-irc-green">
                  {count}
                </span>
              )}
            </button>
          );
        })}

        {dmKeys.map((key) => {
          const peer = dmPeers[key] || key.slice(3);
          const active = currentThread === key;
          const count = unread[key] ?? 0;

          return (
            <span
              key={key}
              className={`inline-flex items-center gap-0.5 rounded px-1 text-[11.5px] ${
                active
                  ? "bg-irc-green/15 font-bold text-irc-green"
                  : "text-irc-dim hover:bg-white/5 hover:text-irc-text"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectThread?.(key)}
                aria-current={active ? "page" : undefined}
                className="inline-flex items-center gap-1"
              >
                <span>@{peer}</span>
                {count > 0 && (
                  <span className="rounded bg-irc-green/20 px-1 text-[10px] font-semibold text-irc-green">
                    {count}
                  </span>
                )}
              </button>
              {onCloseThread && (
                <button
                  type="button"
                  onClick={() => onCloseThread(key)}
                  aria-label={`Sulje keskustelu käyttäjän ${peer} kanssa`}
                  className="ml-0.5 opacity-70 hover:opacity-100"
                >
                  <X size={11} />
                </button>
              )}
            </span>
          );
        })}
      </nav>

      <span className="h-3 w-px shrink-0 bg-irc-border" />

      <p className="irc-scroll min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-[11.5px]">
        <span className="text-irc-green">{activeTopic}</span>
        <span className="text-irc-faint"> · {ROOM_COMMANDS}</span>
      </p>

      <button
        type="button"
        onClick={onToggleUsers}
        className="flex shrink-0 items-center gap-1.5 text-[11.5px] text-irc-dim transition-colors hover:text-irc-green md:hidden"
        aria-label="Näytä käyttäjät"
      >
        <Users size={13} strokeWidth={2} />
        {userCount}
      </button>

      <span className="hidden shrink-0 text-[11.5px] text-irc-dim md:block">{userCount} paikalla</span>
      <ThemeToggle />
    </header>
  );
}