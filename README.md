# Σεισμική Γεωμαντεία · Seismic Geomancy

**Η Γη σχηματίζει τον χρησμό.** · **The Earth shapes the oracle.**

[Ελληνική εφαρμογή](https://geomancy.dos.gr/) · [English application](https://geomancy.dos.gr/en/) · [Σεισμική Χαρτομαντεία / Seismic Cartomancy](https://github.com/dosgr/Seismic-Cartomancy)

Η εφαρμογή συνδυάζει πραγματικές σεισμικές καταγραφές, τον γεωμαντικό σχηματισμό κατά Turner και σύγχρονη δίγλωσση σύνθεση. Διάλεξε θέμα ή γενικό χρησμό, δες τις μορφές, τη συμβολική κρίση και τις ιστορικές μαρτυρίες. Το αποδεικτικό αναπαράγει το στιγμιότυπο, τον χάρτη και την εκδοχή της ερμηνείας.

Real earthquake records contribute to a reproducible shield chart in the Turner tradition. Choose a topic or a general reading, explore the figures, and read the symbolic verdict and its historical context. The scientific data, computation, tradition and modern composition are distinct parts of the application.

| Περιεχόμενο / Content | Αρχείο / File |
|---|---|
| Εγκατάσταση, αναβάθμιση, επαναφορά / Install, upgrade, roll back | [INSTALL.md](docs/INSTALL.md) |
| Κανόνες και διαφάνεια / Rules and transparency | [ALGORITHM.md](docs/ALGORITHM.md) |
| Πηγές και δικαιώματα / Sources and rights | [RIGHTS.md](docs/RIGHTS.md) |
| Δοκιμές / Tests | [TEST-RESULTS.md](docs/TEST-RESULTS.md) |
| Παραδείγματα και σύγκριση / Examples and comparison | [100 readings](docs/100-READINGS.md) · [Same charts compared](docs/COMPARATIVE-READINGS.md) |
| Θησαυρός / Treasury | [Historical dossier and release usage](public_html/data/treasury.json) |

## Στιγμιότυπα / Screenshots

![Ελληνική αρχική οθόνη](docs/screenshots/home-el.jpg)

![English reading](docs/screenshots/reading-en.jpg)

## Εκτέλεση / Build

Για την εγκατάσταση αρκεί η αποσυμπίεση του πακέτου cPanel. Τα εργαλεία Python και Node χρησιμοποιούνται μόνο στην ανάπτυξη και τις δοκιμές. PHP 8.3 με cURL και Apache με ενεργά τα αντίστοιχα `.htaccess` υποστηρίζουν το API και την προστασία του runtime.

The release ZIP runs without a build step, database, account, cron, npm or Composer. For development, run `python3 tools/editorial.py`, `node tools/audit.mjs`, `python3 tools/site.py`, then `python3 tools/package.py`.

The application is free. Optional support is available in the footer. Idea & creation by [Lykourgos Kekempanos | Lyk.Gr](https://lyk.gr/), with the assistance of GPT artificial intelligence. ↄ Copyleft. Code under [GNU AGPL v3](LICENSE). Original editorial and visual material under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), subject to the separate third-party notices in [RIGHTS.md](docs/RIGHTS.md). The deployed application links to its matching `corresponding-source.zip`.


## Citation / Βιβλιογραφική αναφορά

[![Zenodo DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24962100.svg)](https://doi.org/10.5281/zenodo.24962100)

Use the DOI for the archived release you used. Για την παραπομπή σου χρησιμοποίησε το DOI της έκδοσης που χρησιμοποίησες. [Concept DOI](https://doi.org/10.5281/zenodo.24962100) · [CITATION.cff](CITATION.cff).

### Archival & Preservation / Αρχειοθέτηση

Versions ending in `-archive.1` are documented archival source variants with original neutral support icons. Each ZIP contains the original release, commit, and per-file checksums in `ARCHIVAL-VARIANT.md`.

Οι εκδόσεις με κατάληξη `-archive.1` είναι τεκμηριωμένα αρχειακά αντίγραφα με ουδέτερα γραφικά υποστήριξης. Το αρχικό release, το commit και τα αποτυπώματα ανά αρχείο περιγράφονται στο `ARCHIVAL-VARIANT.md`.

- [v1.0.0](https://github.com/dosgr/Seismic-Geomancy/releases/tag/v1.0.0) · [v1.0.0-archive.1 — 10.5281/zenodo.24962101](https://doi.org/10.5281/zenodo.24962101)

Kekempanos, L. (2026). *Seismic Geomancy – Σεισμική Γεωμαντεία* (v1.0.0-archive.1) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.24962101

```bibtex
@software{kekempanos2026seismicgeomancy,
  author = {Kekempanos, Lykourgos},
  title = {Seismic Geomancy – Σεισμική Γεωμαντεία},
  year = {2026},
  version = {v1.0.0-archive.1},
  doi = {10.5281/zenodo.24962101},
  publisher = {Zenodo}
}
```
