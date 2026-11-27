"""Build renderer data from the preserved archive and checked editorial inputs."""
from pathlib import Path
from collections import Counter
import json, re

root=Path(__file__).resolve().parent.parent
data=root/'public_html/data'
load=lambda name:json.loads((data/name).read_text())
def save(name,value):
    (data/name).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n')
model=load('legacy-model.json')
treasury=load('treasury.json')
lenses, turns=load('lenses.json'),load('turns.json')
angles={a:[el,en] for a,el,en in (line.split('|') for line in (root/'tools/topic-angles.psv').read_text().splitlines())}
house={
'temperament':('τη δική σου στάση','your own approach'),'study':('τη μάθηση','learning'),
'role':('την ευθύνη του ρόλου','the responsibilities of the role'),'mission':('τον σκοπό της ανάθεσης','the purpose of the commission'),
'friends':('τη στήριξη των άλλων','support from others'),'helpers':('την πρακτική βοήθεια','practical help'),
'union':('τη συντροφική σχέση','the relationship'),'resources':('τα διαθέσιμα μέσα','available resources'),
'lost':('το χαμένο αντικείμενο','the lost object'),'hidden':('τον χώρο της αναζήτησης','the place being searched'),
'travel':('τη διαδρομή','the route'),'recognition':('την αναγνώριση της συμβολής σου','recognition of your contribution'),
'dispute':('τους όρους της διαφωνίας','the terms of disagreement'),'kin':('τους ανθρώπους της οικογένειας','relationships within the family'),
'trust':('την αξιοπιστία της συνεννόησης','the reliability of the understanding'),'obstacle':('τη δυσκολία που υποβόσκει','the underlying difficulty'),
'lineage':('την οικογενειακή μνήμη','family memory'),'message':('το μήνυμα και τη διατύπωσή του','the message and its wording'),
'children':('τη φροντίδα του νεότερου','care for what is still young'),'decision':('την εκκρεμή απόφαση','the pending decision'),
'estate':('το κοινό μερίδιο','the shared asset'),'return':('την επιστροφή','the return'),'dream':('την εικόνα που επανέρχεται','the recurring image'),
'vocation':('την επαγγελματική κατεύθυνση','the direction of the work'),'release':('τη λήξη της δέσμευσης','the ending of the commitment'),
'opposition':('το σημείο της αντίστασης','the point of resistance'),'site':('τη χρήση του χώρου','use of the place'),
'cultivation':('τη σταθερή φροντίδα','regular care'),'secrecy':('την εχεμύθεια','discretion'),
'correspondence':('τη γραπτή συνεννόηση','the written exchange'),'exchange':('τους όρους της ανταλλαγής','the terms of the exchange'),
'sea':('το θαλάσσιο σκέλος','the sea crossing'),'writing-office':('την ευθύνη της γραφής','the responsibility of writing'),
'envoy':('τα όρια της αντιπροσώπευσης','the limits of representation'),'sponsorship':('τη στήριξη από έναν τρίτο','backing from a third party'),
'fortification':('την προστασία του χώρου','the protection of the place')}
topics={}
for p in model['profiles']+[{'id':'general','domains':['temperament','resources','decision']}]:
    p['active']=True
    key=p['id']
    if key in lenses:
        labels=[[lenses[key][i][j] for i in range(2)] for j in (1,2)]
        actions=[{label:s[:1].upper()+s[1:]+'.' for label,s in zip(('open','limit','shared'),v)} for v in turns[key]]
    else:
        labels=[house[d] for d in p['domains'][1:]]
        actions=[{tone:s for tone in ('open','limit','shared')} for s in angles[key]]
    topics[key]=[*labels,actions]
assert len(topics)==67
for theme in model['themes']:
    for p in theme['profiles']:
        p['stage']='active'
for i,label in {3:('Μεγάλη Τύχη','Greater Fortune'),12:('Μικρή Τύχη','Lesser Fortune'),5:('Απόκτηση','Gain'),
                10:('Απώλεια','Loss'),8:('Χαρά','Joy'),1:('Θλίψη','Sorrow'),9:('Περιορισμός','Restriction'),15:('Οδός','Way')}.items():
    model['figures'][i]['historical_label']=dict(zip(('el','en'),label))
# Admission remains explicit. Diagnoses about third parties, certainty and
# deterministic predictions remain in the historical archive.
reviewed=set('C006 C020 C024 C025 C027 C028 C031 C032 C035 C036 C037 C042 C043 C045 C046 C047 C048 C049 C050 C051 C052 C053 C056 C058 C059 C063 C064 C066 C067 C069 C071 C073 C074 C077 C079 C080 C081 C082 C083 C087 C088 C091 C092 C094 C095'.split())
known={c['id'] for c in model['claims']}
for row in treasury['phase3_dossier']:
    if row['id'] not in reviewed-known or not row['house'] or not row['figure_mask_hex']:
        continue
    ref=row['evidence'][0]
    model['claims'].append(dict(id=row['id'],figure=int(row['figure_mask_hex'],16),house=row['house'],domain=row['subject'],
      effect=row['effect'],text=[row['el'],row['en']],source=ref['source'],locator=ref['locus'],
      url=treasury['phase3_sources'][ref['source']]['url']))
save('model.json',model)
outcomes={}
for line in (root/'tools/edited-outcomes.psv').read_text().splitlines():
    if line and not line.startswith('#'):
        key,mask,el,en=line.split('|')
        outcomes.setdefault(key,{})[int(mask,16)]=[el,en]
save('reading-editorial.json',{'topics':topics,'outcomes':outcomes})
