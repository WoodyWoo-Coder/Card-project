"use strict";
/* 語音和鏡頭:WebRTC 點對點直連,用 Supabase 廣播交換連線資料 */
const M={stream:null,peers:{},box:null,err:'',off:{},retried:0,res:0};
const rtcSend=(to,d)=>send({type:'rtc',from:net.id,to,...d});
/* 聊天室和音樂同步 */
let chat=null,unread=0;
function chatUI(){
  if(!chat){
    chat=document.createElement('div');chat.id='chat';
    chat.innerHTML='<div id="cpanel" hidden><div id="clog" aria-live="polite"></div><div id="cin"><input id="ctext" maxlength="100" placeholder="輸入訊息" aria-label="聊天訊息"><button class="act" id="csend">送出</button></div></div><button class="act" id="copen">💬</button>';
    document.body.appendChild(chat);
    const q=i=>chat.querySelector(i);
    q('#copen').onclick=()=>{const p=q('#cpanel');p.hidden=!p.hidden;unread=0;badge();if(!p.hidden)q('#clog').scrollTop=1e6};
    const say=()=>{const t=q('#ctext').value.trim();if(!t||!net)return;send({type:'chat',from:net.id,text:t});line(net.name,t);q('#ctext').value=''};
    q('#csend').onclick=say;
    q('#ctext').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)say()}; // 注音選字時的 Enter 不送出
  }
}
const badge=()=>{chat.querySelector('#copen').textContent=unread?`💬 ${unread}`:'💬'};
function line(name,text){
  const log=chat.querySelector('#clog'),d=document.createElement('div'),b=document.createElement('b');
  b.textContent=name+':';d.append(b,String(text).slice(0,100));log.appendChild(d);
  while(log.children.length>50)log.firstChild.remove();
  log.scrollTop=1e6;
}
function social(m){
  if(m.type==='chat'){
    const p=net.players.find(p=>p.id===m.from);if(!p||!chat)return;
    line(p.name,m.text);if(chat.querySelector('#cpanel').hidden){unread++;badge()}
  }else if(!net.host&&ac&&SONGS[m.song]){
    if(m.song===song&&(loading||(src&&Math.abs(songPos()-m.pos)<.6)))return;
    song=m.song;wanted={pos:m.pos,at:Date.now()};stopSong();
    const el=document.getElementById('song');if(el)el.textContent=songName();
    sequence();
  }
}
setInterval(()=>{if(net&&net.host&&ac&&src)send({type:'music',song,pos:songPos()})},2000);
function mediaUI(){
  if(!document.body?.appendChild)return;
  if(!net){if(M.box)M.box.hidden=true;return}
  chatUI();
  if(!M.box){
    M.box=document.createElement('div');M.box.id='media';
    M.box.innerHTML='<div class="row hand"><button class="act sub" id="mic"></button><button class="act sub" id="cam"></button></div><div id="mmsg"></div><div id="tiles" class="row hand"></div>';
    document.body.appendChild(M.box);
    M.box.querySelector('#mic').onclick=toggleMic;M.box.querySelector('#cam').onclick=toggleCam;
  }
  M.box.hidden=false;
  const a=M.stream?.getAudioTracks()[0],v=M.stream?.getVideoTracks()[0];
  M.box.querySelector('#mic').textContent=!a?'🎤 加入語音':a.enabled?'🎤 靜音':'🔇 取消靜音';
  M.box.querySelector('#cam').textContent=v?'📷 關鏡頭':'📷 開鏡頭';
  M.box.querySelector('#mmsg').textContent=M.err;
}
function tile(id,stream,label){
  if(id==='me'&&!stream.getVideoTracks().length){M.box.querySelector('[data-peer="me"]')?.remove();return}
  let t=M.box.querySelector(`[data-peer="${id}"]`);
  if(!t){t=document.createElement('figure');t.dataset.peer=id;t.innerHTML='<button class="fs" aria-label="全螢幕">⛶</button><video autoplay playsinline></video><figcaption></figcaption>';
    t.querySelector('.fs').onclick=()=>{const on=t.classList.toggle('full');t.querySelector('.fs').textContent=on?'✕':'⛶'};M.box.querySelector('#tiles').appendChild(t)}
  const v=t.querySelector('video');v.muted=id==='me';if(v.srcObject!==stream)v.srcObject=stream;v.style.display=M.off[id]?'none':'';v.play?.().catch(()=>{});
  t.querySelector('figcaption').textContent=label;
}
let busy=false;
/* 有些鏡頭在 640x480 會斷線,所以先要 720p;斷了就換下一種 */
const RES=[[1280,720],[1920,1080],[640,480]];
/* 麥克風和鏡頭一次要齊(iPhone 上分兩次要,前一個可能被系統關掉) */
async function capture(video){
  if(busy)return false; busy=true;
  try{
    const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:video&&{width:{ideal:RES[M.res||0][0]},height:{ideal:RES[M.res||0][1]}}});
    const old=M.stream, a=old?.getAudioTracks()[0];
    if(a)s.getAudioTracks()[0].enabled=a.enabled;
    M.stream=s;M.err='';
    for(const t of s.getTracks()){
      watch(t);
      for(const pc of Object.values(M.peers)){
        const x=pc.getSenders().find(x=>x.track?.kind===t.kind);
        if(x)await x.replaceTrack(t);else pc.addTrack(t,s);
      }
    }
    old?.getTracks().forEach(t=>t.stop());
    tile('me',s,'我');
    rtcSend(null,{cam:video?1:0});
    return true;
  }catch(e){M.err='開不了麥克風或鏡頭:'+e.name+'(要用 https 網址,並按允許)';return false}
  finally{busy=false;mediaUI()}
}
function dropVideo(t){
  t.stop();M.stream.removeTrack(t);
  Object.values(M.peers).forEach(pc=>pc.getSenders().filter(x=>x.track===t).forEach(x=>pc.removeTrack(x)));
  tile('me',M.stream,'我');rtcSend(null,{cam:0});
}
function watch(t){ // 被系統或別的 app 搶走時,顯示原因
  t.onended=()=>{
    if(!M.stream?.getTracks().includes(t))return;
    M.err=(t.kind==='video'?'鏡頭':'麥克風')+'被系統中斷,請再按一次';
    if(t.kind==='video'){
      dropVideo(t);
      if((M.retried|0)<2){M.retried=(M.retried|0)+1;M.res=((M.res|0)+1)%3;M.err='鏡頭中斷,換一種畫質重開…';setTimeout(()=>{if(M.stream)capture(true)},1000)}
    }
    mediaUI();
  };
}
async function join(video){
  if(await capture(video))rtcSend(null,{hello:1});
  mediaUI();
}
function toggleMic(){
  const a=M.stream?.getAudioTracks()[0];
  if(!a||a.readyState==='ended')return M.stream?capture(false):join(false);
  a.enabled=!a.enabled;mediaUI();
}
function toggleCam(){
  if(!M.stream)return join(true);
  const old=M.stream.getVideoTracks()[0];
  if(!old){M.retried=0;return capture(true)}
  dropVideo(old);M.err='';M.retried=0;mediaUI();
}
function peer(id){
  if(M.peers[id])return M.peers[id];
  const pc=M.peers[id]=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
  pc.onicecandidate=e=>{if(e.candidate&&net)rtcSend(id,{cand:e.candidate.toJSON()})};
  pc.onnegotiationneeded=async()=>{try{pc.making=true;await pc.setLocalDescription();rtcSend(id,{desc:pc.localDescription.toJSON()})}catch(e){}pc.making=false};
  const got={}; // 每種(聲音、畫面)只留最新一條,合在一起播
  pc.ontrack=e=>{got[e.track.kind]=e.track;tile(id,new MediaStream(Object.values(got)),net?.players.find(p=>p.id===id)?.name||'朋友')};
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'){M.err='有人連不上語音(網路限制),換 Wi-Fi 試試';mediaUI()}};
  M.stream.getTracks().forEach(t=>pc.addTrack(t,M.stream));
  return pc;
}
async function rtc(m){
  if(!M.stream||(m.to&&m.to!==net.id))return;
  if(m.hello){ // 對方剛加入:丟掉舊連線重建
    if(!m.to){M.peers[m.from]?.close();delete M.peers[m.from];rtcSend(m.from,{hello:1})}
    if(net.id<m.from)peer(m.from); // 只讓一邊先發邀請,避免互撞
    return;
  }
  if(m.cam!==undefined){ // 對方開或關鏡頭
    M.off[m.from]=!m.cam;
    const v=M.box.querySelector(`[data-peer="${m.from}"] video`);if(v)v.style.display=m.cam?'':'none';
    return;
  }
  const pc=peer(m.from);
  try{
    if(m.desc){
      if(m.desc.type==='offer'&&(pc.making||pc.signalingState!=='stable')&&net.id<m.from)return;
      await pc.setRemoteDescription(m.desc);
      if(m.desc.type==='offer'){await pc.setLocalDescription();rtcSend(m.from,{desc:pc.localDescription.toJSON()})}
    }else if(m.cand)await pc.addIceCandidate(m.cand);
  }catch(e){}
}
function mediaStop(){
  M.stream?.getTracks().forEach(t=>t.stop());Object.values(M.peers).forEach(pc=>pc.close());
  M.stream=null;M.peers={};M.off={};M.retried=0;M.err='';M.box?.remove();M.box=null;
  chat?.remove();chat=null;unread=0;
  vol.mbgm=0;wanted=null;stopSong(); // 離開房間:下次多人仍從靜音開始
}
