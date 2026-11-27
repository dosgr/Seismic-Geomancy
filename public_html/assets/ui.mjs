import * as legacy from "./engine.mjs"
import {fromEvents,readingId,replay,plan,compose,profile,hex,RULES,EDITION,TURNER,isLegacy} from "./reading.mjs"
const page=document.body.dataset.page
const lang=document.documentElement.lang
const i=lang==="en"?1:0
const root=new URL(document.body.dataset.root,location.href)
const t=(el,en)=>i?en:el
const route=(part="",which=lang)=>new URL((which==="en"?"en/":"")+part,root)
const $=id=>document.getElementById(id)
const make=(tag,text,cls)=>{
  const node=document.createElement(tag)
  if(text!==null) node.textContent=text
  if(cls) node.className=cls
  return node
}
const link=(url,label)=>{const a=make("a",label);a.href=url;return a}
const sameOriginFetch=async resource=>{
  const resp=await fetch(new URL(resource,root),{credentials:"same-origin",signal:AbortSignal.timeout(18000)})
  if(!resp.ok) throw Error("network")
  return resp.json()
}
let modelTask
const modelData=()=>modelTask??=sameOriginFetch("data/model.json").catch(error=>{modelTask=null;throw error})
let lensTask
const editorialData=()=>sameOriginFetch("data/reading-editorial.json")
let legacyModelTask
const legacyModel=()=>legacyModelTask??=sameOriginFetch("data/legacy-model.json").catch(error=>{legacyModelTask=null;throw error})
const lensesData=()=>lensTask??=Promise.all([sameOriginFetch("data/lenses.json"),sameOriginFetch("data/turns.json"),sameOriginFetch("data/outcomes.json")]).then(([lenses,turns,outcomes])=>({lenses,turns,outcomes})).catch(error=>{lensTask=null;throw error})
const speech={
  waiting:t("Αναζητούνται πρόσφατες σεισμικές καταγραφές…","Looking for recent earthquake records…"),
  casting:t("Οι μορφές σχηματίζονται…","The figures are taking shape…"),
  unavailable:t("Προσωρινά δεν υπάρχουν κατάλληλα πρόσφατα σεισμικά δεδομένα. Δοκίμασε ξανά αργότερα ή άνοιξε το παράδειγμα στον οδηγό.","No suitable recent earthquake data are available right now. Try again later or open the worked example in the guide."),
  invalid:t("Η απόδειξη είναι ελλιπής, έχει αλλοιωθεί ή ανήκει σε άλλη έκδοση μεθόδου.","The proof is incomplete, has changed, or belongs to another method version."),
  copy:t("Αντιγράφηκε.","Copied."),
  share:t("Αντιγράφηκε ο σύνδεσμος του χρησμού.","The reading link was copied."),
  noCopy:t("Η αντιγραφή δεν ήταν διαθέσιμη. Μπορείς να αποθηκεύσεις το αποδεικτικό.","Copying was unavailable. You can save the proof instead.")
}
const addressButton=document.querySelector("[data-copy-address]")
addressButton?.addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(addressButton.dataset.copyAddress);$("donation-status").textContent=speech.copy}
  catch{$("donation-status").textContent=t("Επίλεξε και αντέγραψε τη διεύθυνση από το κείμενο.","Select and copy the address from the text.")}
})

