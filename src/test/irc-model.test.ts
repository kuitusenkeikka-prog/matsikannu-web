import {describe,it,expect} from 'vitest';
import {parseCommand,joinMatch,leaveMatch,deleteMatch,initialData,readPoolMatches,matchPlayerCount,poolAddEvent} from '@/lib/irc-model';
describe('IRC-komennot',()=>{
 it('säilyttää topicin ja yksityisviestin sanat',()=>{expect(parseCommand('/topic Hyvää seuraa tänään').value).toBe('Hyvää seuraa tänään');expect(parseCommand('/msg jere Moi kaveri').args).toEqual(['jere','Moi','kaveri']);});
 it('tukee kaikkia matsipoolin komentoja',()=>{for(const command of ['!add','!list','!join','!del','!who'])expect(parseCommand(`${command} testi`).command).toBe(command);});
});
describe('Matsipooli',()=>{
 it('sovittaa palvelimen jäsenet, lisätiedot ja paikkamäärät korttiin',()=>{
  const [match]=readPoolMatches([{id:'1',game:'CS2',title:'Premier, rentoa peliä',note:'~10-15k rating · mikki plussaa',players:3,maxPlayers:5,owner:'jere',members:['jere','mika','teemu']}]);
  expect(match).toEqual({id:'1',game:'CS2',title:'Premier, rentoa peliä',detail:'~10-15k rating · mikki plussaa',playerCount:3,capacity:5,owner:'jere',players:['jere','mika','teemu']});
 });
 it('käyttää palvelimen pelaajamäärää eikä jäsenlistan pituutta täynnä-tilaan',()=>{
  const [match]=readPoolMatches([{id:'1',game:'CS2',title:'5v5',note:'',players:5,maxPlayers:5,owner:'jere',members:['jere']}]);
  expect(match).toBeDefined();if(!match)throw new Error('Puuttuva matsi');
  expect(matchPlayerCount(match)).toBe(5);expect(matchPlayerCount(match)>=match.capacity).toBe(true);expect(match.players.includes('samu')).toBe(false);
 });
 it('lähettää pool_add-kentät suoraan ilman paikallista tunnistetta tai omistajaa',()=>{
  expect(poolAddEvent({game:'CS2',title:'5v5',detail:'',capacity:5})).toEqual({type:'pool_add',game:'CS2',title:'5v5',note:'',maxPlayers:5});
 });
 it('poistuminen vapauttaa paikan ja sallii uudelleen liittymisen myös omistajalle',()=>{const matches=initialData().matches;const left=leaveMatch(matches,'retro','samu');expect(left.find(m=>m.id==='retro')?.players).toEqual([]);expect(left.find(m=>m.id==='retro')?.owner).toBe('samu');expect(joinMatch(left,'retro','samu').find(m=>m.id==='retro')?.players).toEqual(['samu']);});
 it('lisää pelaajan vain kerran eikä ylitä paikkamäärää',()=>{const matches=initialData().matches;const once=joinMatch(matches,'cs-premier','samu');expect(once[0]?.players).toContain('samu');const twice=joinMatch(once,'cs-premier','samu');expect(twice[0]?.players.length).toBe(4);const full=joinMatch(twice,'cs-premier','vilma');expect(joinMatch(full,'cs-premier','extra')[0]?.players.length).toBe(5);});
 it('sallii vain oman matsin poistamisen',()=>{const matches=initialData().matches;expect(deleteMatch(matches,'cs-premier','samu')).toHaveLength(4);expect(deleteMatch(matches,'retro','samu')).toHaveLength(3);});
});
