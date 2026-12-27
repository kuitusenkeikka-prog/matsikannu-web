export const NICK_COLORS = [
  "var(--irc-nick-1)",
  "var(--irc-nick-2)",
  "var(--irc-nick-3)",
  "var(--irc-nick-4)",
  "var(--irc-nick-5)",
  "var(--irc-nick-6)",
  "var(--irc-nick-7)",
  "var(--irc-nick-8)",
  "var(--irc-nick-9)",
];

export function nickColor(nick) {
  const name = String(nick || "?");
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 100000;
  }
  return NICK_COLORS[hash % NICK_COLORS.length];
}

export function formatClock(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export const DEFAULT_ROOM = "matsi";

export const ROOMS = [
  { id: "matsi", topic: "Yleinen peliseura — yhteinen matsipooli näkyy kaikissa huoneissa" },
  { id: "cs2", topic: "Counter-Strike 2 — hae tiimi tai vastustaja" },
  { id: "lol", topic: "League of Legends — hae tiimi tai vastustaja" },
  { id: "retro", topic: "Retropelit — Doom, Quake, CS 1.6, C&C" },
];

export const ROOM_COMMANDS =
  "!add <peli> <kuvaus> · !join <id> · !list · !del <id> · /join #huone · /nick <nimi> · /who";

export function roomById(id) {
  return ROOMS.find((room) => room.id === id) || ROOMS[0];
}