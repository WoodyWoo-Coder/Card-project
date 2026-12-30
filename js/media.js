"use strict";
/* 語音和鏡頭:WebRTC 點對點直連,用 Supabase 廣播交換連線資料 */
const M={stream:null,peers:{},box:null,err:''};
const rtcSend=(to,d)=>send({type:'rtc',from:net.id,to,...d});
function mediaUI(){
  if(!document.body?.appendChild)return;
  if(!net){if(M.box)M.box.hidden=true;return}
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
  let t=M.box.querySelector(`[data-peer="${id}"]`);
  if(!t){t=document.createElement('figure');t.dataset.peer=id;t.innerHTML='<video autoplay playsinline></video><figcaption></figcaption>';M.box.querySelector('#tiles').appendChild(t)}
  const v=t.querySelector('video');v.muted=id==='me';if(v.srcObject!==stream)v.srcObject=stream;v.play?.().catch(()=>{});
  t.querySelector('figcaption').textContent=label;
}
async function join(video){
  try{
    const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:video?{width:240}:false});
    M.stream=s;M.err='';tile('me',s,'我');rtcSend(null,{hello:1});
  }catch(e){M.err='開不了麥克風或鏡頭:'+e.name+'(要用 https 網址,並按允許)'}
  mediaUI();
}
function toggleMic(){
  if(!M.stream)return join(false);
  const a=M.stream.getAudioTracks()[0];a.enabled=!a.enabled;mediaUI();
}
async function toggleCam(){
  if(!M.stream)return join(true);
  const old=M.stream.getVideoTracks()[0];
  if(old){old.stop();M.stream.removeTrack(old);Object.values(M.peers).forEach(pc=>pc.getSenders().filter(x=>x.track===old).forEach(x=>pc.removeTrack(x)))}
  else try{
    const t=(await navigator.mediaDevices.getUserMedia({video:{width:240}})).getVideoTracks()[0];
    M.stream.addTrack(t);Object.values(M.peers).forEach(pc=>pc.addTrack(t,M.stream));
  }catch(e){M.err='開不了鏡頭:'+e.name}
  tile('me',M.stream,'我');mediaUI();
}
function peer(id){
  if(M.peers[id])return M.peers[id];
  const pc=M.peers[id]=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
  pc.onicecandidate=e=>{if(e.candidate&&net)rtcSend(id,{cand:e.candidate.toJSON()})};
  pc.onnegotiationneeded=async()=>{try{pc.making=true;await pc.setLocalDescription();rtcSend(id,{desc:pc.localDescription.toJSON()})}catch(e){}pc.making=false};
  pc.ontrack=e=>tile(id,e.streams[0],net?.players.find(p=>p.id===id)?.name||'朋友');
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'){M.err='有人連不上語音(網路限制),換 Wi-Fi 試試';mediaUI()}};
  M.stream.getTracks().forEach(t=>pc.addTrack(t,M.stream));
  return pc;
}
async function rtc(m){
  if(!M.stream||(m.to&&m.to!==net.id))return;
  if(m.hello){ // 對方剛加入:丟掉舊連線重建
    if(!m.to){M.peers[m.from]?.close();delete M.peers[m.from];rtcSend(m.from,{hello:1})}
    return void peer(m.from);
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
  M.stream=null;M.peers={};M.err='';M.box?.remove();M.box=null;
}
