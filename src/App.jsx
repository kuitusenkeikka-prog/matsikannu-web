import { useEffect, useRef, useState } from "react";
import {
  Award,
  Bell,
  Gamepad2,
  Hash,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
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
const DM_SOUND_STORAGE_KEY = "matsikannu-dm-sound-v1";
const DEMO_DMS_STORAGE_KEY = "matsikannu-demo-dms-v1";
const TODAY_LABEL = new Date().toLocaleDateString("fi-FI", {
  day: "numeric",
  month: "long",
  year: "numeric",
});
const IRC_COMMANDS = [
  { command: "/nick", description: "Vaihda nimimerkkiä", example: "/nick nimimerkki" },
  { command: "/join", description: "Liity kanavalle", example: "/join #kanava" },
  { command: "/msg", description: "Avaa yksityisviesti", example: "/msg nimimerkki viesti" },
  { command: "/topic", description: "Vaihda kanavan aihetta", example: "/topic uusi aihe" },
];

function readBooleanPreference(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value === "true";
  } catch {
    return fallback;
  }
}

function readDemoDms() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(DEMO_DMS_STORAGE_KEY) || "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(
      Object.entries(saved).filter(
        ([peer, messages]) => typeof peer === "string" && Array.isArray(messages),
      ).map(([peer, messages]) => [
        peer,
        messages
          .filter(
            (message) =>
              message &&
              typeof message === "object" &&
              typeof message.text === "string" &&
              typeof message.from === "string" &&
              typeof message.to === "string",
          )
          .slice(-500),
      ]),
    );
  } catch {
    return {};
  }
}

