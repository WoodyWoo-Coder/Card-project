"use strict";
/* ========== 1. 規則(不碰畫面,之後連線版可搬到伺服器) ========== */
const NAMES=['Woody','Knight','Yoyo','Kuyi'], KEY='sushe-big2-v1';
const RANK=['3','4','5','6','7','8','9','10','J','Q','K','A','2'], SUIT=['♣','♦','♥','♠'];
const rk=c=>c>>2, seats=[0,1,2,3];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const fresh=()=>shuffle([...Array(52).keys()]);
const STRAIGHTS=[[11,12,0,1,2],...[0,1,2,3,4,5,6,7].map(i=>[i,i+1,i+2,i+3,i+4]),[12,0,1,2,3]];

const isLong=h=>h.length===13&&new Set(h.map(rk)).size===13; // 一條龍:3 到 2 各一張
function kind(cs){
  const c=[...cs].sort((a,b)=>a-b), n=c.length, m={};
  c.forEach(x=>m[rk(x)]=(m[rk(x)]||0)+1);
  const rs=Object.keys(m).map(Number);
  if(isLong(c)) return {t:'一條龍',v:c[12]};
  if(n===1) return {t:'單張',v:c[0]};
  if(n===2) return rs.length===1?{t:'對子',v:c[1]}:null;
  if(n!==5) return null;
  if(rs.length===2){const big=rs.find(r=>m[r]>=3);return {t:m[big]===4?'鐵支':'葫蘆',v:big}}
  const i=STRAIGHTS.findIndex(s=>s.every(r=>m[r]));
  if(i<0) return null;
  const key=c.find(x=>rk(x)===(STRAIGHTS[i].includes(12)?12:STRAIGHTS[i][4]));
  return {t:c.every(x=>(x&3)===(c[0]&3))?'同花順':'順子',v:i*4+(key&3)};
}
const bomb=k=>k.t==='一條龍'?3:k.t==='同花順'?2:k.t==='鐵支'?1:0;
const beats=(a,b)=>a.t===b.t?a.v>b.v:bomb(a)>bomb(b);

function deal(S){
  if(!S.multi)S.ring=shuffle([...seats]); // 單人:每局重抽座位
  let d;
  do{d=fresh();S.hands=seats.map(i=>d.slice(i*13,i*13+13).sort((a,b)=>a-b))}
  while(S.hands.some(h=>h.filter(c=>rk(c)===12).length===4)); // 四張2:重洗
  Object.assign(S,{phase:'big2',table:null,passed:[],done:[],played:[],log:[],first:true,last:{},prev:null,turn:S.hands.findIndex(h=>h.includes(0))});
  S.msg=`第 ${S.round} 局,${NAMES[S.turn]}有梅花3,先出`;
}
function newMatch(ledger=[]){const S={ledger,round:1,pts:[0,0,0,0],deck:[]};deal(S);return S}

function newPractice(ps){const S={practice:true,ps,ledger:[],round:0,pts:[0,0,0,0],deck:[],queue:[{mode:'first',ps}]};nextTie(S);return S}
const nextIn=(from,list,ring=seats)=>[1,2,3,4].map(d=>ring[(ring.indexOf(from)+d)%4]).find(p=>list.includes(p));
function advance(S){
  const alive=seats.filter(p=>S.hands[p].length), o=S.table.by;
  const others=alive.filter(p=>p!==o&&!S.passed.includes(p));
  if(others.length) S.turn=nextIn(S.turn,others,S.ring);
  else{S.turn=alive.includes(o)?o:nextIn(o,alive,S.ring);S.table=null;S.passed=[]}
}
function total(h){
  let t=h.reduce((s,c)=>s+(rk(c)<8?rk(c)+3:rk(c)<11?10:rk(c)===11?1:2),0);
  return h.some(c=>rk(c)===11)&&t+10<=21?t+10:t;
}
const dragon=h=>h.length===5&&total(h)<=21;
const over=h=>h.length===5||total(h)>21;

function startTies(S){
  const lo=Math.min(...S.pts), hi=Math.max(...S.pts);
  const w=seats.filter(p=>S.pts[p]===lo), l=seats.filter(p=>S.pts[p]===hi);
  S.winner=w.length===1?w[0]:null; S.loser=l.length===1?l[0]:null; S.queue=[];
  if(lo===hi) S.queue.push({mode:'both',ps:w});
  else{if(w.length>1)S.queue.push({mode:'first',ps:w});if(l.length>1)S.queue.push({mode:'last',ps:l})}
  nextTie(S);
}
function nextTie(S){
  if(!S.queue.length&&S.practice){S.phase='matchEnd';S.msg=`練習結束,${NAMES[S.winner]}先贏 4 把`;return}
  if(!S.queue.length){
    S.ledger.push({w:S.winner,l:S.loser});S.phase='matchEnd';
    S.msg=`${NAMES[S.winner]}贏了!${NAMES[S.loser]}欠${NAMES[S.winner]}一杯`;return;
  }
  S.deck=[];S.tie={...S.queue.shift(),wins:[0,0,0,0],out:[],n:0}; newHand(S);
}
function newHand(S){
  const T=S.tie, a=T.ps.filter(p=>!T.out.includes(p)), k=T.n++%a.length;
  T.order=a.slice(k).concat(a.slice(0,k));
  if(T.spent||S.deck.length<a.length*2){S.deck=fresh();T.spent=false}
  T.hands={};a.forEach(p=>T.hands[p]=[S.deck.pop(),S.deck.pop()]);
  T.i=0;S.say='';S.phase='tie';S.msg='21點加賽:先贏 4 把';
  if(!S.deck.length)T.spent=true;
  skip(S);
}
function skip(S){
  const T=S.tie;
  while(T.i<T.order.length&&T.spent&&total(T.hands[T.order[T.i]])>14)T.i++;
  if(T.i>=T.order.length)settle(S); else S.turn=T.order[T.i];
}
function settle(S){
  const T=S.tie, a=T.order;
  let best=a.filter(p=>dragon(T.hands[p]));
  if(!best.length){
    const ok=a.filter(p=>total(T.hands[p])<=21), m=Math.max(...ok.map(p=>total(T.hands[p])));
    best=ok.filter(p=>total(T.hands[p])===m);
  }
  S.phase='handEnd';fx(S,'end');
  if(best.length!==1){S.msg='平手,這把沒人得分';return}
  const w=best[0];S.msg=`${NAMES[w]}贏這把`;
  if(++T.wins[w]<4)return;
  T.out.push(w);
  if(T.mode!=='last'&&T.out.length===1){S.winner=w;if(T.mode==='first')T.over=true}
  if(T.mode!=='first'&&T.ps.length-T.out.length===1){S.loser=T.ps.find(p=>!T.out.includes(p));T.over=true}
}

