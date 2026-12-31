"use strict";
/* ========== 3. 畫面與存檔 ========== */
const NKEY='sushe-big2-names';let editing=false,showOwes=false;
try{const x=JSON.parse(localStorage.getItem(NKEY));if(Array.isArray(x))x.slice(0,4).forEach((n,i)=>NAMES[i]=clean(n)||NAMES[i])}catch(e){}
function clean(n){return String(n).replace(/[<>&"']/g,'').trim().slice(0,8)}
let S,sel=[],timer,settings=false,ask=null,main=null,pick=[1];
const RESETS={redo:'重打本局',restart:'整場重來',clear:'欠酒歸零'};
const valid=x=>x&&Array.isArray(x.ledger)&&Array.isArray(x.pts)&&x.phase;
try{const x=JSON.parse(localStorage.getItem(KEY));if(valid(x))S=x}catch(e){}
S=S||newMatch();
main=S;
function save(){if(S.practice||S.free||S.multi)return true;try{localStorage.setItem(KEY,JSON.stringify(S));return true}catch(e){return false}}
function card(c,on){
  if(c==null)return '<span class="card back"></span>';
  return `<${on?'button':'span'} class="card ${(c&3)==1||(c&3)==2?'red':''} ${sel.includes(c)?'sel':''}" ${on?`data-c="${c}"`:''}>${RANK[rk(c)]}<span>${SUIT[c&3]}</span></${on?'button':'span'}>`;
}
const btn=(a,label,sub)=>`<button class="act ${sub?'sub':''}" data-a="${a}">${label}</button>`;
function owes(){
  const m={};
  S.ledger.forEach(({w,l})=>{const a=Math.min(w,l),b=Math.max(w,l);m[a+'-'+b]=(m[a+'-'+b]||0)+(l===a?1:-1)});
  const r=Object.entries(m).filter(e=>e[1]).map(([k,n])=>{const [a,b]=k.split('-');return `${NAMES[n>0?a:b]}欠${NAMES[n>0?b:a]} ${Math.abs(n)} 杯`});
  return r.map(x=>`<div>${x}</div>`).join('')||'目前沒人欠酒';
}
const medal=p=>{const i=S.done.indexOf(p);return i>=0&&i<3?`<span class="medal">${'🥇🥈🥉'.match(/./gu)[i]}</span>`:''};
/* 含 2 的順子只改顯示順序:A 2 3 4 5、2 3 4 5 6 */
function seq(c){
  if(c.length!==5||!c.some(x=>rk(x)===12)||!/順/.test(kind(c)?.t))return c;
  const pos=x=>rk(x)>=11?rk(x)-13:rk(x);
  return [...c].sort((a,b)=>pos(a)-pos(b));
}
function shown(p){
  const x=(S.last||{})[p];
  if(!x||x==='pass')return '';
  return `<div class="row mini ${x.c.length>5?'big':''} ${S.table&&S.table.by===p?'beat':''}">${seq(x.c).map(c=>card(c)).join('')}</div>`;
}
const TYPES=['單張','對子','葫蘆','順子','鐵支','同花順'];
/* 某牌型現在能出的組合,由小到大,每種大小只留一組 */
function choices(t){
  if(S.phase!=='big2'||S.turn!==me)return [];
  const sum=c=>c.reduce((a,b)=>a+b,0), seen=new Set();
  return moves(S.hands[me]).map(c=>({c,k:kind(c)}))
    .filter(m=>m.k.t===t&&(!S.first||m.c.includes(0))&&(!S.table||beats(m.k,S.table.k)))
    .sort((a,b)=>a.k.v-b.k.v||sum(a.c)-sum(b.c))
    .filter(m=>{ // 鐵支換每一張單牌;葫蘆換每一種對子
      const r={};m.c.forEach(c=>r[rk(c)]=(r[rk(c)]||0)+1);
      const key=t==='鐵支'?String(m.c):t==='葫蘆'?m.k.v+'/'+Object.keys(r).find(x=>+x!==m.k.v):m.k.v;
      return !seen.has(key)&&seen.add(key);
    }).map(m=>m.c);
}
function canPlay(){
  const k=sel.length&&kind(sel);
  return !!k&&(!S.first||sel.includes(0))&&(!S.table||beats(k,S.table.k));
}
function typeBar(){
  const now=sel.length&&kind(sel);
  const have=new Set(moves(S.hands[me]).map(c=>kind(c).t));
  const types=isLong(S.hands[me])?['一條龍']:TYPES;
  return `<div class="types">${types.map(t=>`<button class="act type ${have.has(t)?'have':''} ${now&&now.t===t?'on':''}" data-t="${t}" ${choices(t).length?'':'disabled'}>${t}</button>`).join('')}</div>`;
}
/* 頭像:原創圖案;放 pics/p0.png(你)~p3.png 可換成自己的圖 */
const svg=b=>`<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#2b3a52"/>${b}</svg>`;
const person=svg('<circle cx="20" cy="15" r="7" fill="#E1C9A1"/><path d="M7 35q3-12 13-12t13 12z" fill="#B08D57"/>');
const FACES=[person,
  svg('<path d="M20 9q2-8 12-5-7 1-8 7z" fill="#c0182b"/><path d="M10 34V19a10 10 0 0 1 20 0v15z" fill="#c9d1d9"/><path d="M13 20h14v4H13zM19 24h2v9h-2z" fill="#222"/>'),
  svg('<path d="M20 2v8" stroke="#fff" stroke-width="1.5"/><circle cx="20" cy="23" r="13" fill="#c0182b"/><circle cx="20" cy="23" r="9" fill="#E1C9A1"/><path d="M15 21h2M23 21h2M16 26q4 4 8 0" stroke="#222" stroke-width="2" fill="none"/>'),
  svg('<path d="M9 8l8 6h6l8-6v17a11 10 0 0 1-22 0z" fill="#e59a45"/><path d="M14 21h3M23 21h3M18 27q2 2 4 0M6 25h8M26 25h8" stroke="#222" stroke-width="1.6" fill="none"/>')];
const PICS={};
let levels=[0,2,2,2]; // 三個 bot 的難度
try{const x=JSON.parse(localStorage.getItem('sushe-big2-levels'));if(Array.isArray(x))levels=[0,1,2,3].map(i=>i?([1,2,3].includes(x[i])?x[i]:2):0)}catch(e){}
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const botStars=p=>S.levels&&S.levels[p]?` <small style="color:#E1C9A1;white-space:nowrap">${stars(S.levels[p])}</small>`:'';
if(window.Image)[0,1,2,3].forEach(i=>{const m=new window.Image();m.onload=()=>PICS[i]=m.src;m.src=`pics/p${i}.png`});
const avatar=p=>`<span class="ava">${net?person:PICS[p]?`<img src="${PICS[p]}" alt="">`:FACES[p]}</span>`;
let lastTable='',dealt='',partied='';
function party(){ // 贏的特效
  if(!document.body||!document.createElement)return;
  const box=document.createElement('div');box.className='party';
  box.innerHTML=Array.from({length:40},(_,i)=>`<i style="left:${Math.random()*100}%;animation-delay:${Math.random()}s;color:${i%2?'#E1C9A1':'#e0455a'}">${'♠♥♦♣'[i%4]}</i>`).join('');
  document.body.appendChild(box);box.onanimationend=e=>{if(e.target.parentNode===box){e.target.remove();if(!box.children.length)box.remove()}};
}
let logOpen=false,byType=false;
function arrange(h){ // 理牌:順子先抽出來,再依同點張數
  if(!byType)return h;
  let left=[...h],out=[],m;
  while((m=moves(left).find(c=>/順/.test(kind(c).t)))){out.push(...m);left=left.filter(c=>!m.includes(c))}
  const n=c=>left.filter(x=>rk(x)===rk(c)).length;
  return out.concat(left.sort((a,b)=>n(b)-n(a)||a-b));
}
const logList=()=>(S.log||[]).slice().reverse().map(([p,c])=>`<div class="row"><b>${NAMES[p]}</b>${c?seq(c).map(x=>`<span class="${(x&3)==1||(x&3)==2?'red':''}">${SUIT[x&3]}${RANK[rk(x)]}</span>`).join(' '):'Pass'}</div>`).join('')||'還沒有人出牌';
function renderGame(){
  const tie=S.phase==='tie'||S.phase==='handEnd'||(S.practice&&S.phase==='matchEnd'), T=S.tie, playing=S.phase==='big2'||S.phase==='tie';
  const seat=p=>`<div class="seat ${playing&&S.turn===p?'now':''}">${avatar(p)}<br><b>${NAMES[p]}</b>${botStars(p)}${net&&net.away.includes(p)?'(bot 代打)':''} ${S.practice||S.free?'':S.pts[p]+'分'}<br>${
    tie?(T.hands[p]?`勝 ${T.wins[p]}<div class="row">${T.hands[p].map((c,i)=>card(i||S.phase==='handEnd'?c:null)).join('')}</div>`:'觀戰')
    :S.phase==='roundEnd'&&S.done[3]===p?`<div class="row left">${S.hands[p].map(c=>card(c)).join('')}</div>`
    :`<div class="backs">${'<i class="back"></i>'.repeat(S.hands[p].length)}${medal(p)}</div><div class="passrow">${S.passed.includes(p)?'本輪已 Pass':''}</div><div class="lastrow">${shown(p)}</div>`}</div>`;
  let mine='',acts='';
  if(tie){
    const h=T.hands[me];
    if(h)mine=h.map((c,i)=>`<span class="${i?'seen':''}">${card(c)}</span>`).join('')+`<b>${total(h)} 點,勝 ${T.wins[me]}</b><small style="width:100%;text-align:center">發光的牌,對手看得到</small>`;
    if(S.phase==='tie'&&S.turn===me)acts=(over(h)?'':btn('hit','補牌'))+(total(h)>14||over(h)?btn('stand','我不要'):'');
  }else{
    mine=S.hands[me].length?arrange(S.hands[me]).map(c=>card(c,true)).join(''):shown(me);
    if(S.phase==='big2'&&S.turn===me)acts=`<button class="act" data-a="play" ${canPlay()?'':'disabled'}>出牌</button>`+(S.table?btn('pass','Pass',1):'');
  }
  if(!playing)acts=btn('next',S.phase==='matchEnd'?'再來一場':S.free?'下一局':'繼續');
  const R=S.ring||seats, at=d=>R[(R.indexOf(me)+d)%4];
  // 只有新事件才播動畫
  const tk=!tie&&S.table?String(S.table.c):'', fly=tk&&tk!==lastTable?`fly from${[0,1,2,3].find(d=>at(d)===S.table.by)}`:''; lastTable=tk;
  const dk=S.phase==='big2'&&S.first?`${S.round}:${S.hands[me]}`:'', deal=dk&&dk!==dealt?'deal':''; if(dk)dealt=dk;
  const win=S.phase==='matchEnd'&&S.winner===me?'m':!tie&&S.done&&S.done[0]===me?'r'+S.round:'';
  if(win&&win!==partied)party(); partied=win;
  document.getElementById('app').innerHTML=`
  <div class="row top">${go('home','回主選單')}<span>${netMsg?netMsg+' ':''}${net?net.draw+' ':''}${S.practice?'21點練習':S.free?`大老二練習 第 ${S.round} 局`:`第 ${S.round}/4 局`}</span><button class="act sub gear" data-a="settings">⚙ 設定</button><button class="act sub" data-a="log">紀錄</button>${logOpen?modal('出牌紀錄(新的在上面)','closelog',logList()):''}${net&&!net.host?'':'<button class="act sub" data-a="pause">⏸ 暫停</button>'}</div>
  ${paused?`<div class="shade"><div class="pop"><h2>已暫停</h2>${net&&!net.host?`<p>等房主按繼續</p>${go('home','離開房間',1)}`:btn('resume','繼續')}</div></div>`:''}
  <div class="ring ${deal}">${[1,2,3].map(d=>`<div class="at${d}">${seat(at(d))}</div>`).join('')}
  <div class="table">${tie?`牌堆剩 ${S.deck.length} 張`:S.table?`<div class="row hand ${fly} ${S.table.c.length>5?'big':''}">${seq(S.table.c).map(c=>card(c)).join('')}</div>`:''}</div></div>
  <div class="msg" role="status">${playing?`${tie&&S.say?S.say+'。':''}輪到 ${NAMES[S.turn]} <span id="cd">${cdText()}</span>${S.phase==='big2'&&!S.table?'(自由出牌)':''}${S.err?':'+S.err:''}`:S.msg}</div>
  <div class="row hand ${!tie&&S.hands[me].length?'myhand':''} ${deal}">${mine}</div>
  <div class="me" ${S.practice?'hidden':''}>${avatar(me)} ${NAMES[me]}${S.free?'':` ${S.pts[me]}分`}${S.practice?'':medal(me)}</div>
  ${tie?'':`<div class="passrow">${S.passed.includes(me)?'本輪已 Pass':''}</div>`}
  ${S.phase==='big2'?typeBar()+`<div class="row hand"><button class="act sub" data-a="sort">理牌:${byType?'按牌型':'按點數'}</button></div>`:''}
  <div class="row hand acts">${acts}</div>
  ${(S.practice||S.free)&&settings?modal('設定','closeset',audioPanel()):''}${S.practice||S.free?'':`${settings?modal('設定','closeset',`<div class="stack">${audioPanel()}${btn('owes','欠的飲料',1)}${Object.keys(RESETS).filter(a=>a!=='redo'||S.phase==='big2'||S.phase==='roundEnd').map(a=>btn(a,RESETS[a],1)).join('')}${btn('cloud','雲端存檔',1)}${btn('save','儲存',1)}${btn('export','匯出備份',1)}<label>匯入備份 <input type="file" id="imp" accept=".json"></label><div>${note}</div></div>`):''}${ask?modal('確認'+RESETS[ask]+'?','no',`<div class="row hand">${btn('no','取消',1)}${btn('yes','確認')}</div>`):''}${showOwes?`<div class="shade"><div class="pop" role="dialog" aria-modal="true" aria-label="欠的飲料"><button class="x" data-a="closeowes" aria-label="關閉">✕</button><h2>欠的飲料</h2>${owes()}</div></div>`:''}${cloudBox()}`}`;
  if(settings&&!S.practice&&!S.free)document.getElementById('imp').onchange=async e=>{
    try{const x=JSON.parse(await e.target.files[0].text());if(!valid(x))throw 0;S=x;sel=[];settings=false}catch(err){S.err=S.msg='匯入失敗:這不是遊戲備份檔'}
    update();
  };
}
let screen='home';
const go=(to,label,sub)=>`<button class="act ${sub?'sub':''}" data-go="${to}">${label}</button>`;
const RULES=[
['大老二','4 人各 13 張。花色 ♣<♦<♥<♠,點數 3 最小、2 最大。梅花 3 先出且第一手要包含它。'],
['牌型','單張、對子、葫蘆(3+2)、順子、鐵支(4+1)、同花順。沒有三條和同花。鐵支、同花順可壓任何牌型,同花順大於鐵支。'],
['順子','A2345 最小,接著 34567 到 10JQKA,23456 最大。JQKA2 不行。'],
['Pass','Pass 之後,同一輪不能再出。有人出完,下一家自由出牌。'],
['一條龍','3 到 2 各一張(13 張),壓過所有牌型;拿到的人只能整副出。'],
['四張 2','有人拿到四張 2 就重新發牌。'],
['計分','每局第 1 名到第 4 名得 1 到 4 分。四局後分數最低者贏、最高者輸,輸家欠贏家一杯。'],
['21點加賽','第一名或最後一名同分時進行,先拿 4 勝(爭最後時,最後達到的人輸)。14 點以下必須補牌,A 自動算 1 或 11。第一張是暗牌,其他是明牌。'],
['過五關','5 張沒爆就勝過任何點數;兩人以上過五關算平手。最大點數平手或全爆,沒人得勝場。']];
const modal=(title,close,body)=>`<div class="shade"><div class="pop" role="dialog" aria-modal="true" aria-label="${title}"><button class="x" data-a="${close}" aria-label="關閉">✕</button><h2>${title}</h2>${body}</div></div>`;
function render(){
  if(screen==='game')return renderGame();
  const back=go('home','回主選單',1);
  const body={
    home:go('big2','大老二')+go('p21','二十一點練習')+go('free','大老二練習(不計分)')+go('rules','遊戲說明')+go('sound','聲音設定',1),
    sound:audioPanel()+back,
    big2:go('single','單人遊戲')+go('multi','多人連線')+back,
    names:'<p>幫大家取名字(開始後,離開前不能改)</p>'+NAMES.map((n,i)=>`<label>${i?'Bot '+i:'你'} <input id="n${i}" value="${n}" maxlength="8"></label>`).join('')+'<p>bot 難度(點一下切換)</p>'+[1,2,3].map(i=>go('lv'+i,`Bot ${i} ${stars(levels[i])}`,1)).join('')+`<p>總難度 ★ ${levels[1]+levels[2]+levels[3]}/9</p>`+go('start','開始')+back,
    multi:`<input id="mn" placeholder="你的名字" maxlength="8">${go('mp_create','開房間')}<input id="mc" placeholder="5 碼代碼" maxlength="5" autocapitalize="off">${go('mp_join','加入房間')}<p>${netMsg}</p>`+back,
    lobby:net?`<p>房間代碼</p><h1>${net.code}</h1><p>${net.players.map(p=>p.name).join('、')||'連線中…'}</p>${net.host?'<p>空位 bot 的難度</p>'+[1,2,3].map(i=>go('lv'+i,`Bot ${i} ${stars(levels[i])}`,1)).join('')+go('mp_start','抽座位開始(空位由 bot 補)'):'<p>等房主開始</p>'}`+back:'',
    p21:'<p>選對手(可多選)</p>'+[1,2,3].map(i=>go('t'+i,(pick.includes(i)?'✓ ':'')+NAMES[i],1)).join('')+go('go21','開始')+back,
    rules:'<div class="rules">'+RULES.map(([t,x])=>`<p><b>${t}</b><br>${x}</p>`).join('')+'</div>'+back
  }[screen];
  document.getElementById('app').innerHTML=`<div class="menu"><h1>宿舍大老二</h1>${body}</div>`;
}
