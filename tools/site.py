"""Build all server-readable pages, share cards metadata, and optional sitemap."""
import html
import json
from pathlib import Path
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public_html'
SETTINGS=json.loads((ROOT/'tools/settings.json').read_text())
BASE=SETTINGS['base_url']
parts=urlsplit(BASE)
if parts.scheme!='https' or not parts.hostname or parts.username or parts.query or parts.fragment or not BASE.endswith('/'):
    raise ValueError('base_url must be an absolute HTTPS directory ending in a slash')
INDEXABLE=SETTINGS['indexable']
if INDEXABLE and any(piece.startswith(('alpha','beta')) for piece in parts.path.lower().split('/')):
    raise ValueError('Use the approved final URL before enabling indexing')
MODEL=json.loads((OUT/'data/model.json').read_text())
DONATIONS=json.loads((ROOT/'tools/seismo-donation-config.js').read_text().split('=',1)[1].strip().rstrip(';'))
ESC=html.escape
NAMES=('Σεισμική Γεωμαντεία','Seismic Geomancy')
SLOGAN=('Η Γη σχηματίζει τον χρησμό.','The Earth shapes the oracle.')
MENU={'':'','guide/':('Οδηγίες χρήσης','How to use'),'sources/':('Πηγές και μέθοδος','Sources and method'),
      'verify/':('Επαλήθευση','Verify')}
DESCRIPTION={'':('Πραγματικοί σεισμοί σχηματίζουν έναν επαληθεύσιμο γεωμαντικό χάρτη. Διάβασε τον χρησμό στα ελληνικά ή στα αγγλικά.',
                 'Real earthquakes shape a verifiable geomantic chart. Explore a complete reading in Greek or English.'),
             'guide/':('Οδηγός της Σεισμικής Γεωμαντείας με παραδείγματα, τους δώδεκα οίκους και τις δεκαέξι μορφές.',
                       'A guide to Seismic Geomancy with worked examples, the twelve houses and all sixteen figures.'),
             'sources/':('Η ιστορική μέθοδος, τα σεισμικά δεδομένα και οι μαρτυρίες του Θησαυρού της Γεωμαντείας.',
                         'The historical method, seismic data and sources in the Treasury of Geomancy.'),
             'verify/':('Επανυπολόγισε έναν γεωμαντικό χάρτη από το αποθηκευμένο αποδεικτικό του.',
                        'Recompute a geomantic chart from its saved proof.')}
def paths(lang,page):
    return ('en/' if lang==1 else '')+page
def txt(el,en,lang):
    return (el,en)[lang]
def meta(tag,value,prop=False):
    return f'<meta {"property" if prop else "name"}="{tag}" content="{ESC(str(value),quote=True)}">'
def dots(figure):
    label=' · '.join(str(d) for d in figure['dots'])
    return '<span class="sigil" role="img" aria-label="'+label+'">' + ''.join('<i aria-hidden="true">'+'<b></b>'*d+'</i>' for d in figure['dots'])+'</span>'
def svg_cc():
    return '<img class="license-icon" src="{prefix}assets/cc-by-sa.svg" alt="CC BY-SA 4.0" width="66" height="23">'

