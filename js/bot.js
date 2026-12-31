"use strict";
/* ========== 2. Bot(只拿得到 view:自己的牌 + 公開資訊) ========== */
function view(S,p){ // bot 的視角
  if(S.phase==='big2')return {p,level:(S.levels&&S.levels[p])||2,done:[...S.done],ring:S.ring||seats,match:S.levels?.[p]===3&&S.round===4&&!S.free?[...S.pts]:null,passed:[...S.passed],played:[...S.played],hand:[...S.hands[p]],table:S.table,first:S.first,counts:S.hands.map(h=>h.length)};
  const T=S.tie, up={};
  T.order.forEach(q=>up[q]=q===p?T.hands[q]:T.hands[q].slice(1));
  const hidden=T.order.filter(q=>q!==p).map(q=>T.hands[q][0]);
  return {p,up,order:T.order,i:T.i,unseen:shuffle(S.deck.concat(hidden))}; // 順序打亂,不偷看
}
function moves(h){
  if(isLong(h))return [[...h]];
  const out=h.map(c=>[c]), by=RANK.map((_,r)=>h.filter(c=>rk(c)===r));
  const pairs=[];by.forEach(g=>g.forEach((a,i)=>g.slice(i+1).forEach(b=>pairs.push([a,b]))));
  out.push(...pairs);
  by.forEach(g=>{
    if(g.length===3)pairs.filter(q=>rk(q[0])!==rk(g[0])).forEach(q=>out.push([...g,...q]));
    if(g.length===4)h.filter(c=>rk(c)!==rk(g[0])).forEach(c=>out.push([...g,c]));
  });
  STRAIGHTS.forEach(s=>out.push(...s.reduce((acc,r)=>acc.flatMap(x=>by[r].map(c=>[...x,c])),[[]])));
  return out;
}
/* 估計手牌還要出幾次(越少越好) */
function units(h){
  let left=[...h],n=0;
  for(const t of ['同花順','鐵支','葫蘆','順子','對子']){
    let m;
    while((m=moves(left).filter(c=>kind(c).t===t).sort((a,b)=>kind(a).v-kind(b).v)[0])){left=left.filter(c=>!m.includes(c));n++}
  }
  return n+left.length;
}
/* 殘局:把沒看到的牌隨機分給對手,每種出法都模擬到結束,選平均名次最好的 */
function quick(h,table,low){ // 模擬時各家用的簡單打法
  const n={};h.forEach(c=>n[rk(c)]=(n[rk(c)]||0)+1);
  let best=null,bs=1e9;
  for(const c of moves(h)){
    const k=kind(c);
    if(c.length===h.length&&(!table||beats(k,table.k)))return c;
    if(table&&!beats(k,table.k))continue;
    const br=c.length<5&&n[rk(c[0])]>c.length;
    if(table&&br&&low>2&&h.length>4)continue;
    let sc=(k.t==='單張'?rk(c[0]):k.t==='對子'?rk(c[0])-6:rk(c[2])-20)+(br?12:0)+bomb(k)*30;
    if(!table&&low===1&&c.length===1)sc=40-rk(c[0]);
    if(sc<bs){bs=sc;best=c}
  }
  return best;
}
function rollout(g,me){
  for(let step=0;step<150;step++){
    const p=g.turn;
    const low=Math.min(...g.hands.filter((h,i)=>i!==p&&h.length).map(h=>h.length));
    const c=g.force!==undefined?g.force:quick(g.hands[p],g.table,low);g.force=undefined;
    if(c){
      g.hands[p]=g.hands[p].filter(x=>!c.includes(x));g.table={k:kind(c),by:p};
      if(!g.hands[p].length){
        g.order.push(p);
        const alive=seats.filter(x=>g.hands[x].length);
        if(alive.length===1){g.order.push(alive[0]);return g.order}
        g.turn=nextIn(p,alive,g.ring);g.table=null;g.passed=[];continue;
      }
    }else g.passed.push(p);
    advance(g);
  }
  return g.order;
}
/* 越低越好。最後一局(★★★):看總分,先求不要墊底、有機會才搶第一 */
function score(order,v){
  const place=q=>order.indexOf(q)+1||4;
  if(!v.match)return place(v.p);
  const t=seats.map(q=>v.match[q]+place(q)), odds=x=>t[v.p]===x?1/t.filter(y=>y===x).length:0;
  return place(v.p)+(odds(Math.max(...t))-odds(Math.min(...t)))*3;
}
function search(v,fallback){
  const seen=new Set(v.hand);v.played.forEach(c=>{if(rk(c)>=memo0(v))seen.add(c)});
  const pool=[...Array(52).keys()].filter(c=>!seen.has(c));
  const uniq=new Set();
  let cand=moves(v.hand).filter(c=>{
    const k=kind(c);if((v.table&&!beats(k,v.table.k))||waste(v,c,k))return false;
    const key=k.t+(k.t==='葫蘆'||k.t==='鐵支'?c.join():k.v);
    return !uniq.has(key)&&uniq.add(key);
  });
  if(cand.length>24)cand=cand.sort((a,b)=>b.length-a.length).slice(0,24);
  if(v.table)cand.push(null);
  if(fallback&&!cand.some(c=>String(c)===String(fallback)))cand.push(fallback);
  const sum=cand.map(()=>0),order=v.done||seats.filter(q=>!v.counts[q]),N=v.level===3?200:60,t0=Date.now();
  let n=0;
  for(;n<N&&(n<12||Date.now()-t0<BUDGET*(v.level===3?1.6:1));n++){
    const d=shuffle([...pool]),hands=v.counts.map((k,i)=>i===v.p?v.hand:d.splice(0,k));
    cand.forEach((c,i)=>sum[i]+=score(rollout({hands:hands.slice(),table:v.table,passed:[...v.passed],turn:v.p,ring:v.ring,order:[...order],force:c},v.p),v));
  }
  let best=0;sum.forEach((x,i)=>{if(x<sum[best])best=i});
  const f=cand.findIndex(c=>String(c)===String(fallback));
  if(f>=0&&sum[f]-sum[best]<n*(v.match?.1:.04))best=f; // 差不多就照原本的打法
  return cand[best];
}
let BUDGET=900;
const memo0=v=>v.level===3?0:8; // ★★★ 記得所有出過的牌,★★ 只記 J 到 2
/* 前期(手牌多、沒人快出完)不浪費鐵支、同花順和帶 A/2 的葫蘆,除非出完剩下剛好一手 */
function waste(v,c,k){
  if(v.hand.length<=7||v.counts.some((n,i)=>i!==v.p&&n&&n<=3))return false;
  if(!(bomb(k)===1||bomb(k)===2||(k.t==='葫蘆'&&c.some(x=>rk(x)>=11))))return false;
  return !kind(v.hand.filter(x=>!c.includes(x)));
}
function easy(v){ // ★:能壓就出小的,不記牌、不模擬,偶爾亂出
  const list=moves(v.hand).map(c=>({c,k:kind(c)})).filter(m=>(!v.first||m.c.includes(0))&&(!v.table||beats(m.k,v.table.k))).filter(m=>!waste(v,m.c,m.k)).sort((a,b)=>bomb(a.k)-bomb(b.k)||a.k.v-b.k.v);
  if(!list.length||(v.table&&!isLong(v.hand)&&Math.random()<.1))return {type:'pass'};
  let m=list.find(x=>x.c.length===v.hand.length);
  if(!m&&!v.table){const low=list.filter(x=>x.c.includes(Math.min(...v.hand)));m=Math.random()<.5?low.find(x=>x.c.length===1):low.sort((a,b)=>b.c.length-a.c.length)[0]}
  if(!m)m=Math.random()<.15?list[Math.random()*list.length|0]:list[0];
  return {type:'play',cards:m.c};
}
function botBig2(v){
  if(v.level===1)return easy(v);
  const a=heuristic(v);
  const low=Math.min(...v.counts.filter((n,i)=>i!==v.p&&n));
  const deep=v.hand.length<=10&&(v.match||low<=5||v.hand.length<=6);
  if(v.first||!deep)return a;
  const c=search(v,a.type==='play'?a.cards:null);
  return c?{type:'play',cards:c}:{type:'pass'};
}
function heuristic(v){
  const now=units(v.hand), opp=v.counts.filter((n,i)=>i!==v.p&&n>0), low=Math.min(...opp);
  const strong=opp.length===1||now<=Math.max(3,Math.ceil(low/2)); // 有機會搶前面,或最後兩人對決
  const danger=strong&&low<=2, lastOne=strong&&opp.includes(1);

  const list=moves(v.hand).map(c=>({c,k:kind(c)}))
    
    .filter(m=>v.hand.length<5||m.c.length===5||v.first||!m.c.some(c=>v.hand.filter(x=>rk(x)===rk(c)).length===4))
    .filter(m=>(!v.first||m.c.includes(0))&&(!v.table||beats(m.k,v.table.k)))
    .filter(m=>!waste(v,m.c,m.k))
    .map(m=>{
      const rest=v.hand.filter(c=>!m.c.includes(c)), u=units(rest);
      const power=m.c.reduce((s,c)=>s+rk(c)+(rk(c)===12?15:0),0)/m.c.length+bomb(m.k)*20;
      let score=u*12+power-(v.table?0:m.c.length*2);
      if(danger) score-=power*(m.c.length===1&&lastOne?3:.8); // 有人快出完:用大牌擋
      if(!rest.length) score=-999;
      return {...m,u,power,score};
    }).sort((a,b)=>a.score-b.score);
  // 算牌:只記得出過的 J~2,其他小牌當作可能還在外面
  const max=Math.max(...opp);let pool;const known={},memo={};
  const safe=m=>max<m.c.length||(known[m.c]??=!(pool||=moves([...Array(52).keys()].filter(c=>!v.hand.includes(c)&&!(rk(c)>=memo0(v)&&v.played.includes(c)))).map(c=>({n:c.length,k:kind(c)}))).some(x=>x.n<=max&&beats(x.k,m.k)));
  // 能不能一路出完:每次出沒人壓得過的牌,最後剩一手
  const run=h=>!h.length||!!kind(h)||(memo[h]??=moves(h).some(c=>safe({c,k:kind(c)})&&run(h.filter(x=>!c.includes(x)))));
  // 穩贏:直接出完,或先出沒人壓得過的牌,剩下剛好一手
  const rest=m=>v.hand.filter(c=>!m.c.includes(c));
  const sure=list.find(m=>!rest(m).length)||(v.hand.length<=9&&list.find(m=>safe(m)&&run(rest(m))));
  if(sure)return {type:'play',cards:sure.c};
  // 對手剩 2 張(可能是對子):手上有最大單張時,先用小單張引他拆牌,必要時拆自己的對子
  const boss=v.hand.find(c=>safe({c:[c],k:kind([c])}));
  if(!v.table&&!v.first&&boss!==undefined&&v.hand.length<=9&&opp.includes(2)&&!opp.includes(1)){
    const probe=list.filter(m=>m.c.length===1&&m.c[0]!==boss).sort((a,b)=>a.c[0]-b.c[0])[0];
    if(probe)return {type:'play',cards:probe.c};
  }
  // 有人剩 1 張:領出時優先出多張的牌型
  const multi=!v.table&&opp.includes(1)&&list.find(m=>m.c.length>1);
  if(multi)return {type:'play',cards:multi.c};
  // 策略性 pass:要拆牌,或太早用 2 / 炸彈
  const hold=m=>!strong&&(bomb(m.k)||m.c.some(c=>rk(c)===12))?v.hand.length>4:bomb(m.k)?v.hand.length>10&&!v.table.c.some(c=>rk(c)===12):m.power>18&&v.hand.length>8;
  const m=list.find(m=>!v.table||danger||v.hand.length<=5||!(m.u>now||hold(m)));
  if(!m)return !v.table&&list[0]?{type:'play',cards:list[0].c}:{type:'pass'};
  return {type:'play',cards:m.c};
}
function bot21(v){
  const mine=v.up[v.p], t=total(mine);
  if(over(mine))return {type:'stand'};
  if(t<=14)return {type:'hit'};
  const win={stand:0,hit:0};
  for(let n=0;n<600;n++){
    const d=shuffle([...v.unseen]), choice=n%2?'hit':'stand';
    const opp=v.order.filter(q=>q!==v.p).map(q=>{
      const done=v.order.indexOf(q)<v.i;
      let j=done?d.findIndex(c=>total([c,...v.up[q]])>14):0; if(j<0)j=0;
      return {done,h:[...d.splice(j,1),...v.up[q]]};
    });
    const me=[...mine];
    if(choice==='hit'){do{if(d.length)me.push(d.pop())}while(d.length&&!over(me)&&total(me)<17)}
    const mt=total(me);
    opp.forEach(o=>{if(!o.done)while(d.length&&!over(o.h)&&(total(o.h)<=14||(mt<=21&&total(o.h)<mt)))o.h.push(d.pop())});
    const score=h=>dragon(h)?100:total(h)>21?-1:total(h);
    if(score(me)>=0&&opp.every(o=>score(o.h)<score(me)))win[choice]++;
  }
  return {type:win.hit>win.stand?'hit':'stand'};
}
