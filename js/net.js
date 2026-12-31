"use strict";
/* ========== 4. 連線(房主發牌與判定) ========== */
const SB_URL='https://cxyrxgupppzjtteejfnc.supabase.co', SB_KEY='sb_publishable_YIJU4BwOf5s5ueFSnn96sQ_g4FNhC7t';
let net=null,netMsg='',db=null,me=0,local=null;
const send=o=>net.ch.send({type:'broadcast',event:'m',payload:o});
const isHuman=q=>net?net.humans.includes(q)&&!net.away.includes(q):q===0;
function leave(msg=''){
  forget();mediaStop();
  if(net){send(net.host?{type:'end'}:{type:'bye',from:net.id});db.removeChannel(net.ch);net=null;NAMES.splice(0,4,...local);me=0;S=main}
  netMsg=msg;
}
const RKEY='sushe-big2-room', LIMIT=75000;
const forget=()=>{try{sessionStorage.removeItem(RKEY)}catch(e){}};
function remember(){ // 同一分頁重新整理後可接回
  if(!net)return;
  const {code,host,id,name,draw,humans,seats,players,started}=net;
  try{sessionStorage.setItem(RKEY,JSON.stringify({code,host,id,name,draw,humans,seats,players,started,local,NAMES,S:host&&started?S:null}))}catch(e){}
}
const CKEY='sushe-big2-cloud';
let cloud=null; // null=關閉;字串=視窗裡的訊息
const myCode=()=>{try{return localStorage.getItem(CKEY)||''}catch(e){return ''}};
const cloudBox=()=>cloud===null?'':`<div class="shade"><div class="pop" role="dialog" aria-modal="true" aria-label="雲端存檔"><button class="x" data-a="cloudclose" aria-label="關閉">✕</button><h2>雲端存檔</h2><div>我的存檔代碼:<b>${myCode()||'還沒有'}</b></div>${btn('up','上傳目前進度')}<div style="margin-top:12px"><input id="cc" maxlength="8" placeholder="輸入 8 碼代碼" autocapitalize="off"> ${btn('down','讀取')}</div><p>${cloud}</p></div></div>`;
async function cloudRun(up){
  if(!window.supabase){cloud='連線元件載入失敗';return update()}
  db=db||window.supabase.createClient(SB_URL,SB_KEY);
  const abc='23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
  const code=up?myCode()||[...crypto.getRandomValues(new Uint32Array(8))].map(n=>abc[n%abc.length]).join(''):document.getElementById('cc').value.trim();
  if(code.length!==8){cloud='代碼要 8 碼';return update()}
  const game=main; cloud='處理中…';update();
  try{
    const {data,error}=await db.rpc(up?'big2_save':'big2_load',up?{p_code:code,p_data:{S:game,names:NAMES}}:{p_code:code});
    if(error)throw error;
    if(screen!=='game'||S!==game||cloud===null)return; // 使用者已經離開
    if(!up){
      if(!data||!valid(data.S))throw {message:'找不到這個代碼'};
      S=main=data.S;sel=[];NAMES.splice(0,4,...data.names.map(clean));
      try{localStorage.setItem(NKEY,JSON.stringify(NAMES))}catch(e){}
    }
    try{localStorage.setItem(CKEY,code)}catch(e){}
    cloud=up?'已上傳':'已讀取';
  }catch(e){cloud='失敗:'+clean(e.message||'網路錯誤')}
  if(screen==='game')update();
}
function connect(host){
  const name=clean(document.getElementById('mn').value);
  const abc='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const code=host?[...crypto.getRandomValues(new Uint32Array(5))].map(n=>abc[n%62]).join(''):document.getElementById('mc').value.trim();
  if(!window.supabase)return netMsg='連線元件載入失敗,請檢查網路';
  if(!name||code.length!==5)return netMsg='請輸入名字'+(host?'':'和 5 碼代碼');
  const id=String(crypto.getRandomValues(new Uint32Array(2)).join('-'));
  local=[...NAMES];
  open({code,host,id,name,draw:'',humans:[],seats:{},players:host?[{id,name}]:[]});
}
function open(rec){
  db=db||window.supabase.createClient(SB_URL,SB_KEY);
  netMsg='';screen='lobby';
  const n=net={...rec,away:[],seen:{},players:rec.host?rec.players:[],ch:db.channel('big2-'+rec.code)};
  Object.values(n.seats).forEach(q=>n.seen[q]=Date.now());
  const fail=msg=>{leave(msg);screen='multi';update()};
  n.ch.on('broadcast',{event:'m'},e=>{if(net===n)recv(e.payload)}).subscribe(st=>{
    if(net!==n)return;
    if(st==='SUBSCRIBED'){
      if(n.ready&&netMsg){netMsg='';update()}
      n.ready=true;
      if(n.host)return sync();
      send({type:'join',from:n.id,name:n.name});
      setTimeout(()=>{if(net===n&&!n.players.length)fail('找不到房間')},6000);
    }
    if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'){
      if(!n.ready)fail('連線失敗');else{netMsg='連線中斷,正在重連…';update()}
    }
  });
}
/* 房主:太久沒消息的座位交給 bot */
function checkAway(){
  const away=Object.values(net.seats).filter(q=>q!==me&&Date.now()-net.seen[q]>LIMIT);
  if(String(away)!==String(net.away)){net.away=away;update()}
}
function back(q){net.seen[q]=Date.now();if(net.away.includes(q))checkAway()}
function restore(){
  let r;try{r=JSON.parse(sessionStorage.getItem(RKEY))}catch(e){}
  if(!r?.code||!window.supabase)return;
  local=r.local;
  if(r.host){NAMES.splice(0,4,...r.NAMES);if(r.started){S=r.S;me=r.seats[r.id]}}
  open(r);
  if(r.host&&r.started)screen='game';
}
setInterval(()=>{
  if(!net)return;
  if(!net.host)send({type:'ping',from:net.id});else if(net.started)checkAway();
},5000);
window.addEventListener?.('pagehide',()=>{if(net&&!net.host)send({type:'bye',from:net.id})});
function recv(m){
  if(m.type==='rtc')return void rtc(m);
  if(m.type==='chat'||m.type==='music')return void social(m);
  if(net.host){
    const seat=net.seats[m.from];
    if(m.type==='ping'){if(seat!==undefined)back(seat);return}
    if(m.type==='bye'&&net.started){if(seat!==undefined)net.seen[seat]=Date.now()-LIMIT+8000;return} // 8 秒內回來就不代打
    if(m.type==='bye'){net.players=net.players.filter(p=>p.id!==m.from);send({type:'lobby',players:net.players});update()}
    else if(m.type==='join'){
      const name=clean(m.name);
      // 關掉分頁的人用原本名字回來,接回代打中的座位
      const old=net.started&&Object.entries(net.seats).find(([id,q])=>id!==net.id&&NAMES[q]===name&&net.away.includes(q));
      if(old){delete net.seats[old[0]];net.seats[m.from]=old[1];net.players.find(p=>p.id===old[0]).id=m.from}
      if(net.players.some(p=>p.id===m.from)){send({to:m.from,type:'lobby',players:net.players});if(net.started)back(net.seats[m.from]);return sync()}
      const why=net.started?'遊戲已經開始':net.players.length>=4?'房間已滿':!name||net.players.some(p=>p.name===name)?'名字重複,換一個':'';
      if(why)return send({to:m.from,type:'reject',why});
      net.players.push({id:m.from,name});send({type:'lobby',players:net.players});update();
    }else if(m.type==='act'&&net.started&&!paused&&m.from in net.seats){
      const q=net.seats[m.from],a=m.a||{},c=a.cards||[];
      if(!['play','pass','hit','stand'].includes(a.type)||new Set(c).size!==c.length||(a.type==='play'&&!c.every(x=>S.hands[q].includes(x))))return;
      back(q);apply(S,q,a);S.errSeat=q;update();
    }
    return;
  }
  if(m.to&&m.to!==net.id)return;
  if(m.type==='reject'||m.type==='end'){const why=m.why||'房主離開了';leave(why);screen='multi';update()}
  else if(m.type==='lobby'&&m.players.some(p=>p.id===net.id)){net.players=m.players;update()}
  else if(m.type==='state'){
    me=m.me;NAMES.splice(0,4,...m.names.map(clean));net.draw=clean(m.draw);net.away=m.away;S=m.s;remain=S.left;paused=!!S.paused;last=Date.now();screen='game';
    sel=sel.filter(c=>S.hands[me].includes(c));update();
  }
}
/* 抽牌決定座位:K 最大、A 最小,同點比花色 */
function startMulti(){
  const list=[...net.players], used=list.map(p=>p.name);
  local.slice(1).concat('Bot A','Bot B','Bot C').forEach(n=>{if(list.length<4&&!used.includes(n)){list.push({name:n,slot:list.length-net.players.length+1});used.push(n)}});
  const d=fresh(), val=c=>((rk(c)+2)%13+1)*4+(c&3);
  const order=list.map((p,i)=>({...p,c:d[i]})).sort((a,b)=>val(b.c)-val(a.c));
  order.forEach((p,i)=>{NAMES[i]=p.name;if(p.id){net.seats[p.id]=i;net.humans.push(i);net.seen[i]=Date.now()}});
  net.draw='座位抽牌 '+order.map(p=>p.name+' '+SUIT[p.c&3]+RANK[rk(p.c)]).join(', ');
  net.started=true;me=net.seats[net.id];S=newMatch([]);S.multi=true;S.ring=[...seats];S.levels=order.map(p=>p.id?null:levels[p.slot]);screen='game';
}
/* 每位玩家只收到自己該看到的牌 */
function redact(p){
  const x=JSON.parse(JSON.stringify(S));
  x.hands=x.hands.map((h,q)=>q===p||(x.phase==='roundEnd'&&x.done[3]===q)?h:h.map(()=>null));
  x.deck=x.deck.map(()=>null);
  if(x.tie&&x.tie.hands&&x.phase!=='handEnd')for(const q in x.tie.hands)if(+q!==p)x.tie.hands[q][0]=null;
  if(x.errSeat!==p)x.err='';
  x.left=remain;x.paused=paused;
  return x;
}
function sync(){
  if(net&&net.host&&net.started)for(const [id,q] of Object.entries(net.seats))
    if(id!==net.id)send({to:id,type:'state',s:redact(q),me:q,names:NAMES,draw:net.draw,away:net.away});
}
