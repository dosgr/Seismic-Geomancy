// AGPL-3.0-only. Geomantic construction, deterministic proof and bilingual plan.
const encoder = new TextEncoder()
export const RULES = "turner-1"
export const TURNER = "https://swh.princeton.edu/~ezb/geomancy/agrippa.html"
export const GENERAL = {id:"general",active:true,houses:[1,4,10],domains:["temperament","medium","decision"],
  title:["Γενικός χρησμός","General reading"],scene:[
    "Χωρίς ένα μόνο ερώτημα, ο χάρτης στρέφεται στη στάση σου, στα στηρίγματά σου και στο σημείο όπου μπορεί να χρειαστεί μια απόφαση.",
    "Without a single question to guide it, the chart looks to your approach, what gives you grounding and where a decision might be needed."
  ],question:["Τι θα έμενε στέρεο αν η επόμενη κίνησή σου άλλαζε;","What would still give you a footing if your next move changed?"],related:[]}

const maskId = /^[A-Za-z0-9_-]{1,48}$/
const hex256 = /^[a-f0-9]{64}$/
export const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("")
export const bytes = s => Uint8Array.from(s.match(/.{2}/g) ?? [], x=>Number.parseInt(x,16))
export const digest = async data => new Uint8Array(await crypto.subtle.digest("SHA-256",data))
const bounded = (n,max,min=0) => Number.isSafeInteger(n) && n>=min && n<=max

export function compactEvents(input) {
  if (!Array.isArray(input) || input.length<3 || input.length>8) throw Error("events")
  const ids = new Set()
  const seen = new Set()
  const out = input.map(x=>{
    if (!x || !["USGS","GFZ"].includes(x.source) || !maskId.test(x.id ?? "") || typeof x.id!=="string" || !bounded(x.t,4102444800000,0)
      || !(x.rev===null || bounded(x.rev,4102444800000,0)) || !bounded(x.lat,90000000,-90000000)
      || !bounded(x.lon,180000000,-180000000) || !bounded(x.depth,1000000,-1000000)
      || !bounded(x.mag,12000,-12000) || !(x.mt===null || typeof x.mt==="string"&& /^[A-Za-z0-9_-]{1,16}$/.test(x.mt))
      || !Array.isArray(x.aliases) || x.aliases.length<1 || x.aliases.length>80
      || !x.aliases.includes(x.id)) throw Error("event")
    const id=x.source+"|"+x.id
    if(ids.has(id)) throw Error("duplicate")
    ids.add(id)
    const aliases=x.aliases.map(a=>{
      if(typeof a!=="string" || !maskId.test(a) || seen.has(x.source+"|"+a)) throw Error("alias")
      seen.add(x.source+"|"+a)
      return a
    }).sort()
    return {source:x.source,id:x.id,t:x.t,rev:x.rev,lat:x.lat,lon:x.lon,depth:x.depth,mag:x.mag,mt:x.mt,aliases}
  })
  if (new Set(out.map(v=>v.source)).size!==1) throw Error("mixed")
  return out
}

export function canonical(events) {
  const sorted=[...events].sort((a,b)=>a.id<b.id ? -1 : a.id>b.id ? 1 : 0)
  return "SG-CAT-v2\n"+sorted.map(r=>[r.source,r.id,r.t,r.rev??"-",r.lat,r.lon,r.depth,r.mag,r.mt??"-",r.aliases.join(",")].join("|")).join("\n")+"\n"
}

export function chart(seed) {
  const result=[seed>>>12,(seed>>>8)&15,(seed>>>4)&15,seed&15]
  for (let row=3;row>=0;row--) result.push(result.slice(0,4).reduce((out,m)=>(out<<1)|((m>>>row)&1),0))
  for (let pos=0;pos<14;pos+=2) result.push(result[pos]^result[pos+1])
  return result
}

export async function fromEvents(input,nonce) {
  if (typeof nonce!=="string" || !/^[a-f0-9]{32}$/.test(nonce)) throw Error("nonce")
  const events=compactEvents(input)
  const snapshot=await digest(encoder.encode(canonical(events)))
  const prefix=encoder.encode("SG-MOTHERS-v2\0")
  const preimage=new Uint8Array(prefix.length+48)
  preimage.set(prefix)
  preimage.set(snapshot,prefix.length)
  preimage.set(bytes(nonce),prefix.length+32)
  const out=await digest(preimage)
  return {events,snapshot:hex(snapshot),digest:hex(out),board:chart(out[0]*256+out[1])}
}

export async function readingId(topic, fullDigest) {
  return hex(await digest(encoder.encode(RULES+"\n"+topic+"\n"+fullDigest))).slice(0,24).toUpperCase()
}