def footer(lang,prefix):
    t=lambda e,n:txt(e,n,lang)
    lang_code=('el','en')[lang]
    cards=[]
    for key,title,icon in [('bitcoin','Bitcoin','bitcoin.svg'),('revolut','Revolut','revolut.png'),('paypal','PayPal','paypal.png'),('facebook','Facebook','facebook.svg')]:
        info=DONATIONS[key]
        if not info['enabled']: continue
        content=(f'<button type="button" class="plain-action" data-copy-address="{ESC(info["address"])}">{t("Αντιγραφή διεύθυνσης","Copy address")}</button><small><code>{ESC(info["address"])}</code></small>'
                 if key=='bitcoin' else
                 f'<a rel="noopener noreferrer" target="_blank" href="{ESC(info["url"])}">{t("Άνοιγμα","Open")} {title}</a>')
        note=t('Μηνιαία συνδρομή','Monthly subscription') if key=='facebook' else t('Εφάπαξ υποστήριξη','One-time support')
        cards.append(f'<div class="donation"><img class="brandicon" alt="" src="{prefix}assets/support/logos/{icon}"><strong>{title}</strong><small>{note}</small>'
                     f'<img class="qr" loading="lazy" alt="{t("Κωδικός QR","QR code")} {title}" src="{prefix}{ESC(info["qr"])}" width="85" height="85">{content}</div>')
    release=SETTINGS.get('github_url','')
    git=f'<a class="github-link" href="{ESC(release)}" target="_blank" rel="noopener noreferrer"><img src="{prefix}assets/github.svg" alt="" width="18" height="18">GitHub</a>' if release else ''
    support=f'''<section><h2>{t("Στηρίξτε τη δημιουργικότητα","Support creativity")}</h2>
    <p>{t("Η προαιρετική στήριξη βοηθά να συνεχιστούν οι δωρεάν δημιουργίες. Η πρόσβαση και οι χρησμοί είναι δωρεάν για όλους.","Optional support helps these free projects continue. Access and readings are free for everyone.")}</p>
    <details><summary>{t("Δωρεές και προαιρετική υποστήριξη","Donations and optional support")}</summary><div class="donations">{"".join(cards)}</div>
    <p class="status" id="donation-status" role="status"></p></details></section>'''
    user=t('Λυκούργος Κεκεμπάνος','Lykourgos Kekempanos')
    return f'''<footer class="footer"><div class="shell"><div class="footer-grid">
    {support}
    <section><h2>{t("Δεδομένα και προέλευση","Data and provenance")}</h2><p>{t("Τα σεισμικά δεδομένα προέρχονται από","Earthquake data are supplied by")} <a href="https://earthquake.usgs.gov/">USGS</a> {t("και από το","and the")} <a href="https://geofon.gfz.de/citation/">GEOFON / GFZ</a>.</p>
    <p><a href="{prefix}{paths(lang,'sources/')}">{t("Ιστορικές πηγές, άδειες και απόρρητο","Historical sources, licenses and privacy")}</a></p>
    <p><a href="https://dos.gr/seismiki/{'en/' if lang else ''}">{t("Σχετικό έργο · Σεισμική Χαρτομαντεία","Related project · Seismic Cartomancy")}</a></p></section>
    <section><h2>DOS.gr</h2><p>{t("Ιδέα & δημιουργία","Idea & creation")} · {user} | <a href="https://lyk.gr/" target="_blank" rel="noopener noreferrer">Lyk.Gr</a></p>
    <p>{t("Με τη συνδρομή της τεχνητής νοημοσύνης GPT.","With the assistance of GPT artificial intelligence.")}</p>
    <p><a href="https://dos.gr/">{t("Τεχνολογικές λύσεις από το 1996","Technology solutions since 1996")}</a></p></section>
    </div><div class="footer-foot"><a href="https://en.wikipedia.org/wiki/Copyleft">ↄ Copyleft</a>
    <a href="https://www.gnu.org/licenses/agpl-3.0.html">{t("Κώδικας AGPL v3","Code AGPL v3")}</a>
    <a href="https://creativecommons.org/licenses/by-sa/4.0/{'deed.el' if lang_code=='el' else ''}">{svg_cc().format(prefix=prefix)} {t("Πρωτότυπο περιεχόμενο","Original content")}</a>
    <a href="{prefix}corresponding-source.zip">{t("Αντίγραφο πηγαίου κώδικα","Corresponding source")}</a>{git}</div>
    <p class="small">{t("Η γεωμαντεία είναι συμβολική πρακτική. Δεν προβλέπει σεισμούς ή μελλοντικά γεγονότα και δεν υποκαθιστά επαγγελματική συμβουλή.","Geomancy is a symbolic practice. It cannot predict earthquakes or future events, and it does not replace professional advice.")}</p>
    </div></footer>'''