/* 唯一的動作入口:你、bot、(未來)遠端玩家都走這裡 */
const fx=(S,key)=>S.fx=[(S.fx?S.fx[0]:0)+1,key];
function apply(S,p,a){
  S.err='';
  if(a.type==='timeout'){ // 超時:Pass;自由出牌就換下一家;拿梅花3的第一手不限時
    if(p!==S.turn)return;
    if(S.phase==='tie')a={type:over(S.tie.hands[p])||total(S.tie.hands[p])>14?'stand':'hit'};
    else if(S.phase!=='big2'||S.first)return;
    else if(S.table)a={type:'pass'};
    else{S.turn=nextIn(p,seats.filter(x=>S.hands[x].length),S.ring);S.passed=[];return}
  }
  if(a.type==='clear'){S.ledger=[];return}
  if(a.type==='restart'){Object.assign(S,newMatch(S.ledger));return}
  if(a.type==='redo'){ // 只重打目前這一局
    if(S.phase!=='big2'&&S.phase!=='roundEnd')return;
    if(S.phase==='roundEnd')S.done.forEach((x,i)=>S.pts[x]-=i+1);
    deal(S);return;
  }
  if(a.type==='next'){
    if(S.phase==='roundEnd'){if(S.free||S.round<4){S.round++;deal(S)}else startTies(S)}
    else if(S.phase==='handEnd'){S.tie.over?nextTie(S):newHand(S)}
    else if(S.phase==='matchEnd'){if(S.practice)Object.assign(S,newPractice(S.ps));else Object.assign(S,newMatch(S.ledger))}
    return;
  }
  if(p!==S.turn)return;
  if(S.phase==='big2'){
    if(a.type!=='pass'&&a.type!=='play')return;
    if(a.type==='pass'){
      if(!S.table)return S.err='你領出,不能 Pass';
      S.passed.push(p);(S.log||=[]).push([p,0]);fx(S,'pass');S.msg=`${NAMES[p]} pass`;return advance(S);
    }
    const k=kind(a.cards||[]);
    if(isLong(S.hands[p])&&k?.t!=='一條龍')return S.err='你拿到一條龍,只能整副一起出';
    if(!k)return S.err=(a.cards||[]).length===4&&new Set(a.cards.map(rk)).size===1?'鐵支要再加 1 張任意牌,一次出 5 張':String((a.cards||[]).map(rk).sort((x,y)=>x-y))==='8,9,10,11,12'?'JQKA2 不算順子':'這不是合法牌型';
    if(S.first&&!a.cards.includes(0))return S.err='第一手要包含梅花3';
    if(S.table&&!beats(k,S.table.k))return S.err='壓不過桌上的牌';
    S.hands[p]=S.hands[p].filter(c=>!a.cards.includes(c));
    S.played.push(...a.cards);(S.log||=[]).push([p,[...a.cards]]);S.first=false;S.table={c:[...a.cards].sort((x,y)=>x-y),k,by:p};
    S.msg=`${NAMES[p]}出了${k.t}`;S.prev=S.table;(S.last||={})[p]=S.table;
    fx(S,k.t);
    if(!S.hands[p].length){S.done.push(p);if(k.t!=='一條龍')fx(S,S.done.length===1?'first':'second')}
    if(S.done.length===3){
      S.done.push(seats.find(x=>!S.done.includes(x)));
      S.done.forEach((x,i)=>S.pts[x]+=i+1);S.phase='roundEnd';
      S.msg='本局名次:'+S.done.map(x=>NAMES[x]).join('、');fx(S,'end');
    }else if(!S.hands[p].length){ // 有人出完:下一家直接自由出牌
      S.turn=nextIn(p,seats.filter(x=>S.hands[x].length),S.ring);S.table=null;S.passed=[];
      S.msg=`${NAMES[p]}出完了,${NAMES[S.turn]}自由出牌`;
    }else advance(S);
  }else if(S.phase==='tie'){
    const h=S.tie.hands[p];
    if(a.type==='hit'){
      if(over(h))return;
      S.say=`${NAMES[p]}:補牌`;
      if(!S.deck.length){const used=Object.values(S.tie.hands).flat();S.deck=fresh().filter(c=>!used.includes(c))}
      h.push(S.deck.pop());if(!S.deck.length)S.tie.spent=true;skip(S)}
    else if(a.type==='stand'&&(total(h)>14||over(h))){S.say=`${NAMES[p]}:我不要`;S.tie.i++;skip(S)}
  }
}
