// AGPL-3.0-only. The versioned editor uses the shared shield and event digest.
import * as legacy from "./engine.mjs";

export const RULES="turner-2";
export const EDITION="turner-2/editorial-1";
export const isLegacy=proof=>proof?.rules===legacy.RULES;
export {fromEvents, chart, TURNER, profile, hex} from "./engine.mjs";
const encoder=new TextEncoder();

export async function readingId(topic,hash) {
  const canonical=EDITION+"\n"+topic+"\n"+hash;
  return legacy.hex(await legacy.digest(encoder.encode(canonical))).slice(0,24).toUpperCase();
}
export async function replay(proof,model,oldModel) {
  if(isLegacy(proof)) return legacy.replay(proof,oldModel);
  if(proof?.format!=="sg-proof-2" || proof.rules!==RULES || proof.editorial!==EDITION ||
     !/^[a-f0-9]{64}$/.test(proof.digest??"") || !legacy.profile(model,proof.topic)?.active) throw Error("proof");
  const data=await legacy.fromEvents(proof.events,proof.nonce);
  if(data.digest!==proof.digest || proof.id!==await readingId(proof.topic,data.digest)) throw Error("checksum");
  return {...data,id:proof.id};
}

const forms=[
  ["Ο περίγυρος δίνει τον τόνο. Η συναίνεση έχει βάρος όταν οι άνθρωποι ξέρουν σε τι συναινούν.","The people around you set the tone. Agreement carries weight once everyone knows what they have agreed to."],
  ["Η υπόθεση προχωρά αργά και χρειάζεται στήριξη. Μια προσπάθεια που επαναλαμβάνεται με σταθερό ρυθμό θα αντέξει περισσότερο από μια βιαστική λύση.","The matter moves slowly and needs support. A steady effort has a better chance of lasting than a hurried solution."],
  ["Πριν βγάλεις συμπέρασμα, ξεχώρισε τι γνωρίζεις από όσα έχεις υποθέσει. Μια ήρεμη ερώτηση μπορεί να αλλάξει την εικόνα.","Before drawing a conclusion, separate what you know from what you have assumed. One well-placed question could change the picture."],
  ["Υπάρχει κάτι δοκιμασμένο που μπορεί να στηρίξει τη συνέχεια. Σκέψου τι έχει ήδη αποδώσει σε ανάλογες συνθήκες.","Something tried and tested can carry the next stage. Think of what has worked under similar conditions before."],
  ["Η ένταση δείχνει πού χρειάζεται προσοχή. Η αιτία της, όμως, μπορεί ακόμα να σου διαφεύγει.","Tension shows where attention is needed. Its cause may still be out of sight."],
  ["Υπάρχει περιθώριο για κέρδος. Αξίζει να δεις τι θα μείνει στη διάθεσή σου αφού περάσει η πρώτη ικανοποίηση.","There is something to gain. Consider what will still be available once the first satisfaction has worn off."],
  ["Δύο πλευρές μπορούν να συναντηθούν σε ένα συγκεκριμένο σημείο. Η πρόοδος εξαρτάται από το τι μπορεί να κάνει καθεμία από εκεί και πέρα.","Two sides can meet on one concrete point. Progress depends on what each can do from there."],
  ["Η αρχή έχει προοπτική. Ένα πρώτο, μικρό βήμα θα δείξει τι μπορεί να στηρίξει η υπόθεση.","The beginning holds promise. A small first step will show what the situation can support."],
  ["Η διάθεση μπορεί να αλλάξει όταν ξαναβρείς κάτι που σε ενδιαφέρει στην υπόθεση. Πρόσεξε αν η προθυμία αυτή κρατά και μετά την πρώτη δοκιμή.","Your outlook may change when you rediscover what interests you here. Notice whether the willingness lasts beyond a first attempt."],
  ["Ένας όρος στενεύει τις επιλογές. Όσο μένει αδιευκρίνιστος, ακόμη και μια εύλογη κίνηση μπορεί να επιστρέψει στο ίδιο σημείο.","One condition narrows the choices. Until it is clear, even a sensible move may bring you back to the same point."],
  ["Η υπόθεση μπορεί να ελαφρύνει αν αφήσεις κάτι που έχει πάψει να σε στηρίζει. Δες τι θα μπορέσεις να κρατήσεις έτσι.","You can lighten the burden by setting down something that no longer supports you. Consider what this would let you keep."],
  ["Η συνεννόηση γίνεται ευκολότερη όταν υπάρχει χρόνος να ακουστούν και οι δύο πλευρές. Η λεπτομέρεια που λείπει μπορεί να φανεί τότε.","Understanding comes more easily when both sides have time to speak. That is when the missing detail may come into view."],
  ["Υπάρχει μια ευκαιρία για άμεση κίνηση. Η αξία της εξαρτάται από το αν είσαι έτοιμος να τη χρησιμοποιήσεις όσο είναι διαθέσιμη.","There is an opening for immediate action. Its value depends on whether you are ready to use it while it lasts."],
  ["Η πρωτοβουλία μπορεί να κινήσει τα πράγματα. Χρειάζεται, όμως, να φανεί ποιος μπορεί να αναλάβει αυτό που ξεκινά.","Initiative can set things in motion. It still matters who can carry what gets started."],
  ["Μια εκκρεμότητα συνεχίζει να ζητά την προσοχή σου. Η επόμενη αρχή γίνεται πιο καθαρή όταν ξέρεις τι πρέπει πρώτα να κλείσει.","An unfinished matter still asks for your attention. A new beginning becomes clearer once you know what has to be settled first."],
  ["Η διαδρομή μπορεί να αλλάξει. Ξεχώρισε όσα υπηρετούν ακόμη τον σκοπό σου από εκείνα που απλώς ανήκαν στο αρχικό σχέδιο.","The route may change. Separate what still serves your purpose from what simply belonged to the original plan."]
];