def reading(lang,prefix):
    t=lambda e,n:txt(e,n,lang)
    families=''.join(f'<option value="{x["house"]}">{ESC(x[("el","en")[lang]])}</option>' for x in MODEL['themes'])
    return f'''<main id="main"><section class="hero"><img class="hero-photo" src="{prefix}assets/basalt.webp" alt="" fetchpriority="high">
    <img class="hero-glyph" src="{prefix}assets/mark.svg" alt=""><div class="shell hero-inner">
    <h1>{NAMES[lang]}</h1><p class="slogan">{SLOGAN[lang]}</p>
    <p class="intro">{t("Κάθε χρησμός αρχίζει με πραγματικούς σεισμούς. Από τις καταγραφές τους σχηματίζεται ένας χάρτης για συμβολική ανάγνωση.","Every reading begins with real earthquakes. Their records give shape to a chart for symbolic reflection.")}</p>
    <a class="primary" href="#reading">{t("Ζήτησε χρησμό","Get a reading")}</a></div></section>
    <div class="shell workspace" id="reading">
    <section class="panel"><h2>{t("Το ερώτημά σου","Your question")}</h2>
    <p class="muted">{t("Διάλεξε ένα θέμα ή άφησε τον χάρτη να μιλήσει γενικά.","Choose a subject or let the chart speak more broadly.")}</p>
    <form id="reading-form" autocomplete="off">
    <label for="family">{t("Θεματική κατηγορία","Category")}</label>
    <select id="family"><option value="0">{t("Γενικός χρησμός","General reading")}</option>{families}</select>
    <label for="topic">{t("Ειδικότερο θέμα","Topic")}</label>
    <select id="topic" disabled><option value="general">{t("Χωρίς ειδικό θέμα","No specific topic")}</option></select>
    <label for="note">{t("Προσωπική σημείωση · προαιρετική","Personal note · optional")}</label>
    <textarea id="note" rows="2" maxlength="300" aria-describedby="note-help" placeholder="{t("Τι θα ήθελες να εξετάσεις;","What would you like to reflect on?")}"></textarea>
    <small id="note-help">{t("Η σημείωση μένει εδώ. Δεν επηρεάζει την κλήρωση ή την ερμηνεία.","The note stays on this page. It has no effect on the draw or reading.")}</small>
    <button type="submit" class="primary" id="cast">{t("Σχημάτισε τον χάρτη","Cast the chart")}</button></form>
    <p class="status" id="loading" role="status"></p></section>
    <section class="panel chart-panel" aria-labelledby="map-title"><div class="panel-heading"><h2 id="map-title">{t("Ο γεωμαντικός χάρτης","The geomantic chart")}</h2>
    <span class="small">{t("Τέσσερις Μητέρες · δύο Μάρτυρες · ένας Κριτής","Four Mothers · two Witnesses · one Judge")}</span></div>
    <div id="chart" class="chart-groups" aria-busy="false"></div><noscript>{t("Για τον υπολογισμό του χάρτη χρειάζεται JavaScript.","JavaScript is needed to compute the chart.")}</noscript></section></div>
    <section class="shell panel result" id="result" hidden aria-labelledby="verdict">
    <p class="small" id="result-topic"></p><h2 id="verdict" tabindex="-1"></h2><div id="reading-body" class="reading-body"></div>
    <section id="oracle-verdict" class="oracle-verdict" hidden><h3>{t("Η κρίση του χρησμού","The Oracle’s Verdict")}</h3><p id="verdict-text"></p></section>
    <section id="reading-sources" class="reading-sources" hidden><h3>{t("Ιστορικές μαρτυρίες","Historical attestations")}</h3><ul id="quotes"></ul></section>
    <p class="reflect" id="reflection"></p><p class="small" id="record-id"></p>
    <div class="action-row"><button class="secondary" id="copy" type="button">{t("Αντιγραφή","Copy")}</button>
    <button class="secondary" id="print" type="button">{t("Εκτύπωση","Print")}</button>
    <button class="secondary" id="save" type="button">{t("Αποθήκευση","Save")}</button>
    <button class="secondary" id="share" type="button">{t("Κοινοποίηση","Share")}</button>
    <a class="plain-action" id="verify-link" href="{prefix}{paths(lang,'verify/')}">{t("Επαλήθευση","Verify")}</a></div>
    <p id="action-status" class="status" role="status"></p>
    <details id="analysis"><summary>{t("Αναλυτική ανάγνωση, οίκοι και πηγές","Detailed reading, houses and sources")}</summary><div id="analysis-body"></div></details>
    <details id="seisms"><summary>{t("Τα σεισμικά γεγονότα του χρησμού","Earthquakes used in this reading")}</summary><div id="seism-body"></div></details>
    </section>
    <section class="shell panel" id="local-history"><h2>{t("Ιστορικό στη συσκευή σου","History on this device")}</h2>
    <p class="small">{t("Η αποθήκευση είναι προαιρετική. Κρατά μόνο αποδεικτικά σε αυτόν τον browser.","Saving is optional. Proofs stay in this browser only.")}</p>
    <div class="action-row"><button class="secondary" id="history-save" type="button" disabled>{t("Κράτησε τον χρησμό εδώ","Keep this reading here")}</button>
    <button class="secondary" id="history-clear" type="button" hidden>{t("Καθάρισε το ιστορικό","Clear history")}</button></div><ul id="history-items"></ul><p id="history-status" role="status"></p></section>
    <aside class="shell note-strip"><p>{t("Η ανάγνωση είναι συμβολική. Η επιλογή των μορφών επαληθεύεται από τις καταγραφές και την παράμετρο κάθε κλήρωσης.","The reading is symbolic. The figures can be recomputed from the earthquake records and a value generated for each cast.")}</p>
    <a href="{prefix}{paths(lang,'guide/')}">{MENU['guide/'][lang]}</a></aside></main>'''