const baseLabels=[
  t("Μητέρα","Mother"),t("Θυγατέρα","Daughter"),t("Ανιψιά","Niece"),
  t("Δεξιός Μάρτυρας","Right Witness"),t("Αριστερός Μάρτυρας","Left Witness"),t("Κριτής","Judge")
]
function sigil(dots) {
  const symbol=make("span",null,"sigil")
  symbol.setAttribute("role","img")
  symbol.setAttribute("aria-label",dots.join(" · "))
  for (const n of dots) {
    const row=make("i",null)
    row.setAttribute("aria-hidden","true")
    for(let j=0;j<n;j++) row.append(make("b",null))
    symbol.append(row)
  }
  return symbol
}
function chartFrame(node) {
  const slots=[]
  node.replaceChildren()
  for (const count of [4,4,4,3]) {
    const row=make("div",null,"chart-set")
    for(let k=0;k<count;k++){
      const pos=slots.length
      const tile=make("button",null,"figure-box")
      tile.type="button"
      tile.disabled=true
      tile.dataset.empty="1"
      if(pos===14) tile.dataset.highlight="1"
      const label=make("span",pos<12?baseLabels[Math.floor(pos/4)]+" "+(k+1):baseLabels[3+k],"label")
      if(pos<12) label.title=t("Οίκος","House")+" "+(pos+1)
      const shape=sigil([2,1,2,1])
      shape.setAttribute("aria-hidden","true")
      const name=make("span","—","name")
      tile.append(label,shape,name);row.append(tile)
      slots.push({tile,shape,name})
    }
    node.append(row)
  }
  return slots
}
function showFigure(f,position) {
  let dialog=$("figure-dialog")
  if(!dialog){
    dialog=make("dialog",null,"figure-dialog")
    dialog.id="figure-dialog"
    dialog.setAttribute("aria-labelledby","figure-title")
    document.body.append(dialog)
  }
  const title=make("h2",f.name+" · "+f.historical_label[lang])
  title.id="figure-title"
  const close=make("button",t("Κλείσιμο","Close"),"secondary")
  close.type="button"
  close.addEventListener("click",()=>dialog.close())
  const source=make("p",null)
  source.append(link(TURNER,"Robert Turner · "+f.anchor.locator))
  dialog.replaceChildren(title,sigil(f.dots),make("p",position,"small"),make("p",f.interpretation[lang]),source,close)
  dialog.showModal()
}

async function drawChart(container,model,board,animate) {
  const slots=chartFrame(container)
  container.setAttribute("aria-busy",String(animate))
  for(let k=0;k<board.length;k++){
    const f=model.figures[board[k]]
    const {tile,shape,name}=slots[k]
    tile.dataset.empty="0"
    shape.replaceWith(sigil(f.dots))
    name.textContent=f.name+" · "+f.historical_label[lang]
    const position=tile.querySelector(".label").textContent
    tile.disabled=false
    tile.addEventListener("click",()=>showFigure(f,position))
    if(animate) await new Promise(resolve=>setTimeout(resolve,k===3||k===7||k===11?120:k===14?140:42))
  }
  container.setAttribute("aria-busy","false")
}

function toLink(proof,destination) {
  const url=new URL(destination)
  const encoded=new TextEncoder().encode(JSON.stringify(proof))
  url.hash="r="+btoa(String.fromCharCode(...encoded)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"")
  return url.href
}
function parseHash() {
  const hash=location.hash.slice(1)
  if(!hash.startsWith("r=") || hash.length>15500 || !/^[\w-]+$/.test(hash.slice(2))) throw Error("link")
  const bytes=Uint8Array.from(atob(hash.slice(2).replaceAll("-","+").replaceAll("_","/")),s=>s.charCodeAt(0))
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes))
}
function stableProof(entry,computed) {
  const version = isLegacy(entry)
    ? {format:"sg-proof-1",rules:legacy.RULES}
    : {format:"sg-proof-2",rules:RULES,editorial:EDITION,id:computed.id}
  return {...version,topic:entry.topic,nonce:entry.nonce,digest:computed.digest,events:computed.events,
    label:entry.label==="archive"?"archive":entry.label==="cached"?"cached":"recent",
    fetched:typeof entry.fetched==="string"&& /^\d{4}-\d\d-\d\dT[\d:.+-]+Z?$/.test(entry.fetched)?entry.fetched.slice(0,35):null}
}
function iso(ms) {
  const date=new Date(ms)
  return Number.isFinite(date.getTime()) ? date.toLocaleString(t("el-GR","en-GB"),{timeZone:"UTC",dateStyle:"medium",timeStyle:"short"})+" UTC" : "—"
}
const eventURL=r=>r.source==="USGS"? "https://earthquake.usgs.gov/earthquakes/eventpage/"+encodeURIComponent(r.id):
  "https://geofon.gfz.de/eqinfo/event.php?id="+encodeURIComponent(r.id)