const voices=[
  ["το βάρος του περίγυρου","the influence of the people around you"],
  ["την ανάγκη για χρόνο και αντοχή","the need for time and endurance"],
  ["μια πληροφορία που θέλει έλεγχο","a detail that needs checking"],
  ["τη στήριξη όσων έχουν ήδη δοκιμαστεί","the support of what has already proved itself"],
  ["την ένταση γύρω από μια δυσκολία","the tension around a difficulty"],
  ["μια δυνατότητα αύξησης ή κέρδους","room for an increase or a gain"],
  ["το σημείο όπου μπορούν να συναντηθούν δύο πλευρές","the point where two sides can meet"],
  ["περιθώριο για ένα μικρό ξεκίνημα","room for a modest beginning"],
  ["την επιστροφή της προθυμίας","a return of willingness"],
  ["ένα όριο που πρέπει να αναγνωριστεί","a limit that needs to be recognised"],
  ["τη δυνατότητα να ελαφρύνει μια υποχρέωση","a chance to lighten an obligation"],
  ["χώρο για πιο ήρεμη συνεννόηση","room for a calmer exchange"],
  ["ένα πρόσκαιρο άνοιγμα","a brief opening"],
  ["την ώθηση της πρωτοβουλίας","the impulse to take the initiative"],
  ["μια εκκρεμότητα που πρέπει να κλείσει","loose ends that need tying up"],
  ["τη δυνατότητα αλλαγής διαδρομής","room for a change of route"]
];

const verdicts={
  0:[["Αμφίρροπη εξέλιξη","An unsettled outcome"],["Η έκβαση εξαρτάται από τη στάση των άλλων. Υπάρχει περιθώριο να αλλάξει καθώς γίνεται σαφές ποιος μπορεί να συμμετάσχει.","Much depends on how others respond. The outcome is still open while it becomes clear who can take part."],"shared"],
  3:[["Ευνοϊκή εξέλιξη με σταθερό στήριγμα","Favourable, with firm support"],["Η υπόθεση έχει καλές ενδείξεις όταν συνεχίζεις από όσα έχουν ήδη σταθεί στην πράξη.","The reading is favourable where you can build on something that has already held up in practice."],"open"],
  5:[["Ευνοϊκή ένδειξη με προϋποθέσεις","Favourable under a condition"],["Το προσδοκώμενο όφελος έχει ουσία αν μπορείς να το αξιοποιήσεις και να το διατηρήσεις.","A gain is possible if you can use it and have the means to sustain it."],"open"],
  6:[["Εξέλιξη μέσα από συνεννόηση","Progress through agreement"],["Η υπόθεση μπορεί να προχωρήσει από ένα σημείο που και οι δύο πλευρές καταλαβαίνουν με τον ίδιο τρόπο.","There is a way forward through something both sides understand in the same way."],"shared"],
  9:[["Αναμονή ή περιορισμός","Delay or restriction"],["Οι ενδείξεις είναι δυσμενείς για άμεση πρόοδο. Ένας όρος χρειάζεται να διευθετηθεί πριν γίνει η επόμενη κίνηση.","The signs are unfavourable for immediate progress. A condition needs settling before the next move."],"limit"],
  10:[["Μικτές ενδείξεις · κάτι χρειάζεται να αφεθεί","Mixed signs · something has to give"],["Η συνέχιση με τους σημερινούς όρους δείχνει δύσκολη. Μια υποχώρηση σε ένα μέρος της υπόθεσης μπορεί να κάνει εφικτό το υπόλοιπο.","Continuing on the present terms looks difficult. Giving ground in one part may make the rest possible."],"limit"],
  12:[["Ευνοϊκό αλλά πρόσκαιρο άνοιγμα","A favourable but brief opening"],["Η συγκυρία ευνοεί μια συγκεκριμένη, εφικτή κίνηση. Η συνέχεια θα κριθεί από το τι θα αποδώσει αυτή η πρώτη δοκιμή.","There is an opening for a specific, manageable move. What follows depends on how that first attempt goes."],"open"],
  15:[["Αλλαγή προσέγγισης","A change of approach"],["Η ίδια μέθοδος δύσκολα θα σε πάει μακρύτερα. Κράτησε τον σκοπό μπροστά σου και δες πού μπορεί να αλλάξει η διαδρομή.","The present approach is unlikely to take you much further. Keep the purpose in sight and look for where the route can change."],"open"]
};

