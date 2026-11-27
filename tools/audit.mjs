import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
import * as r from "../public_html/assets/reading.mjs";
import * as l from "../public_html/assets/engine.mjs";

const file=(path)=>new URL(path,import.meta.url);
const load=path=>JSON.parse(readFileSync(file("../public_html/data/"+path+".json")));
const model=load("model"), old=load("legacy-model"), editorial=load("reading-editorial");
const previous=Object.fromEntries(["lenses","turns","outcomes"].map(k=>[k,load(k)]));
const active=model.profiles.filter(x=>x.active);
assert.equal(active.length,66);
assert.equal(new Set(model.figures.map(f=>f.name)).size,16);
const ids=["general",...active.map(x=>x.id)], charts=[];
function reference(seed){
  const mothers=seed.toString(2).padStart(16,"0").match(/.{4}/g).map(a=>[...a].map(bit=>bit==="1"?1:2));
  const all=[...mothers,...mothers[0].map((_,i)=>mothers.map(row=>row[i]))];
  for(let i=0;i<14;i+=2) all.push(all[i].map((a,j)=>(a+all[i+1][j])%2?1:2));
  return all.map(list=>Number.parseInt(list.map(x=>x===1?1:0).join(""),2));
}
for(let seed=0;seed<65536;seed++){
  const chart=r.chart(seed);
  assert.deepEqual(chart,reference(seed));
  charts.push(chart);
}
const digest=x=>createHash("sha256").update(x).digest("hex");
const rendered=["el","en"];
const seen=Object.fromEntries(rendered.map(g=>[g,new Set()]));
const exposed=new Set(), used=new Set();
const groupByScope=new Map();
let structures=0, signatures=0;
const add=(map,k)=>map.set(k,(map.get(k)??0)+1);
const stats={};
for(const id of ids){
  const a=r.profile(model,id);
  const scope=a.houses.map((h,i)=>h+":"+a.domains[i]).join("|");
  if(!groupByScope.has(scope))groupByScope.set(scope,[]);
  groupByScope.get(scope).push(id);
}
for(const topics of groupByScope.values()){
  const sc=new Set(),sem=new Set();
  for(const id of topics){
    const s=new Map();
    for(const board of charts){
      const p=r.plan(model,id,board);
      add(s,p.semantic);sc.add(p.specific);sem.add(p.semantic);
      for(const row of [...p.core,...p.repeat]) exposed.add(row.id);
      for(const row of p.evidence) used.add(row.id);
    }
    stats[id]={semantic:s.size,repeat:[...s.values()].reduce((sum,n)=>sum+n*n,0)/65536**2};
    for(let j=0;j<512;j++){
      const seed=Number.parseInt(digest(id+":"+j).slice(0,4),16);
      const p=r.plan(model,id,charts[seed]);
      for(const g of rendered){
        const x=r.compose(p,editorial,g);
        assert(!JSON.stringify(x).includes("undefined"));
        assert(x.verdict && x.paragraphs.every(a=>a.length>40));
        const body=[...x.paragraphs,...x.quotes.map(q=>q.text),x.verdict].join(" ");
        seen[g].add(digest(body.normalize("NFC").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim()));
      }
    }
  }
  structures+=sc.size; signatures+=sem.size;
}
const legacyResult=await r.replay(old.example,model,old);
assert.deepEqual(legacyResult,await l.replay(old.example,old));
const proof={...old.example,format:"sg-proof-2",rules:r.RULES,editorial:r.EDITION,id:await r.readingId(old.example.topic,legacyResult.digest)};
const latest=await r.replay(proof,model,old);
assert.deepEqual(latest.board,legacyResult.board);
await assert.rejects(r.replay({...proof,editorial:"unrecognized"},model,old));
await assert.rejects(r.replay({...proof,topic:"terms"},model,old));
await assert.rejects(r.replay({...proof,digest:"0".repeat(64)},model,old));
const examples=[];
for(let j=0;j<100;j++){
  const topic=ids[j%ids.length];
  const seed=Number.parseInt(digest("example:"+j).slice(0,4),16);
  const b=charts[seed];
  const p=r.plan(model,topic,b);
  const entries=Object.fromEntries(rendered.map(g=>[g,r.compose(p,editorial,g)]));
  const former=r.profile(old,topic);
  examples.push({number:j+1,topic,seed:seed.toString(16).padStart(4,"0"),chart:b,title:p.p.title,
    ...entries, previous:former?.active?Object.fromEntries(rendered.map(g=>[g,l.compose(l.plan(old,topic,b),previous,g)])):null});
}
const result={charts:charts.length,profiles:active.length,general:1,independentTopics:groupByScope.size,structures,signatures,
  candidateHistorical:model.claims.length,historicalInDetail:exposed.size,historicalInNarrative:used.size,
  detailsIds:[...exposed].sort(),narrativeIds:[...used].sort(),textDraws:ids.length*512,
  uniqueTexts:Object.fromEntries(rendered.map(g=>[g,seen[g].size])),stats};
writeFileSync(file("../docs/metrics.json"),JSON.stringify(result,null,2)+"\n");
writeFileSync(file("../docs/examples.json"),JSON.stringify(examples,null,2)+"\n");
const md=["# 100 νέοι χρησμοί / 100 new readings"];
const comparisons=["# Ίδιος χάρτης και θέμα / Same chart and topic","Κάθε ζεύγος χρησιμοποιεί τις ίδιες τέσσερις Μητέρες και το ίδιο θέμα. / Each pair uses the same initial figures and topic."];
for(const e of examples){
  md.push("","## "+e.number+". "+e.title.join(" / "),"","Chart "+e.seed);
  for(const g of rendered){
    const x=e[g];
    md.push("","### "+g.toUpperCase()+" · "+x.title,"",...x.paragraphs.flatMap(p=>[p,""]),...x.quotes.flatMap(q=>[q.text+" [Source]("+q.source.url+")",""]),x.verdict,"",x.question);
  }
  if(e.previous&&comparisons.filter(x=>x.startsWith("## ")).length<12){
    comparisons.push("","## "+e.title.join(" / ")+" · "+e.seed);
    for(const g of rendered){
      comparisons.push("","### "+g.toUpperCase()+" · προηγούμενη / previous","",e.previous[g].paragraphs.join("\n\n"),
        "","### "+g.toUpperCase()+" · νέα / new","",e[g].paragraphs.join("\n\n"),"",e[g].verdict);
    }
  }
}
writeFileSync(file("../docs/100-READINGS.md"),md.join("\n")+"\n");
writeFileSync(file("../docs/COMPARATIVE-READINGS.md"),comparisons.join("\n")+"\n");
console.log(JSON.stringify(Object.fromEntries(Object.entries(result).filter(([k])=>!["detailsIds","narrativeIds","stats"].includes(k)))));