export async function replay(input,model) {
  if (!input || input.format!=="sg-proof-1" || input.rules!==RULES || !hex256.test(input.digest ?? "")
      || !(input.topic==="general" || model.profiles.some(p=>p.id===input.topic && p.active))) throw Error("proof")
  const computed=await fromEvents(input.events,input.nonce)
  if (computed.digest!==input.digest) throw Error("checksum")
  return {...computed, id:await readingId(input.topic,computed.digest)}
}

export const profile = (model,id) => id==="general" ? GENERAL : model.profiles.find(x=>x.id===id)

const claimIndex=new WeakMap()
function claimsFor(model) {
  if(!claimIndex.has(model)) {
    const index=new Map(), related=new Map()
    for(const c of model.claims) {
      const key=[c.figure,c.house,c.domain].join("|")
      const bound=index.get(key)??[]
      bound.push(c)
      index.set(key,bound)
      if(c.source==="TURNER"){
        const scope=c.figure+"|"+c.domain
        const candidates=related.get(scope)??[]
        candidates.push(c)
        related.set(scope,candidates)
      }
    }
    for(const candidates of related.values()) candidates.sort((a,b)=>a.house-b.house)
    claimIndex.set(model,{index,related})
  }
  return claimIndex.get(model)
}

export function plan(model,topic,board) {
  const p=profile(model,topic)
  if (!p) throw Error("topic")
  const roles=p.houses.map((h,i)=>({house:h,domain:p.domains[i],figure:board[h-1]}))
  const [right,left,judge]=board.slice(12)
  const axes=model.axes
  const family = f => ["constraint","release","reflection","continuity"].includes(axes[f]) ? "checking" :
    ["growth","opening","movement","pressure"].includes(axes[f]) ? "moving" : "meeting"
  const rel=axes[right]===axes[left]?"echo":
    family(right)!==family(left)&&family(left)==="checking"?"limit":
    family(right)==="checking"&&family(left)==="moving"?"turn":"pair"
  const {index,related}=claimsFor(model)
  const core=roles.flatMap(r=>index.get([r.figure,r.house,r.domain].join("|"))??[])
  const repeat=[]
  for(const domain of p.related) {
    if (p.domains.includes(domain)) continue
    const hit=(related.get(roles[0].figure+"|"+domain)??[]).find(c=>
      c.house<=12&&!p.houses.includes(c.house)&&board[c.house-1]===roles[0].figure)
    if(hit && !repeat.some(c=>c.effect===hit.effect&&c.domain===hit.domain)) repeat.push(hit)
    if(repeat.length===2) break
  }
  const echo=roles[0].figure===roles[1].figure ? (roles[0].figure===roles[2].figure?"all":"first") :
    roles[0].figure===roles[2].figure?"third":roles[1].figure===roles[2].figure?"support":"none"
  const specific=[p.domains.join("/"),...roles.map(r=>r.figure),right,left,judge,
                  ...repeat.map(r=>r.domain+"/"+r.effect)].join("|")
  const semantic=[p.domains.join("/"),...roles.map(r=>axes[r.figure]),axes[right],axes[left],judge,echo,rel].join("|")
  return {p,roles,right,left,judge,rel,echo,core,repeat,specific,semantic,reconciler:board[0]^judge}
}

