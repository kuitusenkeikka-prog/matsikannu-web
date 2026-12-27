import { initialData, type IrcData } from './irc-model';
const key = 'matsikannu-demo-v1';
export function loadIrcData(): IrcData { try { const raw = localStorage.getItem(key); if (!raw) return initialData(); const value = JSON.parse(raw) as IrcData; if (typeof value.nick !== 'string' || !Array.isArray(value.messages) || !Array.isArray(value.matches) || !Array.isArray(value.dms) || !value.topics) return initialData(); return value; } catch { return initialData(); } }
export function saveIrcData(data: IrcData) { try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* Demo remains usable without storage. */ } }