def guide(lang,prefix):
    t=lambda e,n:txt(e,n,lang)
    content=json.loads((ROOT/'tools/guide.json').read_text())[('el','en')[lang]]
    cards=''.join(f'''<article class="symbol-card">{dots(f)}<h3>{ESC(f["name"])} · {ESC(f["historical_label"][('el','en')[lang]])}</h3>
    <p>{ESC(f["interpretation"][('el','en')[lang]])}</p><a class="small" href="https://swh.princeton.edu/~ezb/geomancy/agrippa.html">Turner · 1655</a></article>''' for f in MODEL['figures'])
    houses=''.join(f'''<li><strong>{ESC(h["editorial_title"][('el','en')[lang]])}.</strong> {ESC(h["historical_scope"][('el','en')[lang]])}</li>''' for h in MODEL['houses'])
    sections=''.join(f'<h2 id="{ESC(s[0])}">{ESC(s[1])}</h2>{s[2]}' for s in content['sections'])
    examples=json.loads((ROOT/'docs/examples.json').read_text())
    sample=[]
    for entry in (examples[2], examples[9], examples[25]):
        body=entry[('el','en')[lang]]
        text=''.join(f'<p>{ESC(paragraph)}</p>' for paragraph in body['paragraphs']+[body['verdict'],body['question']])
        sample.append(f'<details><summary>{ESC(entry["title"][lang])} · {ESC(body["title"])}</summary>{text}</details>')
    glossary=json.loads((ROOT/'tools/glossary.json').read_text())
    terms=''.join(f"<dt><strong>{ESC(g[lang])}</strong> · {ESC(g[1-lang])}</dt><dd>{ESC(g[2+lang])}</dd>" for g in glossary)
    toc=''.join(f'<a href="#{ESC(s[0])}">{ESC(s[1])}</a>' for s in content['sections'])
    faq=''.join(f'<details><summary>{ESC(q)}</summary><p>{ESC(a)}</p></details>' for q,a in content['faq'])
    return f'''<main id="main" class="shell document"><h1>{MENU['guide/'][lang]}</h1><p>{ESC(content["intro"])}</p>
    <a class="secondary" href="{prefix}{paths(lang,'')}">{t("Επιστροφή στην εφαρμογή","Back to the reading")}</a>
    <nav class="toc" aria-label="{t("Περιεχόμενα","Contents")}">{toc}<a href="#houses">{t("Οίκοι","Houses")}</a>
    <a href="#figures">{t("Μορφές","Figures")}</a><a href="#glossary">{t("Γλωσσάρι","Glossary")}</a><a href="#faq">{t("Ερωτήσεις","FAQ")}</a></nav>
    {sections}<p><a class="secondary" id="example" href="{prefix}{paths(lang,'verify/')}#example">{t("Άνοιξε το αποδεικτικό του παραδείγματος","Open the worked example proof")}</a></p>
    <h2 id="examples">{t("Παραδείγματα ανάγνωσης","Sample readings")}</h2>{"".join(sample)}
    <h2 id="houses">{t("Οι δώδεκα οίκοι","The twelve houses")}</h2><ol>{houses}</ol>
    <h2 id="figures">{t("Οι δεκαέξι μορφές","The sixteen figures")}</h2>
    <p>{t("Η μορφή αποκτά ειδική σημασία από τον οίκο της, το ερώτημα και τη σχέση της με το υπόλοιπο σχήμα.","A figure takes on a particular meaning in its house, in the context of the question and in relation to the rest of the chart.")}</p>
    <div class="cards">{cards}</div><h2 id="glossary">{t("Δίγλωσσο γλωσσάρι","Bilingual glossary")}</h2><dl>{terms}</dl><h2 id="faq">{t("Συχνές ερωτήσεις","Frequently asked questions")}</h2>{faq}</main>'''

