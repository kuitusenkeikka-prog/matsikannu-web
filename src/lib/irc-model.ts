import { z } from 'zod';
export type Message = { id: string; room: string; nick: string; text: string; time: string; type: 'chat' | 'system' | 'dm'; pending?: boolean };
export type Match = { id: string; game: string; title: string; detail: string; owner: string; players: string[]; capacity: number; playerCount?: number };
const poolMatchSchema = z.object({ id:z.string(), game:z.string(), title:z.string(), note:z.string(), players:z.number().int().nonnegative(), maxPlayers:z.number().int().positive(), owner:z.string(), members:z.array(z.string()) });
export type PoolMatch = z.infer<typeof poolMatchSchema>;
export function readPoolMatches(value: unknown): Match[] {
 return z.array(poolMatchSchema).parse(value).map(m => ({ id:m.id, game:m.game, title:m.title, detail:m.note, owner:m.owner, players:m.members, capacity:m.maxPlayers, playerCount:m.players }));
}
export function matchPlayerCount(match: Match) { return match.playerCount ?? match.players.length; }
export function poolAddEvent(match: Pick<Match, 'game' | 'title' | 'detail' | 'capacity'>) {
 return { type:'pool_add', game:match.game, title:match.title, note:match.detail, maxPlayers:match.capacity };
}
export type IrcData = { nick: string; sound: boolean; messages: Message[]; matches: Match[]; topics: Record<string, string>; dms: string[] };
export const rooms = ['#matsi', '#cs2', '#lol', '#retro'];
export const demoUsers = ['samu', 'jere', 'allu', 'niko', 'MatsiBot', 'sneaky', 'vilma', 'zeus', 'mikko', 'n0va', 'Eetu', 'teemu'];
export const commands = [ { command: '/nick', hint: 'Vaihda nimimerkkiä', usage: '/nick nimimerkki' }, { command: '/join', hint: 'Liity kanavalle', usage: '/join #kanava' }, { command: '/msg', hint: 'Lähetä yksityisviesti', usage: '/msg nimi viesti' }, { command: '/topic', hint: 'Vaihda kanavan aihetta', usage: '/topic aihe' } ];
export function parseCommand(text: string) { const [command = '', ...args] = text.trim().split(/\s+/); return { command: command.toLowerCase(), args, value: args.join(' ') }; }
export function joinMatch(matches: Match[], id: string, nick: string): Match[] { return matches.map(m => m.id === id && m.players.length < m.capacity && !m.players.includes(nick) ? { ...m, players: [...m.players, nick] } : m); }
export function deleteMatch(matches: Match[], id: string, nick: string) { return matches.filter(m => m.id !== id || m.owner !== nick); }
export function leaveMatch(matches: Match[], id: string, nick: string): Match[] { return matches.map(m => m.id === id ? { ...m, players: m.players.filter(player => player !== nick) } : m); }
export function nickColor(nick: string) { return ['nick-cyan', 'nick-purple', 'nick-green', 'nick-amber', 'nick-pink'][Array.from(nick).reduce((s, c) => s + c.charCodeAt(0), 0) % 5] ?? 'nick-cyan'; }
const lines: [string,string,string,string?][] = [
 ['15:02','system','jere liittyi kanavalle #matsi'],
 ['15:03','jere','Morjes! Löytyiskö tänään porukkaa CS:ään?'],
 ['15:03','allu','Joo! Mä oon messissä 👋'],
 ['15:04','niko','Sama täällä, faceit vai premier?'],
 ['15:04','jere','Premier vois olla hyvä. Rennosti vaan, ei hiki otsassa :D'],
 ['15:05','samu','Kuulostaa hyvältä. Tarvitaan vielä yks!'],
 ['15:05','MatsiBot','Uusi matsi lisätty pooliin. CS2 · Premier, rentoa peliä · 3/5 pelaajaa'],
 ['15:06','system','vilma liittyi kanavalle #matsi'],
 ['15:06','vilma','Heii! Onks täällä lol-pelaajia?'],
 ['15:07','sneaky','Täällä! Aramit kelpaa aina'],
 ['15:07','vilma','Jes, laitan matsin pooliin ✨'],
 ['15:08','MatsiBot','Uusi matsi lisätty pooliin. LoL · ARAM & chill · 2/5 pelaajaa'],
 ['15:09','allu','@jere millon alotellaan?'],
 ['15:09','jere','Heti kun saadaan porukka kasaan. Liittykää poolista →'],
 ['15:10','niko','Kahvi tippumaan ja sit mennään ☕'],
 ['15:11','samu','Tää on se oikea pre-game ritual'],
 ['15:12','jere','Kyllä 😎'],
];
export function initialData(): IrcData { return { nick: 'samu', sound: false, dms: ['jere'], topics: { '#matsi': 'Hyvää seuraa, hyviä matseja. Löydä peliporukkasi täältä. 🎮', '#cs2': 'Counter-Strike 2 • Premier, FACEIT ja hyvä peliseura', '#lol': 'Summoner’s Rift tai ARAM — löydä oma joukkueesi.', '#retro': 'Vanhat pelit, parhaat muistot.' }, messages: lines.map(([time,nick,text], i) => ({ id: `seed-${i}`, time, nick, text, room: '#matsi', type: nick === 'system' ? 'system' : 'chat' })), matches: [ { id:'cs-premier', game:'CS2', title:'Premier, rentoa peliä', detail:'~10–15k rating · mikki plussaa', owner:'jere', players:['jere','allu','niko'], capacity:5 }, { id:'lol-aram', game:'LoL', title:'ARAM & chill', detail:'Ei tryhardia, kaikki tervetulleita', owner:'vilma', players:['vilma','sneaky'], capacity:5 }, { id:'cs-faceit', game:'CS2', title:'FACEIT-grindiä', detail:'Level 7+ · tavoitteena voitto', owner:'zeus', players:['zeus','mikko','n0va','Eetu'], capacity:5 }, { id:'retro', game:'Retro', title:'Age of Empires II', detail:'2v2 · nostalgiaa ja hyvää seuraa', owner:'samu', players:['samu'], capacity:4 } ] }; }
