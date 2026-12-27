import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { useIrc, type IrcEvent } from '@/hooks/use-irc';
import { poolAddEvent, readPoolMatches } from '@/lib/irc-model';
class SocketMock {
 static OPEN=1; static CONNECTING=0; static instance:SocketMock;
 readyState=1; sent:string[]=[];
 onopen:(()=>void)|null=null; onmessage:((e:{data:string})=>void)|null=null; onerror:(()=>void)|null=null; onclose:(()=>void)|null=null;
 constructor(public url:string) { SocketMock.instance=this; }
 send(value:string){this.sent.push(value);}
 close(){this.readyState=3;this.onclose?.();}
 receive(event:IrcEvent){this.onmessage?.({data:JSON.stringify(event)});}
}
describe('WebSocket-adapteri',()=>{
 beforeEach(()=>{localStorage.clear();vi.stubGlobal('WebSocket',SocketMock);});
  afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
  it('yhdistää automaattisesti asetettuun osoitteeseen eikä palaa esittelytilaan yhteyden katketessa',async()=>{
   vi.stubEnv('VITE_WS_URL','wss://irc.example.test');const {result}=renderHook(()=>useIrc('#matsi',vi.fn()));
   await waitFor(()=>expect(result.current.ready).toBe(true));expect(result.current.status).toBe('connecting');expect(result.current.users).toEqual([]);
   act(()=>SocketMock.instance.onopen?.());expect(result.current.status).toBe('connected');expect(result.current.users).toEqual([]);
   act(()=>result.current.disconnect());expect(result.current.status).toBe('disconnected');
   act(()=>result.current.enableDemo());expect(result.current.status).toBe('disconnected');expect(result.current.users).toEqual([]);expect(result.current.data.matches).toEqual([]);
  });
  it('nollaa avatun DM:n lukemattomat ja säilyttää pool-viestien nimet',()=>{
   const {result,rerender}=renderHook(({active})=>useIrc(active,vi.fn()),{initialProps:{active:'#matsi'}});
   expect(result.current.unread['jere']).toBe(1);rerender({active:'jere'});expect(result.current.unread['jere']).toBe(0);
   act(()=>result.current.connect());act(()=>SocketMock.instance.onopen?.());
   const match={id:'1',game:'CS2',title:'Premier, rentoa peliä',note:'~10-15k rating · mikki plussaa',owner:'jere',players:3,maxPlayers:5,members:['jere','mika','teemu']};
   const expected=readPoolMatches([match]);
   act(()=>SocketMock.instance.receive({type:'pool',matches:[match]}));expect(result.current.data.matches).toEqual(expected);
   for(const type of ['pool_add','pool_join','pool_leave','pool_del']) act(()=>{result.current.transmit(type==='pool_add'?poolAddEvent({game:'CS2',title:'5v5',detail:'',capacity:5}):{type,id:match.id});});
   expect(SocketMock.instance.sent.slice(-4).map(value=>JSON.parse(value))).toEqual([{type:'pool_add',game:'CS2',title:'5v5',note:'',maxPlayers:5},{type:'pool_join',id:'1'},{type:'pool_leave',id:'1'},{type:'pool_del',id:'1'}]);
   act(()=>SocketMock.instance.onmessage?.({data:JSON.stringify({type:'pool',matches:[{...match,members:null}]})}));
   expect(result.current.data.messages.at(-1)?.text).toBe('Viestin muotoa ei voitu lukea.');
   expect(result.current.data.matches).toEqual(expected);
   act(()=>SocketMock.instance.receive({type:'pool',matches:[]}));expect(result.current.data.matches).toEqual([]);
  });
 it('ei väitä esittelytilaa palvelinyhteydeksi',()=>{const {result}=renderHook(()=>useIrc('#matsi',vi.fn()));expect(result.current.status).toBe('demo');expect(result.current.transmit({type:'chat',text:'testi'})).toBe(false);});
 it('ei lataa tallennettuja demomatseja kyselyosoitteella edes epäonnistumisen jälkeen',()=>{
  const {result}=renderHook(()=>useIrc('#matsi',vi.fn(),'wss://query.example.test'));
  expect(result.current.data.matches).toEqual([]);expect(result.current.users).toEqual([]);
  act(()=>SocketMock.instance.onerror?.());expect(result.current.status).toBe('disconnected');
  expect(result.current.data.matches).toEqual([]);expect(result.current.users).toEqual([]);
  act(()=>result.current.connect());act(()=>SocketMock.instance.onopen?.());
  expect(result.current.status).toBe('connected');expect(result.current.data.matches).toEqual([]);
 });
 it('tyhjentää demotiedot heti asetusten osoitetta annettaessa ja myös virheellisellä osoitteella',()=>{
  const {result}=renderHook(()=>useIrc('#matsi',vi.fn()));expect(result.current.users).toHaveLength(12);expect(result.current.data.matches.length).toBeGreaterThan(0);
  act(()=>result.current.setUrl('virheellinen-osoite'));expect(result.current.status).toBe('disconnected');expect(result.current.users).toEqual([]);expect(result.current.data.matches).toEqual([]);
  act(()=>result.current.connect());expect(result.current.status).toBe('disconnected');
  act(()=>result.current.enableDemo());expect(result.current.users).toEqual([]);expect(result.current.data.matches).toEqual([]);
 });
 it('tyhjentää palvelimen poolin ja käyttäjät katketessa ja odottaa uusia tietoja uudelleenyhdistämisessä',()=>{
  const {result}=renderHook(()=>useIrc('#matsi',vi.fn(),'wss://query.example.test'));const ws=SocketMock.instance;act(()=>ws.onopen?.());
  act(()=>ws.receive({type:'users',users:['samu']}));
  act(()=>ws.receive({type:'pool',matches:[{id:'1',game:'CS2',title:'Palvelimen matsi',note:'',owner:'samu',players:1,maxPlayers:5,members:['samu']}]}));
  expect(result.current.data.matches).toHaveLength(1);act(()=>ws.onclose?.());
  expect(result.current.data.matches).toEqual([]);expect(result.current.users).toEqual([]);
  act(()=>result.current.connect());act(()=>SocketMock.instance.onopen?.());expect(result.current.data.matches).toEqual([]);expect(result.current.users).toEqual([]);
 });
 it('käyttää kyselyosoitetta ympäristömuuttujan sijaan ja yhdistää kerran',async()=>{
  vi.stubEnv('VITE_WS_URL','wss://environment.example.test');
  const {result,rerender}=renderHook(()=>useIrc('#matsi',vi.fn(),'wss://query.example.test'));
  await waitFor(()=>expect(result.current.ready).toBe(true));
  const ws=SocketMock.instance;expect(ws.url).toBe('wss://query.example.test');expect(result.current.users).toEqual([]);
  act(()=>result.current.connect());expect(SocketMock.instance).toBe(ws);
  act(()=>ws.onopen?.());rerender();
  expect(ws.sent.map(s=>JSON.parse(s))).toEqual([{type:'nick',nick:result.current.data.nick},{type:'join',room:'#matsi'}]);
  expect(result.current.status).toBe('connected');expect(result.current.users).toEqual([]);
 });
 it('yhdistää asetuksissa annettuun osoitteeseen ilman ympäristömuuttujaa',()=>{
  vi.stubEnv('VITE_WS_URL','');const {result}=renderHook(()=>useIrc('#matsi',vi.fn()));
  act(()=>result.current.setUrl('wss://settings.example.test'));
  act(()=>result.current.connect());expect(SocketMock.instance.url).toBe('wss://settings.example.test');
  act(()=>SocketMock.instance.onopen?.());expect(result.current.status).toBe('connected');expect(result.current.users).toEqual([]);
  act(()=>SocketMock.instance.receive({type:'users',users:['samu','jere']}));expect(result.current.users).toEqual(['samu','jere']);
  act(()=>SocketMock.instance.onclose?.());expect(result.current.users).toEqual([]);expect(result.current.status).toBe('disconnected');
 });
 it('lähettää yhden joinin huonevaihdolle eikä kaiuta kuittauksia tai liity DM:ään',()=>{
  const onRoom=vi.fn();const {result,rerender}=renderHook(({active})=>useIrc(active,onRoom),{initialProps:{active:'#matsi'}});
  act(()=>result.current.connect());const ws=SocketMock.instance;act(()=>ws.onopen?.());
  act(()=>ws.receive({type:'room_joined',room:'#matsi'}));rerender({active:'#cs2'});
  act(()=>ws.receive({type:'room_joined',room:'#matsi'}));act(()=>ws.receive({type:'room_joined',room:'#cs2'}));rerender({active:'#cs2'});
  rerender({active:'jere'});rerender({active:'#cs2'});
  expect(onRoom).not.toHaveBeenCalled();
  expect(ws.sent.map(s=>JSON.parse(s)).filter(e=>e.type==='join'||e.type==='leave')).toEqual([{type:'join',room:'#matsi'},{type:'join',room:'#cs2'}]);
  act(()=>result.current.disconnect());act(()=>result.current.connect());const next=SocketMock.instance;act(()=>next.onopen?.());
  expect(next.sent.map(s=>JSON.parse(s)).filter(e=>e.type==='join')).toEqual([{type:'join',room:'#cs2'}]);
 });
 it('ei liity DM-kohteeseen yhteyden avautuessa',()=>{
  const {result}=renderHook(()=>useIrc('jere',vi.fn()));act(()=>result.current.connect());act(()=>SocketMock.instance.onopen?.());
  expect(SocketMock.instance.sent.map(s=>JSON.parse(s)).filter(e=>e.type==='join')).toEqual([]);
 });
 it('käsittelee seitsemän IRC-viestityyppiä ja lukemattomat DM-viestit',async()=>{
  const room=vi.fn();const {result}=renderHook(()=>useIrc('#matsi',room));
  await waitFor(()=>expect(result.current.ready).toBe(true));
  act(()=>result.current.connect());expect(result.current.users).toEqual([]);act(()=>SocketMock.instance.onopen?.());expect(result.current.status).toBe('connected');
  const receive=(event:IrcEvent)=>act(()=>SocketMock.instance.receive(event));
  receive({type:'nick_assigned',nick:'testinick'});expect(result.current.data.nick).toBe('testinick');
  receive({type:'users',users:['testinick','jere']});expect(result.current.users).toEqual(['testinick','jere']);
  receive({type:'topic',room:'#matsi',topic:'Uusi aihe'});expect(result.current.data.topics['#matsi']).toBe('Uusi aihe');
  receive({type:'room_joined',room:'#cs2'});expect(room).not.toHaveBeenCalled();
  receive({type:'system',room:'#matsi',text:'Liittyminen'});expect(result.current.data.messages.at(-1)?.type).toBe('system');
  receive({type:'chat',room:'#matsi',nick:'jere',text:'Moi'});expect(result.current.data.messages.at(-1)?.text).toBe('Moi');
  receive({type:'dm',from:'niko',to:'testinick',text:'Yksityinen'});expect(result.current.data.messages.at(-1)?.room).toBe('niko');expect(result.current.data.dms).toContain('niko');expect(result.current.unread['niko']).toBe(1);expect(document.title).toContain('(');
 });
});