function showSeisms(div,proof,places,retrievedFromServer=false) {
  const {events,label,fetched}=proof
  const fromDate=fetched?Date.parse(fetched):NaN
  const minutes=Number.isFinite(fromDate)?Math.max(0,Math.floor((Date.now()-fromDate)/60000)):null
  const status=label==="archive"? t("Αρχειακό παράδειγμα με πραγματικά δεδομένα.","Archived example using real data.") :
    !retrievedFromServer? t("Σεισμικές εγγραφές από αποθηκευμένο αποδεικτικό.","Earthquake records from a saved proof.") :
    label==="cached"?t("Προσωρινά αποθηκευμένα δεδομένα.","Cached earthquake data."):t("Πρόσφατη λήψη παρόχου.","Recent catalogue retrieval.")
  const meta=make("p",status+" "+t("Πηγή","Source")+" "+(events[0].source==="GFZ"?"GEOFON / GFZ":"USGS")+" · "+t("Λήψη","Retrieved")+" "+iso(fromDate)+
    (minutes===null||label==="archive"?"":" · "+t("Ηλικία","Age")+" "+(minutes>=1440?Math.floor(minutes/1440)+t(" ημέρες"," days"):minutes+t(" λεπτά"," min"))),"muted")
  const ns="http://www.w3.org/2000/svg"
  const svg=(tag,attrs)=>{const node=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);return node}
  const map=svg("svg",{class:"earthmap",viewBox:"0 0 720 360",role:"img","aria-label":t("Χάρτης επιλεγμένων σεισμικών γεγονότων","Map of selected earthquakes")})
  for (let x=60;x<720;x+=60) map.append(svg("path",{class:"grid",d:"M"+x+" 0V360"}))
  for (let y=60;y<360;y+=60) map.append(svg("path",{class:"grid",d:"M0 "+y+"H720"}))
  map.append(svg("image",{href:new URL("assets/world.svg",root).href,width:720,height:360}))
  const list=make("ol",null,"event-list")
  for (const r of events) {
    const country=places?.get(r.id)
    map.append(svg("circle",{class:"dot",cx:(r.lon/1e6+180)*2,cy:(90-r.lat/1e6)*2,r:3.2+Math.max(0,r.mag/1000-4)*.55}))
    const li=make("li",null)
    li.append(link(eventURL(r),country||r.id), make("small",
      "M "+(r.mag/1000).toFixed(2)+(r.mt?" "+r.mt:"")+" · "+(r.depth/1000).toFixed(1)+" km · "+
      (r.lat/1e6).toFixed(3)+"°, "+(r.lon/1e6).toFixed(3)+"° · "+iso(r.t)))
    list.append(li)
  }
  div.replaceChildren(meta,map,list)
}
function showAnalysis(div,model,read,proof,calculated) {
  const out=make("div",null)
  out.append(make("p",t("Οι οίκοι που καθοδηγούν αυτή την ανάγνωση","Houses guiding this reading")))
  const houses=make("ul",null,"data-points")
  for (const r of read.roles){
    const h=model.houses[r.house-1]
    houses.append(make("li",String(r.house)+" · "+h.editorial_title[lang]+" · "+model.figures[r.figure].name))
  }
  out.append(houses)
  const complete=make("details",null)
  const positions=make("ol",null,"event-list")
  for (const [index,house] of model.houses.entries()) {
    const sign=model.figures[calculated.board[index]]
    const position=make("li",null)
    const trigger=make("button",sign.name+" · "+sign.historical_label[lang],"figure-inline")
    trigger.type="button"
    trigger.addEventListener("click",()=>showFigure(sign,house.editorial_title[lang]))
    position.append(make("strong",house.editorial_title[lang]+" · "),trigger)
    const scoped=read.roles.find(role=>role.house===house.house)
    position.append(make("p",house.historical_scope[lang]+" "+sign.interpretation[lang]))
    if(scoped) position.append(make("p",t("Ο οίκος αυτός συμμετέχει άμεσα στην ανάγνωση του θέματος.","This house is directly involved in the reading."),"small"))
    positions.append(position)
  }
  complete.append(make("summary",t("Οι δώδεκα οίκοι του χάρτη","All twelve houses")),positions)
  const witnesses=make("ul",null)
  for (const [name,mask] of [[baseLabels[3],read.right],[baseLabels[4],read.left],[baseLabels[5],read.judge]]) {
    const sign=model.figures[mask]
    witnesses.append(make("li",name+" · "+sign.name+" · "+sign.interpretation[lang]))
  }
  out.append(complete,witnesses)
  const rec=make("p",null,"small")
  rec.append(t("Προαιρετικός Συμφιλιωτής · ","Optional Reconciler · ")+model.figures[read.reconciler].name+" · ",
    link("https://bibliotecapleyades.net/crowley/liber/lib96.htm",t("Crowley, κεφ. II","Crowley, ch. II")),
    t(" · Ο Κριτής συνδυάζεται με την πρώτη Μητέρα ως χωριστή ένδειξη."," · The Judge is combined with the first Mother as a separate indication."))
  const src=make("p",null,"small")
  src.append(link(TURNER,"Robert Turner · Of Geomancy · 1655"))
  out.append(rec,src)
  const historical=[...read.core,...read.repeat]
  if(historical.length) {
    const details=make("ul",null)
    for (const x of historical) {
      const li=make("li",x.text[i]+" ", "small")
      li.append(link(x.url,(x.source==="TURNER"?"Turner":"Cattan / Sparry")+" · "+x.locator))
      details.append(li)
    }
    out.append(details)
  }
  const note=make("details",null)
  note.append(make("summary",t("Υπολογισμός και αποτύπωμα","Calculation and digest")),
    make("p",t("Τα δεδομένα ορίζουν το κανονικό στιγμιότυπο. Τα 16 bytes της κλήρωσης επιτρέπουν διαφορετικό χάρτη για το ίδιο στιγμιότυπο.","The records define the canonical snapshot. The cast's 16 random bytes allow a different chart from the same snapshot."),"small"),
    make("p","SHA-256 · "+calculated.snapshot,"small"),make("p","Nonce · "+proof.nonce,"small"))
  out.append(note)
  div.replaceChildren(out)
}