def sources(lang,prefix):
    t=lambda e,n:txt(e,n,lang)
    return f'''<main id="main" class="shell document"><h1>{MENU['sources/'][lang]}</h1>
    <h2>{t("Από το γεγονός στον χάρτη","From event to chart")}</h2>
    <p>{t("Ο κατάλογος USGS είναι η κύρια πηγή. Αν δεν δώσει επαρκή σύνολο, ελέγχεται χωριστά το GEOFON. Κρατάμε τρία έως οκτώ διαφορετικά συμβάντα των τελευταίων επτά ημερών, με προτεραιότητα στη γεωγραφική διασπορά σε κελιά 30°. Αναγνωριστικά και αναθεωρήσεις χρησιμοποιούνται για την αποφυγή διπλών εγγραφών.","USGS is the primary catalogue. If it supplies too few usable events, GEOFON is checked independently. We retain three to eight distinct events from the preceding seven days, giving priority to geographic coverage across 30° cells. Event identifiers and revisions help keep duplicate records out.")}</p>
    <p>{t("Το SHA-256 συνδυάζει ένα κανονικοποιημένο στιγμιότυπο με 16 τυχαία bytes του προγράμματος περιήγησης. Τα πρώτα 16 bits κατανέμονται στις τέσσερις Μητέρες. Το επόμενο σχήμα ακολουθεί την πρόσθεση κατά ισοτιμία του Turner. Η απόδειξη αναπαράγει τη διαδικασία από τις εγγραφές που περιέχει. Η γνησιότητα των δεδομένων του αρχείου ελέγχεται χωριστά στους καταλόγους.","SHA-256 combines a canonical snapshot with 16 random bytes from the browser. Its first sixteen bits form the four Mothers. The rest of the chart follows Turner's parity rule. A proof reconstructs the process from the records within it. The catalogue remains the place to confirm the provenance of those records.")}</p>
    <h2>{t("Ιστορικοί μάρτυρες","Historical witnesses")}</h2>
    <ul><li><a href="https://swh.princeton.edu/~ezb/geomancy/agrippa.html">Robert Turner · Of Geomancy · 1655</a></li>
    <li><a href="https://archive.org/details/b30337860">Christopher Cattan / Francis Sparry · The Geomancie · 1591</a></li>
    <li><a href="https://www.loc.gov/item/2016496826/">Rasāʼil thalāthah fī ʻilm al-raml · Library of Congress</a></li>
    <li><a href="https://www.loc.gov/item/2004439314/">Miṣdāq al-raml</a> · <a href="https://www.loc.gov/item/2004439313/">Anvār al-raml</a></li></ul>
    <p>{t("Οι πηγές τεκμηριώνουν παλαιότερους κανόνες και διαφωνίες μεταξύ παραδόσεων. Οι χρησμοί είναι σύγχρονες συμβολικές συνθέσεις. Ο αραβικός και περσικός συγκριτικός φάκελος παραμένει διαθέσιμος στον Θησαυρό.","These sources record historical rules and disagreements between traditions. The readings are modern symbolic compositions. The comparative Arabic and Persian material remains available in the Treasury.")}</p>
    <h2 id="treasury">{t("Θησαυρός της Γεωμαντείας","Treasury of Geomancy")}</h2>
    <p>{t("Οι 401 ιστορικές καταχωρίσεις περιλαμβάνουν διαφορετικά είδη μαρτυρίας και βαθμούς βεβαιότητας. Η αναλυτική ανάγνωση εμφανίζει τις διαθέσιμες μαρτυρίες που ταιριάζουν στον συγκεκριμένο χάρτη.","The 401 historical entries cover different kinds of evidence and degrees of certainty. A detailed reading shows relevant attestations for its particular chart.")}</p>
    <a href="{prefix}data/treasury.json">{t("Λήψη του Θησαυρού σε JSON","Download the Treasury as JSON")}</a>
    <label for="treasury-query">{t("Αναζήτηση στον Θησαυρό","Search the Treasury")}</label><input type="search" id="treasury-query" maxlength="70" placeholder="{t("π.χ. Acquisitio ή αέρας","e.g. Acquisitio or correspondence")}"><p id="treasury-status" class="small" role="status"></p><ul id="treasury-results" class="search-list"></ul>
    <h2>{t("Απόρρητο και δικαιώματα","Privacy and rights")}</h2>
    <p>{t("Η προσωπική σημείωση μένει στη σελίδα. Η κλήρωση γίνεται τοπικά. Το αίτημα για σεισμικά δεδομένα δεν περιέχει θέμα ή σημείωση. Η εφαρμογή δεν απαιτεί λογαριασμό και δεν προσθέτει αναγνωριστικά παρακολούθησης. Ο πάροχος φιλοξενίας μπορεί να τηρεί συνήθη αρχεία πρόσβασης.","A personal note stays on the page. The cast runs in the browser. The request for seismic data carries neither a topic nor a note. No account is required and the application adds no tracking identifiers. The host may keep ordinary access logs.")}</p>
    <p>{t("Ο κώδικας διατίθεται με GNU AGPL v3. Τα πρωτότυπα κείμενα και γραφικά διατίθενται με CC BY-SA 4.0. Δεδομένα, εμπορικά σήματα και υλικό τρίτων διατηρούν τη δική τους προέλευση και τους αντίστοιχους όρους.","Code is provided under GNU AGPL v3. Original text and graphics are available under CC BY-SA 4.0. Third-party data, brand marks and material retain their separate provenance and terms.")}</p>
    <p><a href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</a> · <a href="https://geofon.gfz.de/citation/">GEOFON Extended Virtual Network</a> · <a href="https://doi.org/10.1785/0220200415">Quinteros et al.</a></p>
    </main>'''

