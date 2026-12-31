"use strict";
function nav(to){
  if(screen==='game'&&!S.practice&&!S.free&&!S.multi)main=S;
  clearTimeout(timer);sel=[];settings=false;ask=null;showOwes=false;cloud=null;paused=false;logOpen=false;turnKey='';remain=null;
  if(to==='home')leave();
  if(to==='mp_create'||to==='mp_join')connect(to==='mp_create');
  else if(to==='mp_start')startMulti();
  else if(/^lv[123]$/.test(to)){
    if(screen==='names')NAMES.forEach((n,i)=>NAMES[i]=clean(document.getElementById('n'+i).value)||n);
    const i=+to[2];levels[i]=levels[i]%3+1;
    try{localStorage.setItem('sushe-big2-levels',JSON.stringify(levels))}catch(e){}
  }
  else if(to==='single')screen='names';
  else if(to==='start'){
    NAMES.forEach((n,i)=>NAMES[i]=clean(document.getElementById('n'+i).value)||n);
    try{localStorage.setItem(NKEY,JSON.stringify(NAMES))}catch(e){}
    S=main;S.levels=[null,...levels.slice(1)];screen='game';
  }else if(to==='p21'){pick=[1];screen='p21'}
  else if(to[0]==='t'){const i=+to[1];pick=pick.includes(i)?pick.filter(x=>x!==i):[...pick,i]}
  else if(to==='go21'){if(!pick.length)return;S=newPractice([0,...pick.sort()]);screen='game'}
  else if(to==='free'){S=newMatch([]);S.free=true;S.levels=[null,...levels.slice(1)];screen='game'}
  else screen=to;
  update();
}
const TURN=25000;
let paused=false,note='',remain=null,turnKey='',last=Date.now();
const cdText=()=>remain===null?'':`⏱ ${Math.max(0,Math.ceil(remain/1000))} 秒`;
function setClock(){
  const on=screen==='game'&&(S.phase==='tie'||(S.phase==='big2'&&!S.first))&&isHuman(S.turn);
  const key=on?JSON.stringify([S.phase,S.round,S.turn,S.table&&S.table.c,S.hands&&S.hands.map(h=>h.length),S.tie&&[S.tie.n,S.tie.hands]]):'';
  if(key!==turnKey){turnKey=key;remain=on?TURN:null;last=Date.now()}
}
function tick(){
  const now=Date.now(),dt=now-last;last=now;
  if(remain===null||screen!=='game')return;
  if(paused||(!net&&(logOpen||settings||ask||showOwes||cloud!==null)))return; // 單人:開視窗時停錶
  remain-=dt;
  const el=document.getElementById('cd');if(el)el.textContent=cdText();
  if(remain<=0&&(!net||net.host)){remain=null;turnKey='';if(S.turn===me)sel=[];apply(S,S.turn,{type:'timeout'});update()}
}
setInterval(tick,500);
function update(){
  mediaUI();
  clearTimeout(timer);
  document.getElementById('app').className=net?(net.host?'multi':'multi guest'):'';
  if(screen!=='game'){heard=null;remember();return render()}
  listen();
  save();
  if(!net||net.host)setClock();
  if(S.phase==='big2'&&S.turn===me&&!S.table&&!sel.length)sel=[...(choices('單張')[0]||choices('一條龍')[0]||[])];
  render();sync();remember();
  if(net&&!net.host)return;
  if(!editing&&!showOwes&&!settings&&!ask&&cloud===null&&!paused&&!(logOpen&&!net)&&(S.phase==='big2'||S.phase==='tie')&&!isHuman(S.turn))
    timer=setTimeout(()=>{const p=S.turn;apply(S,p,S.phase==='big2'?botBig2(view(S,p)):bot21(view(S,p)));update()},2000);
}
document.getElementById('app').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  music();
  if(b.dataset.a==='song')return nextSong();
  if(b.dataset.a==='test')return testSound();
  if(b.dataset.a==='sort'){byType=!byType;return render()}
  if(b.dataset.a==='log'){logOpen=true;clearTimeout(timer);return render()}
  if(logOpen){if(b.dataset.a==='closelog'){logOpen=false;update()}return}
  if(b.dataset.go)return nav(b.dataset.go);
  if(b.dataset.c){const c=+b.dataset.c;sel=sel.includes(c)?sel.filter(x=>x!==c):[...sel,c];return render()}
  if(b.dataset.t){
    const list=choices(b.dataset.t), i=list.findIndex(c=>c.length===sel.length&&c.every(x=>sel.includes(x)));
    if(list.length)sel=[...list[(i+1)%list.length]];
    return render();
  }
  const a=b.dataset.a;
  if(a==='cloud'){cloud='';clearTimeout(timer);return render()}
  if(cloud!==null){if(a==='cloudclose'){cloud=null;settings=true;render()}else if(a==='up'||a==='down')cloudRun(a==='up');return}
  if(showOwes){if(a==='closeowes'){showOwes=false;settings=true;render()}return}
  if(ask){
    if(a==='yes'){apply(S,me,{type:ask});if(ask!=='clear')sel=[];ask=null;update()}
    else if(a==='no'){ask=null;settings=true;render()}
    return;
  }
  if(a==='pause'){paused=true;return update()}
  if(paused){if(a==='resume'){paused=false;update()}return}
  if(a==='settings'){note='';settings=true;clearTimeout(timer);return render()}
  if(settings){
    if(a==='closeset'){settings=false;return update()}
    if(RESETS[a]){settings=false;ask=a;return render()}
    if(a==='save'){note=save()?'已儲存':'儲存失敗,請用匯出備份';return render()}
    if(a!=='export')settings=false;
  }
  if(a==='owes'){showOwes=true;clearTimeout(timer);return render()}
  
  
  if(a==='save'){const ok=save();if(S.phase==='big2'||S.phase==='tie')S.err=ok?'已儲存':'儲存失敗,請用匯出備份';else S.msg=ok?'已儲存':'儲存失敗,請用匯出備份';return update()}
  if(a==='export'){const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));l.download='big2-save.json';l.click();return}
  if(net&&!net.host){send({type:'act',from:net.id,a:{type:a,cards:[...sel]}});if(a==='pass')sel=[];return}
  const n=S.hands?.[me].length;S.errSeat=me;
  apply(S,me,{type:a,cards:[...sel]});
  if(S.hands?.[me].length!==n||a==='next'||a==='pass')sel=[];
  update();
};
restore();
document.getElementById('app').oninput=e=>{
  const k=e.target.dataset&&e.target.dataset.vol;if(!k)return;
  vol[k]=+e.target.value;document.getElementById('v-'+k).textContent=vol[k]||'關';
  try{localStorage.setItem('sushe-big2-vol-2',JSON.stringify(vol))}catch(err){}
  music();if(k.endsWith('bgm'))sequence();
};
document.getElementById('app').onchange=e=>{if(e.target.dataset&&e.target.dataset.vol==='sfx')play('單張')};
update();
loadSongs();
