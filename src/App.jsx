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

  // Paikallinen demo-tila (vain kun Esittelytila on päällä)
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

    // IRC-komennot toimivat sekä kanavassa että DM-tilassa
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