const motions = [
  ["τη δύναμη της κοινής ατμόσφαιρας και το πόσο εύκολα χάνεται μέσα της μια προσωπική ανάγκη","the way a shared mood can carry people along and make one person's needs harder to see"],
  ["ένα βάρος που επιμένει και χρειάζεται χρόνο πραγματικά διαθέσιμο","an enduring weight that calls for time you can genuinely set aside"],
  ["τη διαφορά ανάμεσα σε όσα γνωρίζεις και σε όσα έχεις συμπληρώσει από συνήθεια","the gap between what you know and what habit has filled in for you"],
  ["κάτι που έχει ήδη περάσει από δοκιμή και μπορεί να σηκώσει περισσότερο βάρος","something already tried that may be able to carry more weight"],
  ["την ένταση που προδίδει πού βρίσκεται η δυσκολία και αφήνει την αιτία της ανοιχτή","a surge that points to the difficulty while leaving its cause open"],
  ["ένα όφελος που αξίζει όσο παραμένει εύχρηστο μετά την πρώτη χαρά της απόκτησης","a gain worth having if it stays useful after the first pleasure of obtaining it"],
  ["ένα σημείο στο οποίο μπορούν να συναντηθούν δυο διαφορετικές ανάγκες","a place where two different needs can meet"],
  ["μια αρχή που βγάζει περισσότερο νόημα όταν τη δοκιμάσεις σε μικρή κλίμακα","a beginning whose promise becomes clearer in a small trial"],
  ["την προθυμία που ξαναβρίσκεις όταν η ίδια υπόθεση σου κινεί την περιέργεια","a return of willingness once the matter catches your curiosity again"],
  ["έναν περιορισμό που καθορίζει τι είναι εφικτό αυτή τη στιγμή","a boundary that determines what can happen at present"],
  ["χώρο που θα ελευθερωθεί αν μικρύνει ένα βάρος","the room gained by making one burden lighter"],
  ["μια συνεννόηση που γίνεται καθαρότερη όταν και οι δύο πλευρές βρίσκουν χρόνο να μιλήσουν","an exchange that becomes clearer when both sides have time to speak"],
  ["μια στιγμή που έχει αξία όταν το πρώτο βήμα είναι ήδη έτοιμο","an opening that matters when the first step is already prepared"],
  ["την ώθηση μιας κίνησης που ξεκινά προτού συμφωνηθεί η κατεύθυνση","the momentum of a move that starts before the direction has been agreed"],
  ["μια εκκρεμότητα που όσο μένει ανοιχτή δεσμεύει την προσοχή της επόμενης κίνησης","a loose end that holds the attention needed for the next move"],
  ["μια διαδρομή που μπορεί να αλλάξει ενώ ο σκοπός της παραμένει","a route that can change while its purpose holds steady"]
]
const outcomes = {
  0:[["Χώρος για περισσότερους","Room for more people"],["Η υπόθεση αποκτά συνέχεια όταν μπορούν να συμμετέχουν και οι άλλοι. Δοκίμασε αν η επόμενη κίνηση είναι κατανοητή και χρήσιμη για κάποιον που δεν ήταν εκεί στην αρχή.","The matter has a future if others can take part. See whether the next move makes sense to someone who was absent at the start."]],
  3:[["Ό,τι άντεξε","What has held up"],["Η πιο σταθερή εξέλιξη χτίζεται πάνω σε αυτό που έχει ήδη λειτουργήσει. Μια επανάληψη σε συνηθισμένες συνθήκες θα δείξει πόσο βάρος μπορεί να σηκώσει.","The steadiest outcome builds on what has already worked. Trying it again in ordinary conditions will show how much weight it can take."]],
  5:[["Ένα κέρδος που μένει","A gain you can keep"],["Η συνολική εικόνα δείχνει προς ένα όφελος που μπορείς να χρησιμοποιήσεις. Η αξία του φαίνεται καλύτερα όταν λογαριάσεις τι χρειάζεται για να το διατηρήσεις.","The reading favours a gain you can put to work. Its value comes into focus once you account for what it takes to keep it."]],
  6:[["Κοινό έδαφος","Common ground"],["Η εξέλιξη έχει πέρασμα από ένα μικρό κοινό σημείο. Αν αντέξει στην πράξη, οι υπόλοιπες διαφορές μπορούν να εξεταστούν με πιο σταθερή βάση.","The way forward lies in a little common ground. If that holds in practice, there is firmer footing for the parts still in dispute."]],
  9:[["Μέσα στο όριο","Within the boundary"],["Ο Κριτής στρέφει την προσοχή προς έναν όρο που εξακολουθεί να ισχύει. Μόλις γίνει σαφής, θα φανεί τι μπορεί να προχωρήσει και τι χρειάζεται ακόμη χρόνο.","The Judge brings a condition still in force into focus. Once it is clear, you can tell what can go ahead and what needs longer."]],
  10:[["Μικρότερο βάρος","A lighter load"],["Η λύση μοιάζει να περνά από μια μικρότερη δέσμευση. Η μείωση έχει νόημα όταν ελευθερώνει κάτι συγκεκριμένο για την επόμενη κίνηση.","A smaller commitment offers a way through. It matters if it frees something definite for the next move."]],
  12:[["Το άνοιγμα της στιγμής","The opening at hand"],["Διακρίνεται ένα πρόσκαιρο άνοιγμα. Ό,τι μπορείς να αρχίσεις και να ολοκληρώσεις με τα μέσα που έχεις τώρα θα δείξει αν υπάρχει συνέχεια.","There is a brief opening. A step you can start and finish with what is already at hand will show whether there is more to build on."]],
  15:[["Ο ίδιος σκοπός, άλλη διαδρομή","One purpose, another route"],["Η έκβαση αφήνει περιθώριο για αλλαγή διαδρομής. Μπορείς να κρίνεις αν αξίζει όταν ξεχωρίσεις τι πρέπει να μείνει σταθερό από αυτό που μπορεί να κινηθεί.","The outcome leaves room for a change of route. You can judge its value once you know what must stay steady and what can move."]]
}
const echo = {
 all:["Η ίδια μορφή διατρέχει και τους τρεις οίκους του θέματος. Η αλλαγή που θα δοκιμάσεις στον έναν αγγίζει τους άλλους δύο.",
      "One figure runs through all three relevant houses. What changes in one part bears on the other two."],
 first:["Η αρχική μορφή επιστρέφει στον δεύτερο οίκο του θέματος, συνδέοντας την ερώτηση με τον πρώτο όρο της συνέχειας.",
        "The opening figure returns in the first supporting house, tying the question to an immediate condition."],
 third:["Το ίδιο σημάδι που άνοιξε την ανάγνωση επανέρχεται εκεί όπου προετοιμάζεται η συνέχεια.",
        "The sign that opened the reading returns where the next stage is made possible."],
 support:["Οι δύο πλάγιες ενδείξεις πηγάζουν από το ίδιο σημάδι. Αξίζει να τις εξετάσεις μαζί.",
          "The supporting concerns take the same figure and are worth considering together."]
}

