"use strict";
/* 聲音:音效可用 sounds/ 裡的 mp3 取代;背景音樂用 js/songs.js 的歌 */
const SOUNDS={'單張':['single',[520]],'對子':['pair',[520,660]],'葫蘆':['fullhouse',[440,550,660]],'順子':['straight',[440,494,554,587,659]],
  '鐵支':['quad',[196,196,196,392]],'一條龍':['dragon',[523,587,659,698,784,880,988,1047,1175,1319]],'同花順':['sflush',[523,659,784,1047,1319]],pass:['pass',[220]],
  first:['first',[523,659,784,1047,784,1047]],second:['second',[440,554,659,880]],end:['end',[523,784,1047]]};
/* 背景音樂嵌在 js/songs.js 的 SONGDATA 裡 */
const SONGS=[];
function loadSongs(){ // 畫面出來後才載入 16MB 的歌
  const t=document.createElement('script');t.src='js/songs.js';
  t.onload=()=>{SONGS.push(...window.SONGDATA.map(([title,file])=>({title,file})));const el=document.getElementById('song');if(el)el.textContent=songName()};
  document.body?.appendChild(t);
}
const songName=()=>SONGS.length?SONGS[song].title:'';
const vol={mbgm:0,bgm:25,sfx:70};
try{Object.assign(vol,JSON.parse(localStorage.getItem('sushe-big2-vol-2')))}catch(e){}
let ac=null,heard=null,song=0,seqOn=false,player=null;
const audio=()=>{ac=ac||new window.AudioContext();if(ac.state==='suspended')ac.resume();return ac};
function tone(f,t,len,wave,level){
  const o=ac.createOscillator(),g=ac.createGain();o.type=wave;o.frequency.value=f;
  g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+len+.02);
}
function beep(notes){
  try{audio();notes.forEach((f,i)=>tone(f,ac.currentTime+i*.09,.16,'sine',.2*vol.sfx/100))}catch(e){}
}
function play(key){
  if(!vol.sfx||!SOUNDS[key])return;
  const [file,notes]=SOUNDS[key];
  try{const a=new window.Audio(`sounds/${file}.mp3`);a.volume=vol.sfx/100;a.play().catch(()=>beep(notes))}catch(e){beep(notes)}
}
/* 用 Web Audio 自己解碼播放,不經過 <audio>(有些環境會擋內嵌音檔) */
let src=null,gain=null,loading=false,musicErr='';
function bytes(uri){
  const b=atob(uri.slice(uri.indexOf(',')+1)),u=new Uint8Array(b.length);
  for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  return u.buffer;
}
/* 單人用 bgm 音量;多人另外用 mbgm(預設 0),播放進度跟著房主 */
const inRoom=()=>typeof net!=='undefined'&&!!net;
const bgmKey=()=>inRoom()?'mbgm':'bgm';
const level=()=>(vol[bgmKey()]||0)/100;
const bufs={};let startedAt=0,wanted=null;
const songPos=()=>ac.currentTime-startedAt;
function stopSong(){if(src){src.onended=null;src.stop();src=null}}
function nextSong(){
  if(!SONGS.length)return;
  song=(song+1)%SONGS.length;wanted=null;stopSong();
  const el=document.getElementById('song');if(el)el.textContent=songName();
  sequence();
}
async function sequence(){
  if(!SONGS.length||!ac)return;
  if(gain)gain.gain.value=level();
  if(src||loading||(!level()&&!inRoom()))return; // 多人時靜音也照播,才能保持同步
  if(inRoom()&&!net.host&&!wanted)return;          // 客人等房主的進度
  loading=true;const i=song;
  try{
    const buf=bufs[i]||(bufs[i]=await ac.decodeAudioData(bytes(SONGS[i].file)));
    if(i===song){
      if(!gain){gain=ac.createGain();gain.connect(ac.destination)}
      gain.gain.value=level();
      const at=wanted?wanted.pos+(Date.now()-wanted.at)/1000:0;
      if(at<buf.duration){
        src=ac.createBufferSource();src.buffer=buf;src.connect(gain);
        src.onended=()=>{src=null;if(!inRoom()||net.host)nextSong()};
        src.start(0,at);startedAt=ac.currentTime-at;
      }
      musicErr='';
    }
  }catch(e){musicErr=e.name}
  loading=false;
  if(i!==song)sequence();
}
function music(){ // 瀏覽器規定:要點過畫面才能播
  try{audio();if(!seqOn){seqOn=true;setInterval(sequence,200);sequence()}}catch(e){}
}
const audioPanel=()=>`<div class="audio">${[[bgmKey(),'背景音樂'],['sfx','遊戲音效']].map(([k,t])=>`<div>${t} <span id="v-${k}">${vol[k]||'關'}</span><input type="range" min="0" max="100" step="5" value="${vol[k]}" data-vol="${k}" aria-label="${t}音量"></div>`).join('')}<div>♪ <b id="song">${songName()}</b> ${btn('song','下一首',1)}</div><div>${btn('test','測試聲音')}<div id="astat"></div><small>版本 12/29-D</small></div></div>`;
function testSound(){
  const el=document.getElementById('astat');
  beep([523,659,784]);
  if(el)el.textContent=`剛剛應該有三聲嗶。聲音系統:${ac?ac.state:'無法啟動'};音樂:${!level()?'音量是 0':musicErr?'失敗 '+musicErr:src?'播放中':'載入中,幾秒後再按一次'}`;
}
function listen(){ // S.fx=[流水號,音效名];連線的客人也收得到
  const now=String(S.fx||'');
  if(heard!==null&&now!==heard&&S.fx)play(S.fx[1]);
  heard=now;
}