export function plan(model,topic,board) {
  const reading=legacy.plan(model,topic,board);
  const {p,roles,right,left,judge,rel,echo}=reading;
  const core=reading.core.filter((c,index,list)=>list.findIndex(x=>x.id===c.id)===index);
  const evidence=core.slice(0,1).concat(reading.repeat.length ? reading.repeat.slice(0,1):core.slice(1,2));
  const qualifier=rel==="limit" && [3,5,12].includes(judge);
  const semantic=[p.domains.map((x,i)=>p.houses[i]+x).join("/"),
    ...roles.map(x=>model.axes[x.figure]),model.axes[right],model.axes[left],judge,echo,rel,
    ...evidence.map(x=>[x.house,x.domain,x.effect].join(":"))].join("|");
  const specific=[p.houses.join(","),reading.specific, ...evidence.map(x=>x.id)].join("|");
  return {...reading,core,evidence,qualifier,semantic,specific};
}

export function compose(reading,editorial,lang) {
  const i=lang==="en"?1:0;
  const {p,roles,rel,judge,right,left,evidence}=reading;
  const d=editorial.topics[p.id];
  const main=roles[0].figure;
  const opening=p.scene[i]+" "+forms[main][i];
  const support=roles[1].figure, next=roles[2].figure;
  const [near,far]=[d[0][i],d[1][i]];
  const house=support===next
    ? (i?`One sign ties together ${near} and ${far}. Its clearest indication is ${voices[support][i]}.`:
      `Η ίδια μορφή συνδέει ${near} και ${far}. Και στις δύο θέσεις η έμφαση πέφτει σε κάτι συγκεκριμένο. ${forms[support][i]}`)
    : (i?`Look first at ${near}. That is where the chart brings out ${voices[support][i]}. When you turn to ${far}, the emphasis shifts to ${voices[next][i]}.`:
      `Κοίτα πρώτα ${near}. Εκεί ο χάρτης αναδεικνύει ${voices[support][i]}. Για ${far} έχει σημασία μια διαφορετική ένδειξη. ${forms[next][i]}`);
  const transitions={
    echo:["Οι δύο Μάρτυρες έχουν συγγενή κατεύθυνση.","The two Witnesses lean in the same direction."],
    limit:["Ο δεύτερος Μάρτυρας βάζει έναν όρο πριν προχωρήσει αυτό που δείχνει ο πρώτος.","The second Witness sets a condition on what the first proposed."],
    turn:["Ο δεύτερος Μάρτυρας ανοίγει μια δυνατότητα που ο πρώτος δεν έδειχνε.","The second Witness opens a possibility the first did not show."],
    pair:["Οι Μάρτυρες δίνουν βάρος σε διαφορετικές πλευρές της ίδιας υπόθεσης.","The Witnesses give weight to different sides of the same matter."]
  };
  const witness=transitions[rel][i]+" "+(i
    ? `On the right, the chart points to ${voices[right][i]}.${right===left?"":` On the left, it draws attention to ${voices[left][i]}.`}`
    : `Ο δεξιός δείχνει ${voices[right][i]}.${right===left?"":` Ο αριστερός φέρνει ${voices[left][i]}.`}`);
  const quotes=evidence.map(x=>({
    text:(i?(x.source==="TURNER"?"In Turner’s account, this position has a more specific meaning. ":"Cattan reads this position within his own system. "):
      (x.source==="TURNER"?"Στον Turner η θέση έχει ειδικότερη σημασία. ":"Ο Cattan εξετάζει την ίδια θέση μέσα στο δικό του σύστημα. "))+x.text[i],
    source:x
  }));
  const [label,conclusion,tone]=verdicts[judge];
  const title=reading.qualifier?(i?"Favourable, if the limit is addressed":"Ευνοϊκή ένδειξη εφόσον λυθεί ο περιορισμός"):label[i];
  const condition=reading.qualifier
    ? (i?" The second Witness makes that opening conditional. Deal with the constraint before committing to the next move.":" Ο δεύτερος Μάρτυρας βάζει έναν όρο σε αυτό το άνοιγμα. Διευθέτησε πρώτα τον περιορισμό πριν δεσμευτείς στην επόμενη κίνηση.")
    : "";
  const action=d[2][i][reading.qualifier?"limit":tone];
  const written=editorial.outcomes[p.id]?.[judge]?.[i];
  const verdict=!reading.qualifier && written ? written : conclusion[i]+condition+" "+action;
  return {title,verdict,paragraphs:[opening,house,witness],quotes,question:p.question[i]};
}
