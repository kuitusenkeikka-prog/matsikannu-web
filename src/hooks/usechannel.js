import { useCallback, useEffect, useRef, useState } from "react";

const WS_URL = import.meta.env.VITE_WS_URL || "wss://matsikannu-server.onrender.com";

function messageMentionsNick(text, nick) {
  if (typeof text !== "string" || !nick) return false;
  const escapedNick = nick.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\w])@${escapedNick}(?=$|[^\\w-])`, "i").test(text);
}

export default function useChannel(initialRoom = "#matsi") {
  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const connectRef = useRef(null);
  const failedAttemptsRef = useRef(0);
  const roomRef = useRef(initialRoom);
  const nickRef = useRef("");
  const activeDmRef = useRef(null);

  const [status, setStatus] = useState("connecting");
  const [nick, setNick] = useState("");
  const [room, setRoom] = useState(initialRoom);
  const [topic, setTopic] = useState("");
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [matches, setMatches] = useState([]);
  const [dms, setDms] = useState({});
  const [activeDm, setActiveDmState] = useState(null);
  const [unreadDms, setUnreadDms] = useState({});
  const [unreadMentions, setUnreadMentions] = useState(0);

  const setActiveDm = useCallback((peer) => {
    activeDmRef.current = peer;
    setActiveDmState(peer);
    if (peer) {
      setUnreadDms((prev) => ({ ...prev, [peer]: 0 }));
    } else {
      setUnreadMentions(0);
    }
  }, []);

  const appendSystem = useCallback((text, targetRoom) => {
    setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        type: "system",
        room: targetRoom || roomRef.current,
        nick: "MatsiBot",
        text,
        ts: Date.now(),
      },
    ]);
  }, []);

  useEffect(() => {
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      setStatus("connecting");
      const ws = new WebSocket(WS_URL);
      socketRef.current = ws;

      ws.onopen = () => {
        if (unmounted || socketRef.current !== ws) return;
        failedAttemptsRef.current = 0;
        setStatus("connected");
        if (roomRef.current && roomRef.current !== "#matsi") {
          ws.send(JSON.stringify({ type: "join", room: roomRef.current }));
        }
      };

      ws.onmessage = (event) => {
        if (unmounted || socketRef.current !== ws) return;
        let data;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }

        if (data.type === "nick_assigned") {
          const nextNick = data.nick || "";
          nickRef.current = nextNick;
          setNick(nextNick);
          return;
        }

        if (data.type === "pool") {
          setMatches(Array.isArray(data.matches) ? data.matches : []);
          return;
        }

        if (data.type === "users") {
          if (!data.room || data.room === roomRef.current) {
            setUsers(Array.isArray(data.users) ? data.users : []);
          }
          return;
        }

        if (data.type === "topic") {
          if (!data.room || data.room === roomRef.current) {
            setTopic(data.topic || "");
          }
          return;
        }

        if (data.type === "room_joined") {
          const joinedRoom = data.room || "#matsi";
          roomRef.current = joinedRoom;
          setRoom(joinedRoom);
          setTopic(data.topic || "");
          setMessages(Array.isArray(data.history) ? data.history : []);
          return;
        }

        if (data.type === "dm") {
          const selfNick = nickRef.current.toLowerCase();
          const peer = data.from?.toLowerCase() === selfNick ? data.to : data.from;
          if (!peer) return;

          setDms((prev) => ({
            ...prev,
            [peer]: [...(prev[peer] || []), data],
          }));

          if (
            data.from?.toLowerCase() !== selfNick &&
            activeDmRef.current?.toLowerCase() !== peer.toLowerCase()
          ) {
            setUnreadDms((prev) => ({
              ...prev,
              [peer]: (prev[peer] || 0) + 1,
            }));
          }
          return;
        }

        if (data.type === "chat" || data.type === "system") {
          if (data.room && data.room !== roomRef.current) return;
          if (
            data.type === "chat" &&
            data.nick?.toLowerCase() !== nickRef.current.toLowerCase() &&
            messageMentionsNick(data.text, nickRef.current) &&
            (activeDmRef.current || (typeof document !== "undefined" && document.hidden))
          ) {
            setUnreadMentions((prev) => prev + 1);
          }
          setMessages((prev) => [...prev, data]);
        }
      };

      ws.onerror = () => {
        if (unmounted || socketRef.current !== ws) return;
        failedAttemptsRef.current += 1;
        if (failedAttemptsRef.current === 2) {
          appendSystem(
            `Ei yhteyttä palvelimeen (${WS_URL}). Yritetään yhdistää uudelleen...`,
            roomRef.current
          );
        }
      };

      ws.onclose = () => {
        if (unmounted || socketRef.current !== ws) return;
        socketRef.current = null;
        setStatus("disconnected");
        clearTimeout(reconnectTimerRef.current);
        const delay = Math.min(8000, 1000 * 2 ** Math.min(failedAttemptsRef.current, 3));
        reconnectTimerRef.current = setTimeout(connect, delay);
      };
    };

    connectRef.current = connect;
    connect();

    return () => {
      unmounted = true;
      connectRef.current = null;
      clearTimeout(reconnectTimerRef.current);
      socketRef.current?.close();
    };
  }, [appendSystem]);

  const sendRaw = useCallback((payload) => {
    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const sendChat = useCallback((text) => sendRaw({ type: "chat", text }), [sendRaw]);
  const setNickName = useCallback(
    (nextNick) => sendRaw({ type: "nick", nick: nextNick }),
    [sendRaw]
  );
  const joinRoom = useCallback(
    (nextRoom) => {
      const norm = nextRoom.startsWith("#")
        ? nextRoom.toLowerCase()
        : `#${nextRoom.toLowerCase()}`;
      roomRef.current = norm;
      setRoom(norm);
      setActiveDm(null);
      return sendRaw({ type: "join", room: norm });
    },
    [sendRaw, setActiveDm]
  );
  const updateTopic = useCallback(
    (nextTopic) => sendRaw({ type: "topic", topic: nextTopic }),
    [sendRaw]
  );
  const sendDm = useCallback((to, text) => sendRaw({ type: "dm", to, text }), [sendRaw]);

  const openDm = useCallback((peer) => setActiveDm(peer), [setActiveDm]);

  const reconnect = useCallback(() => {
    const connect = connectRef.current;
    if (!connect) return;

    clearTimeout(reconnectTimerRef.current);
    reconnectTimerRef.current = null;
    failedAttemptsRef.current = 0;
    const previous = socketRef.current;
    socketRef.current = null;
    previous?.close();
    setStatus("connecting");
    connect();
  }, []);

  const addMatch = useCallback((payload) => sendRaw({ type: "pool_add", ...payload }), [sendRaw]);
  const joinMatch = useCallback((id) => sendRaw({ type: "pool_join", id }), [sendRaw]);
  const leaveMatch = useCallback((id) => sendRaw({ type: "pool_leave", id }), [sendRaw]);
  const deleteMatch = useCallback((id) => sendRaw({ type: "pool_del", id }), [sendRaw]);

  return {
    status,
    nick,
    room,
    topic,
    users,
    messages,
    matches,
    dms,
    activeDm,
    unreadDms,
    unreadMentions,
    openDm,
    setActiveDm,
    reconnect,
    sendChat,
    setNickName,
    joinRoom,
    updateTopic,
    sendDm,
    addMatch,
    joinMatch,
    leaveMatch,
    deleteMatch,
  };
}