function formatTime(ts) {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString("fi-FI", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function rankDraftFromUser(user) {
  return {
    faceitLevel: user?.faceitLevel == null ? "" : String(user.faceitLevel),
    faceitElo: user?.faceitElo == null ? "" : String(user.faceitElo),
    premierRating: user?.premierRating == null ? "" : String(user.premierRating),
  };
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

function getSystemMessageKind(text) {
  if (/\b(?:poistui|lähti)\b|yhteys\s+(?:katkesi|katkaistiin)|disconnected/i.test(text)) {
    return "leave";
  }
  if (/liittyi\s+(?:kanavalle|huoneeseen)/i.test(text)) return "join";
  return "info";
}

function isGuestNick(nick) {
  return typeof nick === "string" && nick.toLowerCase().startsWith("vieras_");
}

function getDmRole(nick) {
  if (nick === "MatsiBot") return "Botti";
  return isGuestNick(nick) ? "Vieras" : "Tili";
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
  const [demoActiveDm, setDemoActiveDm] = useState(null);
  const [demoDms, setDemoDms] = useState(readDemoDms);
  const [poolOpen, setPoolOpen] = useState(true);
  const [input, setInput] = useState("");
  const [commandIndex, setCommandIndex] = useState(0);
  const [commandAssistDismissed, setCommandAssistDismissed] = useState(false);
  const [editingTopic, setEditingTopic] = useState(false);
  const [topicDraft, setTopicDraft] = useState("");
  const [nickModalOpen, setNickModalOpen] = useState(false);
  const [nickDraft, setNickDraft] = useState("");
  const [dmPickerOpen, setDmPickerOpen] = useState(false);
  const [dmPickerQuery, setDmPickerQuery] = useState("");
  const [dmPickerError, setDmPickerError] = useState("");
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [railPanel, setRailPanel] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [dmSoundEnabled, setDmSoundEnabled] = useState(() =>
    readBooleanPreference(DM_SOUND_STORAGE_KEY, true),
  );
  const [newMessageCount, setNewMessageCount] = useState(0);
  const [accountUser, setAccountUser] = useState(null);
  const [accountStatus, setAccountStatus] = useState("checking");
  const [profileError, setProfileError] = useState("");
  const [rankDraft, setRankDraft] = useState(rankDraftFromUser(null));
  const [rankBusy, setRankBusy] = useState(false);
  const [rankError, setRankError] = useState("");
  const [rankNotice, setRankNotice] = useState("");
  const [faceitSyncEnabled, setFaceitSyncEnabled] = useState(false);
  const [faceitSyncNickname, setFaceitSyncNickname] = useState("");
  const [faceitSyncBusy, setFaceitSyncBusy] = useState(false);
  const [faceitSyncError, setFaceitSyncError] = useState("");
  const [faceitSyncNotice, setFaceitSyncNotice] = useState("");
  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardProfile, setLeaderboardProfile] = useState(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardBusyId, setLeaderboardBusyId] = useState(null);
  const [leaderboardError, setLeaderboardError] = useState("");
  const [repToast, setRepToast] = useState(null);
  const [wsAddressDraft, setWsAddressDraft] = useState(ws.serverUrl);
  const [wsAddressError, setWsAddressError] = useState("");

  const feedEndRef = useRef(null);
  const chatScrollRef = useRef(null);
  const isAtBottomRef = useRef(true);
  const previousThreadRef = useRef(null);
  const previousMessageCountRef = useRef(0);
  const processedDmIdsRef = useRef(new Set());
  const dmPickerInputRef = useRef(null);
  const dmPickerDialogRef = useRef(null);
  const dmPickerOpenerRef = useRef(null);
  const railRootRef = useRef(null);
  const lastSoundedNotificationRef = useRef(null);

  const currentNick = demoMode ? "sam" : ws.nick || "vieras";
  const currentRoom = demoMode ? "#matsi" : ws.room;
  const canEditWsAddress = demoMode || import.meta.env.DEV;
  const activeDm = demoMode ? demoActiveDm : ws.activeDm;
  const matches = demoMode ? [] : ws.matches;
  const dms = demoMode ? demoDms : ws.dms;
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
  const dmCandidateMap = new Map();
  for (const [nick, source] of [
    ...users.map((user) => [
      typeof user === "string" ? user : user?.nick,
      "Paikalla",
    ]),
    ...dmPeers.map((peer) => [peer, "Aiempi DM"]),
  ]) {
    if (
      typeof nick === "string" &&
      nick.trim() &&
      nick.toLowerCase() !== currentNick.toLowerCase()
    ) {
      const key = nick.toLowerCase();
      const existing = dmCandidateMap.get(key);
      if (existing) {
        existing.source = "Paikalla · aiempi DM";
      } else {
        dmCandidateMap.set(key, { nick, source });
      }
    }
  }
  const dmCandidates = [...dmCandidateMap.values()];
  const filteredDmCandidates = dmCandidates.filter((candidate) =>
    candidate.nick.toLowerCase().includes(dmPickerQuery.trim().toLowerCase()),
  );
  const activeMessages = activeDm ? dms[activeDm] || [] : ws.messages;
  const visibleMessages = activeDm
    ? activeMessages
    : dedupeConsecutiveRoomJoins(activeMessages);

  const currentTopic = activeDm
    ? "Yksityinen keskustelu"
    : ws.topic || "Ei aihetta asetettu.";
  const commandToken = input.trimStart();
  const commandSuggestions =
    !demoMode &&
    !commandAssistDismissed &&
    /^\/[a-z]*$/i.test(commandToken)
      ? IRC_COMMANDS.filter((item) =>
          item.command.startsWith(commandToken.toLowerCase()),
        )
      : [];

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
        setRankDraft(rankDraftFromUser(authenticatedUser));
        setFaceitSyncEnabled(Boolean(data.faceit_sync_enabled));
        setFaceitSyncNickname(authenticatedUser?.faceit_nickname || "");
      })
      .catch((error) => {
        if (!active) return;
        setAccountStatus("error");
        setFaceitSyncEnabled(false);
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
    if (soundEnabled && latest.kind === "mention") {
      playNotificationTone(latest.kind);
    }
  }, [notifications, soundEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DM_SOUND_STORAGE_KEY, String(dmSoundEnabled));
    } catch {
      // The sound preference remains available for this session if storage is blocked.
    }
  }, [dmSoundEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DEMO_DMS_STORAGE_KEY, JSON.stringify(demoDms));
    } catch {
      // The local demo remains usable when browser storage is unavailable.
    }
  }, [demoDms]);

  useEffect(() => {
    let hasIncomingDm = false;
    for (const thread of Object.values(dms)) {
      for (const message of thread) {
        const messageId =
          message.id ||
          `${message.from || ""}:${message.to || ""}:${message.ts || ""}:${message.text || ""}`;
        if (processedDmIdsRef.current.has(messageId)) continue;
        processedDmIdsRef.current.add(messageId);
        if (message.from?.toLowerCase() !== currentNick.toLowerCase()) {
          hasIncomingDm = true;
        }
      }
    }
    while (processedDmIdsRef.current.size > 500) {
      processedDmIdsRef.current.delete(processedDmIdsRef.current.values().next().value);
    }
    if (hasIncomingDm && dmSoundEnabled && !demoMode) {
      playNotificationTone("dm");
    }
  }, [dms, currentNick, dmSoundEnabled, demoMode]);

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
    if (!repToast) return undefined;
    const timeout = window.setTimeout(() => setRepToast(null), 3500);
    return () => window.clearTimeout(timeout);
  }, [repToast]);

  useEffect(() => {
    if (!dmPickerOpen) {
      dmPickerOpenerRef.current?.focus();
      return undefined;
    }
    dmPickerInputRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setDmPickerOpen(false);
        setDmPickerError("");
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = dmPickerDialogRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) {
        event.preventDefault();
        dmPickerDialogRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [dmPickerOpen]);

  useEffect(() => {
    if (railPanel !== "leaderboard") return undefined;
    let active = true;
    fetch(`${AUTH_API_BASE_URL}/api/leaderboard?limit=25`, {
      credentials: "include",
    })
      .then(async (response) => {
        let data = {};
        try {
          data = await response.json();
        } catch {
          data = {};
        }
        if (!response.ok) {
          throw new Error(data.error || "Leaderboardia ei voitu ladata.");
        }
        if (!Array.isArray(data.players)) {
          throw new Error("Palvelin palautti virheellisen leaderboardin.");
        }
        return data.players;
      })
      .then((players) => {
        if (active) setLeaderboard(players);
      })
      .catch((error) => {
        if (active) {
          setLeaderboardError(
            error instanceof TypeError
              ? "Leaderboardia ei voitu ladata. Tarkista yhteys."
              : error.message,
          );
        }
      })
      .finally(() => {
        if (active) setLeaderboardLoading(false);
      });
    return () => {
      active = false;
    };
  }, [railPanel]);

  useEffect(() => {
    const thread = activeDm
      ? `dm:${activeDm.toLowerCase()}`
      : `room:${currentRoom.toLowerCase()}`;
    const changedThread = previousThreadRef.current !== thread;
    const addedMessages = activeMessages.length - previousMessageCountRef.current;
    if (changedThread) {
      isAtBottomRef.current = true;
      setNewMessageCount(0);
    } else if (addedMessages > 0 && !isAtBottomRef.current) {
      setNewMessageCount((count) => count + addedMessages);
    }
    if (changedThread || isAtBottomRef.current) {
      feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
      setNewMessageCount(0);
    }
    previousThreadRef.current = thread;
    previousMessageCountRef.current = activeMessages.length;
  }, [activeMessages.length, activeDm, currentRoom]);

  const handleSelectChannel = (ch) => {
    if (!demoMode) ws.joinRoom(ch);
  };

  const handleOpenDm = (peer) => {
    if (!peer) return;
    if (demoMode) {
      setDemoActiveDm(peer);
      setDemoDms((previous) => ({ ...previous, [peer]: previous[peer] || [] }));
    } else {
      ws.openDm(peer);
    }
  };

  const openDmPicker = (event) => {
    dmPickerOpenerRef.current = event?.currentTarget ?? document.activeElement;
    setRailPanel(null);
    setDmPickerQuery("");
    setDmPickerError("");
    setDmPickerOpen(true);
  };

  const selectDmPeer = (peer) => {
    const target = peer.trim();
    if (!target) return;
    if (target.toLowerCase() === currentNick.toLowerCase()) {
      setDmPickerError("Et voi avata keskustelua itsesi kanssa.");
      return;
    }
    if (target.toLowerCase() === "matsibot") {
      setDmPickerError("MatsiBot ei ota vastaan yksityisviestejä.");
      return;
    }
    handleOpenDm(target);
    setDmPickerOpen(false);
    setDmPickerError("");
  };

  const submitDmPicker = (event) => {
    event.preventDefault();
    const target = dmPickerQuery.trim();
    if (!target) return;
    selectDmPeer(target);
  };

  const toggleRailPanel = (panel) => {
    const opening = railPanel !== panel;
    if (panel === "notifications" && opening && !demoMode) {
      ws.markNotificationsRead();
    }
    if (panel === "leaderboard" && opening) {
      setLeaderboardLoading(true);
      setLeaderboardError("");
    }
    setRailPanel(opening ? panel : null);
  };

  const toggleDemoMode = () => {
    if (demoMode) {
      ws.reconnect();
      setDemoMode(false);
    } else {
      ws.disconnect();
      setDemoActiveDm(null);
      setDemoMode(true);
    }
  };

  const saveWsAddress = () => {
    if (!demoMode && !import.meta.env.DEV) return;
    if (!ws.setServerUrl(wsAddressDraft)) {
      setWsAddressError(
        import.meta.env.DEV
          ? "Anna kelvollinen ws://- tai wss://-osoite."
          : "Anna kelvollinen wss://-osoite.",
      );
      return;
    }
    setWsAddressError("");
    if (!demoMode) ws.reconnect();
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
      setRankDraft(rankDraftFromUser(null));
      setFaceitSyncEnabled(false);
      setFaceitSyncNickname("");
      setFaceitSyncError("");
      setFaceitSyncNotice("");
      setRailPanel(null);
    } catch (error) {
      setProfileError(
        error instanceof TypeError
          ? "Uloskirjautuminen ei onnistunut. Tarkista yhteys."
          : error.message,
      );
    }
  };

  const handleSaveRanks = async (event) => {
    event.preventDefault();
    setRankError("");
    setRankNotice("");
    setRankBusy(true);
    const payload = {
      faceitLevel: rankDraft.faceitLevel === "" ? null : Number(rankDraft.faceitLevel),
      faceitElo: rankDraft.faceitElo === "" ? null : Number(rankDraft.faceitElo),
      premierRating:
        rankDraft.premierRating === "" ? null : Number(rankDraft.premierRating),
    };

    try {
      const response = await fetch(`${AUTH_API_BASE_URL}/api/auth/profile/ranks`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      let data = {};
      try {
        data = await response.json();
      } catch {
        data = {};
      }
      if (!response.ok) {
        throw new Error(data.error || "CS2-tasojen tallennus ei onnistunut.");
      }
      if (!data.user) {
        throw new Error("Palvelin ei palauttanut päivitettyä profiilia.");
      }
      setAccountUser(data.user);
      setRankDraft(rankDraftFromUser(data.user));
      setRankNotice("CS2-tasot tallennettu.");
    } catch (error) {
      setRankError(
        error instanceof TypeError
          ? "CS2-tasojen tallennus epäonnistui. Tarkista yhteys."
          : error.message,
      );
    } finally {
      setRankBusy(false);
    }
  };

  const changeRankDraft = (field, value) => {
    setRankDraft((previous) => ({ ...previous, [field]: value }));
    setRankError("");
    setRankNotice("");
  };

  const handleFaceitSync = async () => {
    setFaceitSyncError("");
    setFaceitSyncNotice("");
    setFaceitSyncBusy(true);
    const nickname = faceitSyncNickname.trim();

    try {
      const response = await fetch(`${AUTH_API_BASE_URL}/api/profile/faceit-sync`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nickname ? { nickname } : {}),
      });
      let data = {};
      try {
        data = await response.json();
      } catch {
        data = {};
      }
      if (!response.ok) {
        throw new Error(data.error || "FACEIT-synkronointi epäonnistui.");
      }
      if (!data.user) {
        throw new Error("Palvelin ei palauttanut synkronoitua profiilia.");
      }
      setAccountUser(data.user);
      setRankDraft(rankDraftFromUser(data.user));
      setFaceitSyncNickname(data.user.faceit_nickname || "");
      setFaceitSyncNotice("FACEIT-tiedot synkronoitu.");
    } catch (error) {
      setFaceitSyncError(
        error instanceof TypeError
          ? "FACEIT-synkronointi epäonnistui. Tarkista yhteys."
          : error.message,
      );
    } finally {
      setFaceitSyncBusy(false);
    }
  };

  const handleRep = async (player) => {
    if (accountStatus !== "authenticated" || !accountUser) {
      const message = "Kirjaudu tilille antaaksesi +repin.";
      setLeaderboardError(message);
      setRepToast({ type: "error", message });
      return;
    }
    if (
      player.id === accountUser.id ||
      player.username.toLowerCase() === accountUser.username.toLowerCase()
    ) {
      const message = "Et voi antaa +repiä itsellesi.";
      setLeaderboardError(message);
      setRepToast({ type: "error", message });
      return;
    }

    setLeaderboardError("");
    setRepToast(null);
    setLeaderboardBusyId(player.id);
    try {
      const response = await fetch(
        `${AUTH_API_BASE_URL}/api/users/${encodeURIComponent(player.id)}/rep`,
        {
          method: player.viewer_has_repped ? "DELETE" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          ...(player.viewer_has_repped ? {} : { body: "{}" }),
        },
      );
      let data = {};
      try {
        data = await response.json();
      } catch {
        data = {};
      }
      if (!response.ok) {
        throw new Error(
          response.status === 409
            ? "Olet jo antanut tälle käyttäjälle +repin."
            : data.error || "+repin päivitys ei onnistunut.",
        );
      }
      const updatePlayer = (candidate) =>
        candidate?.id === player.id
          ? {
              ...candidate,
              rep_count: data.rep_count,
              viewer_has_repped: data.viewer_has_repped,
            }
          : candidate;
      setLeaderboard((players) =>
        players
          .map(updatePlayer)
          .sort(
            (left, right) =>
              right.rep_count - left.rep_count ||
              left.username.localeCompare(right.username, undefined, {
                sensitivity: "base",
              }),
          ),
      );
      setLeaderboardProfile(updatePlayer);
      setRepToast({
        type: "success",
        message: data.viewer_has_repped
          ? `Annoit +repin käyttäjälle ${player.username}.`
          : `Poistit repin käyttäjältä ${player.username}.`,
      });
    } catch (error) {
      const message =
        error instanceof TypeError
          ? "+repin päivitys epäonnistui. Tarkista yhteys."
          : error.message;
      setLeaderboardError(
        message,
      );
      setRepToast({ type: "error", message });
    } finally {
      setLeaderboardBusyId(null);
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
    if (demoMode && demoActiveDm === peer) setDemoActiveDm(null);
    else if (!demoMode && ws.activeDm === peer) ws.setActiveDm(null);
  };

  const handleSend = (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    if (commandSuggestions.length) {
      selectCommandSuggestion(commandSuggestions[commandIndex] || commandSuggestions[0]);
      return;
    }
    if (demoMode) {
      if (activeDm) {
        setDemoDms((previous) => ({
          ...previous,
          [activeDm]: [
            ...(previous[activeDm] || []),
            {
              id: crypto.randomUUID(),
              type: "dm",
              from: currentNick,
              to: activeDm,
              text,
              ts: Date.now(),
            },
          ],
        }));
        setInput("");
      }
      return;
    }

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

  const selectCommandSuggestion = (suggestion) => {
    setInput(`${suggestion.command} `);
    setCommandIndex(0);
    setCommandAssistDismissed(true);
  };

  const handleComposerKeyDown = (event) => {
    if (event.key === "Escape" && commandSuggestions.length) {
      event.preventDefault();
      setCommandAssistDismissed(true);
      return;
    }
    if (!commandSuggestions.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCommandIndex((index) => (index + 1) % commandSuggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCommandIndex(
        (index) => (index - 1 + commandSuggestions.length) % commandSuggestions.length,
      );
    } else if (event.key === "Tab" || event.key === "Enter") {
      const suggestion = commandSuggestions[commandIndex];
      if (!suggestion) return;
      event.preventDefault();
      selectCommandSuggestion(suggestion);
    }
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
            <button
              type="button"
              data-rail-trigger="leaderboard"
              onClick={() => {
                setLeaderboardProfile(null);
                toggleRailPanel("leaderboard");
              }}
              aria-label="Leaderboard"
              aria-expanded={railPanel === "leaderboard"}
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                railPanel === "leaderboard"
                  ? "bg-amber-400/15 text-amber-200"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
              title="Leaderboard"
            >
              <Award className="h-5 w-5" />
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
              aria-label={soundEnabled ? "Mykistä mainintaäänet" : "Ota mainintaäänet käyttöön"}
              aria-pressed={soundEnabled}
              title={soundEnabled ? "Mainintaäänet päällä" : "Mainintaäänet pois"}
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
                setWsAddressDraft(ws.serverUrl);
                setWsAddressError("");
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
              <div className="px-4 py-5">
                <p className="text-xs leading-5 text-slate-400">
                  Ei avoimia yksityiskeskusteluja vielä.
                </p>
                <button
                  type="button"
                  onClick={openDmPicker}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-sky-300/25 bg-sky-300/[0.06] px-3 py-2 text-xs font-medium text-sky-100 hover:bg-sky-300/[0.1]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Aloita uusi DM
                </button>
              </div>
            )}
            {dmPeers.length > 0 && (
              <div className="border-t border-white/10 p-2">
                <button
                  type="button"
                  onClick={openDmPicker}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-sky-300/20 bg-sky-300/[0.04] px-3 py-2 text-xs font-medium text-sky-100 hover:bg-sky-300/[0.09]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Aloita uusi DM
                </button>
              </div>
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

        {railPanel === "leaderboard" && (
          <section
            role="dialog"
            aria-label="Leaderboard"
            className="fixed left-16 top-4 flex max-h-[calc(100dvh-2rem)] w-80 max-w-[calc(100vw-5rem)] flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0c121a] shadow-2xl shadow-black/50"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-amber-200" />
                <h2 className="text-sm font-semibold text-white">Leaderboard</h2>
              </div>
              <button
                type="button"
                aria-label="Sulje leaderboard"
                onClick={() => setRailPanel(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {leaderboardProfile ? (
              <div className="overflow-y-auto p-4">
                <button
                  type="button"
                  onClick={() => {
                    setLeaderboardProfile(null);
                    setLeaderboardError("");
                  }}
                  className="mb-4 text-xs text-teal-200 hover:text-teal-100"
                >
                  ← Takaisin leaderboardiin
                </button>
                <h3 className="truncate text-base font-semibold text-white">
                  {leaderboardProfile.username}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {leaderboardProfile.rep_count} +rep
                </p>
                {(leaderboardProfile.faceitLevel != null ||
                  leaderboardProfile.faceitElo != null ||
                  leaderboardProfile.premierRating != null) && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {leaderboardProfile.faceitLevel != null && (
                      <span className="rounded-full border border-teal-300/20 bg-teal-300/[0.07] px-2 py-1 text-[10px] text-teal-100">
                        FACEIT {leaderboardProfile.faceitLevel}
                      </span>
                    )}
                    {leaderboardProfile.faceitElo != null && (
                      <span className="rounded-full border border-sky-300/20 bg-sky-300/[0.07] px-2 py-1 text-[10px] text-sky-100">
                        {leaderboardProfile.faceitElo} Elo
                      </span>
                    )}
                    {leaderboardProfile.premierRating != null && (
                      <span className="rounded-full border border-amber-300/20 bg-amber-300/[0.07] px-2 py-1 text-[10px] text-amber-100">
                        Premier {leaderboardProfile.premierRating}
                      </span>
                    )}
                  </div>
                )}
                {leaderboardProfile.rank_source === "faceit_api" &&
                  leaderboardProfile.faceit_synced_at && (
                    <p className="mt-2 inline-flex items-center gap-1 text-[10px] text-emerald-200">
                      <ShieldCheck className="h-3 w-3" />
                      Varmennettu FACEIT-profiili
                    </p>
                  )}
                {leaderboardError && (
                  <p role="alert" className="mt-3 text-xs text-rose-200">
                    {leaderboardError}
                  </p>
                )}
                {accountStatus === "authenticated" && accountUser ? (
                  leaderboardProfile.id === accountUser.id ||
                  leaderboardProfile.username.toLowerCase() ===
                    accountUser.username.toLowerCase() ? (
                    <p className="mt-4 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400">
                      Et voi antaa +repiä itsellesi.
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRep(leaderboardProfile)}
                      disabled={leaderboardBusyId === leaderboardProfile.id}
                      className={`mt-4 w-full rounded-lg px-3 py-2.5 text-xs font-semibold disabled:opacity-50 ${
                        leaderboardProfile.viewer_has_repped
                          ? "border border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/[0.08]"
                          : "bg-teal-300 text-slate-950 hover:bg-teal-200"
                      }`}
                    >
                      {leaderboardBusyId === leaderboardProfile.id
                        ? "Päivitetään..."
                        : leaderboardProfile.viewer_has_repped
                          ? "Poista rep"
                          : "+1 rep"}
                    </button>
                  )
                ) : (
                  <div className="mt-4">
                    <p className="mb-2 text-xs text-slate-400">
                      Vain kirjautunut käyttäjä voi antaa +repin.
                    </p>
                    <a
                      href="/kirjaudu"
                      className="block rounded-lg bg-teal-300 px-3 py-2.5 text-center text-xs font-semibold text-slate-950 hover:bg-teal-200"
                    >
                      Kirjaudu antaaksesi +repin
                    </a>
                  </div>
                )}
              </div>
            ) : leaderboardLoading ? (
              <p className="px-4 py-5 text-xs text-slate-400">
                Ladataan leaderboardia...
              </p>
            ) : leaderboardError ? (
              <p role="alert" className="px-4 py-5 text-xs text-rose-200">
                {leaderboardError}
              </p>
            ) : leaderboard.length ? (
              <ol className="overflow-y-auto p-2">
                {leaderboard.map((player, index) => (
                  <li key={player.id}>
                    <button
                      type="button"
                      aria-label={`Avaa profiili: ${player.username}`}
                      onClick={() => {
                        setLeaderboardError("");
                        setLeaderboardProfile(player);
                      }}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-white/[0.06]"
                    >
                      <span className="w-7 shrink-0 font-mono text-xs text-slate-500">
                        #{index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-slate-100">
                          {player.username}
                        </span>
                        <span className="mt-1 block truncate text-[10px] text-slate-500">
                          {player.faceitLevel != null
                            ? `FACEIT ${player.faceitLevel}`
                            : player.premierRating != null
                              ? `Premier ${player.premierRating}`
                              : "Ei CS2-rankkia"}
                          {player.faceitElo != null ? ` · ${player.faceitElo} Elo` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full border border-teal-300/20 bg-teal-300/[0.07] px-2 py-1 text-[10px] font-semibold text-teal-100">
                        {player.rep_count} +rep
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="px-4 py-5 text-xs leading-5 text-slate-400">
                +rep-merkintöjä ei ole vielä. Ensimmäiset pelaajat näkyvät täällä,
                kun tileille kertyy suosituksia.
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
            <div className="mt-3 flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2.5">
              <div>
                <p className="text-xs font-medium text-slate-200">DM-äänimerkki</p>
                <p className="mt-0.5 text-[10px] text-slate-500">
                  Vain saapuvista yksityisviesteistä
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-label="DM-äänimerkki"
                aria-checked={dmSoundEnabled}
                onClick={() => setDmSoundEnabled((enabled) => !enabled)}
                className={`rounded-lg p-2 ${
                  dmSoundEnabled
                    ? "text-teal-200 hover:bg-teal-300/10"
                    : "text-slate-500 hover:bg-white/5"
                }`}
              >
                {dmSoundEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            </div>
            {profileError && (
              <p role="alert" className="mt-3 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-xs text-rose-200">
                {profileError}
              </p>
            )}
            {accountStatus === "authenticated" && accountUser ? (
              <>
                <div className="mt-4 flex items-center justify-between rounded-lg border border-teal-300/15 bg-teal-300/[0.04] px-3 py-2.5">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-slate-500">
                      Maine
                    </p>
                    <p className="mt-1 text-sm font-semibold text-teal-100">
                      {accountUser.rep_count || 0} +rep
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLeaderboardProfile(null);
                      toggleRailPanel("leaderboard");
                    }}
                    className="rounded-md border border-white/10 px-2.5 py-1.5 text-[10px] text-slate-300 hover:bg-white/[0.05]"
                  >
                    Leaderboard
                  </button>
                </div>
                {(accountUser.faceitLevel != null ||
                  accountUser.faceitElo != null ||
                  accountUser.premierRating != null) && (
                  <div
                    aria-label="Tallennetut CS2-tasot"
                    className="mt-4 flex flex-wrap gap-1.5"
                  >
                    {accountUser.faceitLevel != null && (
                      <span className="rounded-full border border-teal-300/20 bg-teal-300/[0.07] px-2 py-1 text-[10px] font-medium text-teal-100">
                        FACEIT {accountUser.faceitLevel}
                      </span>
                    )}
                    {accountUser.faceitElo != null && (
                      <span className="rounded-full border border-sky-300/20 bg-sky-300/[0.07] px-2 py-1 text-[10px] font-medium text-sky-100">
                        {accountUser.faceitElo} Elo
                      </span>
                    )}
                    {accountUser.premierRating != null && (
                      <span className="rounded-full border border-amber-300/20 bg-amber-300/[0.07] px-2 py-1 text-[10px] font-medium text-amber-100">
                        Premier {accountUser.premierRating}
                      </span>
                    )}
                  </div>
                )}
                <section className="mt-3 rounded-lg border border-white/10 bg-white/[0.02] p-3">
                  <h3 className="text-xs font-semibold text-slate-200">CS2-tasot</h3>
                  <form onSubmit={handleSaveRanks} className="mt-2.5 space-y-2.5">
                    <label className="block text-[10px] font-medium text-slate-400">
                      FACEIT-taso
                      <select
                        aria-label="FACEIT-taso"
                        value={rankDraft.faceitLevel}
                        onChange={(event) =>
                          changeRankDraft("faceitLevel", event.target.value)
                        }
                        className="mt-1 w-full rounded-md border border-white/10 bg-[#080c10] px-2 py-1.5 text-xs text-white"
                      >
                        <option value="">Ei asetettu</option>
                        {Array.from({ length: 10 }, (_, index) => index + 1).map(
                          (level) => (
                            <option key={level} value={level}>
                              {level}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block min-w-0 text-[10px] font-medium text-slate-400">
                        FACEIT Elo
                        <input
                          aria-label="FACEIT Elo"
                          type="number"
                          min="100"
                          max="5000"
                          step="1"
                          value={rankDraft.faceitElo}
                          onChange={(event) =>
                            changeRankDraft("faceitElo", event.target.value)
                          }
                          className="mt-1 w-full rounded-md border border-white/10 bg-[#080c10] px-2 py-1.5 text-xs text-white"
                        />
                      </label>
                      <label className="block min-w-0 text-[10px] font-medium text-slate-400">
                        Premier-rating
                        <input
                          aria-label="Premier-rating"
                          type="number"
                          min="0"
                          max="45000"
                          step="1"
                          value={rankDraft.premierRating}
                          onChange={(event) =>
                            changeRankDraft("premierRating", event.target.value)
                          }
                          className="mt-1 w-full rounded-md border border-white/10 bg-[#080c10] px-2 py-1.5 text-xs text-white"
                        />
                      </label>
                    </div>
                    {rankError && (
                      <p role="alert" className="text-[11px] leading-4 text-rose-200">
                        {rankError}
                      </p>
                    )}
                    {rankNotice && (
                      <p role="status" className="text-[11px] leading-4 text-teal-200">
                        {rankNotice}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={rankBusy}
                      className="w-full rounded-md bg-teal-300 px-2.5 py-2 text-xs font-semibold text-slate-950 disabled:cursor-wait disabled:opacity-50"
                    >
                      {rankBusy ? "Tallennetaan..." : "Tallenna tasot"}
                    </button>
                  </form>
                  {faceitSyncEnabled && (
                    <div className="mt-3 border-t border-white/10 pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-[11px] font-semibold text-slate-200">
                          Hae FACEIT API:sta
                        </h4>
                        {accountUser.rank_source === "faceit_api" &&
                          accountUser.faceit_synced_at && (
                            <span className="shrink-0 rounded-full border border-emerald-300/20 bg-emerald-300/[0.08] px-2 py-0.5 text-[9px] font-semibold text-emerald-200">
                              Varmennettu
                            </span>
                          )}
                      </div>
                      {accountUser.rank_source === "faceit_api" &&
                        accountUser.faceit_synced_at && (
                          <p className="mt-1 text-[10px] text-slate-500">
                            Synkronoitu{" "}
                            {new Date(accountUser.faceit_synced_at).toLocaleString(
                              "fi-FI",
                              { dateStyle: "short", timeStyle: "short" },
                            )}
                          </p>
                        )}
                      <label className="mt-2 block text-[10px] font-medium text-slate-400">
                        FACEIT-nimimerkki (valinnainen)
                        <input
                          aria-label="FACEIT-nimimerkki"
                          type="text"
                          maxLength={50}
                          value={faceitSyncNickname}
                          onChange={(event) => {
                            setFaceitSyncNickname(event.target.value);
                            setFaceitSyncError("");
                            setFaceitSyncNotice("");
                          }}
                          placeholder={
                            accountUser.steamId
                              ? "Tyhjä käyttää linkitettyä Steamia"
                              : "Kirjoita FACEIT-nimimerkki"
                          }
                          className="mt-1 w-full rounded-md border border-white/10 bg-[#080c10] px-2 py-1.5 text-xs text-white placeholder:text-slate-600"
                        />
                      </label>
                      <p className="mt-1 text-[10px] leading-4 text-slate-500">
                        {accountUser.steamId
                          ? "Jätä tyhjäksi hakeaksesi linkitetyllä Steam-tilillä."
                          : "Lisää FACEIT-nimimerkki synkronointia varten."}
                      </p>
                      {faceitSyncError && (
                        <p role="alert" className="mt-2 text-[11px] leading-4 text-rose-200">
                          {faceitSyncError}
                        </p>
                      )}
                      {faceitSyncNotice && (
                        <p role="status" className="mt-2 text-[11px] leading-4 text-teal-200">
                          {faceitSyncNotice}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={handleFaceitSync}
                        disabled={faceitSyncBusy || rankBusy}
                        className="mt-2 w-full rounded-md border border-teal-300/30 bg-teal-300/[0.08] px-2.5 py-2 text-xs font-medium text-teal-100 disabled:cursor-wait disabled:opacity-50"
                      >
                        {faceitSyncBusy ? "Haetaan FACEITistä..." : "Hae FACEIT API:sta"}
                      </button>
                    </div>
                  )}
                </section>
                <div
                  aria-label="Steam-liitoksen tila"
                  className={`mt-4 rounded-lg border px-3 py-2.5 ${
                    accountUser.steamId
                      ? "border-teal-300/30 bg-teal-300/[0.07]"
                      : "border-amber-300/20 bg-amber-300/[0.04]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                      Steam-profiili
                    </p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                        accountUser.steamId
                          ? "bg-teal-300/15 text-teal-100"
                          : "bg-amber-300/10 text-amber-100"
                      }`}
                    >
                      {accountUser.steamId ? "Liitetty" : "Ei liitetty"}
                    </span>
                  </div>
                  <p className="mt-1 break-words text-xs text-slate-200">
                    {accountUser.steamPersona ||
                      (accountUser.steamId
                        ? `SteamID64 · ${accountUser.steamId}`
                        : "Voit yhdistää Steam-tilin halutessasi.")}
                  </p>
                </div>
                <a
                  href="/kirjaudu"
                  className="mt-3 block rounded-lg border border-white/10 px-3 py-2 text-center text-xs font-medium text-slate-200 hover:bg-white/[0.05]"
                >
                  Hallitse tiliä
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
              <span
                title={
                  demoMode
                    ? "Paikallinen esittelytila — ei live-yhteyttä"
                    : `Live-yhteys: ${
                        ws.status === "connected"
                          ? "aktiivinen"
                          : ws.status === "connecting"
                            ? "yhdistetään"
                            : "katkennut"
                      }`
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs ${
                  demoMode
                    ? "border-amber-300/25 bg-amber-300/[0.07] text-amber-100"
                    : ws.status === "connected"
                      ? "border-emerald-300/25 bg-emerald-300/[0.06] text-emerald-100"
                      : ws.status === "connecting"
                        ? "border-sky-300/20 bg-sky-300/[0.04] text-sky-100"
                        : "border-rose-300/20 bg-rose-300/[0.04] text-rose-100"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ring-2 ring-black/10 ${
                    demoMode
                      ? "bg-amber-400"
                      : ws.status === "connected"
                        ? "bg-emerald-400"
                        : "bg-rose-400"
                  }`}
                />
                {demoMode
                  ? "Paikallinen esittelytila"
                  : ws.status === "connected"
                    ? "Live-yhteys aktiivinen"
                    : ws.status === "connecting"
                      ? "Live-yhteyttä muodostetaan..."
                      : "Live-yhteys katkennut"}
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
              onClick={toggleDemoMode}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                demoMode
                  ? "border-amber-300/25 bg-amber-300/[0.07] text-amber-100"
                  : "border-amber-300/15 bg-amber-300/[0.035] text-amber-200 hover:bg-amber-300/[0.08]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {demoMode ? "Poistu esittelystä" : "Paikallinen esittely"}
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
            onClick={openDmPicker}
            aria-label="Aloita uusi DM"
            title="Aloita uusi DM"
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
                <button
                  type="button"
                  aria-label={
                    dmSoundEnabled
                      ? "Mykistä DM-äänimerkki"
                      : "Ota DM-äänimerkki käyttöön"
                  }
                  aria-pressed={dmSoundEnabled}
                  onClick={() => setDmSoundEnabled((enabled) => !enabled)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-teal-200"
                >
                  {dmSoundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                </button>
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
                  const isGuest = isGuestNick(nickName);
                  return (
                    <button
                      key={nickName}
                      type="button"
                      disabled={isBot || isSelf}
                      onClick={() => handleOpenDm(nickName)}
                      className={`rounded-md px-2 py-0.5 ${
                        isSelf
                          ? "border border-teal-300/35 bg-teal-500/15 text-teal-100 ring-1 ring-teal-400/20"
                          : isBot
                            ? "border border-indigo-300/25 bg-indigo-400/[0.08] text-indigo-200"
                            : isGuest
                              ? "border border-white/[0.04] bg-white/[0.025] text-slate-400 hover:border-white/10 hover:bg-white/[0.05]"
                              : "border border-white/[0.06] bg-white/[0.05] text-slate-200 hover:border-teal-300/20 hover:bg-white/[0.08]"
                      }`}
                    >
                      <span>{role === "op" ? `@${nickName}` : nickName}</span>
                      {isBot && (
                        <span className="ml-1 rounded border border-indigo-300/25 bg-indigo-400/10 px-1 py-0.5 text-[8px] font-bold tracking-wide text-indigo-200">
                          BOT
                        </span>
                      )}
                      {isSelf && (
                        <span className="ml-1 text-[9px] font-semibold uppercase tracking-wide text-teal-200">
                          sinä
                        </span>
                      )}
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

        <main
          ref={chatScrollRef}
          onScroll={(event) => {
            const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
            isAtBottomRef.current = scrollHeight - scrollTop - clientHeight <= 48;
            if (isAtBottomRef.current) setNewMessageCount(0);
          }}
          className="relative flex-1 overflow-y-auto px-5 py-4"
        >
          {activeDm && (
            <div className="mb-5 space-y-4">
              <div className="flex flex-wrap justify-center gap-2">
                <span className="rounded-full border border-sky-300/20 bg-sky-300/[0.06] px-2.5 py-1 text-[10px] font-medium text-sky-200">
                  Yksityisviestit
                </span>
                <span className="rounded-full border border-teal-300/20 bg-teal-300/[0.05] px-2.5 py-1 text-[10px] font-medium text-teal-100">
                  {matches.length} avointa matsia
                </span>
              </div>
              <div className="flex items-center gap-3 text-[9px] font-semibold tracking-[0.14em] text-slate-500">
                <span className="h-px flex-1 bg-white/10" />
                <span>TÄNÄÄN, {TODAY_LABEL}</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            {activeDm && visibleMessages.length === 0 ? (
              <section className="mx-auto mt-8 max-w-md rounded-2xl border border-white/10 bg-white/[0.025] px-5 py-7 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-sky-300/20 bg-sky-300/[0.08] text-sky-200">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <p className="mt-5 text-[10px] font-semibold tracking-[0.16em] text-sky-200">
                  VAIN TEIDÄN KAHDEN KESKEN
                </p>
                <h3 className="mt-2 text-lg font-semibold text-white">
                  Moikka, {activeDm}.
                </h3>
                <p className="mt-2 text-sm text-slate-300">
                  Tästä alkaa yksityinen keskustelunne.
                </p>
                <p className="mt-3 text-xs leading-5 text-slate-400">
                  {demoMode
                    ? "Esittelytilan viestit tallentuvat vain tähän selaimeen."
                    : "Viestit näkyvät vain teille kahdelle tämän keskustelun osallistujille."}
                </p>
              </section>
            ) : (
            visibleMessages.map((m, index) => {
              const messageKey = `${m.id || `${m.type}-${m.ts || "no-time"}`}-${index}`;
              if (m.type === "system") {
                const systemKind = getSystemMessageKind(m.text || "");
                return (
                  <div
                    key={messageKey}
                    data-system-kind={systemKind}
                    className={`flex items-baseline gap-3 rounded-r-md border-l-2 py-1 pl-2 text-xs ${
                      systemKind === "leave"
                        ? "border-rose-300/40 bg-rose-400/[0.035] text-rose-200/90"
                        : systemKind === "join"
                          ? "border-emerald-300/35 bg-emerald-300/[0.025] text-emerald-100/70"
                          : "border-slate-500/30 bg-white/[0.015] text-slate-500"
                    }`}
                  >
                    <span className="w-11 shrink-0 font-mono text-[11px] text-slate-500">
                      {formatTime(m.ts)}
                    </span>
                    <span
                      aria-hidden="true"
                      className={
                        systemKind === "leave"
                          ? "text-rose-300/70"
                          : systemKind === "join"
                            ? "text-emerald-300/70"
                            : "text-slate-500"
                      }
                    >
                      →
                    </span>
                    <span>{m.text}</span>
                  </div>
                );
              }

              const sender = m.type === "dm" ? m.from : m.nick;
              const isSelf = sender?.toLowerCase() === currentNick.toLowerCase();
              const isBot = sender === "MatsiBot";
              const isGuest = isGuestNick(sender);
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
                      isSelf
                        ? "text-teal-200"
                        : isBot
                          ? "text-indigo-300"
                          : isGuest
                            ? "text-slate-400 hover:text-slate-300"
                            : "text-sky-300 hover:underline"
                    }`}
                  >
                    &lt;{sender}&gt;
                  </button>
                  {isBot && (
                    <span className="shrink-0 rounded border border-indigo-300/25 bg-indigo-400/[0.08] px-1 py-0.5 text-[8px] font-bold tracking-wide text-indigo-200">
                      BOT
                    </span>
                  )}
                  <span className="break-words text-slate-100">
                    {String(m.text || "").split(/(@[\w-]+)/g).map((part, partIndex) =>
                      part.startsWith("@") ? (
                        <span
                          key={`${part}-${partIndex}`}
                          className={
                            part.slice(1).toLowerCase() === currentNick.toLowerCase()
                              ? "rounded bg-amber-300/10 px-0.5 font-semibold text-amber-200"
                              : "font-medium text-sky-300"
                          }
                        >
                          {part}
                        </span>
                      ) : (
                        part
                      ),
                    )}
                  </span>
                </div>
              );
            }))}
            <div ref={feedEndRef} />
          </div>
          {newMessageCount > 0 && (
            <div
              role="status"
              aria-live="polite"
              className="sticky bottom-2 z-10 flex justify-center pointer-events-none"
            >
              <button
                type="button"
                onClick={() => {
                  isAtBottomRef.current = true;
                  feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
                  setNewMessageCount(0);
                }}
                className="pointer-events-auto rounded-full border border-teal-300/30 bg-[#0c121a]/95 px-4 py-2 text-xs font-semibold text-teal-100 shadow-lg shadow-black/30 hover:bg-teal-300/10"
              >
                Uusia viestejä ({newMessageCount})
              </button>
            </div>
          )}
        </main>

        <footer className="border-t border-white/10 bg-[#0b1016] px-4 py-3">
          {commandSuggestions.length > 0 && (
            <ul
              id="irc-command-suggestions"
              role="listbox"
              aria-label="IRC-komennot"
              className="mb-2 max-h-36 overflow-y-auto rounded-xl border border-white/10 bg-[#0c121a] p-1 shadow-xl"
            >
              {commandSuggestions.map((suggestion, index) => (
                <li key={suggestion.command}>
                  <button
                    type="button"
                    role="option"
                    id={`irc-command-option-${index}`}
                    aria-selected={index === commandIndex}
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectCommandSuggestion(suggestion)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left ${
                      index === commandIndex ? "bg-teal-300/[0.08]" : "hover:bg-white/[0.04]"
                    }`}
                  >
                    <span className="shrink-0 font-mono text-xs font-semibold text-teal-200">
                      {suggestion.command}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-right text-[10px] text-slate-400">
                      {suggestion.description}
                    </span>
                    <span className="hidden shrink-0 font-mono text-[9px] text-slate-500 sm:block">
                      {suggestion.example}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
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
              onChange={(e) => {
                setInput(e.target.value);
                setCommandIndex(0);
                setCommandAssistDismissed(false);
              }}
              onKeyDown={handleComposerKeyDown}
              role="combobox"
              aria-autocomplete="list"
              aria-controls={commandSuggestions.length ? "irc-command-suggestions" : undefined}
              aria-activedescendant={
                commandSuggestions.length ? `irc-command-option-${commandIndex}` : undefined
              }
              aria-expanded={commandSuggestions.length > 0}
              aria-label={
                activeDm ? `Viesti käyttäjälle ${activeDm}` : `Viesti kanavalle ${currentRoom}`
              }
              maxLength={2000}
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
            <span>
              {demoMode
                ? "Esittelytila — viestit ja matsit näkyvät vain tässä selaimessa."
                : "/nick · /join · /msg · /topic · !add · !list · !join · !leave · !del · !who"}
            </span>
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

      {dmPickerOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setDmPickerOpen(false);
              setDmPickerError("");
            }
          }}
        >
          <section
            ref={dmPickerDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dm-picker-title"
            tabIndex={-1}
            className="flex max-h-[min(88dvh,38rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0c121a] shadow-2xl shadow-black/60"
          >
            <header className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-300">
                  Yksityisviesti
                </p>
                <h2 id="dm-picker-title" className="mt-1 text-base font-semibold text-white">
                  Aloita uusi DM
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Valitse paikalla oleva käyttäjä tai kirjoita nimimerkki.
                </p>
              </div>
              <button
                type="button"
                aria-label="Sulje DM-valinta"
                onClick={() => {
                  setDmPickerOpen(false);
                  setDmPickerError("");
                }}
                className="rounded-md p-1 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <form onSubmit={submitDmPicker} className="shrink-0 border-b border-white/10 p-4">
              <label className="block text-xs font-medium text-slate-300">
                Nimimerkki
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-white/10 bg-[#080c10] px-3 focus-within:border-sky-300/40">
                  <Search className="h-4 w-4 shrink-0 text-slate-500" />
                  <input
                    ref={dmPickerInputRef}
                    type="text"
                    autoComplete="off"
                    maxLength={20}
                    value={dmPickerQuery}
                    onChange={(event) => {
                      setDmPickerQuery(event.target.value);
                      setDmPickerError("");
                    }}
                    placeholder="Kirjoita nimimerkki..."
                    aria-label="DM-käyttäjän nimimerkki"
                    className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-slate-600"
                  />
                </div>
              </label>
              {dmPickerError && (
                <p role="alert" className="mt-2 text-xs text-rose-200">
                  {dmPickerError}
                </p>
              )}
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDmPickerOpen(false);
                    setDmPickerError("");
                  }}
                  className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/[0.05]"
                >
                  Peruuta
                </button>
                <button
                  type="submit"
                  disabled={!dmPickerQuery.trim()}
                  className="rounded-lg bg-sky-300 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-200 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Avaa DM
                </button>
              </div>
            </form>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Paikalla ja aiemmat DM:t
              </p>
              {filteredDmCandidates.length ? (
                <ul className="space-y-0.5">
                  {filteredDmCandidates.map((candidate) => {
                    const role = getDmRole(candidate.nick);
                    const disabled = role === "Botti";
                    const roleClass =
                      role === "Botti"
                        ? "border-indigo-300/25 bg-indigo-400/[0.08] text-indigo-200"
                        : role === "Vieras"
                          ? "border-white/10 bg-white/[0.04] text-slate-400"
                          : "border-teal-300/20 bg-teal-300/[0.06] text-teal-100";
                    return (
                      <li key={candidate.nick.toLowerCase()}>
                        <button
                          type="button"
                          aria-label={`Valitse DM-kontakti ${candidate.nick}`}
                          disabled={disabled}
                          onClick={() => selectDmPeer(candidate.nick)}
                          className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-[10px] font-bold ${roleClass}`}
                            >
                              {candidate.nick.slice(0, 2).toUpperCase()}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-medium text-slate-100">
                                {candidate.nick}
                              </span>
                              <span className="mt-0.5 block text-[10px] text-slate-500">
                                {candidate.source}
                              </span>
                            </span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-semibold ${roleClass}`}
                          >
                            {role}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="px-3 py-4 text-xs text-slate-500">
                  Ei vastaavia käyttäjiä. Voit avata DM:n kirjoittamalla nimimerkin.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {nickModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Yhteys- ja nimimerkki-asetukset"
            className="max-h-[calc(100dvh-2rem)] w-full max-w-sm space-y-3 overflow-y-auto rounded-2xl border border-white/15 bg-[#0d1218] p-5"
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
                type="button"
                onClick={saveNick}
                disabled={demoMode}
                className="rounded-lg bg-teal-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950"
              >
                Tallenna
              </button>
            </div>
            <section
              aria-label="Yhteyden tila"
              className="space-y-2 border-t border-white/10 pt-3"
            >
              <div>
                <h4 className="text-xs font-semibold text-slate-200">Palvelinyhteys</h4>
                <p className="mt-1 text-[11px] leading-4 text-slate-400">
                  {demoMode
                    ? "Paikallinen esittely on erillään live-istunnosta. Viestit eivät lähde palvelimelle."
                    : ws.status === "connected"
                        ? "Live-istunto on yhdistetty WebSocket-palvelimeen."
                      : "Live-istunto ei ole tällä hetkellä yhdistetty."}
                </p>
              </div>
              {canEditWsAddress && (
                <>
                  <label className="block text-[10px] font-medium text-slate-400">
                    WebSocket-palvelimen osoite
                    <input
                      aria-label="WebSocket-palvelimen osoite"
                      type="url"
                      value={wsAddressDraft}
                      onChange={(event) => {
                        setWsAddressDraft(event.target.value);
                        setWsAddressError("");
                      }}
                      placeholder="wss://palvelin.example"
                      className="mt-1 w-full rounded-md border border-white/10 bg-[#080c10] px-2.5 py-2 text-xs text-white"
                    />
                  </label>
                  {wsAddressError && (
                    <p role="alert" className="text-[11px] text-rose-200">
                      {wsAddressError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={saveWsAddress}
                    className="w-full rounded-md border border-teal-300/25 bg-teal-300/[0.07] px-2.5 py-2 text-xs font-medium text-teal-100"
                  >
                    {demoMode ? "Tallenna live-osoite" : "Tallenna ja yhdistä"}
                  </button>
                </>
              )}
            </section>
          </div>
        </div>
      )}
      {repToast && (
        <div
          role="status"
          aria-live={repToast.type === "error" ? "assertive" : "polite"}
          className={`fixed bottom-4 right-4 z-[100] max-w-[calc(100vw-2rem)] rounded-lg border px-4 py-3 text-xs shadow-xl ${
            repToast.type === "error"
              ? "border-rose-300/30 bg-[#211419] text-rose-100"
              : "border-teal-300/30 bg-[#0c1d1b] text-teal-100"
          }`}
        >
          {repToast.message}
        </div>
      )}
    </div>
  );
}