def verify(lang,prefix):
    t=lambda e,n:txt(e,n,lang)
    return f'''<main class="shell document" id="main"><h1>{MENU['verify/'][lang]}</h1>
    <p>{t("Επίλεξε ένα αποθηκευμένο αρχείο ή άνοιξε έναν σύνδεσμο χρησμού. Ο έλεγχος γίνεται στη συσκευή σου.","Choose a saved proof or open a reading link. The check runs on your device.")}</p>
    <form id="verify-form"><label for="proof-file">{t("Αποδεικτικό JSON","JSON proof")}</label>
    <input type="file" id="proof-file" accept=".json,application/json"><button class="primary" type="submit">{t("Έλεγξε το αποδεικτικό","Check the proof")}</button></form>
    <p id="verify-status" class="status" role="status"></p><div id="verify-result"></div>
    <a class="secondary" href="{prefix}{paths(lang,'')}">{t("Επιστροφή στην εφαρμογή","Back to the reading")}</a></main>'''

def make(lang,page):
    t=lambda e,n:txt(e,n,lang)
    code=('el','en')[lang]
    locale=('el_GR','en_GB')[lang]
    alt=('en_GB','el_GR')[lang]
    path=paths(lang,page)
    prefix='../'*path.count('/') or './'
    canonical=BASE+path
    other=prefix+paths(1-lang,page) or './'
    link1=BASE+paths(0,page)
    link2=BASE+paths(1,page)
    title=(MENU[page][lang]+' · ' if page else '')+NAMES[lang]
    ds=DESCRIPTION[page][lang]
    card=BASE+f'assets/social-{code}.jpg'
    og={'title':title,'description':ds,'image':card,'image:secure_url':card,'image:type':'image/jpeg','image:width':1200,'image:height':630,
        'image:alt':NAMES[lang]+' · '+SLOGAN[lang],'url':canonical,'type':'website','site_name':NAMES[lang],'locale':locale,'locale:alternate':alt}
    twitter={'card':'summary_large_image','title':title,'description':ds,'image':card,'image:alt':og['image:alt']}
    schema={"@context":"https://schema.org","@type":("WebApplication" if not page else "WebPage"),"name":title,
            "description":ds,"url":canonical,"inLanguage":code,"image":card,"isAccessibleForFree":True,
            "creator":{"@type":"Person","name":t('Λυκούργος Κεκεμπάνος','Lykourgos Kekempanos'),"url":"https://lyk.gr/"}}
    schema["license"]="https://creativecommons.org/licenses/by-sa/4.0/"
    if not page: schema.update(softwareVersion="1.0.0",applicationCategory="EntertainmentApplication",operatingSystem="Web",offers={"@type":"Offer","price":0,"priceCurrency":"EUR"})
    selector={'':reading,'guide/':guide,'sources/':sources,'verify/':verify}
    metadata='\n'.join([meta('viewport','width=device-width, initial-scale=1'),meta('description',ds),
        meta('keywords',t('γεωμαντεία, σεισμοί, χρησμός, γεωμαντικός χάρτης','geomancy, earthquakes, oracle, geomantic chart')),
        meta('author',schema['creator']['name']+' | Lyk.Gr'),meta('robots','index, follow, max-image-preview:large' if INDEXABLE else 'noindex, follow, max-image-preview:large'),
        meta('theme-color','#0d1717'),*map(lambda x:meta('og:'+x[0],x[1],True),og.items()),*map(lambda x:meta('twitter:'+x[0],x[1]),twitter.items())])
    html_page=f'''<!doctype html>
<html lang="{code}">
<head>
<meta charset="utf-8">
<title>{ESC(title)}</title>
{metadata}
<link rel="canonical" href="{ESC(canonical)}">
<link rel="alternate" hreflang="el" href="{ESC(link1)}">
<link rel="alternate" hreflang="en" href="{ESC(link2)}">
<link rel="alternate" hreflang="x-default" href="{ESC(link1)}">
<link rel="icon" href="{prefix}assets/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="{prefix}assets/apple-touch-icon.png">
<link rel="stylesheet" href="{prefix}assets/site.css">
<script type="application/ld+json">{json.dumps(schema,ensure_ascii=False).replace('<',chr(92)+'u003c')}</script>
<script type="module" src="{prefix}assets/ui.mjs"></script>
</head>
<body data-root="{prefix}" data-page="{page.split('/')[0] or 'home'}">
<a class="skip" href="#main">{t("Μετάβαση στο περιεχόμενο","Skip to content")}</a>
<header class="top"><div class="shell"><a class="brand" href="{prefix}{paths(lang,'')}"><img src="{prefix}assets/mark.svg" alt="" width="39" height="39">{NAMES[lang]}</a>
<nav aria-label="{t("Κύρια πλοήγηση","Main navigation")}"><a href="{prefix}{paths(lang,'guide/')}">{MENU['guide/'][lang]}</a>
<a href="{prefix}{paths(lang,'sources/')}">{t("Πηγές","Sources")}</a>
<a id="lang" class="lang" href="{other}" lang="{('en','el')[lang]}">{t("English","Ελληνικά")}</a></nav></div></header>
{selector[page](lang,prefix)}
{footer(lang,prefix)}
</body></html>'''
    (OUT/path).mkdir(exist_ok=True,parents=True)
    (OUT/path/'index.html').write_text(html_page+'\n')
for lang in (0,1):
    for page in MENU: make(lang,page)

site=OUT/'sitemap.xml'
if INDEXABLE:
    locs=''.join(f'<url><loc>{ESC(BASE+paths(i,p))}</loc></url>' for i in (0,1) for p in MENU )
    site.write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+locs+'</urlset>\n')
elif site.exists(): site.unlink()
