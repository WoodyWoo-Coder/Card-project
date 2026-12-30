// 執行:node tests/test.js
const fs=require('fs'),path=require('path'),assert=require('assert');
const code=['rules','bot'].map(n=>fs.readFileSync(path.join(__dirname,'../js',n+'.js'),'utf8').replace('"use strict";','')).join('\n');
eval(code+`
const c=(r,s=0)=>RANK.indexOf(r)*4+s;
const run=a=>kind(a.map((r,i)=>c(r,i%2)));
assert(run(['A','2','3','4','5']).v<run(['3','4','5','6','7']).v,'A2345 最小');
assert(run(['2','3','4','5','6']).v>run(['10','J','Q','K','A']).v,'23456 最大');
assert.strictEqual(run(['J','Q','K','A','2']),null,'沒有 JQKA2');
assert.strictEqual(kind([0,1,2]),null,'沒有三條');
assert(beats(kind([0,1,2,3,4]),kind([51])),'鐵支壓單張');

let S=newMatch();S.first=false;S.table=null;S.turn=0;S.hands=[[0,40],[20,44],[24],[28]];
apply(S,0,{type:'play',cards:[0]});apply(S,1,{type:'pass'});
assert(S.passed.includes(1),'記錄 pass');apply(S,2,{type:'play',cards:[24]});
assert.strictEqual(S.turn,3,'出完後下一家');assert.strictEqual(S.table,null,'自由出牌');

for(let g=0;g<20;g++){S=newMatch();let n=0;
  while(S.phase==='big2'&&n++<600)apply(S,S.turn,botBig2(view(S,S.turn)));
  assert.strictEqual(S.phase,'roundEnd','bot 對局不能卡住');}
console.log('全部通過');
`);