async function initHome() {
  const form=$("reading-form"), stage=$("loading"), chartNode=$("chart"), button=$("cast")
  chartFrame(chartNode)
  let current, composed
  const status=message=>{$("action-status").textContent=message}
  const topic=$("topic"),family=$("family")
  const update=async prefer=>{
    if(family.value==="0"){topic.replaceChildren(new Option(t("Χωρίς ειδικό θέμα","No specific topic"),"general"));topic.disabled=true;return}
    try{
      const model=await modelData()
      const group=model.themes.find(g=>g.house===Number(family.value))
      const choices=group.profiles.filter(p=>model.profiles.some(r=>r.id===p.id&&r.active))
      topic.replaceChildren(...choices.map(p=>new Option(p[lang],p.id)))
      if(prefer && choices.some(x=>x.id===prefer)) topic.value=prefer
      topic.disabled=!choices.length
    }catch{
      topic.disabled=true;stage.textContent=t("Τα θέματα δεν φορτώθηκαν. Δοκίμασε ξανά.","Topics could not be loaded. Try again.")
    }
  }
  family.addEventListener("change",()=>update())
  const render=async (model,lenses,proof,computed,animate,places,live=false)=>{
    const old=isLegacy(proof)
    const selected=old?legacy.plan(model,proof.topic,computed.board):plan(model,proof.topic,computed.board)
    composed=old?legacy.compose(selected,lenses,lang):compose(selected,lenses,lang)
    await drawChart(chartNode,model,computed.board,animate)
    $("verdict").textContent=composed.title
    $("result-topic").textContent=selected.p.title[i]
    $("reading-body").replaceChildren(...composed.paragraphs.map(x=>make("p",x)))
    $("reflection").textContent=composed.question
    $("oracle-verdict").hidden=!composed.verdict
    $("verdict-text").textContent=composed.verdict??""
    const items=(composed.quotes??[]).map(q=>{
      const li=make("li",q.text+" ")
      li.append(link(q.source.url,q.source.locator))
      return li
    })
    $("quotes").replaceChildren(...items)
    $("reading-sources").hidden=!items.length
    $("history-save").disabled=false
    current={proof,id:computed.id}
    $("record-id").textContent=t("Αναγνωριστικό","Reading ID")+" · "+current.id
    showAnalysis($("analysis-body"),model,selected,proof,computed)
    showSeisms($("seism-body"),proof,places,live)
    $("verify-link").href=toLink(proof,route("verify/"))
    $("lang").href=toLink(proof,route("",i?"el":"en"))
    $("result").hidden=false
    history.replaceState(null,"",toLink(proof,route()))
    stage.textContent=t("Ο χρησμός είναι έτοιμος.","Your reading is ready.")
    status("")
    if(animate||live) $("verdict").focus()
  }
  form.addEventListener("submit",async e=>{
    e.preventDefault()
    if(button.disabled) return
    button.disabled=true
    family.disabled=true;topic.disabled=true
    stage.textContent=speech.waiting
    const selected=topic.value||"general"
    try{
      const [snapshot,model,lenses]=await Promise.all([sameOriginFetch("api/snapshot.php"),modelData(),editorialData()])
      const nonce=hex(crypto.getRandomValues(new Uint8Array(16)))
      const computed=await fromEvents(snapshot.events,nonce)
      if(snapshot.snapshot_digest!==computed.snapshot) throw Error("provider checksum")
      const fetched=new Date(snapshot.fetched*1000).toISOString()
      computed.id=await readingId(selected,computed.digest)
      const proof=stableProof({topic:selected,nonce,label:snapshot.label,fetched},computed)
      const motion=!matchMedia("(prefers-reduced-motion: reduce)").matches
      stage.textContent=speech.casting
      await render(model,lenses,proof,computed,motion,new Map(snapshot.events.filter(r=>typeof r.place==="string").map(r=>[r.id,r.place])),true)
    } catch {
      stage.textContent=speech.unavailable
    } finally {
      button.disabled=false;family.disabled=false;topic.disabled=family.value==="0"
    }
  })
  $("copy").addEventListener("click",async()=>{
    if(!current) return
    try{
      await navigator.clipboard.writeText([composed.title,...composed.paragraphs,composed.verdict,...(composed.quotes??[]).map(q=>q.text),composed.question,current.id].filter(Boolean).join("\n\n"))
      status(speech.copy)
    }catch{status(speech.noCopy)}
  })
  $("share").addEventListener("click",async()=>{
    if(!current) return
    const url=toLink(current.proof,route())
    try{
      if(navigator.share){await navigator.share({title:document.title,url});return}
      await navigator.clipboard.writeText(url);status(speech.share)
    }catch(error){if(error.name!=="AbortError") status(speech.noCopy)}
  })
  $("print").addEventListener("click",()=>{
    document.body.classList.add("print-reading")
    print()
    document.body.classList.remove("print-reading")
  })
  $("save").addEventListener("click",()=>{
    if(!current) return
    const file=new Blob([JSON.stringify(current.proof,null,2)+"\n"],{type:"application/json"})
    const url=URL.createObjectURL(file)
    const a=make("a",null);a.href=url;a.download="geomancy-"+current.id+".json";a.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  })
  const historyKey="sg-local-history-1"
  function getSaved(){
    try{
      const entries=JSON.parse(localStorage.getItem(historyKey)??"[]")
      return Array.isArray(entries)?entries.slice(0,15):[]
    }catch{return []}
  }
  function showHistory(){
    const entries=getSaved()
    $("history-items").replaceChildren(...entries.flatMap(entry=>{
      try{
        if(typeof entry.id!=="string" || !/^[A-F0-9]{24}$/.test(entry.id) ||
           !entry.proof?.events || !/^[-a-z0-9]{1,32}$/.test(entry.proof.topic)) return []
        const li=make("li",null)
        li.append(link(toLink(entry.proof,route()),entry.id+" · "+entry.proof.topic))
        return [li]
      }catch{return []}
    }))
    $("history-clear").hidden=!entries.length
  }
  $("history-save").addEventListener("click",()=>{
    if(!current)return
    try{
      const rest=getSaved().filter(entry=>entry?.id!==current.id)
      localStorage.setItem(historyKey,JSON.stringify([current,...rest].slice(0,15)))
      $("history-status").textContent=t("Ο χρησμός αποθηκεύτηκε σε αυτόν τον browser.","The reading was saved in this browser.")
      showHistory()
    }catch{$("history-status").textContent=t("Δεν ήταν διαθέσιμη η τοπική αποθήκευση.","Local storage was unavailable.")}
  })
  $("history-clear").addEventListener("click",()=>{
    try{localStorage.removeItem(historyKey);showHistory()
      $("history-status").textContent=t("Το ιστορικό καθαρίστηκε.","The history was cleared.")
    }catch{$("history-status").textContent=t("Δεν ήταν δυνατή η εκκαθάριση.","The history could not be cleared.")}
  })
  showHistory()
  async function openFragment(){
    if(!location.hash.startsWith("#r=")) return
    try{
      const proof=parseHash()
      const old=isLegacy(proof)
      const [model,lenses]=await Promise.all([old?legacyModel():modelData(),old?lensesData():editorialData()])
      const computed=await replay(proof,model,old?model:null)
      const p=profile(model,proof.topic)
      if(p.active && p.id!=="general"){
        const g=model.themes.find(x=>x.profiles.some(q=>q.id===p.id))
        if(g) family.value=String(g.house)
        await update(p.id)
      }
      await render(model,lenses,stableProof(proof,computed),computed,false)
    }catch{
      stage.textContent=speech.invalid
    }
  }
  addEventListener("hashchange",openFragment)
  await openFragment()
}
async function initVerify() {
  const status=$("verify-status"), result=$("verify-result")
  async function show(entry){
    result.replaceChildren()
    try{
      const old=isLegacy(entry)
      const model=await (old?legacyModel():modelData())
      const computed=await replay(entry,model,old?model:null)
      const proof=stableProof(entry,computed)
      const chart=make("div",null,"chart-groups")
      result.append(make("p",computed.id,"small"),chart)
      await drawChart(chart,model,computed.board,false)
      const back=link(toLink(proof,route()),t("Άνοιξε τον πλήρη χρησμό","Open the full reading"))
      back.className="secondary"
      result.append(back)
      $("lang").href=toLink(proof,route("verify/",i?"el":"en"))
      status.textContent=t("Ο χάρτης αναπαράχθηκε από το αποδεικτικό. Η προέλευση επιβεβαιώνεται στους δημόσιους καταλόγους.","The chart was reproduced from the proof. Use the public catalogues to check the origin of the records.")
    }catch{status.textContent=speech.invalid}
  }
  $("verify-form").addEventListener("submit",async e=>{
    e.preventDefault()
    const file=$("proof-file").files[0]
    if(!file || file.size>30000){status.textContent=speech.invalid;return}
    try{await show(JSON.parse(await file.text()))}catch{status.textContent=speech.invalid}
  })
  try{
    if(location.hash==="#example") {
      const {example}=await modelData()
      const id=await readingId(example.topic,example.digest)
      await show({...example,format:"sg-proof-2",rules:RULES,editorial:EDITION,id})
    }
    else if(location.hash.startsWith("#r=")) await show(parseHash())
  }catch{status.textContent=speech.invalid}
}
async function initSources() {
  const q=$("treasury-query"),list=$("treasury-results"),status=$("treasury-status")
  let request
  const normal=text=>String(text).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()
  q.addEventListener("input",async()=>{
    const word=normal(q.value.trim())
    if(!word){list.replaceChildren();status.textContent="";return}
    try{
      const data=await (request??=sameOriginFetch("data/treasury.json"))
      if(normal(q.value.trim())!==word) return
      const saved=data.phase2_preserved
      const map=new Map(saved.figures.map(f=>[f.id,f.name]))
      const sourceIds=new Map([...saved.source_registry,...Object.values(data.phase3_sources)].filter(x=>x.url?.startsWith("https://")).map(x=>[x.id??x.source,x.url]))
      const entries=[
        ...saved.manuscript_dossier.map(x=>({id:x.id,label:x.shelfmark,text:x.text[lang],source:x.source,loc:x.locus,url:x.url})),
        ...saved.figure_house_subject_claims.map(x=>({id:x.id, label:map.get(x.figure), text:x.text[lang],source:x.evidence.source,loc:x.evidence.locus??x.evidence.locator})),
        ...saved.phase_1_house_meanings.map(x=>({id:x.id,label:x.editorial_title[lang],text:x.historical_scope[lang],source:x.evidence.source,loc:x.evidence.locator})),
        ...data.phase3_dossier.map(x=>({id:x.id,label:map.get("F-"+x.figure_mask_hex?.toUpperCase()),text:x[lang],source:x.evidence[0].source,loc:x.evidence[0].locus}))
      ]
      const matches=entries.filter(x=>normal(Object.values(x).join(" ")).includes(word))
      status.textContent=matches.length+" "+t("αποτελέσματα · έως 25 εμφανίζονται","matches · showing up to 25")
      list.replaceChildren(...matches.slice(0,25).map(x=>{
        const li=make("li",null)
        li.append(make("strong",[x.id,x.label].filter(Boolean).join(" · ")),make("p",x.text))
        const source=x.url?.startsWith("https://")?x.url:sourceIds.get(x.source)
        if(source) li.append(link(source,x.source+" · "+(x.loc??"")))
        return li
      }))
    }catch{
      request=null
      status.textContent=t("Ο Θησαυρός δεν ήταν διαθέσιμος.","The Treasury could not be loaded.")
    }
  })
}
if(page==="home") initHome()
if(page==="verify") initVerify()
if(page==="sources") initSources()