const initial = phrase => phrase[0].toUpperCase()+phrase.slice(1)

export function compose(reading,editorial,lang) {
  const i=lang==="en"?1:0
  const {p,roles,right,left,judge,rel,core,repeat}=reading
  const lens=(editorial.lenses[p.id]??editorial.lenses.general)[i]
  const [a,b,c]=roles.map(r=>motions[r.figure][i])
  const merged=reading.echo==="all"
  const short=reading.echo==="first"
  const first=i ? `When the chart turns to ${lens[0]}, it brings ${a} into view.` :
    `Καθώς ο χάρτης στρέφεται προς ${lens[0]}, διακρίνεις ${a}.`
  const echoText=reading.echo!=="none" ? " "+echo[reading.echo][i] : ""
  const support=merged||short?"":i
    ? ` That bears on how you approach ${lens[1]}. Look there for ${b}.`
    : ` Για να καταλάβεις καλύτερα ${lens[1]}, δες αν διακρίνεις ${b}.`
  let third=""
  if(!merged && reading.echo!=="third" && reading.echo!=="support"){
    third=i
      ? ` Where the question comes down to ${lens[2]}, look for ${c} before settling on a next step.`
      : ` Πριν αποφασίσεις για ${lens[2]}, υπολόγισε και ${c}.`
  }
  const aWitness=motions[right][i], bWitness=motions[left][i]
  const turns=editorial.turns[p.id]??editorial.turns.general
  const resolution=[5,12,15].includes(judge)?0:[9,10].includes(judge)?1:2
  const action=turns[i][resolution]
  let exchange
  if(rel==="echo"){
    exchange=i
      ? `The two Witnesses return to the same concern. Their shared direction puts ${aWitness} in the foreground.`
      : `Οι Μάρτυρες επιστρέφουν στο ίδιο ζήτημα. Και οι δύο φέρνουν στο προσκήνιο ${aWitness}.`
  }else if(rel==="limit"){
    exchange=i
      ? `The Right Witness begins with ${aWitness}. The Left asks you to weigh it against ${bWitness}. There is room for movement inside that condition.`
      : `Ο Δεξιός Μάρτυρας φέρνει ${aWitness}. Ο Αριστερός ζητά να ζυγίσεις την πρώτη ένδειξη μαζί με ${bWitness}. Εκεί κρίνεται το περιθώριο κίνησης.`
  }else if(rel==="turn"){
    exchange=i
      ? `The change comes between the Witnesses. What first appears as ${aWitness} gives way, on the left, to ${bWitness}.`
      : `Η στροφή γίνεται ανάμεσα στους Μάρτυρες. Δεξιά διακρίνεις ${aWitness}. Αριστερά αρχίζεις να ξεχωρίζεις ${bWitness}.`
  }else{
    exchange=i
      ? `Look at what the Witnesses put side by side. The right-hand figure draws out ${aWitness}, while the left brings in ${bWitness}.`
      : `Οι δύο Μάρτυρες τοποθετούν δίπλα δίπλα διαφορετικές ενδείξεις. Ο Δεξιός φέρνει ${aWitness}, ενώ ο Αριστερός δείχνει ${bWitness}.`
  }
  const extra=repeat.length ? (i
    ? " The recurring figure widens the question. The historical notes describe what it brings into view here."
    : " Η μορφή που επανέρχεται ανοίγει το ερώτημα σε συγγενή ζητήματα. Οι ιστορικές μαρτυρίες στην ανάλυση δείχνουν ποια είναι.") : ""
  const result=outcomes[judge]
  const shaped=editorial.outcomes?.[p.id]?.[judge]?.[i]
  const final=shaped ?? `${result[1][i]} ${initial(action)}.`
  return {title:result[0][i],paragraphs:[first+support+echoText,exchange+third+extra,final],question:p.question[i],
          sources:[...core,...repeat]}
}
