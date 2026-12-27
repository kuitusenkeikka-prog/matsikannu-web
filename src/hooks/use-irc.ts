import { useCallback, useEffect, useRef, useState } from 'react';
import { demoUsers, initialData, readPoolMatches, type Message, type IrcData, type PoolMatch } from '@/lib/irc-model';
import { loadIrcData, saveIrcData } from '@/lib/irc-storage';
export type IrcEvent = { type: 'nick_assigned' | 'users' | 'topic' | 'room_joined' | 'system' | 'chat' | 'dm' | 'pool'; nick?: string; from?: string; to?: string; room?: string; text?: string; topic?: string; users?: string[]; matches?: PoolMatch[] };
export function useIrc(active: string, onRoom: (room: string) => void, wsUrl?: string) {
 const configuredUrl = wsUrl?.trim() || (import.meta.env['VITE_WS_URL'] as string | undefined)?.trim() || '';
 const [data, setData] = useState<IrcData>(() => ({ ...initialData(), ...(configuredUrl ? {matches:[]} : {}) }));
 const [liveRequested, setLiveRequested] = useState(Boolean(configuredUrl));
 const [ready, setReady] = useState(false);
 const [status, setStatus] = useState<'demo' | 'connecting' | 'connected' | 'disconnected'>(configuredUrl ? 'connecting' : 'demo');
 const [users, setUsers] = useState<string[]>(configuredUrl ? [] : demoUsers);
 const [unread, setUnread] = useState<Record<string, number>>({ '#cs2': 3, '#lol': 2, jere: 1 });
 const [url, updateUrl] = useState(configuredUrl || 'ws://localhost:8080');
 const socket = useRef<WebSocket | null>(null);
 const socketUrl = useRef('');
 const joinedRoom = useRef<string | null>(null);
 const autoConnected = useRef<string | null>(null);
 const latest = useRef({ active, data, onRoom }); latest.current = { active, data, onRoom };
 useEffect(() => { const stored=loadIrcData(); setData({...stored,...(configuredUrl ? {matches:[]} : {})}); setReady(true); return () => { const previous=socket.current; socket.current=null; joinedRoom.current=null; autoConnected.current=null; previous?.close(); }; }, []);
 useEffect(() => { if (ready && status === 'demo') saveIrcData(data); }, [data, ready, status]);
 useEffect(() => { setUnread(u => ({ ...u, [active]: 0 })); }, [active]);
 useEffect(() => { const count = Object.values(unread).reduce((s,n) => s+n,0); document.title = `${count ? `(${count}) ` : ''}Matsikannu — ${active}`; }, [unread, active]);
 const addMessage = useCallback((room: string, nick: string, text: string, type: Message['type'] = 'chat', pending = false) => { const message: Message = { id: crypto.randomUUID(), room, nick, text, type, time: new Date().toLocaleTimeString('fi-FI', { hour:'2-digit', minute:'2-digit' }).replace('.', ':'), ...(pending ? { pending:true } : {}) }; setData(d => ({ ...d, messages:[...d.messages, message] })); }, []);
 const receive = useCallback((e: IrcEvent) => {
  const current = latest.current;
  if (e.type === 'pool') { const matches = readPoolMatches(e.matches); setData(d => ({ ...d, matches })); return; }
  if (e.type === 'nick_assigned' && e.nick) { setData(d => ({ ...d, nick:e.nick! })); return; }
  if (e.type === 'users' && Array.isArray(e.users)) { setUsers(e.users); return; }
  if (e.type === 'topic') { const room = e.room || current.active; setData(d => ({ ...d, topics:{...d.topics, [room]:e.topic ?? e.text ?? ''} })); return; }
  if (e.type === 'room_joined') { return; }
  const nick = e.from || e.nick || 'palvelin';
  const room = e.type === 'dm' ? (nick === current.data.nick ? e.to || current.active : nick) : e.room || current.active;
  if (e.type === 'dm') { setData(d => ({ ...d, dms:Array.from(new Set([...d.dms, room])) })); if (current.data.sound) { try { const audio = new AudioContext(); const oscillator = audio.createOscillator(); const gain = audio.createGain(); oscillator.connect(gain); gain.connect(audio.destination); oscillator.frequency.value=660; gain.gain.setValueAtTime(0.035,audio.currentTime); gain.gain.exponentialRampToValueAtTime(0.001,audio.currentTime+0.14); oscillator.start(); oscillator.stop(audio.currentTime+0.15); oscillator.onended=() => { void audio.close(); }; } catch { /* Sound is optional. */ } } }
  addMessage(room,nick,e.text || '',e.type === 'system' ? 'system' : e.type === 'dm' ? 'dm' : 'chat');
  if (room !== current.active || document.hidden) setUnread(u => ({ ...u,[room]:(u[room] || 0)+1 }));
 }, [addMessage]);
 const joinRoom = useCallback((room: string) => {
  const ws=socket.current;
  if (!room.startsWith('#') || joinedRoom.current===room || ws?.readyState!==WebSocket.OPEN) return;
  joinedRoom.current=room;
  ws.send(JSON.stringify({type:'join',room}));
 }, []);
 const connect = useCallback((address?: string) => {
  const target=(address ?? url).trim();
  setLiveRequested(true);
  if(socket.current && socketUrl.current===target && (socket.current.readyState===WebSocket.CONNECTING || socket.current.readyState===WebSocket.OPEN)) return;
  const previous=socket.current; socket.current=null; joinedRoom.current=null; previous?.close(); setStatus('connecting'); setUsers([]); setData(d=>({...d,matches:[]}));
  try {
   const parsedUrl=new URL(target);
   if(!['ws:','wss:'].includes(parsedUrl.protocol)) throw new Error('Invalid WebSocket URL');
   const ws=new WebSocket(target); socket.current=ws; socketUrl.current=target;
   ws.onopen=()=>{ if(socket.current!==ws) return; setStatus('connected'); ws.send(JSON.stringify({type:'nick',nick:latest.current.data.nick})); joinRoom(latest.current.active); };
   ws.onmessage=event=>{ if(socket.current!==ws) return; try { const parsed=JSON.parse(String(event.data)) as IrcEvent; if(parsed && typeof parsed.type==='string') receive(parsed); } catch { addMessage(latest.current.active,'palvelin','Viestin muotoa ei voitu lukea.','system'); } };
   const closed=()=>{ if(socket.current!==ws) return; socket.current=null; joinedRoom.current=null; ws.close(); setUsers([]); setData(d=>({...d,matches:[]})); setStatus('disconnected'); };
   ws.onerror=closed; ws.onclose=closed;
  } catch { setStatus('disconnected'); }
 }, [url, receive, addMessage, joinRoom]);
 useEffect(()=>{ if(ready && configuredUrl && autoConnected.current!==configuredUrl) { autoConnected.current=configuredUrl; updateUrl(configuredUrl); connect(configuredUrl); } },[ready, configuredUrl, connect]);
 useEffect(()=>{ if(status==='connected') joinRoom(active); },[active,status,joinRoom]);
 const transmit = (event: Record<string, unknown>) => { if (socket.current?.readyState === WebSocket.OPEN) { socket.current.send(JSON.stringify(event)); return true; } return false; };
 const disconnect = () => { const previous = socket.current; socket.current=null; joinedRoom.current=null; previous?.close(); setUsers([]); setData(d=>({...d,matches:[]})); setStatus('disconnected'); };
 const setUrl = (value:string) => { updateUrl(value); if(value.trim()) { setLiveRequested(true); if(status==='demo') { setUsers([]); setData(d=>({...d,matches:[]})); setStatus('disconnected'); } } };
 const enableDemo = () => { if(liveRequested || configuredUrl) return; disconnect(); setData(loadIrcData()); setUsers(demoUsers); setStatus('demo'); };
 return { data, setData, ready, status, users, unread, setUnread, url, setUrl, liveRequested, connect, disconnect, enableDemo, transmit, addMessage };
}
