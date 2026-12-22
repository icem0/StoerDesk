# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- **„Darstellung“ bewertet die Lesbarkeit der Farben (WP-M78-01).** Die neue Kachel „Lesbarkeit“ zeigt für das dunkle und das helle Design, wie gut sich Text auf Hintergrund und Kacheln, Nebentext, Links und aktives Menü, die Schrift auf Knöpfen und der interne Kommentar lesen lassen: mit Farbmuster, Kontrast und Wertung von „Sehr gut“ bis „Schlecht“. Die Gesamtwertung ist die schwächste Stelle. Sie ändert sich sofort beim Auswählen einer Farbe und verhindert das Speichern nicht.

### Fixed
- **Der interne Kommentar ist im hellen Design lesbar.** Auf dem dunklen Rot stand dort dunkle Schrift; Eingabefeld, Bestätigung und Verlauf wählen die Schriftfarbe jetzt passend zur eingestellten Farbe.

### Changed
- **Alle Seiten haben denselben Aufbau (WP-M79-01).** „Ansprechpartner“ und viele weitere Seiten wichen vom übrigen Design ab. Jetzt steht überall oben der Zurück-Link, darunter der Titel, dann die Aktion der Seite und je Abschnitt eine Kachel; Formulare, Filter und Tabellen stehen nicht mehr lose auf der Seite. Felder haben einen sichtbaren Rahmen, Hauptbuttons eine Größe und die Akzentfarbe, „Löschen“ ist überall umrandet. Im hellen Design sind Statusnamen, graue Buttons und Hinweise wieder lesbar. Auf dem Handy laufen die Aufkleber-Vorschau und „Darstellung“ nicht mehr aus dem Bild. Die Berechtigungen eines API-Schlüssels und die Priorität im Kundenportal zeigen ihren Namen statt eines internen Schlüssels.
- **Der erfasste Text steht im Eintrag der Stufe (WP-M77-02).** Der Wert einer Aktion „Text erfassen“ (z. B. „Auftragsnummer: 0815“) erscheint im Verlauf jetzt direkt im Eintrag der gedrückten Stufe („Auftrag angelegt“ oder die Stufe selbst) statt als eigener Eintrag „Kommentiert“. Ältere Einträge ohne Verweis auf die Stufe bleiben eigene Zeilen; interne Werte folgen weiter dem Schalter „Intern“.
- **Mehrere zutreffende Zuweisungen sind eine Auswahl, nie eine Doppelzuweisung.** Treffen beim Drücken einer Workflow-Stufe mehrere „Ticket zuweisen“-Aktionen zu (z. B. zwei Schichten überschneiden sich), zeigt die Ticketansicht jede als eigene Auswahl; nur die gewählte wird ausgeführt. Ohne Wahl geht der Druck nicht raus. Läuft die Stufe ohne Drücken (Eingang des Tickets, Minutenlauf), gewinnt die erste zutreffende Zuweisung; bisher liefen alle nacheinander und die letzte überschrieb das Angebot.
- **„Zuweisen“ zeigt, an wen das Ticket geht, und das Ziel ist wählbar.** Drückt man eine Workflow-Stufe mit der Aktion „Ticket zuweisen“, steht vor „Bestätigen“ jetzt das Ziel: „Anbieten an: Bereitschaftspool „Nord“ · in Schicht: Name“ bzw. „Zuweisen an: Techniker …“. Welches Ziel gilt, entscheiden die Bedingungen der Aktionen (z. B. Schicht im Pool Verwaltung besetzt / nicht besetzt). Neu im Workflow-Editor ist der Haken **„Ziel beim Auslösen wählbar“**: dann ist das Ziel nur vorausgewählt und kann beim Drücken auf einen anderen Bereitschaftspool, eine Benutzergruppe oder einen Techniker geändert werden (Recht „Tickets zuweisen“ nötig).
- **Die Punkte der Zeitlinie sind die Statuswechsel (WP-M77-01).** Jeder Punkt auf der Zeitachse steht dort, wo die Meldung in einen anderen Status wechselt, und ist in der Farbe des neuen Status aus „Status“ (/admin/statuses) gefüllt; der Tooltip nennt den Statusnamen und die Uhrzeit. Ereignisse, die den Status nicht ändern, setzen keinen Punkt mehr; Statuswechsel durch die Workflow-Aktion „Statuswechsel“ erscheinen jetzt ebenfalls.
- **Ein Eck und ein Abstand für alle Kacheln (WP-M75-01).** In der Ticketansicht stehen „Eskalation & Aktionen“ und „Kommentar erfassen“ jetzt in zwei eigenen Kacheln; der Schalter „Interner Kommentar“ sitzt im Kopf der Kommentar-Kachel, die Hinweise unter dem Feld stehen in der „Hilfe“. Alle Kacheln, Dialoge und Menüs haben dieselbe Eckenrundung und denselben, etwas größeren Abstand; Zeitlinie, Objekt und Herkunft der Meldung sind Kacheln mit Feldern statt Tabellen, die auf dem Handy nicht mehr aus dem Bild laufen. Unter „Darstellung“ stellt der Regler „Eckenrundung der Kacheln“ die Rundung ein (0–24 px, Standard 12 px). Auf dem Handy stehen die Workflow-Stufen zweispaltig, Status und Kopf-Aktionen in einer Zeile, und die Zeitlinie zeigt nur so viele Zahlen, wie hineinpassen. Der gesperrte Knopf „Kommentar speichern“ ist im hellen Modus wieder lesbar.
- **„Standort teilen“ teilt immer den Standort dessen, der drückt (WP-M71-08 … 08d).** Die Workflow-Aktion „Standort teilen“ hat keine Zielauswahl mehr: Wer die Stufe drückt, teilt seinen eigenen Standort — niemand sonst wird gefragt, es geht keine Nachricht und keine Aufgabe in den Posteingang, und der Minutenlauf der Eskalation öffnet nichts. Neu ist die Auswahl „Art der Freigabe“: **„Standort teilen (einmalig, ohne Verlauf)“** speichert einen festen Punkt mit Uhrzeit, der in der Meldung sichtbar bleibt; **„Standortverlauf für vorgegebene Minuten“** sendet für die eingestellten Minuten laufend neue Punkte (alle 30 Sekunden, nach 50 m früher), solange die Meldung auf dem Gerät geöffnet ist, und die Karte zeichnet die Spur. Der Verlauf lässt sich mit „Verlauf beenden“ jederzeit stoppen, die Leser sehen die neuen Punkte alle 30 Sekunden. Nach dem Drücken ist die Freigabe-Karte selbst die Bestätigung („Standort teilen“ / „Abbrechen“). Gespeicherte Aktionen mit Ziel laufen weiter, das Ziel wird ignoriert; Migration `0107` merkt sich Art und Minuten an der Anfrage.

### Fixed
- **Kundenportal und Bestätigungscodes warten auf das geprüfte Postfach (WP-M48-07).** Registrierung, „Passwort vergessen“ und der Code zum Freischalten der E-Mail gingen auch über ein Postfach raus, das nie erfolgreich getestet wurde. Jetzt gilt dort dieselbe Regel wie für alle anderen Mails (ADR-0077): erst nach einer erfolgreichen Testnachricht. `/admin/email` und die Kanalübersicht zeigen, ob das Postfach geprüft ist, `/admin/customers` nennt den Grund. Der Bestätigungscode geht außerdem auch über Microsoft 365 raus; bisher kannte er nur SMTP.
- **Der Standort eines Kommentars ist ein fester Wert.** Ein angehängter Standort wurde bisher 30 Minuten lang zur aktuellen Position der Meldung (mit „Der Techniker ist unterwegs“ auf der öffentlichen Seite) und die Bestätigung nannte diese 30 Minuten. Jetzt ist er nur der aktuelle Standort als fester Punkt am Kommentar — kein Verlauf, keine Frist der Sichtbarkeit; die öffentliche Ansicht des Objekts zeigt bei einem öffentlichen Kommentar „Standort öffnen“.
- **Ein grober Standort scheitert nicht mehr.** Meldete der Browser eine Genauigkeit über 10 km, lehnte der Server Kommentar und Freigabe mit `400` ab; die Genauigkeit entfällt dann, der Standort wird gespeichert.

### Fixed
- **Stufen ohne Workflow-Aktion haben einen eigenen Button (WP-M76-01).** Seit eine Stufe ohne Workflow-Aktion angelegt wird, fehlte ihr Button unter „Eskalation & Aktionen“ und dort stand „Für diesen Stand gibt es keine Aktion.“, obwohl die Bedingung der Stufe zutraf. Eine Stufe, die kein Workflow-Ereignis erreicht, hat jetzt einen eigenen Button, solange eine ihrer Regeln zutrifft; der Druck führt die Aktionen der Regeln aus (Texte erfassen, Standort teilen, Benachrichtigungen …), schreibt die Stufe in den Verlauf und lässt den Status unverändert. Nur die erste Stufe („Neu“, die Ankunft der Meldung) hat keinen Button. Im Bearbeiten-Formular einer Stufe gibt es die Auswahl „Workflow-Aktion“ nicht mehr; Aktionen und Bedingungen stehen in den Regeln der Stufe.
- **Eine neue Workflow-Stufe wird ohne Aktion angelegt (WP-M74-03).** Das Formular „Stufe hinzufügen“ fragte schon nach einer „Workflow-Aktion“. Jetzt verlangt es nur Namen, ID, aktiv und Symbol; Aktion, Bedingungen und Regeln werden erst an der angelegten Stufe festgelegt.
- **Das Logo unter „Darstellung“ wird wieder gespeichert.** Der Server las den angegebenen Bildtyp aus dem falschen Teil der Data-URL (einem Stück der Base64-Daten), deshalb lehnte er jedes echte Logo mit „Das Logo ist ungültig (PNG/JPEG, maximal 500 kB)“ ab, egal wie klein es war. Er nimmt den Typ jetzt aus dem Präfix; die Prüfung der Bytes gegen den Typ bleibt.
- **Große Logos und App-Symbole werden selbst verkleinert.** Die Grenze des Logos steigt von 500 kB auf 1 MB (die Anfrage zum Speichern darf dafür größer sein als das Standardlimit). Ist ein Bild größer oder kein PNG/JPEG (z. B. WebP, SVG, GIF), verkleinert die Seite es beim Auswählen im Browser auf höchstens 1024 px an der langen Seite und speichert es als PNG (JPEG bleibt JPEG); das App-Symbol entsprechend auf höchstens 512 px und 200 kB als PNG. Eine Fehlermeldung kommt nur noch, wenn die Datei kein lesbares Bild ist. Die Hilfe im Panel „Hilfe“ beschreibt das.
### Added
- **Photos and files on ticket comments (WP-M73-01).** A comment carries up to five photos or documents (JPEG, PNG, WebP, GIF, PDF, Word, Excel, PowerPoint, OpenDocument, text, CSV, at most 10 MB each). The camera and the gallery/file picker open with one tap on a phone. A file follows its comment: with „Interner Kommentar“ it is internal and stays in the house. The history shows photos as a preview and other files as a download.

### Security
- **An unknown route answers the error envelope of the API.** `GET /api/v1/<anything>` used to answer the route pattern of Fastify with the request URI inside, which handed the internal route table of the API to any caller that walks the paths and let one request amplify its own answer. The answer is `404 { code: 'route_not_found', params: {} }` now, for every method, and the log line of it names the method and the machine code only.
- **The ntfy topic stays out of the log.** Since WP-M14-72 the topic of a subscription is its only access secret, so the channel adapter logs the SHA-256 of the topic instead of the topic in every `info` and `warn` line — a log reader can no longer copy a subscription out of a log line and publish to a device.
- **The application gets the hardening set.** Every nginx answer of the app (the document, the built assets, `sw.js`, the manifest) now sends the Content-Security-Policy of the app, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer` and the HSTS line the API already sent. Before, only the answers of `/api/` carried those headers, because they come from the API process: the document of the app ran without CSP, the whole origin could be framed from a foreign site and the static answers could be MIME-sniffed.
- **The OpenAPI surface is served by a fixed handler.** `@fastify/swagger-ui` goes from 5.2.6 to 6.1.5, which brings the fixed `@fastify/static` into the runtime tree of the API — the authorization-bypass and the route-guard path-traversal advisory in the handler that serves `/api/docs` are gone and `npm audit --omit=dev` reports no vulnerability any more; the answers of `/api/docs` and `/api/docs/json` keep their shape (regression spec green). `cross-spawn` is bumped to 7.1.2 as the one remaining advisory of the tree.
- **A capability-token answer is never cacheable.** The public status page, the object behind a QR token, the narrow ticket view of an object, the availability of the customer portal and the answer of an account token sent no `Cache-Control` at all, so the CDN in front of the stack was free to store a copy of an answer addressed by a capability token — a reporter kept a stale ticket state and a cached availability answer hid that the office switched the portal off. They answer `cache-control: no-store` now.
- **The routes of the customer portal share the brake of the report path (WP-M61-01, ADR-0086).** `POST /api/v1/public/auth/register` and `POST /api/v1/public/auth/password-reset` answered only behind five requests per minute and IP, and every accepted request writes an account and starts a mail, so the two routes were an account-farming and mail-send vector. They count their attempts in the same append-only throttle as the report path now — migration `0096` adds the `account` dimension that holds the SHA-256 hex of the normalised address, never the address — a filled honeypot field is refused silently and writes nothing, and a suspicious attempt has to carry a solved Altcha challenge or it is refused with `409 registration_suspicious` / `409 password_reset_suspicious`. The portal answers `400 captcha_required` with the widget of the report form.

### Added
- **Der Kommentar kann eine Position tragen (WP-M71-07, ADR-0089).** Der Kommentar einer Meldung trägt Text, ein Foto oder eine Position — eines davon oder alle drei (§20.8): Der Körper des Kommentars nimmt das optionale Feld `location` an (die Koordinaten, die Genauigkeit und die Zeit, die der Browser gelesen hat), und **ein Kommentar mit Position und ohne Text ist ein gültiger Kommentar**. Die Position wandert ohne Anfrage des Workflows in `locations` und der Kommentar in den Verlauf — in derselben Transaktion; der Kommentar nennt die Position, die er trägt (`locationId` im Payload), und die Detailantwort der Meldung reicht sie an die Leser des Kommentars weiter. Der Schalter „nur intern“ (ADR-0034) gilt für **alles**, was der Kommentar trägt: Die Position eines internen Kommentars bleibt im Haus — kein öffentliches Ereignis und keine Position für den Kunden —, die Position eines normalen Kommentars erreicht dagegen jeden, der die Meldung sehen darf, den Melder über den QR-Code eingeschlossen. Die Kommentarfläche trägt den Anhang „Standort“ neben dem Text: Der Knopf öffnet die **Bestätigung** — die Sichtbarkeit, die Speicherdauer (der gültige Wert der Instanz) und die Zustimmung des Kollegen — und erst danach liest die App die Position aus dem Browser; eine Verweigerung, eine Zeitüberschreitung und ein Fehler des Geräts hängen nichts an. Ein Kommentar mit Position braucht das Netz: er wird nie offline eingereiht (ADR-0089, Entscheidung 10).
- **Die öffentliche Seite zeigt die Karte (WP-M71-05b, ADR-0089).** Die Seiten ohne Sitzung — die Statusseite des QR-Codes und die schmale Meldungsansicht des Objekts — zeigten bisher nur die Markierung der Position und den Link „Karte öffnen“ in die Karten-App des Geräts: Die Kacheln der Karte brauchen die Berechtigung `ticket.read`, und die öffentlichen Seiten haben keine Sitzung. Jetzt trägt die öffentliche Antwort der Meldung das Feld `tileCapability` — eine **kurzlebige Fähigkeit** der Meldung (ein HMAC über die Meldung und die Frist der Sichtbarkeit ihrer Position, mit dem Geheimnis der Instanz gezeichnet, das Muster des iCal-Tokens). Die neue Route `GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png` liefert die Kacheln **um die sichtbare Position** — ein Fenster von wenigen Kacheln je Zoomstufe: eine Fähigkeit ist kein offener Kachel-Proxy für das Internet. Die Fähigkeit steht nur in der Antwort, **solange die Position sichtbar** ist; danach zeigt die Seite die Markierung und den Link und fragt keine Kachel. Ein falscher, ein gefälschter und ein abgelaufener Wert, eine Meldung ohne sichtbare Position und eine Kachel außerhalb des Fensters antworten alle gleich mit `404 tile_capability_invalid` — die Route verrät weder, ob es eine Meldung gibt, noch wo die Position des Kollegen liegt. Die Kacheln kommen aus derselben Quelle und demselben Cache wie die interne Route, und die Antwort trägt `cache-control: no-store`.
- **Die Löschfrist der Positionen (WP-M71-06, ADR-0089).** Die Positionen der Kollegen haben **eine** Löschfrist, und die Verwaltung stellt sie unter „Rechtliches“ ein: Die neue Gruppe „Speicherdauer“ mit dem Feld „Positionen von Kollegen (Monate nach Abschluss der Meldung)“ schreibt die Einstellung `privacy.location_retention_months` (Vorgabe 3 Monate). Die Frist zählt wie die Fristen der Kontaktdaten und der Fotos **ab dem Abschluss der Meldung**: Der tägliche Löschlauf entfernt die Positionen und die Anfragen des Workflows einer geschlossenen Meldung nach der Frist (der Zähler `locationsDeleted` steht in der Protokollzeile), eine offene Meldung behält ihre Position. Die erzeugte Datenschutzerklärung nennt die Frist im Abschnitt „Speicherdauer“, und die **Bestätigung** des Kollegen auf dem Telefon nennt den **gültigen** Wert der Instanz — die Route `GET /api/v1/settings/location-retention` antwortet ihn — und nicht mehr eine feste Vorgabe.
- **Der Betrachter über den QR-Code sieht die Position auch (WP-M71-05, ADR-0089).** Die Position des Kollegen erreicht jetzt **jeden, der die Meldung sehen darf** — den Melder über den QR-Code eingeschlossen: Die öffentliche Antwort der Meldung (`GET /api/v1/public/objects/:token/tickets/:ticketNo` und `GET /api/v1/public/tickets/:token/status`) trägt die Position als Feld `location` — die Koordinaten, die Genauigkeit des Browsers und die Zeit, bis zu der die Position sichtbar ist. Die öffentliche Seite zeigt den Satz „Der Techniker ist unterwegs“ und die Markierung der Position; die Koordinaten erscheinen **nur**, solange `visible_until` vor liegt — danach behält die Seite den Satz und verliert die Position. Der Name des Kollegen und die Anfrage des Workflows bleiben im Haus, und die Antworten der öffentlichen Wege bleiben für den Cache verboten (`cache-control: no-store`). Die öffentlichen Seiten haben keine Sitzung — die Kacheln der Karte brauchen die Berechtigung `ticket.read` —, sie zeigen die Markierung mit dem Link „Karte öffnen“ in die Karten-App des Geräts.
- **Die Karte der Instanz (WP-M71-04, ADR-0089).** Die Position des Kollegen steht jetzt auf einer Karte — der Karte der **Instanz**, nicht einer fremden: Die Kacheln kommen von einem **Proxy der API** (`GET /api/v1/maps/tiles/:z/:x/:y.png`), der sie serverseitig bei der konfigurierten Quelle holt. Die Content-Security-Policy der App bleibt `default-src 'self'` — kein `frame-src` und kein `img-src` für eine fremde Adresse — und der Kachel-Server sieht weder die IP-Adresse des Browsers noch den Ort des Kollegen. Die Quelle richtet die Verwaltung ein (`MAP_TILE_URL` mit `{z}`, `{x}` und `{y}`, `MAP_TILE_ATTRIBUTION`, `MAP_TILE_USER_AGENT`); ohne `MAP_TILE_URL` antwortet die Route `404 map_disabled` und die Ticketansicht zeigt nur den Link „Karte öffnen“ in die Karten-App des Geräts (Apple Maps auf iOS/macOS, sonst Google Maps). Die Route prüft die drei Zahlen (Zoomstufe 0…19, Spalte und Zeile im Bereich der Zoomstufe) und leitet **niemals** eine fremde Adresse weiter — nur die Vorlage der Quelle wird gefüllt. Die Kachel bleibt eine kurze Zeit im Speicher des Prozesses, und die Antwort trägt die Quellenangabe als Header.
- **Der Techniker der Bereitschaft kann die Anfrage des Workflows beantworten (WP-M71-04, ADR-0089).** Die neue Berechtigung `ticket.location` — das Recht, den **eigenen** Standort zu teilen — trug nur „Büro“ und „Administration“. Die Rolle „Bereitschaft“ durfte die Anfrage „Standort teilen“ also nicht beantworten, obwohl die Stufe der Meldung gerade ihn dazu auffordert. Die Rolle trägt die Berechtigung jetzt; die Matrix in `specs/01-rbac.md` §3.3 und die Zahl der Rechte sind angepasst.
- **Der Kollege teilt seinen Standort (WP-M71-03, ADR-0089).** Die Anfrage des Workflows (WP-M71-01) bekommt ihre **Antwort**: `GET /api/v1/tickets/:ticketNo/location` zeigt die Anfrage mit ihrem Stand, der Frist, der Zeit der Antwort und — solange die Sichtbarkeit dauert — der Position; `POST /api/v1/tickets/:ticketNo/location/share` nimmt die Position des Kollegen entgegen, `POST /api/v1/tickets/:ticketNo/location/decline` seine Absage. **Der Kollege entscheidet allein**: ein anderer Kollege bekommt `403 forbidden`, eine bereits beantwortete oder abgelaufene Anfrage `409 location_request_closed`, eine Meldung ohne Anfrage `404 location_request_not_found`. In der Ticketansicht steht die Anfrage als Kachel: der Kollege sieht das Panel „Standort freigeben“ / „Nicht freigeben“, der erste Knopf öffnet die **Bestätigung** mit der Sichtbarkeit, der Löschfrist und dem Empfängerkreis („für alle, die das Ticket sehen dürfen — auch für die Betrachter über den QR-Code“) — erst danach liest die App die Position aus dem Browser; eine Verweigerung, eine Zeitüberschreitung und ein Fehler des Geräts führen zum Verweigerungsweg, es wird nichts gesendet. Das Büro sieht den Stand der Anfrage: „wartet auf die Freigabe“ mit der Frist, „freigegeben um …“, „nicht freigegeben“ und „keine Antwort“. Die Einträge des Verlaufs („Standort geteilt von …“ / „Standort nicht freigegeben von …“) bleiben **im Haus**, und die Zahlen der Position landen weder im Verlauf noch im Protokoll der Instanz.
- **Die Bedingung nennt den Techniker der Meldung (WP-M71-02, ADR-0089).** Die neue Bedingung „Zugewiesener Techniker = angemeldeter Benutzer“ entscheidet, **wer den Knopf der Stufe sieht**: Der Knopf „Standort freigeben“ steht nur für den Techniker der Meldung, und jeder andere Druck wird mit `409 stage_not_available` abgewiesen. Die Bedingung einer Stufenregel ist ihre Anzeigebedingung (ADR-0073) — die Verwaltung bietet das Feld wie alle anderen an. Der Minutentakt der Eskalation kennt keinen angemeldeten Benutzer: ohne die Tatsache greift die Regel nie, sie feuert also ausschließlich durch den Druck des Technikers.
- **Die Position des Kollegen als Aktion des Workflows (WP-M71-01, ADR-0089).** Die neue Aktion „Standort teilen“ steht in der Regel **jeder** Stufe zur Wahl: sie benennt das Ziel (ein Techniker, ein Bereitschaftspool, eine Benutzergruppe oder der zugewiesene Techniker des Tickets) und die Sichtbarkeit der Position in Minuten (Vorgabe 30). Die Aktion schreibt eine **Anfrage** und nie eine Position — der Kollege entscheidet selbst, und erst sein Tipp öffnet die Bestätigung (WP-M71-03). Die Anfrage steht als Aufgabe in seinem Postfach und kommt als Nachricht über die Kanäle, die er selbst gewählt hat; feuert die Regel zweimal, entsteht keine zweite Anfrage. Migration `0104` legt die Tabellen `location_requests` und `locations` an, die neue Berechtigung `ticket.location` (den eigenen Standort teilen) tragen „Büro“ und „Administration“.
- **Symbole für die Workflow-Stufen.** Jede Stufe unter „Workflow“ hat eine Auswahl „Symbol“ mit Suche (englische Namen und gängige deutsche Wörter wie „Telefon“ oder „Werkzeug“) über den kompletten Lucide-Symbolsatz (ISC-Lizenz, rund 2.200 Symbole). Der Button der Stufe in der Ticketansicht unter „Eskalation & Aktionen“ beginnt mit dem gewählten Symbol, die Überschrift der Stufe zeigt es ebenfalls. Der Symbolsatz wird erst bei Bedarf als eigener Chunk geladen (Migration `0104`).
- **Tauschanfragen annehmen und die Anzahl im Kopf (WP-M71-01, WP-M71-02).** Eine Tauschanfrage eines Kollegen ließ sich in der Oberfläche nicht annehmen. Die Antwortbox von `/oncall` zeigt sie mit „Übernehmen“ (`GET /api/v1/oncall/inbox` ist neu); eine Anfrage an eine bestimmte Person kann nur diese annehmen. Der eigene offene Tauschwunsch bleibt nach dem Neuladen sichtbar. „Bereitschaft“ in der Kopfzeile zeigt die Zahl offener Antworten.
- **Farbverlauf mit Farbkacheln und Richtung (WP-M72-01).** Unter „Darstellung“ wird der Farbverlauf mit einem Schalter ein- und ausgeschaltet. Die Farbe kommt aus einer Reihe von Farbkacheln (die erste ist die Akzentfarbe, die bunte Kachel öffnet den Farbwähler), „Linear“ oder „Kreisförmig“ wählt ein Umschalter, und ein Schieberegler mit Pfeil dreht die Richtung des linearen Verlaufs (`gradientAngle`, Standard 160°).
- **Die Bereitschaft antwortet zuerst (WP-M69-01).** Der Block „Warten auf deine Antwort“ steht ganz oben auf `/oncall` und behält seinen Platz auch mit leerer Liste — angebotene Schichten mit „Übernehmen“, zugewiesene mit „Bestätigen“ und „Ablehnen“. „Meine Bereitschaftsschichten“ steht jetzt über dem Kalender. Jede lange Liste zeigt wenige Einträge und öffnet den Rest über „Weitere N anzeigen“ beziehungsweise „Weniger anzeigen“; der Wochenplan scrollt in einem begrenzten Rahmen mit festem Kopf. „Schicht hinzufügen“ legt im Wochenplan eine zusätzliche Schicht mit eigenen Zeiten an — auch mit denselben Zeiten wie eine bestehende. Überlappende Bereitschaften sind damit möglich; der Hinweis auf eine Doppelbelegung bleibt eine Information und blockiert nichts.
- **Angepinnte Textfelder aus dem Workflow (WP-M67-01, WP-M67-02).** Die Aktion „Text erfassen“ hat die Checkbox „Anpinnen“. Ist sie gesetzt, steht der zuletzt erfasste Wert ganz oben in der Ticketansicht als „Feldname: Inhalt“ (z. B. „Arbeitsauftragsnummer: 0815“). Mehrere Felder sind möglich; ein Feld erscheint nur, wenn es im Ticket erfasst wurde. Erneutes Erfassen ersetzt den angezeigten Wert, der Verlauf behält jeden Eintrag.
- **Status-Texte und Farben überall aus der Verwaltung (WP-M66-01 … WP-M66-05).** Unter „Status“ hat jeder Status ein festes Schlüsselwort, einen Namen je Sprache und eine Farbe mit Farbwähler und Vorschau. Liste (samt Statusfilter), Ticketansicht, Wanddisplay und die öffentlichen Seiten zeigen den Status genau mit diesem Namen und dieser Farbe (`GET /api/v1/statuses`). Die Farbe der Workflow-Stufen entfällt (Migration `0100`); Status mit ihrer ursprünglichen Standardfarbe bekommen die Farbe, die ihr Badge bisher zeigte (Migration `0099`).
- **Der Workflow fragt, was die Verwaltung eingestellt hat (WP-M63-01 … WP-M63-03, ADR-0087).** Die Stufe „Auftrag anlegen“ heißt so wie ihre Schaltfläche — der Name einer Stufe ist die Beschriftung des Knopfes, nicht mehr der Zustand. Die neue Aktion „Text erfassen“ steht in der Regel **jeder** Stufe zur Wahl: sie benennt das Feld je Sprache (deutsch und englisch), sagt, ob es ein Pflichtfeld ist und ob der Eintrag intern bleibt. Der Klick auf die Stufe fragt das Feld, der Wert reist mit dem Klick und landet im Verlauf als „Auftragsnummer: 0815“ — als Eintrag der Person, die den Knopf gedrückt hat. Das fest verdrahtete Eingabefeld des Auftrags ist weg: was die Person ausfüllt, steht in der Verwaltung unter „Workflow“.
- **Mention colleagues with @ in ticket comments (WP-M59-01, WP-M59-02, ADR-0085).** The normal and the internal comment of a ticket open the list of colleagues after `@`; a mentioned colleague who reads tickets receives a `ticket.mentioned` notice over the channels they chose, the author never, and the history marks the names.
- **Legal footer everywhere (WP-M58-05).** The shell, the status page, the history, the object ticket view, the portal pages and the wall display carry „Impressum · Datenschutz · Cookie-Einstellungen“ (the wall display only the two links).
- **Anonymous consent proof (WP-M58-04).** Every choice is recorded without IP address and user id (`consent_events`, migration `0092`); the retention job deletes the rows after 36 months.
- **Consent banner (WP-M58-03).** The banner asks per category and per service with equal „Alle akzeptieren“ and „Alle ablehnen“, keeps everything off until a choice, stores it with the register version, asks again after the renewal time, loads granted scripts only after consent, and the footer link „Cookie-Einstellungen“ reopens the choice.
- **Consent register page (WP-M58-02).** `/admin/consent` „Cookies & Einwilligung“: services with category, provider, purpose per language, storage, retention, third-country flag, https script address and a switch; presets start disabled.
- **Consent service register (WP-M58-01, ADR-0084).** The operator lists the third-party services in `settings` (`GET/PUT /api/v1/admin/consent`), `GET /api/v1/public/consent` serves the banner data, and the cookie section of the privacy notice is generated from the enabled services.
- **Storage guard and privacy templates (WP-M56-05).** A test fails when the web app uses a storage API missing from the inventory in `docs/COMPLIANCE.md` or loads from an external host; templates for the record of processing (Art. 30) and the processor list. Phase 56 is complete.
- **Privacy notice in the forms (WP-M56-04b).** The registration forms ask for the privacy notice, „save contact“ carries the Art. 14 confirmation, the photo field warns not to photograph people, and both boxes stay away while the legal data is incomplete.
- **Privacy notice version and contact retention (WP-M56-04).** Registrations require the accepted privacy notice and store its version; contacts a report saved are deleted by the daily retention run after the configured months without use; registration and contact saving answer `409 legal_incomplete` while the legal data is incomplete, the fault report stays open.
- **„Sind Sie der neue Ansprechpartner?“ (WP-M57-03b).** After the registration a reporter whose details differ from the stored Ansprechpartner is asked whether he is the new one; the office sees the proposals on the contacts page and approves or rejects them.
- **The new Ansprechpartner, approved by the office (WP-M57-03).** A registration at the QR code is matched against the Ansprechpartner of the object; a reporter can propose to be the new one. The office approves or rejects; an approval writes the Ansprechpartner into BMAcloud and pulls the Anlage again, and BMAcloud stays the system of record.
- **First and last name in the forms (WP-M57-02b).** The report form and the contact administration ask for first and last name, in the shape BMAcloud expects.
- **Contacts with first and last name, like BMAcloud (WP-M57-02).** Contacts of an object store first and last name; the BMAcloud sync takes them over unsplit and writes them back the same way. A shared matcher compares contacts by e-mail, phone and name.
- **Registration after the report, linked to the object (WP-M57-01).** A reporter ticks „Konto anlegen“, sends the report and then sets name, e-mail and password in a short form; the account is linked to the object of the QR code automatically and becomes usable over the link of the mail. „Registrieren“ and „Anmelden“ on the landing page now link the object as well.
- **Public legal pages and footer (WP-M56-03).** `/impressum` and `/datenschutz` render the legal data of the instance; „Impressum · Datenschutz“ sits on the QR landing page, the report form and the portal login. The business-letter lines of the entered provider are appended to the mails of the instance.
- **The page „Rechtliches“ (WP-M56-02).** `/admin/legal` edits the legal data, shows a preview of imprint and privacy notice and warns about missing fields and the public ntfy.sh service.
- **The legal data of the instance is configurable (WP-M56-01).** Provider, controller, data protection officer, supervisory authority, extra imprint rows and a full text override per language are stored in the settings; `GET/PUT /api/v1/admin/legal` and the public `GET /api/v1/public/legal` render the imprint and the privacy notice from them and from the live configuration (EU law, nothing built in).
- **One frame for every page, its colour under „Darstellung“ (WP-M55-01).** Every internal page sits in one frame; on a phone the frame runs edge to edge. The frames of the sections share one style (`panel`). The colour of the frames is set under „Darstellung“ (hex, picker, reset) and tints the frames in both themes.

### Fixed
- **Der Verlauf der Meldung spricht Deutsch (WP-M72-01).** Ein Angebot der Bereitschaft, das nicht rechtzeitig angenommen wurde, stand im Verlauf als `offer_escalated` mit dem Grund `oncall_timeout` — zwei Schlüssel aus dem Workflow, unübersetzt. Jetzt heißen sie „Angebot eskaliert“ und „Zeitüberschreitung der Bereitschaft“ (englisch „Offer escalated“ und „On-call timeout“). Der freie Text einer Kollegin oder eines Kollegen — etwa der Ablehnungsgrund — bleibt, wie er geschrieben wurde.
- **Die Version liest das Repository ihres eigenen Verzeichnisses (WP-M74-02).** Der Pre-Push-Hook führt die ganze Testsuite aus, und ein Git-Hook exportiert `GIT_DIR` an seine Kindprozesse. `gitVersion(cwd)` beschrieb dadurch das Repository des Hooks statt dem in `cwd`, und der Test der App-Version baute sein Wegwerf-Repository mit `git init` — mit dem geerbten `GIT_DIR` initialisierte dieses `git init` das **gemeinsame** Repository neu: es setzte `core.bare = true` in die Konfiguration des Entwicklers, wodurch jeder verknüpfte Worktree seinen Working Tree verlor und der Commit des Tests scheiterte. Beide Git-Aufrufe laufen jetzt ohne `GIT_DIR` und `GIT_WORK_TREE`: die Umgebung eines Hooks kann nicht mehr ändern, welches Repository sie beantworten.
- **Die überlappende Bereitschaft ist ein normaler Plan (WP-M74-01, ADR-0078).** Die Verwaltung, die Sicherheitstechnik und der Elektro-Notdienst laufen in derselben Zeit — ein Techniker soll in mehreren Pools gleichzeitig eingeteilt sein. Der Wochenplan markierte jeden Kandidaten, der in einem anderen Pool schon eine überlappende Bereitschaft hatte, mit „Bereits eingeteilt in {pool}“ und zeigte denselben Satz als gelbe Zeile unter der Zeile. Der Server hat eine solche Zuweisung nie verweigert; die Meldung behauptete einen Fehler, den es nicht gab. Jetzt bietet die Auswahl den Kollegen ohne Markierung an, und die Zeile nennt den Parallel-Pool als Tatsache („Zusätzlich im Pool {pool} im Dienst“). Die Zuweisung bleibt wie sie war möglich.
- **Der Wochenplan bietet die laufende Woche wieder an (WP-M70-01, ADR-0088).** Seit der Schichtplan eines Pools eine Schicht pro Woche ist (ADR-0080, Montag 07:00 bis Freitag 12:00), war das Angebot vom Montagmorgen an geschlossen: die Schicht „hat begonnen“, der Plan zeigte keine Option und der Server antwortete `409 oncall_shift_started` — es blieb nur die feste Zuweisung an eine Person. Das Angebot folgt jetzt dem **Ende** der Bereitschaft: Eine Schicht ohne Dienst kann angeboten werden, solange ihre Woche läuft — an den Pool oder an eine Benutzergruppe („Gruppe … anbieten“). Ein Mitglied der Gruppe nimmt die Woche mit „Übernehmen“ an, und die laufende Woche steht in der Liste der Angebote. Ist die Bereitschaft vorbei, antwortet der Server mit dem neuen Code `409 oncall_shift_ended`. Die Regeln, die die Historie schützen — das Löschen einer begonnenen Schicht — bleiben unverändert.
- **„Cookie-Einstellungen“ im Seitenfuß öffnet immer.** Der Link tat nichts, solange die Instanz keinen einwilligungspflichtigen Dienst einsetzt, weil das Banner nur bei Pflicht erschien. Jetzt öffnet er die Einstellungen auch dort: sie zeigen die notwendigen Speicherungen, sagen, dass sonst nichts läuft, und schließen mit „Schließen“.
- **„Ablehnen“ ist eine Stufe des Workflows (WP-M65-01).** Unter „Eskalation & Aktionen“ stehen nur noch die Stufen des Workflows; der fest eingebaute Button „Ablehnen“ ist weg. Der Standard-Workflow bringt die Stufe „Ablehnen“ mit (sichtbar, solange die Meldung angeboten oder zugewiesen ist), und jede Stufe bekommt in der Workflow-Verwaltung ihre „Workflow-Aktion“ (u. a. „Ablehnen“).
- **Die Größe des Fotos bleibt in seiner Kachel (WP-M64-01).** Die Ticketansicht zeigt die Fotos als Kacheln, und jede Kachel trägt die Größe des Fotos als Leiste über dem Bild („131.1 kB“). Die Leiste war mit `absolute` gesetzt, die Kachel aber nicht positioniert — sie verließ die Kachel und lag als schwarzer Balken über die ganze Seite unter dem Bild. Die Kachel ist jetzt positioniert: die Leiste liegt über dem Bild an dessen unterem Rand.
- **Die Benachrichtigung an den zuweisenden Sachbearbeiter lässt sich speichern (WP-M19-07).** Eine Aktion „Benachrichtigung“ mit der Ziel-Form „Zuweisender Sachbearbeiter“ trug beim Speichern eine leere Kanalliste in den Entwurf — eine Benachrichtigung mit einem Ziel nennt keine Kanäle, der Empfänger wählt seinen Weg selbst (ADR-0037). Die Prüfung des Entwurfs strich die Aktion, die Seite meldete „Bitte die markierten Felder prüfen.“ und sendete nichts. Das Ziel `assigner` gilt jetzt wie das Ziel „Zugewiesener Techniker“: die Aktion nennt keine Kanäle und lässt sich speichern.
- Die Kanaleinstellungen speichern, was getippt wurde: Mindestanzahl und Alarm-Wiederholung sind Entwürfe mit eigenem „Speichern“, ungültige Werte werden markiert statt ersetzt; „Verschlüsselt“ beim SMTP-Postfach ist eine Checkbox.
- Die Workflow-Seite sendet nicht mehr bei jedem Tastendruck: Stufen und Regeln werden als Entwurf bearbeitet und mit „Speichern“ in einem Zug gesichert; gleichzeitige Schreibvorgänge erzeugen keinen 500 mehr.
- Die Bereitschaftsplanung zeigt bei Blockschichten das Muster (Wochentage und tägliches Zeitfenster) und markiert vergangene Schichten.
- **The planning asks before it deletes and keeps what was published (WP-M46-11).** „Löschen“ opens a confirmation that names the period and the technician and says whether he is told, with the focus on „Abbrechen“; a new technician on a planned shift keeps it published; „Alle Entwürfe veröffentlichen (n)“ publishes the drafts of the week; with „Alle Pools“ the technician choice is disabled with „Pool wählen, um zuzuweisen“; a chosen day snaps to the start of its week, shown as „KW 49 · 30.11.–06.12.“; the week starts on the Berlin Monday also right after midnight; the message of an earlier action disappears on the next action and on a change of week or pool.
- **A staffed shift always names its technician (WP-M46-10).** Removing the technician makes a shift unfilled (and tells the technician of a confirmed shift that the duty is gone), a shift without technician cannot be published, a declined shift goes only to a new technician, a handover to the current technician changes nothing, a shift that ends before it starts is refused, the ticket coupling treats a staffed shift that lost its user as unstaffed, and deleting a declined shift no longer messages the technician who declined it. The planning's „Nicht zugewiesen“ never publishes and reads „Freigeben (nicht zugewiesen)“ on a confirmed shift.
- **The generation creates the shifts of its range only (WP-M46-09).** The continuous plan follows a fixed cadence from its anchor, so two generations of neighbouring weeks never overlap with 3 or 14 days; a block or week shift belongs to a range when it starts in it, so a generation from a Wednesday creates nothing that started earlier; the generation refuses an empty, reversed or over-long range (`422 oncall_range_invalid`) and an inactive pool (`409 oncall_pool_inactive`); a continuous slot that overlaps an existing shift is skipped and named in the feedback.
- **The normalised duty plan keeps its free days (WP-M46-08).** Two duty blocks of the same daily window merge only on consecutive weekdays: a pool with Monday and Wednesday 08:00–16:00 no longer gets a Tuesday duty in the generated shift, the ticket coupling and the iCal feed.
- **The public entry asks once and never ends blind (WP-M46-06).** „Trotzdem eine neue Meldung melden“ on the QR landing page opens the form without a second duplicate box; a direct visit of the form still asks once. An unknown or invalid QR code shows „QR-Code ungültig“ with advice and no button into the same dead end. A switched-off customer portal shows its notice alone, as information.
- **The German interface speaks German (WP-M46-05).** The status administration, the CSV import of the objects, the standard texts of the customer mails, the ntfy and web push hints, the colour pickers, the test notification and a few error texts were English in the German locale and are translated. `npm run i18n:check` now fails when a German value equals its English twin or reads as English, except for the keys in `scripts/i18n-language-allowlist.json`.
- **Every reader of „open“ follows the final flag (WP-M46-04).** The dashboard tiles, the compliance of the statistics, the escalation job, the pauses and the ticket detail read the flag **Final** of the status administration; the detail answers `statusFinal` and hides the workflow buttons and the comment form by it. The public views of an acknowledged ticket show „Rückmeldung erfolgt am …“ instead of the deadline.
- **An open ticket is a ticket without a final status (WP-M46-03).** The ticket list (open, closed, overdue, order), the open ticket of the QR view, the duplicate hint, the parent of a new report and the customer portal follow the flag **Final** of the status administration; a ticket in a status like „Erledigt“ marked final is closed everywhere, a custom status that is not final keeps it open. The public views accept the status keys the office created.
- **The confirmation time of a channel account is no longer one or two hours early (WP-M60-05).** Migration `0094` turns `notification_accounts.verified_at` into `timestamptz`; a guard test compares the zone of every timestamp column with the schema.
- **A new installation has the captcha key (WP-M60-03).** `npm run env:create` generates `ALTCHA_SECRET`, so a suspicious report asks for a proof of work instead of only being flagged as spam.
- **Every visitor keeps their own rate limit behind a reverse proxy (WP-M60-02).** `WEB_TRUSTED_PROXIES` names the networks of Caddy, Traefik or nginx in front of the stack and nginx of the web container takes the visitor address from `WEB_REAL_IP_HEADER`; before, all visitors shared the address of the proxy and the sign-in limit of 5 per minute.
- **A hanging channel no longer holds back every alarm (WP-M60-01).** Telegram, Matrix, Signal, WhatsApp and Microsoft 365 end a request after 10 s as `http_timeout`, SMTP after 20 s per phase and the BMAcloud client after 30 s; before, a bridge that never answered held the outbox for up to 15 minutes.
- **The rules of an escalation scan fire in a fixed order.** The rules were read without an order, so the rules of one ticket could fire in a different order from one scan to the next. They are read ordered by their key now.

### Changed
- **Die Ticketansicht steht in Kacheln (WP-M72-01).** Objekt, Erfasser, Meldender, Quelle, Kanal und Meldeart standen schon in Kacheln — Beschreibung, gemeldete Störungsart, Titel, Fotos und der Verlauf nicht. Jetzt trägt jeder Teil der Meldung denselben Rahmen: den Namen seines Inhalts in der Kopfzeile und den Inhalt darunter. Der Verlauf behält seinen Schalter „Intern“ in der Kopfzeile der Kachel.
- **Kacheln statt Rahmen in Rahmen, aufgeräumter Kopf auf dem Handy (WP-M72-02).** Jeder Abschnitt einer Seite ist eine eigene Kachel mit klarer Fläche, weichem Schatten und der Überschrift oben in der Kachel; der Rahmen um die ganze Seite entfällt. Der Weg zurück zu den Einstellungen ist ein kleiner Knopf über dem Titel. Die Einstellungsübersicht fasst jede Gruppe in einer Kachel zusammen, jedes Symbol steht in einem getönten Feld. Auf dem Handy bleibt der Firmenname im Kopf sichtbar, und die Menüpunkte teilen sich die Breite mit dem Symbol über dem Namen, statt abgeschnitten zu werden.
- **Status gibt es nur noch an einer Stelle (WP-M68-01 … WP-M68-04).** Die Aktion „Statuswechsel“ im Workflow wählt jetzt einen Status aus der Statusverwaltung („Ziel-Status“) statt einer Workflow-Stufe; führt eine Stufe zu diesem Status, gilt sie als erreicht. Gespeicherte Aktionen mit Ziel-Stufe bekommen den Status ihrer Stufe (Migration `0102`). Die Eigenschaft „final“ eines Status ist weg (Migration `0103`): ob ein Ticket erledigt ist, entscheidet das System am Status selbst — `CLOSED` (Abgeschlossen) und `CANCELLED` (Storniert) beenden ein Ticket, jeder andere Status ist offen.
- **All help in one place: the „Hilfe“ button of the header (WP-M60-17).** The forms carry no ⓘ beside their fields and sections any more; the panel of „Hilfe“ shows what the page is for and then every explanation of the fields and sections the page shows right now, in the order of the page. A name in the panel jumps to its field. A long panel opens downwards and scrolls on a phone.
- **The escalation scan shares the pg-boss instance of the other jobs (WP-M60-16).** It no longer starts its own pg-boss and opens no pool of its own per minute.
- **Dependency updates (WP-M60-18).** pdfkit 0.21, @fastify/rate-limit 11.3, @tanstack/react-query 5.108, @tailwindcss/vite 4.3.5, @playwright/test 1.66, eslint-config-prettier 10.2, typescript-eslint 8.76.
- **The toolbar names its help and the settings symbol is a cog (WP-M60-15).** The page help is a visible button „Hilfe“ with a chevron whose dropdown carries the explanation of the active page under its own heading; the inline ⓘ is a 44 px circle instead of a bare glyph, the panel lines up with the edge of the screen the trigger stands on, and the settings access wears a six-tooth cog — the feather gear read as a sun at 20 px.
- The captcha of the report form uses `altcha-lib` 2 and the `altcha` widget 3.9 with the v2 protocol (challenge `{ parameters, signature }`, payload `{ challenge, solution }`); `ALTCHA_SECRET` and `ALTCHA_MAX_NUMBER` keep their meaning (WP-M60-14).
- The helpers and the presentational parts of the public report form live in modules of their own (`report-form-helpers.ts`, `report-form-parts.tsx`), no behaviour changes (WP-M60-13).
- Dependencies updated together: pg-boss 12.41, fastify 5.12.9, argon2 0.45.2, vitest 5.1.2, postgres 4.3, react-i18next 18, ESLint 10 (Node.js ≥ 22.13), setup-node v7, buildx v4, build-push v7; Dependabot skips `@types/node` majors (WP-M60-12).
- The message texts of the outbox, the helpers of the notification routes and the helpers of the ticket detail page live in modules of their own (`outbox-messages.ts`, `routes-support.ts`, `ticket-detail-helpers.ts`), no behaviour changes (WP-M60-11).
- `PLAN.md` §16, the module table of `docs/REPO-MAP.md` and the status of `work-packages/README.md` are split: the record of finished phases moves to `docs/history/`, the module table to `docs/repo-map/<area>.md` (WP-M60-10).
- **A write costs the protocol one read less (WP-M60-09).** When the answer of a `PUT`/`PATCH` is the target in the shape of its read, the protocol takes it as the state after the write instead of reading again; a parent list past 256 KB is no longer searched.
- **The protocol log writes in batches (WP-M60-08).** The capture of the logger writes one insert per 200 entries or per second instead of one per line, keeps at most 5000 entries while the database does not answer, counts and reports failed writes, and the logger builds only the levels the console or the table reads.
- **The scheduled jobs need far fewer database connections (WP-M60-07).** QR cleanup, webhooks, privacy retention, BMAcloud sync and the notification outbox share one pg-boss instance (pool of 4) and one work pool (4) instead of one instance each plus a new pool of ten per run; the escalation job keeps its own until phase 45 is closed.
- **Alarms go out right away instead of at the next minute (WP-M60-06).** Migration `0095` notifies `outbox_pending` for every insert into the outbox and the API drains within a fraction of a second; the schedule of one minute stays as the safety net.
- **Help of the public pages behind the ⓘ, guarded everywhere (WP-M60-04c).** The report form, the registration after the report and the customer portal show their explanation in an ⓘ; the guard test now reads the whole web app.
- **Help of the ticket and object pages behind the ⓘ (WP-M60-04b).** The internal report form, the internal comment, the send view, the CSV import and the object assignments show their explanation in an ⓘ.
- **Help of the office pages behind the ⓘ (WP-M60-04).** My shifts, offered shifts, reminder, planning grid, the ntfy subscription and the pages „Cookies & Einwilligung“ and „Rechtliches“ show their explanation in the ⓘ of the heading instead of a grey line.
- **The plan names the assignment, not a trade (WP-M53-16).** The column „Technik“ of the weekly plan and of the open shifts reads „Zugewiesen an“; the shift dialog reads „Zugewiesen an“, „Zuweisen an“ and „Übergeben an“.
- **The answer waits on top of the readiness page (WP-M53-15).** The own shifts that wait for a confirmation stand at the top of `/oncall` under „Warten auf deine Antwort“ with „Bestätigen“ and „Ablehnen“, the offered shifts right below. The shift dialog confirms an own shift and claims an offered one. An offer of a pool without a group reaches every user who may confirm shifts, the administrator too.
- **The statistics show the tickets behind a number (ADR-0083).** The button „Meldungen anzeigen“ of an object opens the ticket list with the statistics filter — object, range, system type, technician, test and spam switches — and the closed tickets too, so the list counts what the column counts; before, the link opened every ticket of the installation. The objects stand as columns with their names under the bars, one object is chosen by a click. The filter menu of the statistics is folded in the default view. The number rows under the trend diagrams are gone; a gap between two known values is bridged with a dashed line.
- **The offered shifts sit with the own shifts (WP-M53-14).** The section „Angebotene Schichten“ with „Übernehmen“ moved from the top of the readiness page to „Meine Bereitschaftsschichten“, above the own shifts. It stays hidden without an offer.

### Fixed

- **The duty plan of a pool is one shift per week (WP-M53-13, ADR-0080).** A pool whose plan has several blocks — Monday to Thursday 07:00–17:00 and Friday 07:00–12:00 — received one shift per block, so the office planned and confirmed two shifts a week. The plan now creates **one** shift from Monday 07:00 to Friday 12:00 that carries every block as its pattern (`pattern_blocks`, migration `0084`): one technician, one confirmation, one swap, one entry in the calendar. The coupling, the reachable duty and the iCal feed (one recurring entry per block) read the list; the time between the blocks stays uncovered. The shifts of the older plan are not changed — delete the future ones before you generate the range again. Parallel shifts of the same hours are created by hand. The readiness note and the year report name every block of a weekly shift („Mo–Do 07:00–17:00, Fr 07:00–12:00“, WP-M53-13b). The explanation of „Dienstzeiten je Pool“ says so and names that the shifts of the older plan have to be deleted before the range is generated again (WP-M53-13c).
- **„Offen“ folgt der Finalität des Status (WP-M46-03).** Ein Ticket mit einem eigenen finalen Status (zum Beispiel „Erledigt“ aus der Statusverwaltung) wurde in der Ticketliste als offen gezählt, in der Objektansicht aber als geschlossen — der Code kannte die Liste „CLOSED, CANCELLED“ an zehn Stellen fest. Die Liste, der offene Ticket der Objektansicht, der Duplikathinweis des Meldeformulars, der Elternticket einer neuen Meldung und das Kundenportal lesen jetzt die Finalität aus der Tabelle `ticket_statuses`: ein Status ohne Zeile zählt als offen, damit kein Ticket aus der Liste der Office verschwindet.
- **Der öffentliche Eintrag fragt einmal und endet nicht blind (WP-M46-06).** „Trotzdem eine neue Meldung melden“ führt nach dem QR-Scan direkt zum Formular und blendet dort die zweite Entscheidung über die offene Meldung aus. Ein ungültiger oder inaktiver QR-Code zeigt nur die Überschrift „QR-Code ungültig“ und den Hinweis, den Aufkleber erneut zu scannen — ohne eine Schaltfläche in dieselbe Sackgasse. Ist das Kundenportal abgeschaltet, steht nur sein Hinweis auf der Seite, ohne rote Fehlermeldung, Listenüberschriften oder Leerzustand.
- **The normalised duty plan keeps its free days (WP-M46-08, ADR-0044).** Two equal duty windows on Monday and Wednesday were normalised into the block Monday to Wednesday; the free Tuesday thereby became duty. Blocks now merge only on consecutive weekdays — a free weekday or a weekday with another duty window separates them. The weekly shift of ADR-0080 carries Monday and Wednesday as two separate patterns and never covers the free Tuesday.

### Changed

- **Roles and permissions are labelled and grouped (`specs/01-rbac.md` §3.10, §3.11).** Every role carries a key and a label in German and English, like the other keyed records (migration `0088`); the role list, the user list and the forms show the label of the language in use. Every permission has a German and an English name and is grouped by its area (tickets, objects, on-call, users, roles, settings, API keys, statistics, notifications, system, log, history).
- **A user gets explicit rights (`specs/01-rbac.md` §3.10).** The user form sets per permission _as the role_, _allow_ or _deny_; a denial wins over every role. The role form sets the colleagues who hold the role (`PUT /api/v1/roles/:key/users`, needs `role.write` and `user.write`).
- **A stage reaches one event and its button carries its name (WP-M52-06).** The ticket view shows one button per stage, labelled with the stage name; the fixed labels „Zuweisen“/„Anbieten“ of the web code are gone. A stage names at most one workflow event, migration `0087` keeps the first event of an older stage.
- **One action „Zuweisen“ replaces „Anbieten“ and „Zuweisen“ (WP-M52-05).** An action has a target — a readiness pool, a user group or one technician — and the technician always accepts: the first of a group or pool who accepts gets the ticket, a single technician is asked directly. The flag „Annahme erforderlich“ is gone, stored `offer` actions are converted by migration `0086`, the default stage is called „Zuweisen“.
- **A stage has exactly one rule (WP-M52-04).** The rule is the display condition of the stage button plus the actions of its click, so „Regel hinzufügen“, „Regel entfernen“ and „Regel n“ are gone from `/admin/workflow`. A new stage gets its empty, inactive rule at once and can be configured; the import adds the rule of a new stage and skips a second rule of a stage. Older installations are merged by a migration: the actions of further active rules move into the first rule with their condition joined to the condition of each action. The default workflow no longer has a second rule on the stage „Angenommen“.
- **The kinds of notification have colours (WP-M54-06).** „Kanäle und Alarm“ sets one colour each for ticket, readiness and system notifications; the inbox marks every entry with a bar in the colour of its kind.
- **A workflow stage has a colour (WP-M54-05).** Every stage row of the escalation administration sets a colour; the stage shows it as a marker beside its name, also in the history of a ticket.
- **A readiness pool has a colour (WP-M54-04).** The pool form and the pool row of the administration set a colour; the readiness calendar marks the shifts of the pool with a bar in that colour, the state keeps its dot and its word.
- **„Darstellung“ sets background, gradient, logo and app icon (WP-M54-03).** Besides the accent colour the administration picks a background colour (mixed into the dark and the light page as a tint), a linear or radial background gradient with its colour and a square PNG app icon for the browser tab and the home screen; an uploaded logo now replaces the StörDesk logo in the header. The page is ordered in the sections Marke, Farben and Ticketansicht, every colour is one row of hex field, picker and swatch, a preview shows dark and light, and the save button stays in reach of the thumb on a phone.
- **The symbols are redrawn (WP-M54-02).** User, group, palette, package, QR code, shield, tag, sliders, refresh, radio, key, gear, ticket, home and chart had broken or unclear paths; they are drawn on the 24 px grid of the house again.
- **Phones: no zoom on a tap into a field, no double-tap zoom anywhere (WP-M54-01).** iOS Safari zoomed into every form field smaller than 16 px; on a touch screen fields keep 16 px now. The double-tap zoom is off inside scrolling tables and the tab strip as well, the tap flash and the long-press callout on buttons are gone, and the header respects the notch of an installed app.
- **The condition „Bereitschafts-Schicht“ means a reachable duty (WP-M53-10, ADR-0079).** A rule with the condition fires only when the chosen pool has, at that moment, a confirmed shift (taken over, green) that covers the moment — span and daily window — and whose technician fulfils the channel rule of the administration with at least one confirmed channel. A planned shift or a technician without channels no longer counts. The field reads „Bereitschafts-Schicht erreichbar“.

### Added

- **The readiness calendar names the mobile number (WP-M53-12, ADR-0079).** Beside the technician of a shift the calendar shows his mobile number as a link that dials it, so the colleagues reach each other at once. The shift list answers the number only to a role with the right `oncall.read_names`.
- **The action „Bereitschaftslage notieren“ (WP-M53-11, ADR-0079).** A workflow rule can write the readiness of the moment into the ticket as an internal comment: every active pool, the shifts that are active now with their period and state, who has them with display name and mobile number and whether he is reachable — or that a shift is not staffed, offered to the pool, or that a pool has no active shift. Migration `0082` admits the new action type. The editor of a rule offers it in the type choice, with an ⓘ that says what the note contains (WP-M53-11b).
- **Phase 53 continues (ADR-0079).** The condition „Bereitschafts-Schicht“ shall mean a reachable duty, the new action „Bereitschaftslage notieren“ writes the readiness of the moment into the ticket, and the calendar names the mobile numbers — WP-M53-10 … WP-M53-12 in `work-packages/m53/`.

- **The readiness works together is on main (phase 53, ADR-0078).** The merge of the branch brings the offer to a pool or group, the mobile numbers and contacts, shift comments with mentions, the personal reminder, the year report as a PDF and parallel shifts. The version of the merge is the next free number.

- **The copy button is on every entry of the protocol too (`/admin/protocol`).** The protocol „Protokoll (Log)“ gets the same button top right, sharing the copy function with the system log.
- **The copy button of a log entry works over plain HTTP.** Without the clipboard API of a secure context the button falls back to the selection of a hidden field.
- **The audit log of the installation (ADR-0075).** Every request is written to the table `app_logs` with who, when, route, status and level. The page `/admin/logs` (own entry „Protokoll" in the settings menu, `log.read`) filters by level, period, user, method, result, source, error code and text, chooses the recorded level (`error`, `warn`, `info`, `debug`; `log.write`) and carries a copy button at the top right of every entry. Entries are kept for 90 days. Only the `admin` role holds the two new permissions.
- **The log sees every table, the browser and the process (ADR-0075).** A trigger on every table writes table, operation, row id and the changed columns; the browser reports script errors, failed routes and every navigation; the server writes its start, its stop and every crash.
- **The log records everything (ADR-0075).** Every log line of the application and of the scheduled jobs, every login, failed login and logout, every ticket and on-call event and every change of the configuration tables (table, operation and row id) is an entry; the filter offers the source.
- **The workflow stages have IDs and no hierarchy (WP-M52-03).** `/admin/workflow` drops the numbered rail and the predecessor: a stage shows its ID, a new stage asks only its ID (suggested from the German name) and its names, and the stages are arranged by dragging their handle — the order is only the view, the start stage stays on top. Every condition carries its number („Bedingung #1“, „Bedingung #1#2“ for the second condition of the first action), and a light dashed line parts an action from its conditions.
- **The settings menu stands in two columns (§14.10).** The administration has grown long enough that the one-column list of `/settings` needed a lot of scrolling. From the width of a tablet on, the entries of every section stand in two columns, filled row by row in the order of the list; on a phone the list stays one column. A long name wraps instead of being cut off.

- **A note action chooses internal or normal, a status change names a workflow stage (WP-M52-02).** The action „Notiz“ of `/admin/workflow` offers „Normal (Kunde sieht sie)“ and „Intern“ — an internal note never reaches the customer. The action „Statuswechsel“ lists the workflow stages of the page instead of the status keys; it writes the event of the stage and sets the status of that event. Older actions with a status keep working.
- **The workflow page reads as a numbered chain and rules are editable per stage (WP-M52-01, ADR-0073).** A stage gets „Regel hinzufügen“ — a new stage could not be configured before, because no rule could be added. A new rule starts inactive; every rule shows its number, its active switch and its remove button. The first condition of a rule is „Anzeigebedingung“ (the condition of the stage button), the rest of the rule is the trigger with its waiting time.
- **The BMAcloud page switches the contact push (WP-M51-04b).** „Ansprechpartner zurückschreiben“ on `/admin/bma-sync` turns `bma.contacts.push` on or off; `/admin/contacts` explains why a contact of BMAcloud cannot be changed or deleted locally.
- **The contacts of an Anlage sync with BMAcloud in both directions (WP-M51-04, ADR-0074).** Every sync run mirrors the Ansprechpartner and the Auftraggeber of an Anlage into the contacts of the object; an edit of such a contact in StörDesk is written into BMAcloud first (`PUT /anlagen/{id}`, only the contact fields) when the setting `bma.contacts.push` is on — off by default.
- **Every new report offers the contacts of the object and keeps a new one (WP-M51-03, ADR-0074).** The office form and the QR form list the stored contacts of the object; a choice fills name, phone and e-mail. The office keeps an external contact for the object by default, a reporter only with the checkbox „für die Anlage speichern“. The stored contacts reach the QR form only for a signed-in colleague or the customer assigned to the object; an anonymous reporter sees a sign-in link instead — optional.
- **The objects keep their contacts (WP-M51-02, ADR-0074).** The new table `object_contacts` holds name, e-mail or phone and function per object; a second entry with the same e-mail or phone updates the first. `/admin/contacts` („Ansprechpartner“ under Objekte) searches, adds, edits and deletes them (`object.read` / `object.write`).
- **The landing page of a QR code shows the installation and its history (WP-M51-01, ADR-0074).** Beside the object data and the open tickets the page offers „Historie – alle Meldungen“ (`/m/:token/historie`, `GET /api/v1/public/tickets/history`: number, status and dates only, 20 per page) and, when the portal registration is available, „Anmelden“ / „Registrieren“ — optional, a report never needs an account.
- **The Microsoft 365 mailbox can sign in as a user (WP-M48-03, ADR-0072).** When `Mail.Send`
  is only a delegated permission, `/admin/email` offers „Als Benutzer“: sign in once with a
  code at Microsoft, the server keeps the refresh token and sends as that account.
- **The admin of the readiness offers a shift to the pool (WP-M53-01, ADR-0078).** `POST /api/v1/oncall/shifts/:id/offer` puts a shift that holds no duty back to the pool and notifies every member (`oncall.offered`); the first member who claims it with `POST /api/v1/oncall/shifts/:id/claim` holds it confirmed, a later claim answers `409 oncall_shift_already_taken`. `GET /api/v1/oncall/offers` lists the open offers of the own pools. Migration `0076` adds `offered_at` and the three readiness events `oncall.offered`, `oncall.mentioned` and `oncall.shift_reminder`.
- **The pool sees and takes the offer (WP-M53-02, ADR-0078).** The dialog of a shift offers „Dem Pool anbieten“ to the admin of the readiness; `/oncall` lists „Angebotene Schichten“ of the own pools with „Übernehmen“ — the first one holds the shift confirmed, a later one reads that it is taken. The inbox and the delivery protocol name the offer, the mention and the reminder.
- **The mobile number belongs to the own settings (WP-M53-03, ADR-0078).** `/settings/me` has the field „Mobiltelefon“; `PATCH /api/v1/users/me` writes `users.mobile_phone` (migration `0077`, digits, spaces and `+ ( ) / -`), `/me` answers it.
- **An open shift names its contacts (WP-M53-04, ADR-0078).** The dialog of a shift shows „Kontakte“: who has the shift with his mobile number, and who has the overlapping shifts of the other pools — administration, security technology and the electrical emergency service of the same hours — with theirs, as `tel:` links. `GET /api/v1/oncall/shifts/:id/contacts` needs `oncall.read_names` on the server.
- **A shift carries comments from its planning on (WP-M53-05, ADR-0078).** The dialog of every shift — also an unstaffed or drafted one — has „Kommentare“. A comment notifies nobody; only a user named with `@` receives a message (`oncall.mentioned`). Typing `@` opens the list of the users of the readiness (arrow keys, Enter or Tab, Escape); the users that will be notified stand under the field. Comments are append-only (`oncall_shift_comments`, migration `0078`).
- **Every user sets his own reminder before his shifts (WP-M53-06, ADR-0078).** `/oncall` has „Meine Erinnerung“: switch it on, choose how many hours or days before the start and the priority (low, normal, high, urgent). The escalation scan sends `oncall.shift_reminder` once per shift over the own channels; the priority sets the ntfy level and the urgency of the browser push. Migration `0079`.
- **The year of the readiness prints as a PDF for the audit (WP-M53-07, ADR-0078).** `/oncall` offers the admin of the readiness „Jahresübersicht (PDF)“ with a choice of the year. `GET /api/v1/oncall/report/:year.pdf` renders every shift of the year with pool, period, pattern, state, technician and mobile number, confirmation, offer, history and comments; every page names the date of the print, the version of the tool and the page number. New dependency `pdfkit`.
- **The weekly plan offers a shift to a pool or a user group (WP-M53-08, ADR-0078).** The technician choice of every row of „Planung“ has „Anbieten statt zuweisen“ with „Pool … anbieten“ and „Gruppe … anbieten“; the members of the chosen group receive the offer and only they may take it (migration `0080`). Every row opens the dialog of the shift with its contacts and comments („Details & Kommentare“); the dialog offers to the pool or a chosen group as well.
- **Parallel and overlapping shifts can be planned and keep their place (WP-M53-09).** Shifts of the same start had no fixed order: after an assignment the rows of the calendar and of the weekly plan swapped places, so a line seemed to change its pool. The lists now answer in the order start, pool name, slot. One pool can hold parallel shifts of the same hours: the key `(pool_id, starts_at)` became `(pool_id, starts_at, ends_at, slot)` (migration `0081`) — the generator no longer skips the second of two equal blocks, the single create of a parallel shift no longer fails with 500, and the normalisation of the plan keeps two equal blocks of a weekday.
- **Phase 53 is planned: the readiness works together (ADR-0078).** Offer a shift to the pool, the mobile number and the contacts of a shift, shift comments with `@` mentions, a personal reminder and the year report as a PDF — seven work packages in `work-packages/m53/`, the contract in `specs/04-oncall.md` §4a.11.
- **The protocol of the instance „Protokoll (Log)“ (WP-M49-01 … WP-M49-03, ADR-0071).** Every change of the administration — users, roles, groups, statuses, workflow, deadlines, channels, mailbox, webhooks, API keys, settings — is recorded with who, when, from which IP address, the target and every changed field with its value before and after (secrets read `***`); sign-in, failed sign-in, sign-out and password resets are recorded with the IP address. The table `audit_events` is append-only and keeps a row for 365 days. `GET /api/v1/audit` and the page `/admin/protocol` show it together with the ticket history, the readiness, the purged tickets, the escalation firings, the BMAcloud sync and the updates, filtered by source, user, time and a search. The entry stands first in the administration of the settings, with the new right `audit.read` (the admin role holds it).

### Fixed
- **An ampersand stays an ampersand (`&` instead of `&amp;`).** BMAcloud hands some texts over HTML-escaped (`Müller &amp; Söhne`); they were stored as they came and escaped once more on the way out, so the sticker next to the QR code, the QR landing page, the ticket and the mail read `&amp;`. The BMAcloud sync (name, location, address, contact names, type name) and the CSV object import now decode HTML entities before they store a text; the next sync repairs the names already stored. Text is escaped exactly once, where it enters HTML.
- **The Microsoft sign-in failed after the code (WP-M48-06).** The server read the account
  with `GET /me`, which needs `User.Read`; it now reads it from the ID token. A refused
  sign-in shows the AADSTS number of Microsoft.
- **No mail to a user who never confirmed an address (WP-M48-05, ADR-0075).** The
  broadcast of a ticket sent mail to the login address of every active user, and a user
  without a channel got mail as a fallback. Mail now goes to confirmed addresses only.
- **A mailbox sends only after a verified test send (ADR-0078).** The e-mail channel counted as configured as soon as host and sender were set, so it tried to send over a mailbox that was never tested and ended in `send_failed`. Now a successful test send of the administration verifies the saved sending settings; until then, and again after a change of them, the mailbox sends nothing. Installed mailboxes must run one successful test once after the update.
- **The values under the trend diagrams of the statistics are a table (`/stats`).** The text beside the diagram listed every day of the range, days without a value included, as a run of date lines. It is now a table with one row per period that has a value — a day, a week as its span, a month by name — and one column per series, with a caption that names the unit. The info symbols of the reaction times stay in the line of their label instead of breaking onto a line of their own.
- **The alarm tone waits for the silence of the user (WP-M25-12).** After a reload the silence was not loaded yet, so the band played the tone before the server answered whether the user was silent for one hour. The tone now waits until that query has settled; a failed query does not hold the tone back.
- **A system disruption has its own frame in the inbox (ADR-0074).** A failed delivery stands in a red frame with the badge „Systemstörung“; a ticket message never takes it.
- **The button of a stage runs the actions of the stage (ADR-0073).** A rule of
  the stage „Prüfung“ with „Status gleich In Prüfung“ and a notification never
  fired: a stage rule waited for its stage and fell silent once the stage was
  reached. The press of a stage button now runs the actions of the matching
  rules of the stage at once; the condition of a stage rule is its display
  condition („Anzeigebedingung“) — the button stands only where it holds and the
  server refuses the press otherwise (`409 stage_not_available`). Timers and
  deadlines are rules without a stage and stay in the minute scan.
- **Descriptions of the administration stand behind an ⓘ again (ADR-0060).** `/admin/email` and the other forms of the administration and of the settings (customer portal, user roles, channels and alarm, text templates, detected errors, roles, status, webhooks, API keys, dashboard, on-call, ticket defaults, branding, sticker template, alarm tone) showed their hints as grey text inside the form. Every one of them opens in the panel of the ⓘ beside its field or heading now. The Microsoft 365 connection explains each field — directory (tenant) ID, application (client) ID, client secret, sender mailbox and display name — with where to find the value in Entra and an example (`admin.email.*Help` in `de` and `en`); the panel keeps the line breaks of its text. `no-inline-help-text.test.ts` fails when a hint, help or description key is rendered inline in `src/admin` or `src/settings` again.
- **The delivery log has its own entry in the settings menu (ADR-0052).** The log of the messages — which message went to whom over which channel and whether it arrived — lived only as the block „Zustellprotokoll“ at the bottom of „Zustellungsprobleme“, and no entry of the menu named it. The entry „Zustellprotokoll“ (`app.settingsItems.protocol`, `help.settingsMenu.protocolMore` in `de` and `en`) opens `/admin/delivery#protokoll` and scrolls to the block; the search finds it by „Log“. It is shown only with `notification.read_all`, the right the block already needs.
- **The button „1 Stunde stumm“ works and answers (WP-M25-11).** The write of
  the silence carried the prefix of the base a second time: the band asked
  `/api/api/v1/notifications/mute`, the API answered `404`, and the write had
  neither an error handler nor a text — the button did nothing and said
  nothing, while the band of the alarm kept on ringing. The write asks
  `/v1/notifications/mute` now (`apiFetch` puts the base of the API in front of
  the path), the answer of the server — the end of the silence — goes into the
  query of the band, so the remaining minutes are named at once, and a failed
  write names itself in the band (`alarm.banner.errors.session_invalid` and
  `alarm.banner.errors.unknown` in `de` and `en`): a click that fails never
  looks like a click that does nothing.
- **A notification names the pool, not the pool and its group (ADR-0068).** An entry that came through a pool no longer repeats the user group of the pool; the group stays the filter of the page.
- **Notifications say where to and who (ADR-0068).** An escalation reads „Statuswechsel von „Neu“ zu „In Prüfung““ (or names the workflow stage whose rule fired) instead of „ist eskaliert“; a released shift names who deleted or handed it over and to whom — a technician or back to the pool; every ticket entry names its object, also when the ticket is gone.
- **A failed delivery in the notifications leads to the delivery page (ADR-0068).** Its text opens `/admin/delivery` with the failed attempts of the channel; every ticket entry shows the ticket number as a link into the ticket.

### Changed

- **`/admin/channels` is an overview (WP-M48-04).** A table shows which user has set up
  which channel; every channel of the server has a „konfigurieren“ button to its own
  page; the rule of the administration lists every channel. The mailbox form no longer
  appears twice. Signal, Telegram, Matrix and WhatsApp are marked „coming soon“.
- **A rule without a timer announces a state of the ticket (WP-M45-05,
  ADR-0069).** A rule of the stage „Prüfung“ with the condition „the ticket has
  the status Prüfung“ could never fire: the stage „Prüfung“ is reached by the
  event that sets the status „Prüfung“, so the gate of the stage and the
  condition of the rule excluded each other — the notification the office
  configured never came, and the administration said nothing about it. The
  reached gate now belongs to the rule that **waits** for the milestone of its
  stage (the rule with a timer: it says „the milestone was missed“); a rule
  **without** a timer announces a state of the ticket and fires as soon as its
  condition holds — also after the milestone was reached (specs/07-escalation.md
  §7.3, §7.11). The seeded rules all carry a timer, so an installed
  installation changes nothing.
- **The statistics, the sticker sheet and the notification cards name their marks in
  a panel (WP-M36-07, ADR-0060).** The glossary tooltips of the median, the average
  and the 90th percentile of the reaction times open behind the ⓘ of their term
  (`help.stats.medianMore`, `help.stats.averageMore`, `help.stats.p90More` in `de`
  and `en`); `ChartValues` names the values of every diagram in a legible list
  below it — the SVG `<title>` of a point stays for the mouse, but on a phone there
  is no hover and a hover-only tooltip is no content carrier (§14.13); the QR of
  the ntfy card, of the web push card and of the printed sticker sheet carry an
  `aria-label` instead of a `title=`; the install steps and the activation hint of
  the web push card fold into the panel of their ⓘ. The printed sheet keeps its 112
  notice on every label (§2).
- **The interface reads itself one step bigger (WP-M36-08, ADR-0060).** The type
  scale of the app has one lever now: `:root { font-size: 17px }` in
  `styles.css` — every Tailwind size is rem-based and every touch target is
  rem-sized, so the whole interface and the 44 px targets of §14.2 grow
  together. The 11 hard `text-[10px]`/`text-[11px]` classes of the badges, the
  axis labels, the grid, the milestones and the action bar move to `text-2xs`,
  and the meta text leaves `text-slate-500` for `text-slate-300` (dark theme):
  size and contrast move together (§14.2, AA is a requirement). The printed
  sticker sheet keeps its millimetres and does not follow the root size.
- **The escalation administration is called „Workflow“.** The page moved from
  `/admin/escalation` to `/admin/workflow` (entry „Workflow“ in the settings menu,
  page title, help texts in German and English); the new stage lives at
  `/admin/workflow/stages/new`. The old addresses redirect, so bookmarks keep
  working. The internal names stay: the API `/api/v1/settings/escalation`, the
  database tables and the export format `stoerdesk-escalation` are unchanged, so
  existing exports still import.
- **Deadlines have their own page.** `/admin/escalation` shows only the stages and
  rules; the deadline hours per priority moved to `/admin/deadlines` (entry
  „Fristen“ in the settings menu).

### Added

- **The mailbox sends over SMTP or Microsoft 365 (WP-M48-01, WP-M48-02, ADR-0069).**
  Exchange Online ends the password login for SMTP in December 2026. `/admin/email` now
  has a „Versandart“: standard SMTP (default) or Microsoft 365 over Graph with an app
  registration (tenant ID, client ID, client secret, sender mailbox) and a help for the
  Azure steps. Notifications and the mails of the customer portal use one send function.
  `MAIL_TRANSPORT` and `M365_*` are the environment fallback.

### Fixed

- **The SMTP password could not be saved on `/admin/email`.** The field was never sent;
  it is now write-only and sent only when typed.

- **The notifications are a notification system, not a log (WP-M47-01, WP-M47-02, ADR-0068).**
  One message is **one entry**: several escalation actions or rules, a later stage or a
  repeated channel failure update the same entry („3× gemeldet“), move it to the top and
  make it unread again; existing duplicates are merged by migration `0070`. Every entry
  shows the priority, the object with its location, the short text, the current status,
  the escalation stage, why you got it (pool, directly, as assignee), the user group and
  the delivery per channel („Push ✓ · E-Mail ✗“). Entries of a finished ticket count as
  done. Opening an entry marks it read, „Alle als gelesen markieren“ clears the inbox,
  the list is grouped by today/yesterday/older, filtered by kind and user group, and
  „Mehr laden“ replaces the page size.
- **Shifts of the past can be deleted with a right of its own (WP-M46-13, ADR-0066).**
  The new permission `oncall.delete_past` (held by `admin`, grantable to any role or
  colleague) opens the delete of a shift that started and stays in the history. The
  shift dialog asks three times — „Endgültig löschen", the warning that the shift
  lies in the past, and a last warning — before it sends
  `DELETE /api/v1/oncall/shifts/:id?past=true`. Without the key the lock stays.
- **Export and import of the escalation (WP-M46-07).** `/admin/escalation` has the buttons
  „Exportieren“ and „Importieren“. The import **merges** into the configuration (nothing is
  replaced or deleted), shows a preview and is blocked while a stage, webhook, pool, group,
  user or status of the file is missing on the instance.
- **The customer portal is switched on (WP-M43-01 … WP-M43-04, ADR-0062).**
  Not every installation wants customers: the new page `/admin/customers`
  (entry „Kundenportal“ in the settings menu) decides whether the instance has a
  customer portal and whether a customer may register himself — **both are off
  by default**. The registration needs a **cleanly set up mailbox**: the channel
  of the instance must exist, be enabled and carry a host, a valid sender
  address and a complete login, because a mailbox that cannot deliver cannot
  confirm an account. While the mailbox is broken the switch of the
  registration stays locked (`422 mail_not_ready`) and the page names the
  reasons. A customer may sign in and read his portal only while the portal is
  switched on (`403 customer_portal_disabled`).

### Changed

- **The waiting clock of an escalation rule is a condition (WP-M45-01 … WP-M45-04,
  ADR-0064).** The condition of a rule knows the leaf `timer_expired`: a start
  value of the ticket (report, review, work order, offer, assignment,
  acceptance) with a delay per priority — or a percent of the timeline. The
  shared contract evaluates the leaf against the minutes since every event,
  pauses excluded, and derives the threshold of the firing log from the timers.
  The escalation scan fires a rule once its timers have expired and the rest of
  its condition holds; a rule without a timer is due from the start of its
  wait, the first stage still fires with the ticket. A pause that runs past the
  expiry now moves the threshold behind it.
  Migration `0069` converts the rules of an installed configuration: the
  former fields `reference`, `minutes` and `percent` become the timer of the
  condition and the columns fall; a fresh installation seeds the deadlines of
  ADR-0008 as timers, the deadline rules as timers of 80 % and 100 %.
  The rule form of `/admin/escalation` loses the frame „Zeitliche Abfolge“: a
  rule shows its condition and its actions, and the condition builder offers
  the timer as „Wartezeit abgelaufen“ with the start value and the minutes per
  priority — or the percentage of the ticket deadline. Its ⓘ explains what
  happens after the expiry: the rule fires once, writes the escalation entry
  and runs its actions.
- **The administration names its keys and its blocked actions in a panel
  (WP-M36-05, ADR-0060).** The native `title=` tooltips of the administration
  moved to the help popover: the key of a row in the statuses, the detected
  errors and the text templates opens behind the ⓘ of that row, the compliance
  cell of the users page names the channels a user is missing in the panel of
  its ⓘ, the ntfy CURL button carries its accessible name instead of a tooltip
  and the hint of a swap stays visible beside the approve button. A blocked
  action in the shared row menu names its reason as a visible line in the panel
  (`RowMenuItem.reason`), never in a `title=` — the office needs the reason to
  act. The texts live in the namespace `help` (`help.statuses.keyMore`,
  `help.detectedErrors.keyMore`, `help.textTemplates.keyMore`, `help.users.okMore`,
  `help.users.missingMore`) in `de` and `en`.
- **The explanations of the escalation administration stand behind the ⓘ
  (WP-M44-01, ADR-0060).** `/admin/escalation` carried eight always-visible
  small paragraphs (the page intro, the deadline, the stages, the chain, the
  start event, the clock of a rule, the condition and the actions) and one hint
  in the action editor. They now sit in the panel of an ⓘ at their place: the
  intro is part of the panel of the page-level ⓘ of the shell, the rest open
  beside the thing they explain (the hours grid, the stage list, the field
  „Vorgänger“, the field „Start-Ereignis“, the frame „Zeitliche Abfolge“, the
  condition, the actions and the recipient of a notification). The texts moved
  into the namespace `help` (`help.escalation.*More` in `de` and `en`), the
  keys `admin.escalation.hint` and `admin.escalation.help.*` are gone and the
  panels name their trigger with `help:triggerFor`. What belongs to a rule stays
  visible: the read-only notice, the reason of a blocked stage removal, the
  error texts and the sentence that names the value „assigned“ in place of a
  field.
- **A failed delivery reaches the mailbox of the administration (WP-M42-01).**
  The failing deliveries were visible only as a badge on the settings page
  (`app.channelWarning.badge`). Every outbox row that ends `FAILED` now writes a
  task for the users with `notification.read_all` — also when a later channel of
  the chain still delivers the message — and the task lives in the mailbox only,
  so an administrator without a confirmed channel is reached too and the alarm
  cannot fail over a channel of its own. The settings page loses the badge and
  its query; `/admin/delivery` and its quittature stay.

### Fixed

- **The ntfy and the web push of the administration count everywhere.** The
  registry of the channels read the VAPID keys from the environment only, so an
  installation whose keys live in `/admin/channels` had no web push in the
  drain — every web-push row ended `FAILED` (`channel_unconfigured`). The keys
  of the administration now win, like at the moment of sending. The fallback of
  an escalation for a recipient without a confirmed channel names the channels
  the drain really sends over: the confirmed ntfy of the administration and its
  web push, no longer the environment alone (which left only the mailbox).
- **A pool target of an escalation reaches the pool (ADR-0067).** A `notify`
  action with a readiness pool as its target reached only the technicians with
  a shift at that moment — a pool without a running shift reached nobody, and
  the action skipped without a trace. The target now reaches every member of
  the pool; whether somebody has a shift is the condition `shift` of the rule
  or of the action. A recipient without a confirmed channel is notified over
  the channels of the installation, and every recipient finds the escalation
  under `/notifications`, also when no channel carries it.
- **The escalation administration reads the configuration of an older
  installation (ADR-0063).** Opening `/admin/escalation` answered only
  „Speichern fehlgeschlagen.“ and showed nothing: the saved stages, rules and
  actions of an installation that was edited in an older version no longer
  parsed under the current contract, `readEscalationConfig` threw an
  uncaught ZodError and the route answered a bare `500` — the escalation scan
  failed the same silent way. The read brings the former shapes into the
  contract (an empty condition `{}` or `null` becomes `{ all: [] }` of §7.4,
  the technician of a former `assign` action becomes a target of the kind
  `user`, an action that named the pool of the office and a `notify` action
  without a recipient are dropped, a rule with both clocks keeps the clock
  its stage says, a reference outside the clock of its stage falls back to
  the stage clock, a stage without the name of a required locale takes its
  key and a stage with the position `0` takes its place). A configuration
  that still cannot be parsed answers `500` with the code
  `config_invalid` and the field paths, and the page names the code of the
  answer: the texts `admin.escalation.errors.config_invalid` and
  `admin.escalation.errors.load` are load texts, the text of a failed save
  stays where a save failed.
- **The e-mail channel is named in the lists of the channels (WP-M41-02).** The
  mailbox of the administration is a channel of the instance since WP-M41-01,
  but the lists still knew the environment alone: the rule of the administration
  refused the e-mail channel as unconfigured, the stages of the escalation could
  not name it, a user without a confirmed channel did not get the message over
  it, and the warning of a broken channel had no way out. The four lists read
  the saved configuration now. The German text of the reason
  `channel_not_configured` is German — the office read „The channel is not
  completely configured“ on a German page — and the adapter of the e-mail
  channel answers the code of the texts (`no_recipients`).
- **The SMTP configuration of the administration is the configuration of the
  e-mail channel (WP-M41-01).** The office configured the SMTP connection of
  Office 365 in the administration and the test message answered „Testnachricht
  fehlgeschlagen: The channel is not completely configured“: the registry of the
  channels knew the **environment** alone (`configuredChannels(env)`), and the
  environment of the installation carries no SMTP key — so the mailbox of the
  administration was no channel of the instance, although §11.2 says that the row
  of the administration wins over the environment. The saved configuration is now
  the configuration of the channel: the test send reaches the mail server of the
  row (a refusal of the mail server answers `send_failed`, never a missing
  configuration), a ticket of the instance is announced over the mailbox, and the
  escalation chain knows the channel. The page of the mailbox names the reason of
  a failing test send in words instead of the machine code.
- **The escalation administration answers a page it may not read with „Speichern
  fehlgeschlagen.“** The page `/admin/escalation` (and the page of the new stage)
  showed the message of a failed save when the configuration could not be read:
  a user without `settings.read` and an expired session both saw „Speichern
  fehlgeschlagen.“ and nothing else — a load that failed was reported as a save
  that failed. The page answers a missing read permission with „Keine
  Berechtigung für die Eskalation.“, an expired session with „Die Eskalation
  benötigt eine gültige Anmeldung.“ and an unreadable configuration with the code
  of the answer (the notice of the failed save is kept for a save that failed).
- **The double tap does not zoom the page (WP-M40-01).** A double tap on the
  screen of a phone zoomed the browser into the touched place, so the report form
  and the ticket list jumped away from the finger that touched them. The fix is
  not to switch the zoom off: pinch zoom must stay available for a reader who
  needs a bigger type (§14.2, WCAG 1.4.4). `styles.css` now sets
  `touch-action: manipulation` on `html` and `body`, which forbids the double-tap
  zoom while panning and pinch zoom remain available; the viewport does not carry
  `user-scalable=no` or a `maximum-scale` below 1.
- **The update starts even when the versions cannot be compared (WP-M39-01).**
  The update menu of the administration said „Die Versionen lassen sich nicht
  vergleichen.“ and offered no update: the panel showed the message instead of
  the button and `POST /api/v1/admin/update/start` refused the start with
  `409 update_no_update_available`. The comparison is refused by GitHub whenever
  the installed version is not part of the upstream history — a version tag that
  was never pushed upstream. **The unknown state is not a proof that nothing is
  newer:** the start now runs whenever the comparison is unknown
  (`commitsBehind: null`, an unknown installed version included) and only the
  proven up-to-date state (`commitsBehind: 0`) refuses it. The panel offers the
  button „Update starten“ in that state, names the consequence above it and uses
  its own text in the confirm step (`specs/18-self-update.md` §18.2, §18.4).

### Added

- **The public view of an open ticket of the object (WP-M38-02, ADR-0061).** The holder
  of the QR code of an object stands at that object: the code is the capability
  of a **narrow** view of a ticket that is open there
  (`/m/<qr_token>/tickets/<ticket_no>`) and of a **comment** on it. The answer
  carries the number, the status, the reported and the deadline time, the public
  events of the status and the public comments — never the description, the
  contact of the reporter, a photo or an internal entry. A closed ticket, a
  ticket of another object and an unknown number answer the same
  `404 ticket_not_found`, so the code of an object does not reveal the history
  of its tickets. The comment is one append-only event with the source
  `object_qr`, idempotent over the `client_uuid` and counted in the spam
  limit of the report path; SEC-004 keeps its force for the path of the
  `status_token`.
- **Phase 38 has started (WP-M38-01 … WP-M38-04, ADR-0061, out of band).** The
  scan of a QR code opens the **landing page** of the object: the open tickets of
  the object come first, the report form moves to `/m/<qr_token>/neu`, and the
  public view of an open ticket of the object
  (`/m/<qr_token>/tickets/<ticket_no>`) shows the number, the status, the
  deadline, the public events and the public comments — never the description,
  the contact or the photos of another reporter. The QR token of the object is
  the capability of a comment on an **open** ticket of that object: the code is
  printed on the object, the comment is append-only, the ticket must be open,
  the spam limit applies and the contact data of the author never leaves the
  house (SEC-004 keeps its force for the path of the `status_token`). The
  customer gets his own landing page `/portal`: the open tickets first, the
  closed ones below, and **exactly one open ticket** opens its detail directly.
- **Phase 36 has started (WP-M36-01 … WP-M36-08); WP-M36-01 … WP-M36-04 are
  implemented.** An
  explanation of a place is a **help popover**, not a hover (**ADR-0060**,
  `specs/13-ui.md` §14.13): the office asked to pack the explanations of the
  menu into a mouse-over, to put an info symbol with an explanation on every
  page and to make the text bigger. A `title=` tooltip cannot answer that on a
  mobile-first PWA — it does not exist on a touch, cannot be opened by a
  keyboard, cannot be zoomed and closes on a timer (§14.2). One component
  `apps/web/src/components/help-popover.tsx` answers all three requests: a real
  button with the info symbol (the name `info` in `IconName`) that toggles a
  panel anchored at the place, never on a timer. Every explanation lives in the
  new i18n namespace `help` — a summary where a line must stay visible and a
  panel body of at most three sentences. The entry of the settings menu shows
  **the name alone**: no description under it, the whole explanation opens in
  the panel of the ⓘ of the **row**, and the name is bigger because the line
  is short now (the entry was a link that wrapped everything, and a `<button>`
  inside an `<a>` is invalid and unreachable); every guarded page carries **one**
  page-level ⓘ in the shell, and a page that explains itself — a help page, the
  overview of the own channels — carries none. The 27 native `title=` tooltips
  migrate to the panel, the statistics name the values of a diagram in a legible
  list below it, and the interface reads **one step bigger** by one rule of the
  root font size in `styles.css`, with the meta text of the menu and of the hints
  raising its contrast at the same time (AA is a requirement, §14.2). The 112
  notice, the report form, the action bar, the bands, the mandatory badges and the
  reason of a blocked action never move behind a symbol (§2, §14.2, §14.10).
- The overview of the **own channels** names the rule of the administration
  (**WP-M37-01**, phase 37, §11.19): `GET /api/v1/notifications/compliance`
  carries the rule — the required channels and the minimum number of channels
  — beside the compliance of the user, so the page `/settings/notifications`
  marks the **mandatory channels** with a badge, names **how many** channels
  are set up against the minimum and says whether the user fulfils the rule
  or what is still missing. A rule that is off says so instead of counting
  against nothing.
- The templates of the e-mail carry a **standard text** (**WP-M33-01**, phase 33,
  ADR-0046): the mailbox at `/admin/email` offers a **localized standard text**
  per kind of message — the ticket message, the readiness message, the test
  message, the registration, the new password and the report to the reporter —
  as plain texts with the placeholders of §11.5a that name only the machine
  values the message of that kind carries. A **reset-to-standard button** sits
  above every template field (`Standard zurücksetzen`); it fills the standard
  text of that field in the language of the interface. An **empty field still
  falls back to the built-in text** — the fallback and the send path stay
  untouched.

### Changed

- The criterion of the phase (**WP-M30-06**, phase 30, ADR-0052): the
  integration test `phase30-exit.integration.spec.ts` names every acceptance
  item of the phase and proves it against the real database — one message over
  three channels is **one** task and three attempts, the inbox answers the tasks
  of the signed-in user and names neither a channel nor a delivery state, the
  protocol answers the attempts of every user and refuses itself without
  `notification.read_all`, and a message that never arrived becomes a task of
  the administration — throttled to one task per channel and machine code per
  hour, and never alarming itself.
- The ticket overview **opens on the open tickets** (**WP-M35-03**, phase 35,
  ADR-0059, out of band at the request of the office): the list at `/tickets`
  asks the API with `open=true` without a filter, the option „nur offene“ is
  **gone** and the checkbox **„Erledigte anzeigen“** takes the completed
  tickets in. The filters — the search, the status, the priority, the
  completed and the overdue ones — live in a **menu behind the Filter button**
  beside „Neue Meldung“; the button pulls the menu down below the header.
  The API is untouched: `open` keeps its three states, and the choice of the
  page lives in the URL as `closed=true`.
- A message that never arrived becomes a task of the administration
  (**WP-M30-05**, phase 30, ADR-0052): the event type
  `notification.delivery_failed` writes a task for every user with
  `notification.read_all` — the way is the **confirmed channel of the
  recipient**, so the administration is reached the way every other user is
  reached and a recipient who does not fulfil the rule of the administration
  gets nothing. The alarm is throttled to **one task per channel and machine
  code per hour**, so a broken channel does not flood the inbox, and it never
  alarms itself: a failure of the alarm or of the warning of a broken channel
  writes no new task. The text of the task names the channel and the machine
  code — no address of a user (§11.13).
- The page of the **own channels** is a list and not a column of forms
  (**WP-M37-02**, **WP-M37-03**, phase 37, §11.19): every channel of the
  overview carries a button that opens **its own** setup — the topic of ntfy
  with its QR code, the code of the Telegram bot, the form of Matrix, the
  address of the e-mail, the card of the web push and the chats of the
  WhatsApp bridge. The **data of a channel is read while its channel is
  open**, so a page view never burns a one-time code nobody uses.
- The admin **releases a shift that has not started** (**WP-M34-01**, phase 34,
  ADR-0058): a shift of the coming week is deleted in every state — also a
  **confirmed** one. The duty of a shift of the future was never held: nobody
  was on duty, no ticket was coupled to it, and the history of the office has
  nothing to record about it. The plan of a pool belongs to the admin, so a
  confirmed shift of the future no longer stays locked for ever. A shift that
  **started** keeps the rule of ADR-0047 — a confirmed, a swapped or a
  published shift stays in the history, and the interface keeps naming the
  reason of the refusal.
- The technician **learns that his duty is gone** (**WP-M34-02a**,
  **WP-M34-02b**, phase 34, ADR-0058): the delete of a shift and the handover
  of a shift to another technician write the event `oncall.released` for the
  technician who had the shift. The message names the pool, the period and the
  cause — „Deine Bereitschaft Bereitschaft Nord wurde gelöscht." — and the
  inbox of the technician shows it as a task like every other message of
  StörDesk. The row of the message points at **no shift**: the shift of a
  deleted shift is gone, and the message has to survive its delete.
- The inbox of a user shows the messages and not the log of the deliveries
  (**WP-M30-04**, phase 30, ADR-0052): the page `/notifications` lists **one
  entry per task** — the readable text of the event („Meldung ST-0001 ist dir
  zugewiesen.“), the link into the ticket or into the readiness, the time of
  the task and the read receipt. The channel and the delivery state leave the
  page: they describe the way a message travelled, and the way belongs to the
  protocol of the administration on `/admin/delivery`. A user with three
  confirmed channels sees **one** entry and not three, and the bell and the
  alarm band count the tasks. The routes of the messages leave the API —
  `GET /api/v1/notifications/items`,
  `GET /api/v1/notifications/items/unread-count` and
  `PATCH /api/v1/notifications/items/:id/read` answer them.
- The protocol of the delivery is read on the page of the delivery
  (**WP-M30-03**, phase 30, ADR-0052): `GET /api/v1/admin/notifications/attempts`
  answers every **delivery attempt** with its recipient, its event, its
  channel, its state, the machine code of a failure and the number of the
  attempts; the filters of §11.16 — the recipient, the channel, the event, the
  state — live in the URL of the page. The office asked for **one** page of the
  delivery and not two: „what went wrong“ and „who got what“ are one question
  with two answers, so the block of the protocol stands beside the problems of
  the channels on `/admin/delivery` instead of on a page of its own. The block
  needs the right `notification.read_all` — the protocol names the users, the
  problems do not; without the right the page shows the problems as before.
- The assignment of a ticket names a **target of the installation**
  (**WP-M32-02**, phase 32, ADR-0057): a **readiness pool**, a **user group**
  or **one technician** — the pools the installation already knows, no third
  list of technicians. The **members of that target** are the list of the
  assignment: the first member gets the ticket, and a **refusal passes the
  ticket to the next member of the same target**. The ticket carries the
  target of its assignment, the route `POST /api/v1/tickets/:ticketNo/assign`
  takes the target, and the route `GET /api/v1/ticket-assign-targets` answers
  the readiness pools and the user groups with their members. The **action
  `assign` of the escalation** names its target as well (**WP-M32-03**) and
  hands the ticket to the first member of it. The **interface follows**
  (**WP-M32-04**): the administration of the escalation loses the tab _Pool der
  Office_, the editor of the action `assign` names its target, and the picker of
  the assignment offers the readiness pools, the user groups and the technicians
  of the installation. The **pool of the office is gone** (**WP-M32-05**):
  the setting `escalation.assignee_pool` is dropped, the stored rules that
  assigned from it lose that action, and the former fields of the contract
  (`mode`, `user`, `userId`) are removed — the assignment names its
  target and nothing else.

### Fixed

- The publish run is dispatched even when GitHub stumbles (no work package): the
  run `v1.2.225` (2026-11-25) failed in the job `Dispatch publish run` with the
  server error `500` of GitHub (`Failed to run workflow dispatch`), although
  every gate of the version was green — the version lost its images and the run
  stayed red. The dispatch is now repeated up to three times; a double dispatch
  of the same version is harmless, because both runs publish the same images and
  promote the same `latest`. After the third attempt the job fails as before and
  the version keeps its missing images until a person dispatches the publish run
  by hand (PLAN.md §18.3).

### Added

- The customer portal (**WP-M31-01 … WP-M31-13**, phase 31, ADR-0053 … ADR-0056):
  the customer of an installation is a **user with the role `customer`** and
  the trained person of an object is the **assignment** of the object to that
  customer; the **administration assigns the object** in its edit page, and the
  customer sees his **own open tickets** and their history in the portal —
  the ticket of somebody else does not exist for him, and the internal entries
  of the house stay in the office. The customer **registers himself over a
  link in the mail**; the registration exists **only with a configured e-mail
  channel**, the token lives as its SHA-256 hash for 24 hours and is consumed
  by its first use, and the answer of the route never names an address. The
  report by QR code carries **three checkboxes**: the confirmation that the
  reporter is the trained person named by the operator (**DIN 14675**) is
  always mandatory, the registration makes the address mandatory, and the
  opt-in for the messages is greyed out while the address is empty. The report
  of the reporter leaves the installation as the **action `notify_reporter`**
  of the escalation: the office decides per stage and rule, the opt-in of the
  reporter decides whether it goes out.
  The **customer decides himself** about the messages about his ticket
  (**WP-M31-14**): the opt-in belongs to the reporter, and the portal carries
  the switch. The portal also holds the **reports that carry his address**
  (**WP-M31-15**) — a report he made before his registration belongs to him as
  well. The administration knows the customer (**WP-M31-16**): the field of the
  roles shows a readable name and the role `customer` carries a hint.
  The **customer finds the registration at the login of the homepage**
  (**WP-M31-17**): the entry appears only when the instance has a mailbox (only
  then a registration is possible), it opens the registration directly
  (`/portal/auth?tab=register`), the portal asks for the sign in, and the
  **frame** of the app owns the way of the customer after the sign in — every
  internal address sends him into his portal (ADR-0061), so the login form
  writes the session and navigates nowhere.

### Fixed

- The local hooks run the same quality gate as CI (phase 31, tooling): the
  `pre-commit` hook calls `npm run check:static` (typecheck, lint, i18n, wp)
  instead of `lint` alone, and the `pre-push` hook calls `npm run check:push`
  (the static gates plus the tests, everything but the browser E2E). Both call
  the same `scripts/check.mjs` as `npm run check`, so a type error can no longer
  be committed locally and fail the GitHub typecheck — the recurring red CI runs
  came from a typecheck that only ever ran in CI.
- The gates stop failing on stale and flaky cases (phase 31, tooling): the roles
  integration test counts the grants of the catalog instead of a hard-coded
  number, the admin E2E follows the menu of WP-M29-04 to the users, the E2E
  writes its traces to the temporary directory instead of the working tree, and
  the work-package check does not count test files against the file limit
  (`PLAN.md` §17).

### Changed

- The task of the user exists (**WP-M30-02**, phase 30, ADR-0052): the new
  table `notification_items` holds **one row per user and event** — the
  migration `0064` creates the table and the column
  `notification_messages.notification_item_id`, so every delivery attempt points
  at its task. A personal delivery writes **one** task per recipient, no
  matter how many confirmed channels carry the message: a technician with three
  channels has one task and not three. The params of the task carry the
  machine-readable params of the message — never the topic of ntfy and never
  the target of an account (§11.13). The new routes `GET
/api/v1/notifications/items`, `GET /api/v1/notifications/items/unread-count`
  and `PATCH /api/v1/notifications/items/:id/read` answer the tasks of the
  signed-in user, count the unhandled ones and write the read receipt; a task
  of another user answers `404 message_not_found`. The inbox of the interface
  reads them in WP-M30-04.
- The message is a task and the delivery attempt is the protocol
  (**WP-M30-01**, phase 30, ADR-0052): the inbox of a user shows **one task
  per user and event** — the readable text, the deep link into the ticket or
  into the readiness and the read receipt — and no channel and no delivery
  state any more; the attempts of the delivery are the **protocol** and belong
  to the administration, which reads them on `/admin/notifications`
  (`notification.read_all`). A delivery that fails finally becomes a **task of
  the administration**: the event type `notification.delivery_failed` reaches
  the users with the right over their **own confirmed channels**, throttled to
  one task per channel and machine code per hour; the alarm never alarms
  itself. The bell and the alarm band count the tasks, not the attempts — a
  technician with three channels sees one task and not three. Which events are
  tasks at all and when a task is closed belong to the settings of the
  workflow and are not decided here. The spec decides the model; the packages
  WP-M30-02 … WP-M30-06 build it.
- The phase 29 is closed (**WP-M29-09**): the settings menu is
  single-column with a symbol and a description per entry, a search field and
  sections that never fold away; every path of the settings stays in the menu;
  every channel has its own page; and every internal page carries exactly one
  landmark, one padding and one frame — the pages render into the `<main>` of
  the shell through the hull `AdminLayout`, and the public pages outside the
  shell keep their own.
- One shell for the administration — the third batch (**WP-M29-08**, phase 29):
  the pages of the settings, the mailbox, the inbox, the help of the web push and the own
  shifts render into the hull as well. The hull takes a `className` now, so the
  inbox keeps its narrower frame without its own padding.
- One shell for the administration — the second batch (**WP-M29-07**, phase 29):
  the pages of the fault types, the detected errors, the escalation stages, the
  readiness and the BMAcloud sync render into the hull `AdminLayout` as well, so
  every page of the administration carries exactly one landmark.
- One shell for the administration (**WP-M29-06**, phase 29): the pages of the
  administration no longer bring a `<main>` of their own — they render into the
  `<main>` of the shell through the new hull `AdminLayout`, so every internal
  page carries exactly one landmark and the frame of the app is the same
  everywhere. The first batch: users, roles, groups and the ticket statuses with
  their own pages.
- Every channel gets its own page (**WP-M29-05**, phase 29): the form of a
  channel leaves the overview page and lives in `channel-form-parts.tsx` as the
  component `ChannelCard`; the page `/admin/channels/:kind` renders the form of
  the requested channel — Matrix with its homeserver and its room, ntfy with its
  topic and its verification, and every other kind with its own fields. An
  unknown channel stays without a form and names itself as not found.
- The settings keep every path (**WP-M29-10**, phase 29, ADR-0051): the menu
  names every module of the administration again — users, roles, groups,
  statuses, fault types, detected errors, escalation, default values, readiness
  plan, channels, delivery problems, mailbox of the office, webhooks, API keys,
  BMAcloud sync — with its symbol, its label and its description. The four topic
  pages of WP-M29-04 are gone: they had hidden the paths of the settings behind
  a second click. The symbol keeps its distance to the text now (`gap-3`), and
  two symbols came with it — `clock` for the own readiness and `printer` for the
  sticker sheets.
- The administration splits into four topic pages (**WP-M29-04**, phase 29): Benutzer & Rechte, Meldungsablauf, Bereitschaft, Kanäle & Versand. Each page lists its modules with a symbol and a short description, reusing the settings menu component. The menu entries link to the topic pages instead of the individual modules.
- The settings menu is single-column with a symbol and a description per entry
  (**WP-M29-03**, phase 29, ADR-0051): a shared `settings-menu.tsx` component
  renders the groups „Mein Bereich“, „Darstellung“, „Objekte“, „Verwaltung“
  (as topic pages) and „Konto“; a search field filters label and description and
  the sections are collapsible. The work surfaces leave the menu (they live in
  the header menu). The menu texts moved from `auth.links.*` to `app.settings.*`.
- The settings menu is single-column with a symbol and a description per entry
  (**WP-M29-01**, phase 29, ADR-0051): the specification (§14.10/§14.11) names the
  groups „Mein Bereich“, „Darstellung“, „Objekte“, „Verwaltung“ (as topic pages)
  and „Konto“; the administration splits into the overview pages Benutzer &
  Rechte, Meldungsablauf, Bereitschaft, Kanäle & Versand, and every channel gets
  its own page behind one link. Every settings and administration page renders
  exactly one `<main>` landmark inside the shell.
- The assertions of the migrations read the schema of the database
  (**WP-M28-04**, **WP-M28-04b**, phase 28): the file `migrations.spec.ts` searched the **text**
  of the migration files for fragments of SQL —
  `expect(sql).toContain('CREATE TABLE "tickets"')`. Such an assertion says
  nothing about the database: it breaks when a migration is written differently
  and it passes when the migration was never run. The new file
  `schema.integration.spec.ts` proves the schema against the database instead:
  the table exists, the constraint refuses the row that breaks it, the trigger
  protects the row — the base tables, the RBAC catalog, the ticket tables,
  the on-call tables, the notifications, the users, the administration, the
  webhooks, the purges and the configuration of the instance. What really is
  about the files stays in the file of the journal — the files, their order and their timestamps.
- The static gates of the check run in parallel (**WP-M28-03**, phase 28):
  `npm run check` calls `scripts/check.mjs`, which runs the typecheck, the
  lint, the i18n check and the check of the work packages beside each other —
  they read the sources and need neither the database nor the ports of the
  machine. The tests and the E2E wait for them and run one after the other.
  The first failure ends the gate with the exit code of the gate that failed;
  no gate is skipped and none is weakened.
- The tests of the web share one environment per worker (**WP-M28-01**, phase 28):
  the web project runs in a VM thread (`pool: 'vmThreads'`) — every test file
  keeps its own module registry and its own mocks, but the jsdom environment and
  the transformed modules are shared inside a worker. Without it, every one of
  the 88 test files built its own jsdom and evaluated the module graph of the
  app again (288 modules, 2399 times, 111 s of the tracked time); the web
  project needs 13 s instead of 36 s.
- The integration tests of the API share one migrated template database
  (**WP-M28-02**, phase 28): every one of the 128 integration files built its
  own database, applied all 63 migrations into it and dropped it again — the
  drop alone cost about 440 ms and hardly runs in parallel. The global setup
  builds one template with the migrations and clones it into one database per
  worker; a file claims one of them with an advisory lock, empties it with a
  delete in the order of the foreign keys and gives it back. The rows the
  migrations wrote — the status catalog, the reserved object without an object,
  the counter of the ticket numbers — are restored after the cleanup, and the
  databases of the runs that died are removed.

### Added

- The criterion of the phase of the stickers (**WP-M27-06**, phase 27, ADR-0050):
  the Playwright probe measures the label of the sheet in the browser and reads
  the 112 notice from every label of the sheet.
- The list of the stickers is filtered on the server (**WP-M27-05**, phase 27,
  ADR-0050): the search, the place and the activity ask the object list API,
  the places come from the new route `GET /api/v1/objects/cities`, and the
  checklist can be selected completely or not at all.
- The page of the stickers prints the chosen sheet (**WP-M27-04b**, phase 27,
  ADR-0050): the select of the toolbar offers the sheets of the catalog and the
  free grid of the installation, the look of the sticker (size of the QR, error
  correction, printed lines) is the template of the installation, and the
  administration shows the grid of the template as a preview.
- The sheet of the stickers prints from the geometry (**WP-M27-04a**, phase 27,
  ADR-0050): the sheet knows no format of its own — the geometry of the
  template writes its measures into the sheet, the labels are written in blocks
  of `columns × rows` labels per page, the size of the QR follows the label when
  the template says „automatisch“, and the 112 notice stands on every label.
- The administration of the sticker template (**WP-M27-03**, phase 27, ADR-0050):
  the page `/admin/sticker-template` edits the sheet of the catalog, the sheet
  format, the grid, the size of the label, the margins, the distances between
  the labels, the error correction and the size of the QR and the lines that
  are printed. A grid that does not fit on its sheet is refused before the
  write, and the 112 notice has no switch — it stays on every sticker.
- The sticker is a template (**WP-M27-02**, phase 27, ADR-0050): the shared
  contracts name the geometry of the sheet (format, grid, label size, margins,
  the distance between the labels) and the appearance of the label (error
  correction and size of the QR, the lines that are printed), the catalog of
  the sheets holds `a6`, `a4-2x2`, `a4-21`, `a4-52` and `a4-104`, every
  geometry must fit on its sheet, and the route
  `GET|PUT /api/v1/settings/sticker-template` stores the template of the
  installation in the settings row `sticker.template`.

### Fixed

- The typecheck of the web in the check run of the version v1.2.132
  (**WP-M26-03**, phase 26): the new test of the statistics page read the path
  of a request with `url.split("?")[0].replace(...)` — the index of a split is
  `string | undefined` under `noUncheckedIndexedAccess`. The error was hidden by
  the incremental cache of the typecheck in the development container and fixed
  in **WP-M26-04**.

### Fixed

- The axis of the diagrams of the statistics shows round numbers
  (**WP-M26-06**, phase 26, ADR-0049): the scale of the axis had the rounded
  gridlines of a fixed number of steps (0, 2, 3, 5) and the durations of more
  than an hour were shown as 1,7 h and 3,3 h. The step of the axis is a round
  number, the number of the steps varies, and from an hour on the values are
  hours.

### Fixed

- The code of a user reaches the channel of the installation
  (**WP-M24-21**, phase 24, ADR-0022): the one-time code of the own page went
  to the environment alone — a ntfy server that the administration configured in
  the administration (a self-hosted server with access control) never received
  the code, and the page answered a flat `invalid_request` instead of the
  cause. The code travels over the effective configuration of the installation
  now (the row wins over the environment, the access token of the server rides
  in the `Authorization` header) and reaches only the target of the user — the
  web push reaches only the devices of the user. A refused send names its
  cause (`502 send_failed` with `params.reason`), and the page explains it.

### Added

- The diagrams of the statistics carry an axis (**WP-M26-05**, phase 26, ADR-0049):
  the diagram of the count shows the scale, the date of every n-th bucket and
  the number of the tickets in the tooltip, the summary of the range names the
  total, the average per bucket and the maximum, and the conspicuous objects
  get the ranking of the ten first objects.
- The statistics show the trends (**WP-M26-04**, phase 26, ADR-0049): the new
  route `GET /api/v1/stats/trends` answers one point per bucket with the number
  of the reported tickets, the average minutes of the review phase, of the
  acknowledge phase and of the processing time. The page draws the reaction
  times and the processing time as inline SVG with a scale, a legend and the
  value of every point in the tooltip — no chart dependency. The CSV export
  writes the section `trends`.

### Changed

- The statistics name the readable text (**WP-M26-03**, phase 26, ADR-0049):
  the groupings of the frequency answer the label of the fault type and of the
  detected error beside the key, and the page shows the readable text — the
  system type, the source, the fault type and the detected error. The heading
  of the column reads „Art“ and not „Schlüssel“; the median, the average and
  the p90 carry a hint, and the p90 says that 90 % of the tickets were faster.
- The dashboard knows the phase neither (**WP-M26-02**, phase 26, ADR-0049):
  the block of the evaluations carries three averages — review, acknowledge and
  processing — and the row „Ø Zeit bis Rückmeldung“ is gone. It showed the
  average of a column that no workflow ever wrote.
- The statistics know only phases with data (**WP-M26-01**, phase 26,
  ADR-0049): the phase `firstResponse` is gone from the answer of
  `GET /api/v1/stats/reaction-times`, from the CSV export and from the page —
  the column `tickets.first_response_at` was never written by a workflow, so
  the phase always answered a count of zero. The column stays in the database
  as an unused legacy column.
- Phase 24 and phase 25 are closed (**WP-M24-19**, **WP-M25-07**): the check runs
  of the versions v1.2.84 … v1.2.128 and their publish runs are green.

### Added

- The alarm of the instance (**WP-M25-01** … **WP-M25-08**, phase 25, ADR-0048):
  the sound and the interval of its repetition are settings of the installation,
  the silence of one hour is the decision of the user and silences the sound
  only, the band of the alarm stands on every internal page while messages are
  unhandled (the bell shines and moves in the same rhythm), and the warning of
  an unfulfilled setup is a large band that cannot be dismissed.
- The alarm of the instance (**WP-M25-01**, phase 25, ADR-0048): whether a
  sound is played and how often it repeats are settings of the installation,
  the silence of one hour is the decision of the user and silences the sound
  only, the alarm band shines on every internal page and the warning of an
  unfulfilled setup is a large band that cannot be dismissed.
- The button „Erinnern" in the actions of the admin (**WP-M23-09f**, phase 23):
  the admin asks the technician of a shift again without waiting for the
  interval of the sweep.
- The admin reminds a shift by hand (**WP-M23-09e**, phase 23): the route
  `POST /api/v1/oncall/shifts/:id/remind` (`oncall.admin`) asks the technician
  of one shift again, without waiting for the interval of the sweep.
- The interval of the repeated reminder (**WP-M23-09a**, phase 23): the setting
  `oncall.reminder_repeat_h` says how many hours pass between two reminders of
  a shift that was not accepted; the default is four hours. The administration
  sets it (**WP-M23-09c**).

### Changed

- The admin hands a shift over (**WP-M23-10**, phase 23): the transitions of the
  readiness promised that an admin may reassign a shift after it started, but
  the service refused every handover with `409 oncall_shift_invalid_transition`.
  A confirmed or a swapped shift now goes to another technician: it stays
  published, it counts for the ticket coupling again, the new technician has to
  accept it, and the handover of a swapped shift cancels the open swap. The
  handover belongs to the admin alone.
- The work packages know two profiles now (**PLAN.md** §17): `ctx-128k` for a
  narrow slice and `ctx-256k` for one vertical slice of a feature — the
  database, the service, the route and the user interface in one commit. The
  name says the context window the package is written for. `small-model` is the
  former name of `ctx-128k` and stays valid, so the packages written before
  keep their place. `npm run wp:check` holds the limits of every profile. A new
  work package carries `format: ctx-256k` — one feature from the database to
  the user interface in one commit.
- The urgency of the reminder rises (**WP-M23-09d**, phase 23): the message of
  a readiness row carried no priority, so the reminder of a shift that was not
  accepted arrived like any other message. The second reminder and every
  further one arrive louder — ntfy over its own level, the push of the browser
  over the urgency `high`.
- The reminder of a shift that was not accepted repeats (**WP-M23-09b**, phase
  23): the sweep sent one reminder per shift and never again — a sent row stays
  in the table, so the shift was skipped for ever. The sweep counts the
  reminders now and reminds again after the interval of the setting; the row
  carries the number of the reminder.
- A reassignment notifies the new technician (**WP-M23-08**, phase 23): the
  guard against a second announcement looked at the shift alone, so a
  reassignment after a decline announced nothing — the new technician never
  heard of his shift. The row of the announcement carries the technician it
  belongs to.
- The readiness view lists the open shifts (**WP-M23-07**, phase 23): the admin
  saw the open shifts only where they happened to be — the calendar shows the
  month, the weekly plan one week. A shift that was offered and never accepted
  in the week of last Tuesday was in neither of them. The readiness view now
  lists every shift that waits for a decision — nobody assigned, not
  published, not confirmed or declined — and a click opens the shift with the
  actions of the admin.
- The shift dialog carries the actions of the admin (**WP-M23-06**, phase 23): the
  dialog of a shift showed the state, the pool, the period and the history — and
  no action at all, so the admin who opens a shift nobody accepted found
  nothing to do there. The dialog now assigns a technician of the pool again,
  publishes a draft and deletes the shift (with a confirmation); the refusal of
  the delete names its reason. The actions are visible only with `oncall.admin`.
- The admin deletes a shift that nobody ever confirmed (**WP-M23-05**, phase 23,
  ADR-0047): a shift that held the duty keeps its place — a confirmed or
  swapped shift, and every shift that was confirmed at some moment — while a
  shift that nobody ever confirmed may be deleted even after it started. A
  published shift that started stays locked, because it counted for the ticket
  coupling. The refusal names its reason now.
- The iCal URL of the readiness is complete and visible (**WP-M23-04**, phase 23):
  the API answers the personal feed as a path, the web app resolves it against
  the origin of the API — the share button of the calendar copies the address
  with host and scheme instead of a path, which was worthless in a calendar
  app, and the frame opens a panel that names the address, so the link is
  readable and can be copied by hand.
- The user owns the channels and the administration names the reach (**WP-M24-01**,
  phase 24, ADR-0045, ADR-0046): the selection of the channels per event type
  ends — every event goes over the channels of the recipient; a channel counts
  only when a one-time code over that channel confirmed it; the administration
  names the required channels and the minimum number of channels, and the rule
  warns the user and the administration instead of blocking anything. The
  e-mail becomes an HTML mail with a template per kind of message, and the
  mailbox of the instance is administered in `/admin/email`.

### Removed

- The readiness selection of the user leaves the web (**WP-M24-06d**, phase 24,
  ADR-0045): the test of the readiness block on the own page is gone — the
  block itself left the page with WP-M24-06a — and the labels of the block in
  `de` and `en` go with it.
- The table of the technicians of a ticket is retired (**WP-M19-08**, phase 19,
  ADR-0039): a ticket is handled by **one** person, and the technician of the
  ticket is `tickets.assigned_user_id` beside the status of the assignment.
  The migration `0058` moves the technician of the latest row of every ticket
  into that column and drops `ticket_assignees`; the ticket view shows the one
  technician instead of a list.

### Changed

- The own page loses the selection of the channels per event type (**WP-M24-06a**,
  phase 24, ADR-0045): every event goes over the channels of the user, so the
  seven switches are gone.

### Changed

- The exit criterion of phase 14 names a channel the instance has
  (**WP-M24-06f**, phase 24): the rule of the administration is refused with
  `422` when it names a channel the instance does not have (§11.9) — the probe
  names `matrix`, the channel of its environment, and its message still goes
  over `ntfy`.
- The delivery goes over the channels of the user (**WP-M24-06c**, phase 24,
  ADR-0045): the confirmed channels of the recipient carry the assignment, the
  answer of the assignment, the escalation that names him and the readiness of
  his shift — the target of the user travels in the row, the write-only secret
  of his account (the Matrix token) is read at the moment of the send. A user
  without a confirmed channel is notified over the chain of the installation:
  a message never stays in the queue because a user has no channel of his own.
  The selection per event type and the mandatory channels of the critical
  tickets are gone.

### Added

- The log of the mailbox (**WP-M24-20**, phase 24, ADR-0046): the page
  shows the last deliveries with the time, the event, the
  masked recipient and the result — the mail path is the only channel whose
  failure was invisible otherwise.
- The exit criterion of phase 24 (**WP-M24-19**, phase 24, ADR-0045): the
  message of a user goes over his confirmed channels, a user without a
  confirmed channel is notified over the chain of the installation, the code
  over the channel confirms the account and the rule of the administration
  names the missing channels.
- The rule and the channels of the users in the administration
  (**WP-M24-18**, phase 24, ADR-0045): the channel page names the required
  channels and the minimum number of set-up channels and lists the channels of
  every user; the user page carries a column with the state of the channels of
  the user. The section of the mandatory channels of the critical tickets is
  gone — the rule applies to every user and every event.
- The mailbox of the instance lives in `/admin/email` (**WP-M24-17**, phase 24,
  ADR-0046): the SMTP connection, the sender with its display name, the
  templates of the messages per kind and the test mail to an address. The body
  of every mail is HTML with the ticket link — the values of the template are
  escaped, so a report of a customer can never carry markup into the mail of
  the office.
- The own page names the channels of the user (**WP-M24-16**, phase 24,
  ADR-0045): every channel carries its state and a symbol — _eingerichtet_
  (green), _verknüpft, nicht bestätigt_ (amber), _nicht eingerichtet_ (red). The
  button "Code senden" sends the one-time code over the channel itself and the
  field below takes the code the user copied. A user who does not fulfil the
  rule of the administration sees a permanent warning that names the missing
  channels and links to the setup. The e-mail section stores the own mail
  address.
- The compliance of the users (**WP-M24-15**, phase 24, ADR-0045): the
  administration sees for every user the state of every channel — _missing_,
  _linked_, _ready_ — the required channels he does not have set up and the
  number of the channels he has set up. The address of a user never reaches
  the answer.
- The mail address of the user and the room of the user (**WP-M24-07**,
  **WP-M24-09**, phase 24, ADR-0046): the e-mail channel gets the account of
  the user — the own mail address, proven with the one-time code — and the
  Matrix account gets its target, the room of the user (a room id or a room
  alias, which the server resolves with the token of the user). The broadcast
  of the e-mail reaches the mail addresses of the active users of the
  instance: the office is the list.
- The code over the channel confirms the account (**WP-M24-08**, phase 24,
  ADR-0045): the button of a channel sends a one-time code over that very
  channel — the topic, the chat, the room, the mail address, the bridge, the
  push — and the user enters the code he copied. Only then the channel counts
  as a channel of the user.
- The channels send to the target of the user (**WP-M24-06b**, phase 24, ADR-0045):
  the chat of the user for Telegram and WhatsApp Web, the room and the
  homeserver of the user for Matrix, the address of the user for the e-mail —
  without the target of the user the message goes to the target of the
  installation. The e-mail adapter gets the recipients it never had: a mail
  without a recipient is refused.
- The own accounts of the user carry their state (**WP-M24-05**, phase 24, ADR-0045):
  `GET /api/v1/notifications/accounts` answers the accounts of the signed-in
  user with the state of every channel — _ready_ when a code over the channel
  confirmed the address, _linked_ while it was never confirmed. The interface
  stops guessing the state of a channel.
- The rule of the administration is a route (**WP-M24-04**, phase 24, ADR-0045):
  `GET`/`PUT /api/v1/settings/notifications/channel-policy` holds the channels
  every user must have set up and the number of channels a user must have set
  up in total. A channel that is not configured and `signal` — the channel
  without an address of the user — are refused: a requirement no user could
  ever fulfil is a lie.
- The accounts of the users carry their target and their confirmation
  (**WP-M24-02**, **WP-M24-03**, phase 24, ADR-0045): the account of a user
  knows the target of the user at the channel (the room of the user for
  Matrix) and the time of its confirmation, so the interface can tell a
  channel that is _linked_ from one that is _set up_. The shared contracts of
  the rule of the administration, of the state of a channel and of the
  compliance of a user come with it.
- The inbox works as an alarm (**WP-M14-177**, `specs/10-notifications.md` §11.12):
  the ticket number of a ticket message links straight into the ticket, every
  unread message has its own quittature button (a slow receipt never blocks the
  next), the unread-only filter is available without the admin permission, the
  list and the bell refresh every half minute, an optional alarm tone of this
  browser sounds on a new message, and a pushed alarm stays visible until the
  user acts on it.
- The administration names the normalisation of the plan (**WP-M21-04**, phase 21,
  ADR-0044): the plan of a pool names that consecutive days with the same duty
  times form one duty block — the week then holds one shift instead of one
  shift per day.
- The API reads and writes the normalised plan (**WP-M21-03**, phase 21,
  ADR-0044): the answer of the pool list, the plan of the generator and the
  stored plan of a pool are the same blocks, so a pool whose plan was written
  in the older form (one entry per weekday) creates one shift per week.
- The shared normalisation of the duty blocks (**WP-M21-02**, phase 21,
  ADR-0044): blocks with the same daily window on consecutive weekdays become
  one block; a plan that covers a weekday twice with different windows stays as
  it is.
- The plan of a readiness pool is normalised (**WP-M21-01**, phase 21,
  ADR-0044): blocks with the same duty window on consecutive weekdays become
  one block, so a pool whose plan was written in the older form (one entry per
  weekday) shows one block for Monday to Friday and creates one shift per week
  instead of one shift per day.
- The duty blocks satisfy their criterion (**WP-M20-08**, phase 20, ADR-0040):
  the office week holds two shifts (Mo–Do 07:00–17:00, Fr 07:00–12:00), the
  technician week holds one (Mo–So 00:00–24:00), and the coupling names the
  technician only inside the pattern of the block.
- The iCal feed reads the pattern of a duty block (**WP-M20-07**, phase 20,
  ADR-0040): a block is one recurring entry with the daily window and the
  weekdays of the block (`RRULE:FREQ=WEEKLY;BYDAY=…`) in the zone of
  `Europe/Berlin`.
- The coupling reads the pattern of a duty block (**WP-M20-06**, phase 20,
  ADR-0040): a ticket is offered to the technician only inside the pattern of
  the shift — its covered weekdays and its daily window; a shift without a
  pattern keeps covering its whole span.
- The administration edits the duty blocks (**WP-M20-05**, phase 20, ADR-0040):
  the rows of the plan of a pool carry the weekdays „von – bis“ with the daily
  window, a row can be added and removed, and the two presets of the office
  fill the rows — „Verwaltung“ (Mo–Do 07:00–17:00, Fr 07:00–12:00) and
  „Technik rund um die Uhr“ (Mo–So 00:00–24:00).
- The pool carries the duty blocks (**WP-M20-04**, phase 20, ADR-0040): the plan
  of a pool names its blocks with `from_weekday`, `to_weekday`, `start` and
  `end`, a stored day window of an older version reads as a block of one day,
  and the administration shows one row per block — „von – bis“, start and end.
- The API stores the pattern of a duty block (**WP-M20-03**, phase 20,
  ADR-0040): a shift of a block carries its covered weekdays and its daily
  window (migration `0059`), the generator emits one shift per block per week
  and a stored day window reads as a block of one day. A shift without a
  pattern — the continuous plan and the rows of an older version — keeps
  covering its whole span.
- The shared duty blocks of the readiness (**WP-M20-02**, phase 20, ADR-0040):
  a duty block spans consecutive weekdays with a daily window, `resolveOncallBlocks`
  reads a stored day window as a block of one day, `generateOncallBlockSlots`
  emits one shift per block per week with its pattern, and `isCoveredByPattern`
  answers whether an instant lies inside the duty of a shift. The phase was
  split further (WP-M20-02 … WP-M20-08), because the contract of the pool and
  the administration that reads it belong to one commit.
- The assignment notifies the office (**WP-M19-07**, phase 19, ADR-0039): the
  assigned technician receives `ticket.assigned`, the user who made the
  assignment receives the new event `ticket.assignment_answered` when the
  technician accepts or declines the ticket — a rule-made assignment has no
  assigner and notifies nobody. The way is the one the recipient chose for the
  event; the target `assigner` of a notification action reaches the user who
  made the assignment.
- The ticket view shows the assignment (**WP-M19-06**, phase 19, ADR-0039):
  the picker of _Zuweisen_ offers the pool of the office — with every active
  user as the fallback of an empty pool — beside the flag _Annahme
  erforderlich_, the state of the assignment has its own label, and the
  assigned technician answers the assignment with _Annehmen_ or _Ablehnen_. The
  escalation settings get the tab „Pool der Office“ with the ordered list of
  the technicians: the order is the order of the refusal chain.
- The office assigns the ticket to one technician (**WP-M19-05**, phase 19,
  ADR-0039): `POST /api/v1/tickets/:ticketNo/assign` takes the technician and
  the flag _Annahme erforderlich_, the technician answers the assignment with
  `POST /api/v1/tickets/:ticketNo/assignment-answer`, and only the assigned
  technician may answer. The `assign` action of the escalation gains a mode —
  _Aus dem Pool der Office_ or _Fester Techniker_ — and the flag
  _Annahme erforderlich_; a configuration of the former shape is rewritten by
  the migration `0056`.
- A ticket is assigned to one technician (**WP-M19-04**, phase 19, ADR-0039):
  the assignment names the technician in `tickets.assigned_user_id`, carries
  the state of the assignment (`offered`, `accepted`, `declined`) and the user
  who made it. The technician answers the assignment — a refusal passes the
  ticket to the next member of the pool of the office with the status
  `offered`, without a next member the ticket keeps the status `declined`.
  Only the assigned technician may answer; a deactivated account is nobody and
  never receives a ticket.
- The escalation knows the pool of the office (**WP-M19-03**, phase 19,
  ADR-0039): the assignee pool is an ordered list of active users under the
  escalation settings — the list the office assigns a ticket to and the order
  in which a refusal passes the ticket to the next member. The configuration
  reads the list back with the names, a deactivated or a duplicated user is
  refused with `400 invalid_assignee`, and a body without the pool leaves the
  list untouched.
- The ticket carries the state of its assignment (**WP-M19-02**, phase 19,
  ADR-0039): a ticket gets the columns `assignment_status` (`offered`,
  `accepted`, `declined` or none) and `assigned_by_user_id` — the user who
  made the assignment, empty when a rule of the system made it. Both columns
  are added without a default, so an existing ticket keeps its state and no
  row is backfilled.

### Fixed

- The acceptance test of the accent colour waits for the colour of the
  instance (**WP-M24-06g**, phase 24, ADR-0036): the shell writes the saved
  colour into `--brand-accent` when its branding request has answered — the
  test read the painted colour right after the navigation and saw the default
  colour of the stylesheet on a slow runner. It polls the colour now and
  asserts the same values as before.
- The VAPID keys of a test no longer leak into the next test file
  (**WP-M20-08**, phase 20): the integration test of the web push set them in
  the environment of the worker without restoring them, and the unit test of
  the channel then read a key pair that `web-push` rejects. The test restores
  the environment.
- The acceptance test of the offline workflow names the technician of the
  assignment (**WP-M19-05**, phase 19): the route of the assignment takes the
  technician and the flag _Annahme erforderlich_ since ADR-0039 — the test
  still sent the former target of a distribution, so the ticket was never
  assigned and the check runs of the versions v1.2.58 … v1.2.61 were red. The
  test names the technician now; the check run of the version v1.2.62 is
  green.
- The row menu of the administration escapes the scroll container
  (**WP-M16-22**, out of band in phase 16, ADR-0043): the menu of a row hung
  absolutely inside the row, so the table of the fault types clipped the menu
  of its last row after a few pixels — the admin had to scroll to see the
  actions of the last entry. The menu hangs in the body of the document now,
  opens upwards when there is no room below the button and follows the button
  while the page scrolls.
- The API integration tests get the time their migration needs (**WP-M16-21**, out
  of band in phase 16): the check run of the version v1.2.37 failed although its
  commit changed only the web app — the file
  `statsExport.integration.spec.ts` reported "Hook timed out in 10000ms" in the
  hook that creates the throwaway database and migrates it. On the two-core
  runner of the gate the migrations of the parallel files compete for the same
  PostgreSQL instance, so the last of them needs more than ten seconds. The
  hook of the API project gets a minute now; the assertions keep their own
  timeout and stay as strict as they are.
- The delete of a fault type that a ticket still carries is greyed out and
  explains itself on hover (**WP-M16-13**, out of band in phase 16): the hint
  „Wird von Vorgängen verwendet" was a line of its own under the button and broke
  the layout of the row. The line is gone — the button is grey and carries the
  hint as its tooltip.
- The test-notification message and the ntfy verification code follow the
  language of the sender and the copied curl of the ntfy card is translated
  (**WP-M16-12**, out of band in phase 16): the test message had been a hard-coded
  pair `StörDesk test` / `This is a test notification.` in the API and in the
  curl body of the channel administration, and the verification code was pinned
  to German. `notification.test_title` and `notification.test_body` are added to
  `server.{de,en}.json` and `settings.channels.testTitle` / `testBody` to the
  web dictionaries; the API and the card now read them through the shared `t()`
  and the session locale of the sender.
- The CSV export of the statistics downloads as `stoerdesk-statistics-…csv`
  (**WP-M16-12**): the German word `statistik` in the attachment name contradicted
  the code-language rule (`PLAN.md` §3 L70).
- The `<meta description>` of the boot HTML is English (**WP-M16-12**): it
  matched the already-English vite PWA manifest instead of being German.
- The history of a ticket sorts its `Meldung gemeldet` row of a backdated
  report by date and time (**WP-M2-98e**, out of band in phase 16): the row was
  pinned above the list and appeared on top of newer entries of later days, so
  the history looked sorted by the clock time only. The row now sorts together
  with the events of the ticket and follows the direction under „Darstellung“
  like every other row.
- The web push reaches the push service again (**WP-M14-176**, out of band in
  phase 14): the channel took the sender of the `web-push` library through a
  namespace import, and the built API runs as an ES module — Node exposes a
  named export of a CommonJS module only when it can read it statically, so the
  sender was `undefined` in the API image. Every push died with a `TypeError`
  before the request and was reported as `push_unreachable` („Netzwerk, DNS oder
  TLS") although no request ever left the server. The channel takes the sender
  through the default export now, a build without a transport carries the new
  code `push_send_failed`, a failure before the request no longer blames the
  network, the errno of a transport failure reaches the log even when its name
  is long (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`) and the request runs with a
  socket timeout of ten seconds. A test runs the adapter in a child process
  under Node — the loader of the production — because the test runner resolves
  the CommonJS package differently and could not see the defect.

### Changed

- The alarm tone of this browser has a test (**WP-M14-178**, out of band in
  phase 14): the module `apps/web/src/lib/alarm-tone.ts` of the inbox worked
  without a unit test of its own — the choice of the tone, the change of the
  choice and the silence without Web Audio were untested, and so was the bell
  that sounds the tone. The test proves the contract of the module (off in a
  fresh browser, the choice survives a reload, a browser that refuses the
  storage stays silent, the listener reports the change, the tone never throws)
  and proves that the bell sounds the tone only when the unread count rises and
  the tone is switched on for this browser.
- The readiness view plans the shifts (**WP-M23-01**, phase 23): the section
  „Kalender-URL“ is gone — the frame of the readiness calendar carries the share
  button in its upper right corner, which copies the URL of the personal iCal
  feed into the clipboard. The weekly plan — generating the slots of a week,
  assigning or reassigning a technician, publishing a draft and deleting a slot
  that did not start — moved from the administration at `/admin/oncall` into the
  readiness view at `/oncall`, where the calendar already shows the shifts: the
  candidates of the assignment come from the members of the pool, a declined
  shift is marked and carries the hint that another technician is due, and the
  week carries a short overview of its shifts. The plan is shown with
  `oncall.plan` or `oncall.admin`; the administration keeps the configuration
  and links to the planning.
- The switch under „Darstellung“ names the history of a ticket
  (**WP-M16-24d**, phase 16): the texts of the switch were „Neueste zuerst“ and
  a hint that spoke of the newest message — the switch steers the events of the
  history in the ticket view, so the field reads „Verlauf: Neuestes zuerst“ /
  „History: Newest first“ and the hint says that the switch applies to the
  events of the history and names both of its states.
- The direction of the history of a ticket is named `historySortDirection`
  (**WP-M16-24c**, phase 16): the value under „Darstellung“ steered the list of
  the tickets before, but it steers the history of a ticket — the field of the
  branding contract, of the display contract and of the update request is named
  `historySortDirection` now, and so are `DEFAULT_HISTORY_SORT_DIRECTION` and
  `HistorySortDirection` in the shared package. The key of the jsonb row
  `branding` is `historySortDirection` as well; a row of an older version keeps
  the key `ticketSortDirection` and is read as long as the new key is missing —
  the next save writes the new key.
- The list of the tickets asks the API for the order of the office
  (**WP-M16-24b**, phase 16): the page asked for the report time and sent the
  direction of the switch under „Darstellung“ with it. The list reads no longer
  `GET /api/v1/settings/display` and asks for `order=priority` without a
  direction — the direction belongs to the history of a ticket.
- The API orders the list of the tickets the way the office wants
  (**WP-M16-24a**, phase 16): `GET /api/v1/tickets` knows the order `priority`
  and it is the default of the staff list now — the open tickets first, then the
  urgency descending (`critical`, `high`, `normal`, `low`), then the nearest
  deadline, then the ticket number. The order `priority` sorted the urgency
  before, but it mixed the closed tickets among the open ones, it ignored the
  deadline and it followed the direction of the query. The order by the deadline
  and the order by the report time keep their direction, the external list keeps
  the order by the report time.
- The list of the tickets is ordered the way the office wants and the switch
  under „Darstellung“ steers the history of a ticket (**WP-M16-24 … WP-M16-24d**,
  phase 16): the office read the switch „Neueste zuerst“ under „Darstellung“ and
  expected the Verlauf of a ticket to follow it — not the list of the tickets.
  The list had followed the switch and was ordered by the report time instead.
  The list at `/tickets` has one order now: the open tickets first, then the
  urgency descending (`critical`, `high`, `normal`, `low`), then the nearest
  deadline, then the ticket number. The switch steers the history of a ticket,
  its instance value is named `historySortDirection` — the key of a row of an
  older version stays `ticketSortDirection` until the next save — and its texts
  name the history.
- The administration shows the localized name and the actions of a row sit behind
  one `…` button (**WP-M16-14 … WP-M16-20d**, out of band in phase 16,
  ADR-0043): the office read the lists of the administration and asked for the
  name of the set language only — „bei allen menüs sollten nur die für die
  eingestellte namen lokalisierten namen angezeigt werden … es kann ja daneben
  ein button mit … sein, er beinhaltet dann ein dropdown mit sachen wie Löschen,
  bearbeiten usw … unter bearbeiten lässt sich ja der key sowie die
  übersetzungstexte aller sprachen anzeigen“. A row of the fault types, of the
  detected errors and of the ticket statuses carried the key, the German and the
  English name next to each other, and every further language would have added
  another column. The rule of ADR-0043: one name per row (the name of
  `i18n.language`, the fallback `de` and then the machine key), the actions of the
  row behind one `…` button (`RowMenu`), the edit with the key and one field per
  language of the entry. The API stays as it is — the web composes the record of
  the languages out of the answer. The rule is decided here; the pages follow in
  WP-M16-15 … WP-M16-20d.
- The administration gets the shared row menu and the helper of the localized name
  (**WP-M16-15**, out of band in phase 16, ADR-0043): `RowMenu`
  (`apps/web/src/components/row-menu.tsx`) is the `…` button of a row — it opens
  the actions of that row and closes on a click beside it, on `Escape` and after
  an action was chosen, a blocked action keeps its reason in its tooltip — and
  `localizedName` (`apps/web/src/lib/localized-name.ts`) answers the name of the
  entry in the language of the interface, the fallback `de` and then the machine
  key. Every list of the administration uses them, so the menu behaves the same
  everywhere.
- The fault types show the name of the language of the interface only
  (**WP-M16-16**, out of band in phase 16, ADR-0043): the list of
  `/admin/text-templates` carried the key, the German and the English name in
  three columns and the actions of the row beside them. The row shows the name
  of the language of the interface, the actions sit behind the `…` button and the
  edit shows the key beside the translation texts.
- The detected errors show the name of the language of the interface only
  (**WP-M16-17**, out of band in phase 16, ADR-0043): the list of
  `/admin/detected-errors` carried the key, the German and the English label in
  three columns. The row shows the name of the language of the interface, the
  actions sit behind the `…` button and the edit shows the key beside the texts
  of both languages. The delete of an archived entry stays blocked and names the
  reason on hover.
- The ticket statuses show the name of the language of the interface only
  (**WP-M16-18**, out of band in phase 16, ADR-0043): the list of
  `/admin/statuses` carried the key, the German and the English name in three
  columns. The row shows the name of the language of the interface, the actions
  sit behind the `…` button and the edit shows the key read-only beside the
  names of both languages — the key of a status stays immutable, the workflow,
  the escalation stages and the tickets reference it.
- The stages of the escalation show the name of the language of the interface
  (**WP-M16-19**, out of band in phase 16, ADR-0043): every stage of
  `/admin/escalation` carried an open editor with a field for the key, one field
  per language, the predecessor and the active switch — and the names of both
  languages stood next to each other in every row. The stage shows one name, the
  actions sit behind the `…` button and the editor opens with „Bearbeiten“. A
  language that arrives later is a field of the editor, not a column of the
  list.
- The groups and the roles carry the row menu (**WP-M16-20a**, out of band in
  phase 16, ADR-0043): the edit of a group and of a role sits behind the `…`
  button of the row now, so every list of the administration behaves the same.
  The system role `admin` keeps its read-only note instead of a menu.
- The users carry the row menu (**WP-M16-20b**, out of band in phase 16,
  ADR-0043): the edit of a colleague and the one-time password sit behind the
  `…` button of the row now.
- The webhooks and the API keys carry the row menu (**WP-M16-20c**, out of band
  in phase 16, ADR-0043): the edit and the delete of a webhook and the revoke
  of an API key sit behind the `…` button of the row; both keep their
  confirmation.
- The readiness pools carry the row menu (**WP-M16-20d**, out of band in phase
  16, ADR-0043): the pool row of `/admin/oncall` shows the name of the pool, the
  editor with the name and the group opens with „Bearbeiten“ and the actions of
  the row — activate and delete — sit in the same menu. A pool with shifts stays
  protected against the delete and names the reason on hover.
- The administration of the detected errors and the update panel follow the accent
  (**WP-M16-10h**, out of band in phase 16): the save of a fault type, the create
  link of a new one, the start of an update and the field labels of the forms
  wear the accent colour of the instance (`bg-accent-600`,
  `hover:bg-accent-700`, `focus-visible:ring-accent-400`); the rose of a failed
  answer and the slate of the reload stay. This closes the last open item of
  phase 16.
- The administration of the channels, of the delivery problems and of the BMAcloud
  pull follows the accent (**WP-M16-10g**, out of band in phase 16): the save of a
  channel, the "alle quittieren" of the delivery problems, the create submit of a
  webhook, the save of the credentials and of the schedule and the "Jetzt
  abgleichen" wear the accent colour of the instance, the text links of the pages
  wear `text-accent-300`; the emerald of the token panel and of the verification,
  the rose of the failures and the amber of the notes stay, and the badge of a
  running pull keeps its blue — it is a state and not a brand (ADR-0036).
- The administration of the keys and of the webhooks follows the accent (**WP-M16-10f**,
  out of band in phase 16): the create links and the save submits of the pages of the
  API keys and the webhooks and the save submit of the dashboard settings wear the
  accent colour of the instance, the slate secondary actions take the accent ring;
  the rose of the revoke, delete and rotate confirmations and the amber note stay.
- The administration of the readiness, of the defaults of the tickets and of the own
  page of a new escalation stage follows the accent (**WP-M16-10e**, out of band in
  phase 16): the primary actions, the create link and the back links of these pages
  wear the accent colour of the instance; the semantic colours of the shift states,
  the warnings and the destructive actions stay.
- The administration of the escalation follows the accent (**WP-M16-10d**, out of
  band in phase 16): the primary actions, the tabs and the create link of the
  escalation administration wear the accent colour of the instance; the add
  buttons keep their slate and take the accent ring, the semantic colours of the
  destructive actions and of the states stay.
- The administration of the statuses follows the accent (**WP-M16-10c**, out of
  band in phase 16): the primary action and the links of the pages of the ticket
  statuses wear the accent colour of the instance; the semantic colours of the
  states and the destructive action stay.
- The administration of the groups and the standard texts follows the accent
  (**WP-M16-10b**, out of band in phase 16): the primary action and the links of
  the pages of the groups and the fault types wear the accent colour of the
  instance; the semantic colours of the states and the destructive action stay.
- The administration of the users and the roles follows the accent (**WP-M16-10a**,
  out of band in phase 16): the primary action and the links of the pages of the
  users and the roles wear the accent colour of the instance; the semantic
  colours of the states and the destructive action stay.
- The escalation page carries the defaults of ADR-0008 (**WP-M14-135**, out of
  band in phase 14): before the settings answer the tab „Fristen“ shows
  168/72/24/8 hours, and a rule without minutes shows the seeded minutes per
  priority. Both fallbacks come from `DEADLINE_HOURS` and
  `DEFAULT_WORKFLOW_ESCALATION_RULES` of the shared package, so they cannot drift
  from the ADR or the seed.
- A failing web push names its cause and the next step (**WP-M14-175**): a DNS
  failure of the push service is `push_dns_failed`, a timeout `push_timeout`, any
  other transport failure `push_unreachable`. The texts of the delivery page name
  the cause and the step for every code (de, en), and `docs/VAPID-SETUP.md` lists
  the codes.

### Fixed

- The workflow E2E expected the audit trail in the wrong order
  (**WP-M16-11d**): the history of the ticket shows the newest entry on top
  (`ticketSortDirection` `desc`), but `apps/web/e2e/workflow.spec.ts` still
  expected the seven events of the trail in the chronological order. Playwright
  compares the elements of a `toContainText` array one by one, so the assertion
  timed out after five seconds in the German and in the English run of the
  check run `v1.2.3` — all seven events were written and visible, only the
  order of the expectation was wrong. The expectation follows the rendered
  direction now. The check run of the version `v1.2.3` stays red, because a
  published tag cannot be changed afterwards.
- The migration of the ticket without an object never arrived (**WP-M18-03**,
  ADR-0042): the reserved object row „Ohne Objekt" carried the uuid
  `00000000-0000-0000-0000-000000000001`, and a uuid of version 4 needs a `4`
  in the version nibble — Postgres refused the insert. The migration
  `0054_ticket_without_object` was missing in the journal as well, so it never
  ran on a fresh database and the column `tickets.object_info_text` was never
  added; every integration test of the API answered `column
"object_info_text" of relation "tickets" does not exist`. The uuid is a
  valid v4 now, the journal registers the migration with a later timestamp and
  the demo seed expects the reserved object. The check runs of the versions
  `v1.2.7` … `v1.2.14` stay red, because they predate the repair and a
  published tag cannot be changed afterwards.

### Removed

- The transition table `ticket_transitions` and its administration page
  `/admin/transitions` are removed (ADR-0041, migration `0053`). A workflow event
  sets its target status in code, and a `status_change` action of an escalation
  stage sets the status directly; the history documents every change. No step
  between two statuses is checked any more. A replayed offline action on a
  ticket in another status is no longer refused with `invalid_transition`.
  ADR-0025 is superseded.

### Added

- The users page shows the groups of a user (**WP-M4-15c**, out of band in phase
  4): a `Groups` column names the groups of every row, read through
  `GET /api/v1/groups` and the member list of every group and sorted by group
  name; the users page has no write access, assigning stays on the groups page.
- The member panel of the groups page (**WP-M4-15b**, out of band in phase 4):
  selecting a group next to its edit form shows its members, a remove button per
  member and an add form with one checkbox per user not yet in the group; the
  writes reuse the member routes of WP-M4-15 and refresh the group and member
  lists, and the three member error codes have their own de/en texts.
- The user-group membership API (**WP-M4-15**, out of band in phase 4):
  `GET`/`POST /api/v1/groups/:id/members` and
  `DELETE /api/v1/groups/:id/members/:userId` list, add and remove the rows of
  `user_groups` behind `user.read`/`user.write`; the add runs in one transaction,
  a duplicate answers `409 membership_exists`, an unknown group or user
  `404 group_not_found`/`404 user_not_found`, and the member count of
  `GET /api/v1/groups` follows the written rows.
- Tests for tickets without an object (**WP-M18-08**, phase 18, ADR-0042): creating through the reserved object arrives with priority `low`, stores `object_info_text` and is counted by the statistics filter `withoutObject: true`; the web picker lists „Ohne Objekt" last and submits the info field.
- Statistics count tickets without an object (**WP-M18-07**, phase 18, ADR-0042): `GET /api/v1/stats/*` gains the filter `withoutObject` — `true` shows only tickets of customers without a contract, `false` only tickets of contract objects; the top-objects list keeps showing the reserved row with its count.
- QR stickers, CSV import and deletion protect „Ohne Objekt" (**WP-M18-06**, phase 18, ADR-0042): a CSV row with the reserved object number is skipped by the import preview, the sticker sheet never offers it for printing, and deleting it answers `422 object_reserved`.
- The internal form offers „Ohne Objekt" (**WP-M18-05**, phase 18, ADR-0042): the object picker pins the reserved row last and, when it is chosen, shows a free text field for the data of the foreign object; the ticket view shows it as „Information zum Objekt".
- The API stores `object_info_text` (**WP-M18-04**, phase 18, ADR-0042): internal tickets carry the free data of a foreign object in `object_info_text`; the object list pins the reserved row „Ohne Objekt" via `pinned` and sorts it last. The form shows it in WP-M18-05.
- The object „Ohne Objekt" and the field `object_info_text` (**WP-M18-03**, phase 18, ADR-0042): a reserved object row (`OHNE-OBJEKT`) stands in for customers without a contract of the installation; tickets keep `object_id NOT NULL` and store the free data of the foreign object in `object_info_text`, arriving with priority `low` from the object's priority deviation. The database column exists; the API and the form follow in WP-M18-04 … WP-M18-05.
- The duty blocks of the readiness are specified (**WP-M20-01**, phase 20,
  ADR-0040): a block spans consecutive weekdays with a daily pattern, so the office
  week „Mo–Do 07:00–17:00, Fr 07:00–12:00“ becomes two shifts instead of five day
  shifts, and a technician duty „Mo–So“ becomes one shift. ADR-0035 is amended for
  the one-weekday window. The implementation follows in WP-M20-02 … WP-M20-06.
- The assignment of the office is planned (**WP-M19-01**, phase 19, ADR-0039): one
  technician per ticket with a status (`offered`, `accepted`, `declined`), a
  configurable assignee pool in the escalation settings, the refusal passes to the
  next pool member, and the user who made the assignment is notified. The work
  packages WP-M19-02 … WP-M19-08 implement it step by step.
- The entries of the house in the ticket history are framed (**WP-M18-01**,
  phase 18, ADR-0038): the office could not tell which rows of the history belong
  to the ticket and which are the chatter of the house — „Benachrichtigung
  gesendet“, the system rows of a firing, „Eskalationsstufe: …“, the line „ntfy ·
  Empfäng: … · Target: …“ and an internal comment sat beside the workflow steps,
  and only the internal comment had a mark. The shared list
  `INTERNAL_TICKET_EVENT_TYPES` of `packages/shared/src/schemas/ticket.ts` now
  names the rows that never leave the office — `internal_comment`, `escalated`,
  `escalation_set`, `escalation_note`, `notification_sent`,
  `notification_failed` — and the ticket view frames each of those rows in the
  colour of the internal entries under „Darstellung“ (`internalCommentColor`,
  default dark red, WP-M14-149d). One list, two consumers: the prepared send
  view and the copied e-mail leave those rows out as well, so a channel, an
  addressee and a target never travel in a document of the customer (v1.1.342).
- The web push card names an incomplete trio on its row (**WP-M15-11**, out of
  band in phase 15): a row that stored only a public key without the private key
  (or the other way round) leaves the values of the `.env` untouched (WP-M14-170)
  — the browser subscribed with one key, the server signed with another and the
  push service refused every send with `403`, while the card looked fine. The card
  of `webpush` warns now while its row is incomplete: the values of the `.env`
  still apply beside the stored part, one generated pair has to be saved together
  or the row has to be deleted (v1.1.340).
- The web push test send never reports success while no device is subscribed
  (**WP-M15-10**, out of band in phase 15): the card answered „Testnachricht
  gesendet." on a server whose VAPID trio was fine — an empty subscription list is
  a no-op of the adapter (§11.15, WP-M7-09), so the click delivered nothing and
  proved nothing. `POST /api/v1/admin/channels/webpush/test` now counts the rows
  of `push_subscriptions` and answers `delivered: false` with the code
  `push_no_subscription` without a single row; the text of the code (de/en) names
  that no browser is subscribed and that a device has to register itself on the
  settings page. The adapter and the no-op of a ticket notification stay as they
  are (v1.1.339).
- The channel card explains a failure with the texts of its channel (**WP-M15-09**,
  out of band in phase 15): the card of the web push answered a failing test send
  with „Der ntfy-Server hat den Code … geantwortet: Prüfen Sie URL und Thema …"
  and any other channel would get the same ntfy sentence — one text namespace
  (`admin.channels.errors`) served all cards, although its texts name the topic,
  the token and the server of ntfy (WP-M14-161d). The card now decides with the
  channel kind: ntfy keeps its texts, every other channel reads the neutral texts
  of the delivery page (`admin.delivery.reasons`), and a code without a text falls
  back to a sentence that names the machine code and points to the log of the API
  and to the page of the delivery problems. The six duplicated push texts of
  WP-M15-08 are gone from `admin.channels.errors` — both pages share the texts of
  `admin.delivery.reasons` now (v1.1.338).
- The channel card names the cause of a failing web push (**WP-M15-08**, out of
  band in phase 15): the office reported a failing test send of the Web Push card
  as „Der ntfy-Server hat den Code push_unreachable geantwortet: Prüfen Sie URL
  und Thema und versuchen Sie es erneut." — the adapter named the cause already,
  but the card translated the code through the texts of the ntfy channel, so an
  unknown code fell back to the ntfy sentence. `admin.channels.errors` gained the
  six texts of the web push (`no_keys`, `vapid_key_mismatch`,
  `push_unauthorized`, `push_rejected`, `push_unreachable`,
  `push_subscription_dead`) in `de` and `en`; each names the cause and the action
  of the operator — the VAPID trio on the card, the registration of the device,
  the egress of the API container — never an endpoint, never a key (v1.1.337).
- Every readiness pool keeps its own duty times (**WP-M15-07**, out of band in
  phase 15): the duty windows moved from the global setting
  `oncall.weekly_windows` to the pool (`oncall_pools.weekly_windows`), so
  „Verwaltung" and „Servicetechniker" can run different shift times at the same
  time. `/admin/oncall` gained the block „Dienstzeiten je Pool"; the migration
  copies the stored global windows once into every active pool. The global
  continuous plan (week start, start time, duration) stays the fallback for a
  pool without windows. The „Standard-Pool" is now labelled as what it is — the
  pool for ticket offers and the dashboard tile — and carries a hint that it is
  not a duty-time setting.
- The operator guide of the web push names the diagnosis (**WP-M14-173**, out of
  band in phase 14): `docs/VAPID-SETUP.md` gained the section „Wenn nichts
  ankommt: die Diagnose" — the command that reads the log of the failed sends,
  the table of the codes of the channel (`push_unauthorized`, `push_unreachable`,
  `push_rejected`, `vapid_key_mismatch`, `push_subscription_dead`, `no_keys`)
  with the cause and the action for each of them, the check of the egress from
  the API container and the check of the configuration of the channel against
  the `.env`. The section „Schlüssel erneuert: die Geräte müssen sich neu
  anmelden" names the way back after a renewal of the keys (v1.1.333).
- The device registers itself again when the key of the server changed
  (**WP-M14-172**, out of band in phase 14): after the server renewed its VAPID
  keys, no push message arrived any more and the user could not repair it — a
  subscription belongs to the key it was created with, the browser keeps the
  subscription of the old key pair and `subscribe()` returns it instead of a
  new one, so the push service refused every send for it (`403`). The card of
  the settings page compares the key of the browser with the key of the server,
  names the device („Der Schlüssel des Servers wurde erneuert — dieses Gerät
  muss neu angemeldet werden.") and registers it again: the old subscription is
  unsubscribed in the browser, its endpoint is deleted on the server and the
  device registers itself with the key of the server (v1.1.332).
- A failing web push names its cause (**WP-M14-171**, out of band in phase 14):
  every failed delivery of the channel showed the same code `send_failed`, so
  the operator could not tell a rejected key from an unreachable push service
  from a device that is gone. The codes of the adapter now name the cause:
  `vapid_key_mismatch` when the public key does not belong to the private key
  (the pair is checked before the request), `push_unauthorized` for the `401`
  and the `403` of the push service, `push_rejected` for another answer of the
  service and `push_unreachable` for a request without an answer — the message
  names the errno of the transport (`ENOTFOUND`, `ETIMEDOUT` …), never the
  endpoint of a device and never a key. The page of the delivery problems shows
  the cause in German and in English (v1.1.331).
- The web push sends with one VAPID trio (**WP-M14-170**, out of band in phase
  14): the office reported that the web push of the instance delivered nothing
  — every send of the channel failed and the delivery page named the code
  `send_failed`. The browser subscribed with the public key of the effective
  configuration while the server signed every send with the keys of the
  environment alone: as soon as the two differ, the browser holds a
  subscription of a key pair the server does not own, the push service answers
  `403` and every delivery fails. The VAPID trio is now one value — the row of
  the administration wins over the environment as a whole, a row that carries
  only a part of it leaves the trio of the environment untouched — and the
  browser, the administration and the send always see the same key (v1.1.330).
- The interface has one server-wide accent colour, the inbox sits in the menu
  and the shell fits a phone (**WP-M16-00 … WP-M16-05**, phase 16, ADR-0036):
  the office asked for a facelift of the whole interface — „mach die akzentfarbe
  im menü unter darstellung serverweit einstellbar, verbessere die Ansicht auf
  dem mobilgerät und rücke die Benachrichtungs glocke den button zum menü dazu
  neben den button für Bereitschaft“. The accent colour of the interface — the
  active menu entry, the links of the settings menu, the focus ring, the badge of
  the unread messages — is no longer a Tailwind step of the build but a value of
  the instance: `accentColor` of the `branding` settings row, a hex value the
  administration sets under „Darstellung“ next to the colour of the internal
  comment, default `#0ea5e9` — the blue the interface painted before. The shell
  writes it into the CSS custom property `--brand-accent`, `styles.css` derives
  the ramp `--color-accent-300 … --color-accent-700` with `color-mix()` and the
  interface classes paint `*-accent-*`; the light theme mixes the same colour
  towards black. The bell of the unread messages leaves the action cluster of the
  header and becomes an entry of the header menu right after the readiness entry,
  so tickets, statistics, readiness and inbox live in one tab strip. The shell of
  a phone gets a compact identity row, a tab strip that scrolls horizontally only
  with 44 px targets that reach to the edge of the screen, and the safe areas of a
  notch (WP-M16-05, v1.1.325). The primary action of a page wears the accent as well
  (WP-M16-08, v1.1.328; WP-M16-09, v1.1.329): the buttons of the ticket list, of the ticket view, of the
  internal creation, of the readiness, of the object pages and of the personal settings
  are painted with the colour of the instance instead of the fixed blue of the build. The public report form, the status page and the printed stickers keep the
  default blue (ADR-0036). The contracts and the routes of the accent colour are
  implemented (WP-M16-01, v1.1.315): `accentColor` travels in the `branding` row,
  the branding route keeps a stored colour when the body carries none and answers
  the default `#0ea5e9` before anything is configured, and `GET
/api/v1/settings/display` answers it beside the colour of the internal comment. The page of the Darstellung
  gets the field (WP-M16-02, v1.1.317): „Akzentcolor“ with its own swatch,
  prefilled from the instance, and one save writes the whole row — a colour that
  is no hex value never leaves the browser. The inbox of the unread messages leaves
  the action cluster of the header and becomes an entry of the header menu right after
  the readiness entry with its badge (WP-M16-04, v1.1.324), so tickets, statistics,
  readiness and inbox live in one tab strip. The shell paints it (WP-M16-03,
  v1.1.318): the saved hex value travels into the CSS custom property
  `--brand-accent` on the root of the shell, `styles.css` derives the ramp
  `--color-accent-300 … --color-accent-700` from it and the active menu entry,
  the links of the settings menu, the settings gear and their focus rings paint
  the accent classes instead of the fixed Tailwind blues. Each colour under
  „Darstellung“ also gets a colour picker (WP-M16-06): the browser picker of
  `input type="color"` sits beside the hex field of the internal comment colour
  and of the accent colour, is prefilled with the stored colour and writes the
  picked tone into the same state as that field — the colour that was changed
  last is the colour the save writes, and a colour that is no hex value still
  never leaves the browser.
- The recipient of an escalation decides over which way it arrives
  (**WP-M17-00 … WP-M17-03**, phase 17, ADR-0037): the office read the
  escalation administration and asked — „das ziel ist eine person, der
  übertragungsweg eine andere geschichte!“. The target select of a `notify`
  action carried the empty entry „Kanäle der Installation“ next to the people,
  and the dispatcher delivered a targeted escalation over ntfy only — and only to
  a recipient who had ticked ntfy for `ticket.escalated` in their own settings:
  a technician with Telegram received nothing, a technician who never touched
  the selection received nothing, silently. The target answers the _who_, the
  selection of the recipient answers the _how_: an escalation that names a
  technician, a readiness pool or the assignees of the ticket writes one row per
  recipient and per channel that recipient selected; a recipient without a
  selection keeps their own ntfy topic, and the channels of the installation
  belong to the `notify` action without a target — the broadcast. The dispatcher
  writes the rows (WP-M17-01): one per recipient and per channel that recipient
  selected, the personal fallback on the own ntfy topic for a recipient without
  a selection — the message is no longer lost when nobody touched the settings. The
  administration separates the two decisions (WP-M17-02): the target select
  names a person — the empty entry reads as the broadcast of the installation —
  and the channels of the installation disappear as soon as a target is named,
  because the way belongs to the recipient. The own page names the rule
  (WP-M17-03): the selection decides over which way a notification arrives, the
  escalation rule decides to whom an escalation goes — and the row of the
  escalation says that an escalation which addresses you arrives over your
  selection, without a selection over your own ntfy topic.
- The readiness knows a duty window per weekday (**WP-M15-01 … WP-M15-05**,
  phase 15, ADR-0035): the plan of a pool with office hours is expressible.
  The office reported that the shift of the pool „Verwaltung" — on Monday from
  07:30 to 17:00 and on Friday from 07:00 to 12:00 — could not be mapped,
  because the settings knew a week start, a start time and a duration in days
  and therefore no end of a duty at all. The new setting
  `oncall.weekly_windows` carries one window per weekday with a start and an
  end in `Europe/Berlin`; a stored window makes the window plan the plan, and
  without a window the continuous plan stays as it is. Every window is a shift
  of its own — state, technician, confirmation, swap and the personal iCal
  feed — and outside the windows there is no on-call person, so the offer of a
  ticket goes to the group. The windows create new shifts; the shifts of the
  continuous plan keep their times until the admin deletes them.
- The badge of the delivery problem is a link (**WP-M14-161c**, out of band in
  phase 14): the office reported the badge „Zustellung gestört (1)" of the
  settings menu — a text without a destination that counted the channels of the
  whole history of the outbox and therefore never went away. The badge is now
  the link to the page `/admin/delivery` and counts the **open** problems — the
  channels with a failure nobody quit: a quit problem is silent and a failure
  after the quittature brings the badge back. The settings menu gained the
  entry „Zustellungsprobleme" (v1.1.286).
- The delivery problems have a page (**WP-M14-161b**, out of band in phase 14): the
  page `/admin/delivery` names the channels whose delivery failed — the number
  of the failed deliveries, the ones nobody quit, the time of the last failure,
  the machine code and the name of the user that quit the problem — and lists
  the messages that never arrived with their ticket. `notification.write` quits
  a problem there, `notification.read` reads the problems (v1.1.285).
- The delivery problems of the channels are quittable (**WP-M14-161a**, out of band
  in phase 14): the office reported the badge „Zustellung gestört (1)" of the
  settings menu — a text without a destination that counts the channels of the
  whole history of the outbox and never goes away. The API of the delivery
  problems (`GET /api/v1/notifications/delivery`, `notification.read`) names the
  failing channels with the time of the last failure, the machine code of the
  failure and the messages that never arrived; `POST
/api/v1/notifications/delivery/acknowledge` (`notification.write`) quits a
  problem: the acknowledgement stores the _time_ of the quittature (the
  `settings` row `notifications.delivery_acknowledged`), so every failure after
  it opens the problem again — a solved problem stays solved and a new one is
  never silent (v1.1.283).
- The new escalation stage has a page of its own (**WP-M14-169**, out of band in
  phase 14): the input mask „Stufe hinzufügen" is not glued below the list of the stages
  of the chain any more, the list offers a button that opens the page
  `/admin/escalation/stages/new`. The page needs `settings.write` and writes the chain
  with the new stage. The rules, the actions and the editor of the chain stay where
  they were (v1.1.297).
- The new readiness pool has a page of its own (**WP-M14-168**, out of band in
  phase 14): the input mask „Pool anlegen" is not glued below the list of the pools
  any more, the list offers a button that opens the page `/admin/oncall/pools/new`. The
  page needs `oncall.admin` and returns to the readiness administration after the
  pool is created. The shifts, the members and the settings stay where they were
  (v1.1.296).
- The new workflow step has a page of its own (**WP-M14-167**, out of band in
  phase 14): the input mask „Übergang anlegen" is not glued below the table of the steps
  any more, the table offers a button that opens the page `/admin/transitions/new`.
  The page needs `settings.write` and returns to the table after the step is created.
  The editing of a step and the removal stay where they were (v1.1.292).
- The new status has a page of its own (**WP-M14-166**, out of band in phase
  14): the input mask „Status anlegen" is not glued below the table of the statuses
  any more, the table offers a button that opens the page `/admin/statuses/new`. The
  page needs `settings.write` and returns to the table after the status is created.
  The editing of a status and the removal stay where they were (v1.1.291).
- The new webhook has a page of its own (**WP-M14-165**, out of band in phase
  14): the input mask „Neuen Endpunkt anlegen" is not glued above the list of the
  endpoints any more, the list offers a button that opens the page
  `/admin/webhooks/new`. The page needs `settings.write` and shows the signing
  secret after the endpoint is created — the server answers it only once (v1.1.290).
- The new API key has a page of its own (**WP-M14-164**, out of band in phase
  14): the input mask „Neuen Schlüssel anlegen" is not glued above the list of the keys
  any more, the list offers a button that opens the page `/admin/api-keys/new`. The
  page needs `apikey.write` and shows the one-time panel with the plaintext token
  after the key is created — the server answers the token only once (v1.1.288).
- The new detected error has a page of its own (**WP-M14-163**, out of band in
  phase 14): the input mask „Festgestellten Fehler anlegen" is not glued above the
  list of the catalog any more, the list offers a button that opens the page
  `/admin/detected-errors/new`. The page needs `settings.write`, links back to the
  list and returns to the list after the error is created. The editing, the archiving
  and the delete stay where they were (v1.1.285).
- The new fault type has a page of its own (**WP-M14-162**, out of band in
  phase 14): the input mask „Störungsart anlegen" is not glued above the list of the
  fault types any more, the list offers a button that opens the page
  `/admin/text-templates/new`. The page needs `settings.write`, links back to the list
  and returns to the list after the fault type is created. The editing, the
  archiving and the delete stay where they were (v1.1.281).
- The new group has a page of its own (**WP-M14-160**, out of band in phase 14):
  the input mask „Gruppe anlegen" is not glued below the list of the groups any
  more, the list offers a button that opens the page `/admin/groups/new`. The
  page needs `user.write`, links back to the list and returns to the list after
  the group is created. The editing of a group stays where it was (v1.1.280).
- The new role has a page of its own (**WP-M14-159**, out of band in phase 14): the
  input mask „Rolle anlegen" is not glued below the list of the roles any more,
  the list offers a button that opens the page `/admin/roles/new`. The page needs
  `role.write`, links back to the list and returns to the list after the role is
  created. The grant editor of a role stays where it was (v1.1.279).
- The new user has a page of its own (**WP-M14-158**, out of band in phase 14): the
  input mask „Benutzer anlegen" is not glued below the list of the users any more,
  the list offers a button that opens the page `/admin/users/new`. The page needs
  `user.write`, links back to the list and returns to the list after the user is
  created. The editing of a user stays where it was (v1.1.264).
- The readiness calendar marks the current day specially (**WP-M14-156**,
  out of band in phase 14): the office asked whether the current day is
  marked specially. The cell of the **Berlin calendar date of now** keeps its
  state colour and gains a ring and a semibold date number — today without a
  shift is still ringed, so the gap of today is visible at a glance. The hint
  of the calendar (`oncall.readiness.hint`) names the marker in `de` and `en`.
- The browser can install the app again (**WP-M14-157**, out of band in phase 14):
  the web manifest now carries a **192 px and a 512 px** PNG icon of the logo
  centred on a square canvas (`apps/web/public/pwa-192x192.png`,
  `apps/web/public/pwa-512x512.png`), declared by `pwaIcons` in
  `apps/web/src/pwa-manifest.ts` — before it had one 128 × 120 px icon with
  `sizes: "any"`, and Chrome and Edge need both sizes before they show the install
  chip or fire `beforeinstallprompt`. The web image serves
  `manifest.webmanifest` as `application/manifest+json` (the default `mime.types`
  of nginx has no entry for the extension). A test reads the PNG header, so a
  declared size can no longer drift away from the asset. The stack still serves
  plain HTTP: over an LAN IP or an unsecured domain no browser offers an install
  at all, TLS stays the task of the deployment (`docs/DEPLOYMENT.md` §HTTPS).
- The dashboard page is gone and the start page is the ticket list (**WP-M14-155**,
  out of band in phase 14): the root route redirects to `/tickets`, the header menu
  names the ticket list, the statistics and the readiness, and the former dashboard
  start page with its live hook is removed. The wall display shows two sides — the
  latest reports on the left and the statistics on the right — and the snapshot
  contract carries `recentTickets`, twelve latest reports by `reported_at`, without
  test and suspected-spam tickets. Statistics no longer print 60 minutes or more as
  minutes: they convert the value to hours with at most one decimal (v1.1.263).
- The shift history shows who did what and when (**WP-M14-154**, out of band in
  phase 14): every shift carries its append-only history — created, assigned by
  whom to whom, published, confirmed, declined with the reason, and every swap
  step, each with its local time. `GET /api/v1/oncall/shifts/:id/history`
  (`oncall.read`) answers the named fields only. A click on a shift in the
  readiness calendar or on an own shift opens the dialog with the state, the
  pool, the period, the technician and the history; the `oncall.read_names` gate
  stays. The chain splits into WP-M14-154a (the route) and WP-M14-154b (the
  dialog).
- The ticket history names the escalation and the notification (**WP-M14-152**,
  out of band in phase 14): an escalated ticket shows the **display name** of the
  stage that fired — read from the stage chain of the administration — and the
  entry of the first stage is spared, because the report entry already says that
  the ticket arrived. A „Benachrichtigung gesendet“ row names the channel, the
  addressee of the message and the target the escalation action was configured
  for (the readiness pool or the user), next to the rule and the stage that
  queued the row. No topic, token, address or contact value enters the payload.
  The decision splits into WP-M14-152a, WP-M14-152b and WP-M14-152c.
- The readiness calendar names the technician of every shift (**WP-M14-151**, out
  of band in phase 14): the calendar range `GET /api/v1/oncall/shifts` answers the
  display data of the technician of a shift next to the shift, and the readiness
  calendar reads the name from the shift instead of resolving it over the members
  of the pool. A shift whose technician is no member of its pool read „nicht
  besetzt" before and an admin could not read who has the readiness when; now the
  row names the technician, and a shift with a technician is never called „nicht
  besetzt" any more (ADR-0032).
- The internal comment never leaves the office (**WP-M14-149**, out of
  band in phase 14): the comment function of the ticket view gains a second
  kind of comment — the internal comment. It is never printed and never sent
  to the customer with the prepared send view, it has its own permission key
  `ticket.comment.internal`, which the administration grants to the colleagues
  who may write it, and it is recognisable at a glance by a dark red
  background whose colour the administration configures under „Darstellung“
  (ADR-0034). The decision splits into seven work packages; the chain is closed:
  the key, the API, the prepared send view, the settings, the page of the
  Darstellung, the offline queue and the ticket view are implemented
  (v1.1.251, v1.1.254 … v1.1.262).
- The catalogue knows the key of the internal comment (**WP-M14-149a**, out
  of band in phase 14): the permission catalog of
  `packages/shared/src/permissions.ts` gains the key `ticket.comment.internal` —
  the right to write the internal comment. The key belongs to no default role:
  the administration grants it to a role or to a colleague, `admin` holds it
  through the catalogue (ADR-0034).
- The API writes the internal comment (**WP-M14-149b**, out of band in
  phase 14): the route `POST /api/v1/tickets/:ticketNo/comments/internal` sits
  behind the key `ticket.comment.internal` — a route of its own, because
  `requirePermission` has OR semantics and a flag in the body would let every
  colleague with `ticket.comment` write the note. The event of the trail
  carries the type `internal_comment`; the write runs through
  `applyInternalAction`, so the receipt of the idempotency key works as it does
  for the other internal writes (ADR-0034).
- The prepared send view leaves the internal comments out (**WP-M14-149c**, out
  of band in phase 14): the view is the printout of the ticket and the source
  of the HTML that goes into the e-mail program of the customer, so its history
  leaves the internal comments out — the note of the colleagues is neither
  printed nor copied into the e-mail. The filter uses the predicate of the
  shared contract, so one list names the event types that never reach the
  customer (ADR-0034).
- The settings know the colour of the internal comment (**WP-M14-149d**, out
  of band in phase 14): the row of the branding carries the colour of the
  internal comment, and the new route `GET /api/v1/settings/display` answers
  it for the ticket view. The route sits behind `ticket.read` and not behind
  `settings.read` — a colour is no secret. A row without the field answers the
  default of the server, a dark red (ADR-0034).
- The colour of the internal comment under „Darstellung“ (**WP-M14-149e**, out of
  band in phase 14): the page of the Darstellung gains the field of the colour
  — a text field with the hex value and a swatch that shows it. The save sends
  it with the company name, the title switch and the logo, so one save writes
  the whole row. A colour that is no hex value never leaves the browser
  (ADR-0034).
- The offline queue carries the internal comment (**WP-M14-149f**, out of band
  in phase 14): the queue carries the kind `internal_comment`, the replay posts
  it to its own route, and the hook of the queue knows the kind. The note is
  never queued as a normal comment — a normal comment is printed with the
  prepared send view. The predicate of the service worker matches the route of
  the internal comment as well, so the note shows up in the history at once
  (ADR-0034).
- The ticket view writes and shows the internal comment (**WP-M14-149g**, out of
  band in phase 14): the composer gains the checkbox of the internal comment —
  only with the key `ticket.comment.internal`. The checkbox changes the write,
  the field and the entry of the note in the history carry the colour of the
  instance, and the text colour follows the brightness of the background, so
  the note is recognisable at a glance and stays readable (ADR-0034).
- The assignment names a technician and the notification reaches him
  (**WP-M14-150**, out of band in phase 14): the escalation of ADR-0033 knows
  two more targets. The action „Ticket zuweisen“ may name one technician of the
  installation beside a readiness pool and a user group, and the action
  „Benachrichtigung“ may address the technician of the ticket — the target
  `assigned` reaches the assignees of the ticket, that is the technician the
  escalation assigned and the technician who took the ticket himself after an
  offer. The spec, the ADR and the split of the chain (WP-M14-150a …
  WP-M14-150d) are written; the implementation follows in the children.
- The assignment names one technician and the notification reaches the
  technician of the ticket (**WP-M14-150a**, out of band in phase 14): the
  target of the action „Ticket zuweisen“ may name one technician of the
  installation (`user`) beside a readiness pool and a user group, and the
  target of the action „Benachrichtigung“ may be `assigned` — the assignees of
  the ticket, that is the technician the escalation assigned and the
  technician who took the ticket himself after an offer. The dispatcher reads
  the assignees when the rule fires; a ticket without an assignee reaches
  nobody (ADR-0033).
- The assignment names one technician (**WP-M14-150b**, out of band in phase
  14): the distribution of the escalation knows the target kind `user` — one
  technician of the installation. The technician becomes an assignee of the
  ticket and is notified on his own ntfy topic; an offer names him in
  `offered_to_user_id`, so the ticket waits for him. A deactivated account is
  nobody: the distribution changes nothing (ADR-0033).
- The technician who takes the ticket himself is its assignee
  (**WP-M14-150c**, out of band in phase 14): the `claimed` and the `accepted`
  step of the workflow write the row of `ticket_assignees` in the transaction of
  the step. A ticket that a technician claimed after an offer or that he
  accepted now carries him as the assignee — the target `assigned` of the
  notification action reaches him. A system action writes no row: the
  escalation writes its own rows (ADR-0033).
- The administration names the technician and the assigned recipient
  (**WP-M14-150d**, out of band in phase 14): the action „Ticket zuweisen“ of
  the escalation administration offers the kind „Benutzer“ beside the
  readiness pool and the user group, so the office can name one technician with
  his name. The action „Benachrichtigung“ offers the kind „Zugewiesener
  Techniker“: the recipient is the technician of the ticket, so the target
  select is replaced by a hint and the action is saved without an id
  (ADR-0033).
- The administration offers the pool in the condition (**WP-M14-147d**, out of
  band in phase 14): the field „Bereitschafts-Schicht" of a condition offers
  the readiness pools of the installation with their names, and the value of a
  leaf is written typed — a single value for `eq` and `ne`, a list for `in` and
  `notIn`. A condition with a uuid or a boolean could not be saved before.
- The administration hands the one-time password over (**WP-M14-148f**, out
  of band in phase 14): the user management gains the action „Neues Passwort“.
  The action asks before it replaces a password, the answer opens the panel
  with the one-time password and a button that copies it into the clipboard. The
  password is shown once, because the server answers it once. The list names the
  colleagues who still hold a one-time password.
- The colleague sets his own password (**WP-M14-148e**, out of band in
  phase 14): an account whose password is a one-time password sees the form of
  the own password instead of the app — the one-time password is replaced by a
  secret that only the colleague knows. The repetition must match before the
  request leaves the browser; the server knows only the one password.
- The administration sets the one-time password (**WP-M14-148d**, out of band
  in phase 14): the route `POST /api/v1/users/:id/password` lets the
  administration set the password of a colleague. The server generates it — 20
  characters without the ambiguous `O`, `0`, `I`, `l` and `1` — and answers the
  plaintext exactly once. The account carries the flag of the open password
  change, and the sessions of the account die with the secret.
- The configuration service checks the pool of the condition (**WP-M14-147c**,
  out of band in phase 14): a condition that names a readiness pool which does
  not exist answers `400 invalid_target` with the field path of the condition —
  a readiness pool of a deleted calendar cannot silence a rule by accident.
- The session knows the open password change (**WP-M14-148c**, out of band in
  phase 14): the session reads the flag of the one-time password per request,
  so a reset takes effect without a new login. While the flag is set, every
  guarded route answers `403 { code: 'password_change_required' }` — the
  account may log in, but it may not work before the user sets a password of
  their own. `GET /api/v1/me` and `PATCH /api/v1/users/me` stay reachable; the
  own password clears the flag and ends the sessions of the other devices.
- The engine reads the readiness (**WP-M14-147b**, out of band in phase 14): the
  scan of the escalation reads the pools with a staffed shift once per minute
  and the condition „Bereitschafts-Schicht" matches a pool of them. A
  notification with a readiness pool as its target reaches the technicians who
  have a shift in that pool — the members of the pool without a shift receive
  nothing (ADR-0030).
- The contracts of the open password change (**WP-M14-148b**, out of band in
  phase 14): the answer of the login and of `GET /api/v1/me` and the row of the
  user list carry the flag `mustChangePassword`, and the answer of the reset
  carries the plaintext of the one-time password as `temporaryPassword`. The
  flag defaults to `false`, so a caller that does not know it yet stays valid.
- The column of the open password change (**WP-M14-148a**, out of band in phase
  14): the table `users` gains the flag `must_change_password` — boolean, not
  null, default `false`. The flag marks an account whose password is a
  one-time password; the migration touches no row, because an installed
  account holds a password of its own (migration `0051`).
- The condition of the readiness shift in the shared contract (**WP-M14-147a**,
  out of band in phase 14): the conditions of a rule gain the field `shift` with
  the uuid of a readiness pool, and the facts of a ticket gain the pools that
  are staffed at that moment. A pool with a shift matches, a pool without one
  does not, and without the readiness of the scan the field never matches.
- The administration sets a new password for a colleague (**WP-M14-148**, out
  of band in phase 14): the user management was missing a way to hand a new
  colleague an account without inventing a password for them. The server
  generates a one-time password, the administration copies it into the
  clipboard and hands it over; the colleague replaces it at the first login
  with a secret of his own, and every guarded route stays closed until he
  does (ADR-0031). The spec and the decision are written; the implementation
  follows in WP-M14-148a … WP-M14-148f.
- The readiness shift becomes a condition of the escalation (**WP-M14-147**, out
  of band in phase 14): the conditions of the escalation stages gain the field
  „Bereitschafts-Schicht" with the readiness pool as its value, and a
  notification with a readiness pool as its target reaches the technicians who
  have a shift and not the whole standby team (ADR-0030). The spec and the
  decision are written; the implementation follows in WP-M14-147a … WP-M14-147d.
- The inbox asks the server about this device (**WP-M14-146**, out of band in
  phase 14): a browser whose device the server does not know receives no push
  message, and the inbox of WP-M14-143 stayed silent because the browser itself
  holds a subscription. The page asks the server about the endpoint of this
  browser and names that case with its own text and the link to the setup page,
  where the card registers the device again.
- The card asks the server about this device (**WP-M14-145**, out of band in
  phase 14): „Dieses Gerät ist angemeldet.“ was the answer of the card as soon
  as the browser held a subscription — even when the server had no row for it
  and no push message could ever arrive. The card asks the server about the
  endpoint of this browser and names the device as registered only while the
  server confirms it; a device the browser holds and the server does not know
  gets its own line and the register action.
- The server answers whether it holds the device of this browser
  (**WP-M14-144**, out of band in phase 14): the route
  `POST /api/v1/notifications/accounts/webpush/check` tells the browser
  whether the server still knows its device. The browser knows its own
  subscription, the server knows its rows — only both together say whether a
  push can arrive. The endpoint travels in the body of the request and never
  in an answer.
- The inbox asks this browser (**WP-M14-143**, out of band in phase 14): the
  hint of the web push no longer claims that the browser is not enabled while
  nobody asked it. The page reads the state of the browser from the probe and
  names the cause it found — a browser without a push manager, a blocked
  permission, a browser without a subscription or a server without a VAPID key
  get their own text; a server without a key is named without a link, because
  the user cannot fix that. The German texts replace the English sentence of
  WP-M14-128.
- The inbox of the notifications carries the filter of the administration
  (**WP-M14-141c**, out of band in phase 14): a role with the permission
  `notification.read_all` sees above the list the addressee, the channel, the
  event, the state of the delivery and the unread messages; every row names its
  addressee. Without the permission the page stays the personal inbox of the
  user — the own messages only.
- The inbox of the notifications can be filtered for the administration
  (**WP-M14-141b**, out of band in phase 14): the route
  `GET /api/v1/notifications/messages` reads the filters of the addressee, the
  channel, the event, the state of the delivery and the unread messages. With the
  permission `notification.read_all` the answer holds the messages of every
  user, every row names its addressee and the answer lists the addressees with
  the number of their messages. Without the permission the inbox stays personal —
  the own messages, no addressee and `403 forbidden` for the messages of
  another user.
- The browser answers for its own push subscription (**WP-M14-142**, out of
  band in phase 14): the web-push UI claimed a state of the browser that
  nobody had asked — the card named a device as registered after one local
  subscription, the inbox named the browser as not enabled from the device
  count of the account. The new module `apps/web/src/lib/web-push.ts` holds one
  probe that asks this browser for its own push subscription and names the
  state it found: no push manager at all, a blocked permission, a registered
  device, a browser without a subscription or a browser that did not answer. The
  card of the settings page reads that probe instead of its own check, so a
  device is named as registered only while the browser says so.
- The messages of other users have a permission of their own (**WP-M14-141a**,
  out of band in phase 14): the catalogue gains the key `notification.read_all`,
  it belongs to no default role — the administration assigns it to a role over
  the role API, `admin` holds it through the catalogue. The shared contracts
  learn the filter of the message list (the addressee, the channel, the event,
  the state of the delivery, the unread messages), the addressee of a row and
  the list of the addressees with the number of their messages.
- The admin sees which message arrived at which user (**WP-M14-141**, out of
  band in phase 14): the inbox of a user stays personal — the page
  `/notifications` and the bell show and count only the own messages. A second
  view on the same page answers the question of the office: with the new
  permission `notification.read_all` the route `GET /api/v1/notifications/messages`
  reads the filters of the addressee, the channel, the event, the state of the
  delivery and the unread messages, and every row names its addressee. The key
  belongs to no default role: the administration assigns it to a role over the
  role API, `admin` holds it through the catalog. Without the key the answer
  stays the own messages and a request for the messages of another user answers
  `403 forbidden`.
- The internal report form starts from the priority of the object
  (**WP-M14-134i**, out of band in phase 14 — **ADR-0029**): picking an object
  takes the effective priority of that object into the select of the priority —
  the user may still choose another one.
- The standard values have their own entry in the menu of the administration
  (**WP-M14-134h**, out of band in phase 14 — **ADR-0029**): the route
  `/admin/defaults` opens the page of the standard priority and of the
  deviations.
- The administration shows the standard and the deviations
  (**WP-M14-134g**, out of band in phase 14 — **ADR-0029**): the new page of the
  administration shows the standard priority of the instance and the list of
  the objects whose priority differs from it; the standard is written with one
  request, the write also deletes the deviations that no longer deviate.
- The object form carries the priority of the object (**WP-M14-134f**, out of
  band in phase 14 — **ADR-0029**): the create and the edit form carry the
  field "Priorität" with the option "Standard" and the four priorities. The
  edit form shows the stored deviation — an object that follows the standard of
  the instance shows "Standard".
- A new ticket takes the priority of its object (**WP-M14-134e**, out of band in
  phase 14 — **ADR-0029**): the internal report keeps the explicit choice of the
  user, a request without a priority takes the deviation of the object, and the
  QR report always takes the deviation of its object — else the standard of the
  instance. The deadline of the ticket follows that priority.
- The routes answer the standard and the list of the deviations
  (**WP-M14-134d**, out of band in phase 14 — **ADR-0029**):
  `GET/PUT /api/v1/settings/ticket-defaults` reads and replaces the standard
  priority, `GET /api/v1/settings/ticket-defaults/overrides` lists the objects
  whose priority differs from it. The `PUT` deletes the deviations that no
  longer deviate — the table holds only what differs from the standard.
- The service reads and writes the deviation of an object
  (**WP-M14-134c**, out of band in phase 14 — **ADR-0029**): the new module
  `apps/api/src/objects/priority.ts` knows the standard
  (`ticket.default_priority`), the stored deviations and the pruning of the
  rows that no longer deviate. The object summary carries the effective
  priority and the stored deviation, the object write accepts `priority`
  (`null` removes the deviation) and the external API sets no deviation — the
  priority is a decision of the office.
- The contracts of the standard priority and of the deviations
  (**WP-M14-134b**, out of band in phase 14 — **ADR-0029**): the shared package
  knows the schema of the priority (`ticketPrioritySchema`), the standard of
  the instance (`ticketDefaultsSchema`) and one deviation of an object
  (`objectPriorityOverrideSchema`, `objectPriorityOverrideListSchema`).
- The table of the priority deviations (**WP-M14-134a**, out of band in phase 14
  — **ADR-0029**): migration `0050_object_priority_overrides.sql` adds the table
  `object_priority_overrides` — the `object_id` is the primary key and points at
  the uuid of the object with `ON DELETE CASCADE`, `priority` carries the check
  over the four priorities. The table holds only the objects whose priority
  differs from the standard; a row that equals the standard is not stored.
- The priority of the object deviates from the standard (**WP-M14-134**, out of
  band in phase 14 — **ADR-0029**): the office asked for the priority per
  object and for the standard values in the administration. The standard
  priority is the setting `ticket.default_priority` (default `normal`), the
  deviations live in the parallel table `object_priority_overrides` and hold
  only what differs from the standard — a value that equals the standard
  removes the row, and changing the standard deletes the rows that no longer
  deviate. The effective priority of an object is its deviation, else the
  standard; the object summary carries both. A new ticket takes the deviation:
  the internal form preselects it, the QR report has no other choice, and the
  explicit choice of the internal user still wins. The chain runs in
  WP-M14-134a … WP-M14-134i.
- The names of the readiness calendar belong to a role (**WP-M14-131**, out of
  band in phase 14): the office asked that the names of the technicians in the
  readiness calendar are visible to the admins and to nobody else — or to a role
  that the administration switches on. The new permission key
  `oncall.read_names` joins the catalog of
  `packages/shared/src/permissions.ts`; the `admin` role holds it and every
  custom role can take it over the role API. The gate in the web app follows in
  **WP-M14-132**.

### Changed

- The send view button of the ticket detail shows a clean paper plane (out of
  band): the header icon was the Lucide "send" glyph (`m22 2-11 16-7-12 22-4z`),
  whose nose overshoots the 24 grid and whose outline crosses itself, so the
  browser clipped it and the plane read as a broken bowtie. The button now draws
  the **Feather "send"** icon (MIT): a concave paper-plane outline and its crease
  line, both fully inside the 24 grid, same 2 px stroke and round joins as the
  other icons of the header (v1.1.340).
- The milestones of the ticket view are buttons next to each other
  (**WP-M14-153**, out of band in phase 14): the „Workflow Stufen" of the ticket
  detail was a pulldown menu, and on a touch screen the milestone lay one step
  away behind it. Every stage the ticket can still reach (`availableStages`) is a
  button now, and the confirmation of a milestone — the number of the work
  order, the result of the acknowledge — stands **below** the buttons instead of
  above the control that opened it. The wording stays the wording of the former
  selection, so no new text is needed.
- A malformed ticket number is still rejected at every entry point
  (**WP-M14-129c**, out of band in phase 14 — **ADR-0027**): the widening of the
  format guard of the `:ticketNo` path parameter (WP-M9-29, SEC-015) knows both
  shapes now — the year-free `ST-0001` and the legacy `ST-2026-0001` — and still
  filters every malformed number before the lookup. The new integration spec
  proves it for the detail, comment, workflow, work-order and delete routes.
- A ticket number of the yearly counter still resolves through the API
  (**WP-M14-129b**, out of band in phase 14 — **ADR-0027**): the number of an
  existing ticket is never rewritten, so the detail route, the comment route of
  the internal user, the workflow and the public status page answer a ticket of
  the old shape `ST-2026-0001` unchanged. The new integration spec proves it.
- The daily check warns over another channel (**WP-M14-130c**, out of band in
  phase 14 — **ADR-0028**): once a day the instance reads the rows of the outbox
  and names the channels that are broken — their last delivery failed and no
  delivery of them succeeded since. A broken channel writes one warning row of
  the event type `channel.health_warning` for the first configured channel that
  is not the broken one; the warning never goes to the broken channel and never
  falls back, and there is at most one warning per broken channel and per day.
  The text names the channel and the machine code of its last failure and is
  translated (de/en).
- The outbox learns the instance row of the channel health warning
  (**WP-M14-130b**, out of band in phase 14 — **ADR-0028**): migration
  `0049_channel_health_warning.sql` adds the event type
  `channel.health_warning` to the check of the `outbox` table and lets a row
  of that type carry neither a ticket nor a shift — the warning announces the
  state of a channel, not the state of a ticket. Every other row keeps its rule
  of exactly one of the two, and the seven event types a user selects channels
  for stay unchanged.
- The dead subscription of the web push is named and removed (**WP-M14-130a**, out
  of band in phase 14 — **ADR-0028**): a `404` or a `410` of the push service
  means that the endpoint no longer exists. The adapter names such an endpoint as
  dead, the send continues with the next device and the channel removes the row
  of `push_subscriptions` after a send that reached a live device. Only when
  every device of a send is dead the send fails with the code
  `push_subscription_dead`, so the row of the outbox carries it as its
  `lastError` and the chain falls back to the next channel.
- The counter of the ticket number becomes one global row (**WP-M14-129a**, out
  of band in phase 14 — **ADR-0027**): migration
  `0048_ticket_no_counter_global.sql` replaces `ticket_no_counters` (one row per
  calendar year) with `ticket_no_counter` (one row, the key `global`) and
  `next_ticket_no()` returns `ST-` plus the counter padded to four digits —
  without a calendar year. The new row is seeded with the highest number the
  instance ever allocated, so a new number never counts below an old one, and
  the allocated numbers stay untouched and readable.
- The health of the notification channels (**WP-M14-130**, out of band in phase 14
  — **ADR-0028**): the office asked whether the web push can be checked every day
  and whether a broken notification function can announce itself over another
  channel. The web push has no status query, so the check stays passive (a
  `404`/`410` of the push service names a dead subscription), the daily check
  reads the status of the outbox and names the broken channels, and a broken
  channel warns once a day over the first other configured channel — the warning
  never goes to the broken channel and never falls back. The warning is an
  instance row of the new event type `channel.health_warning`. Nothing is
  implemented in this package: the chain is split into **WP-M14-130a** (the dead
  subscription), **WP-M14-130b** (the instance row) and **WP-M14-130c** (the
  daily check and the warning).
- The ticket number drops the calendar year (**WP-M14-129**, out of band in phase
  14 — **ADR-0027**): the customer sees the number on the confirmation page and on
  the public status page, and `ST-<year>-<counter>` over a per-year counter row
  let a customer count the malfunctions of a year and the reports between two of
  their own reports. The rule is now one global counter row and `ST-0001`, and the
  decision is written in `specs/02-data-model.md` §4.11 and
  `specs/06-report-form.md` §7.3.2. Nothing is implemented in this package: the
  chain is split into **WP-M14-129a** (migration `0048_ticket_no_counter_global`
  and the Drizzle mirror), **WP-M14-129b** (`ticketNoSchema` accepting the new
  and the legacy shape) and **WP-M14-129c** (the migration test and the two
  report E2E assertions). Existing numbers stay untouched and stay readable.
- The inbox names the setup page while web push is not set up (**WP-M14-128**,
  out of band in phase 14): the inbox page reads the VAPID key and the device
  count through `GET /api/v1/notifications/accounts/webpush` under the shared
  `['webpush-config']` query (react-query dedupes it with the card of
  WP-M14-126a — no second request). Without a key or without a device one hint
  line appears below the messages with a link to `/settings/notifications`, the
  entry of the settings menu that owns the card; a registered browser shows
  nothing extra and a pending or failed config query never blocks the inbox.
- The own ntfy topic test gets a route of the own user (**WP-M14-121**, out of band
  in phase 14): `POST /api/v1/notifications/accounts/ntfy/test` sits behind the
  session alone, so a user without `notification.write` can test the own
  subscription. The stored topic of the session user is the only target — a topic
  of the request body is never read — a user without an ntfy account answers
  `account_not_linked` and sends nothing, and the settings button calls the new
  route. The stale `status:` lines of `WP-M14-118` and `WP-M14-119` are set to
  `done`.
- One click on the bell opens the inbox page (WP-M14-127, out of band in phase
  14): the bell is one link to `/notifications`, the dropdown panel of
  WP-M14-122 with its own message query, its mark-read mutation and its
  close-on-escape rule is gone. The unread badge of WP-M14-120e and its
  refetch on window focus stay, marking a message as read belongs to the inbox
  page of WP-M14-120d. The setup link for web push follows in **WP-M14-128**.
- The settings page registers this browser for web push (WP-M14-126a/126b, out
  of band in phase 14): the card reads the VAPID public key, asks for the
  notification permission on click, subscribes with `pushManager` and stores the
  device; the remove button drops the local subscription and the server row. A
  missing key, a browser without PushManager and a refused permission each name
  their own hint, and a QR opens the page on the phone. The page mounts the card
  and derives the overview and selection state from the same query.
- The service worker shows web-push messages (WP-M14-125, out of band in phase
  14): a `push` event turns the adapter payload into a notification (title, body,
  `/logo.png` icon) and a click opens the deep link or focuses the open app. The
  locale of the deep-link label comes from the payload, so the parser is
  language-neutral.
- The web-push subscription endpoint stores the browser of a user (WP-M14-124,
  out of band in phase 14): `GET /api/v1/notifications/accounts/webpush` answers
  the VAPID public key and the device count of the signed-in user,
  `POST` stores `{ endpoint, keys }` and `DELETE` removes one endpoint
  idempotently. The endpoint is the device identity, so a repeated subscription
  replaces the old row and the drain never sends the same notification twice to
  one browser. No migration: `push_subscriptions` already existed.
- The ntfy setup guide names the topic-prefix ACL (WP-M14-123, out of band in
  phase 14): the personal topics are `stoerdesk-<random>`, so the user of
  `NTFY_TOKEN` needs read-write on `stoerdesk-*` **and** the recipient
  (`everyone` or a dedicated user) read-only on the same prefix. With only
  `NTFY_TOPIC` allowed the test message arrives while real notifications end
  `http_403`; without the read entry the publish succeeds ("gesendet") but the
  recipient's personal link answers `403`. `README.md`, `docs/DEPLOYMENT.md`
  and `.env.example` now state both permissions and both symptoms.
- The spec and the module map name the stage NEW (WP-M14-118, out of band in
  phase 14): the default chain opens with the stage `new` (Neu / New), a
  predecessor that is never reached hands its clock down and the migration
  `0046_escalation_stage_new.sql` anchors an installed chain.
- The migration adds the stage NEW (WP-M14-117, out of band in phase 14):
  `0046_escalation_stage_new.sql` anchors an installed chain at the stage `new`
  (`Neu` / `New`) — the old first stage gets it as predecessor, every stage
  moves one position behind and the rule `new#1` waits `received_at` with the
  minutes of ADR-0008. The milestones, the clocks and the rules of the other
  stages keep their rows; a chain at the position limit stays untouched.
- The shared contract knows the stage NEW (WP-M14-116, out of band in phase 14):
  the default chain starts with the stage `new` (`Neu` / `New`) — the arrival of
  the ticket, without a reaching event, handing its clock down — and the stage
  `review` becomes its successor. The rule `new#1` belongs to the new stage.
  The rules of the other stages keep their milestone, their clock and their
  minutes; the rule of the stage `review` now waits its minutes after the report
  instead of firing with the ticket.
- The API tests follow the chain of the defaults (WP-M14-115, out of band in
  phase 14): the seed test, the numbering test, the configuration test and the
  exit criterion of the escalation read the chain from the shared defaults
  instead of naming it in the test.
- The engine and the service use the clock of a stage (WP-M14-114, out of band
  in phase 14): the scan of the escalation and the configuration service take
  the clock of a stage from the shared helper — a predecessor that the workflow
  never reached hands its own clock down.
- The shared contract knows the clock of a stage (WP-M14-113, out of band in
  phase 14): `escalationStageClockEvents` answers the events that start the
  clock of a stage — the events that reach its predecessor; a predecessor that
  the workflow never reaches hands its own clock down.
- The condition builder shows the mode below the conditions (WP-M14-112, out of
  band in phase 14): the mode (`all` or `any`) stands below the conditions and
  appears only when at least one condition is set; every condition carries its
  own remove button, so a chosen condition is deleted and the other ones stay.
- The action editor shows the number as a label (WP-M14-111, out of band in phase
  14): the number of an action stands at the left of its row (`Aktion #1`) — it
  is generated by the server and cannot be changed, so it needs no field.
- The rule form shows no number (WP-M14-110, out of band in phase 14): a stage
  carries one rule, so the rule shows no number any more; the key of the rule
  stays the identity of the server.
- The action editor deletes a chosen action (WP-M14-109, out of band in phase 14):
  every action of a rule carries its own remove button, so the first action of a
  rule can be deleted too; the single button that deleted the last action only
  is gone.
- The spec names the single first stage (WP-M14-108, out of band in phase 14): a
  chain has exactly one stage without predecessor — the first stage — and only
  that one is protected.
- The administration protects the first stage only (WP-M14-107, out of band in phase
  14): a new stage joins the chain — the predecessor is mandatory — and a second
  stage without a predecessor can be deleted again.
- The service protects only the first stage (WP-M14-106, out of band in phase 14):
  the stage writer protects the first stage of the installed chain — the stage
  without a predecessor with the smallest position — so a second stage without
  a predecessor may be removed again.
- A chain has one first stage (WP-M14-105, out of band in phase 14): the shared
  contract names the first stage — the stage without a predecessor with the
  smallest position — and the chain validator rejects a second stage without a
  predecessor.
- The shared test follows the numbered defaults (WP-M14-104, out of band in phase 14):
  the test of the defaults names the numbered keys and finds a rule by its stage
  and its reference.
- The spec and the module map name the taxonomy (WP-M14-103, out of band in phase 14):
  the keys of the escalation form one taxonomy — a stage has a free key, a rule
  the key of its stage and its number, an action the key of its rule and its
  number.
- The action editor numbers the actions (WP-M14-102, out of band in phase 14): an
  action of a rule shows its number `#1` in a read-only field instead of an
  editable key.
- The administration numbers the rules (WP-M14-101, out of band in phase 14): a rule
  of a stage shows its number `#1` in a read-only field instead of an editable
  key; the key of the stage stays editable when the stage is created.
- The service derives the keys (WP-M14-100, out of band in phase 14): the
  configuration service writes the key of every rule and of every action itself —
  the key of the stage and the number of the rule, the key of the rule and the
  number of the action — so the administration only numbers them.
- The test of the numbering migration (WP-M14-99b, out of band in phase 14): the
  integration test builds the state before the migration, runs its statements and
  proves the numbered rules, the numbered action and the firing log.
- The migration numbers the rules and their actions (WP-M14-99, out of band in phase
  14): the migration `0045_escalation_rule_numbering.sql` gives every rule the key
  of its stage and its number (`review#1`) and every action the key of its rule
  and its number (`review#1#1`); the rules without a stage belong to the root
  `deadline`. The actions and the firing log follow the rename of their rule, and
  the defaults of a fresh installation carry the numbered keys.
- The contract knows the numbered keys (WP-M14-98, out of band in phase 14): the
  shared contract names the taxonomy of the escalation — the key of a rule is
  the key of its stage and its number (`review#1`), the key of an action the
  key of its rule and its number (`review#1#1`) and a rule without a stage
  belongs to the root `deadline`.
- The remaining API tests follow the numbered rules (WP-M14-97, out of band in phase
  14): the phase 13 criterion, the deadline exit criterion and the seed test
  read the key of a seeded rule from the shared defaults.
- The API tests follow the numbered rules (WP-M14-96, out of band in phase 14):
  the escalation suites read the key of a seeded rule from the shared defaults
  instead of naming it in the expectation.
- The module map names the frame of the time sequence of a rule and the key of
  a stage (WP-M14-94b, out of band in phase 14).
- The module map names the escalation changes of phase 14 (WP-M14-95, out of
  band in phase 14): the rows of the configuration service, the dispatcher, the
  action editor and the escalation page name the recipient and the priority of
  a `notify` action, the comment and the internal key of a `history` action and
  the immediate, protected first stage.
- The time sequence of a rule gets its own frame (WP-M14-94, out of band in
  phase 14): the stage tab shows the key of a stage before its names and its
  predecessor, and the rule form groups the start event, the percent and the
  minutes per priority into the frame "Zeitliche Abfolge" above the condition
  and the actions.
- The note action carries no key and writes a ticket comment (WP-M14-93a …
  WP-M14-93c, out of band in phase 14): the key of a `history` action is
  optional in the contract, the server names it (`note_…`), the administration
  hides the key field of a note action and sends no key, and a fired note
  writes a normal `comment` event with its configured text and the actor
  `system`. The audit trail of the workflow E2E counts the escalation event of
  the first stage (WP-M14-91).

### Fixed

- The accent colour of the instance paints the interface again (**WP-M16-07**,
  phase 16, ADR-0036): the classes `text-accent-300`, `bg-accent-600/10` and
  `ring-accent-400` were in the markup of the header and of the settings menu,
  but Tailwind had never generated the utilities for them — a colour that is no
  part of the theme needs a `@theme inline` block, and the ramp has to be
  declared on the theme classes, because the shell writes `--brand-accent` on
  that very element. The menu of WP-M16-03 stayed blue for every colour of the
  instance; the new E2E test `apps/web/e2e/accent.spec.ts` saves a colour
  through the API of the branding and proves that the active entry of the menu
  wears it.
- The delivery problems name their cause (**WP-M14-161d**, out of band in phase
  14): the office reported that the lost messages of `/admin/delivery` showed the
  raw machine code `ticket.created` instead of the name of the event, and the
  reason „Der Versand ist fehlgeschlagen." without the code of the failure. The
  page asked the `notifications` namespace for the event — a namespace that does
  not exist in the web app, so the default value won and the machine value
  stood there; the seven events of §11.4 carry their name in the `common`
  namespace now, and the warning of a broken channel its own. The reason comes
  from the texts of the delivery page: the texts of the channel administration
  belong to the ntfy channel and name its topic and its token, so they are
  wrong for every other channel — the code `send_failed` of the push service and
  the one of the mail server now say what happened. The machine code stands
  beside the reason, because §11.8 asks the admin to see it, and a lost message
  is a card now: the channel, the event, the ticket and the time in the first
  line, the reason and the code in the second, the attempts in the third. A
  failed web push links the setup guide of the VAPID keys.
- The setup guide of web push speaks German (**WP-M14-128**, out of band in phase
  14): the German locale of the page `/help/web-push` carried the English texts —
  the reference locale `de` was no German at all (PLAN.md §3, §3.1). The page
  names the three `VAPID_*` values, the generate command, the entry in the `.env`
  and the restart in German now. The command sits in a code field with a copy
  button, so a user who does not know the command copies it as it is, and the
  hint says where the command runs: in a terminal with Node and npm — the folder
  does not matter, the command neither reads nor is started with the project.
  The second code field holds the command of the Docker stack
  (`docker compose exec api npx web-push generate-vapid-keys`), because the web
  container of the stack is nginx and has no Node: a `docker exec` into it ends
  with `exec: "npx": executable file not found in $PATH`.
- The readiness calendar hint is proper German (**WP-M15-06**, out of band in
  phase 15): the German hint of the readiness calendar carried the half-English
  text „Der jetige Däy besonnders marked.“ from WP-M14-156 - the
  translation of the current-day marker landed broken in the committed state.
  It names the marker now: „Der jetrige Tag is specially marked.“
- The test of the own channels page names the German texts (**WP-M15-00**, out
  of band in phase 15): the commit `7a4cbd00` translated the page
  `/settings/notifications` and updated the readiness-selection and the
  web-push tests, but not `notifications-page.test.tsx` — the test still
  expected the English texts („Your channels", „Connect the Telegram
  account", …) while the page renders the German ones, and eleven of its
  fifteen tests were red before the first package of phase 15.
- The object form is filled with the object (**WP-M14-134f**, out of band in
  phase 14): the state of the edit form started empty, because the query
  answers after the first render — the office saw an empty form and the save
  wrote the empty fields over the object. The fields are filled once the answer
  of the query arrives.
- The role management edits one role at a time (**WP-M14-133**, out of band in
  phase 14): the office reported that the permission checkboxes of the role
  management do not belong to the selected role — the checkboxes of the role
  before stay, and "Speichern" writes them to the role that is open now. The API
  was never wrong (`PATCH /api/v1/roles/:key` replaces the grants of that one
  role), the editor of the web app kept the state of the role before, because
  React reuses the same component instance when the prop `role` changes. The page
  keeps the key of the selected role, derives the role from the answer of the
  query and mounts the editor with the key of the role: a new role mounts a new
  editor with its own state, so the grants of a role never leak into another one.

### Added

- The bell opens the messages of the inbox (WP-M14-122, out of band in phase
  14): a click on the bell opens a panel with the latest messages of the
  inbox — title, channel, state and moment — the unread ones marked and a
  failed one standing out. A click on a message marks it as read without
  leaving the panel, and the link at the bottom opens the full inbox. The panel
  closes when the click lands outside of it or when the escape key is pressed.
- The bell in the shell with the number of the unread messages (WP-M14-120e,
  out of band in phase 14): the header carries a bell next to the settings gear
  that opens the inbox and shows the number of the messages without a read
  receipt. The count is refetched when the window regains the focus, so a
  message that arrives while the application is open shows up without a reload.
- The inbox page (WP-M14-120d, out of band in phase 14): `/notifications` lists
  the messages that the internal layer recorded for the signed-in user, the
  newest first, with the channel, the state (`PENDING`, `SENT`, `FAILED`), the
  title, the body and the moment of every message. A click on an unread message
  marks it as read; a failed message stands out.
- The API of the notification inbox (WP-M14-120c, out of band in phase 14):
  `GET /api/v1/notifications/messages` answers the own messages of the session
  user, the newest first, with the channel, the event, the state, the title,
  the body and the moment of every message;
  `PATCH /api/v1/notifications/messages/:id/read` marks one own message as read
  and answers `404 message_not_found` for a message of another user; and
  `GET /api/v1/notifications/messages/unread-count` answers the number of the
  messages without a read receipt — the badge of the bell.
- The delivery layer records every personal message (WP-M14-120b, out of band
  in phase 14): every notification that is enqueued for a user writes a
  `notification_messages` row next to its outbox row, and the drain flips the
  state of that message to `SENT` or `FAILED`. The personal ntfy recipients of
  a new ticket, the readiness messages of a technician, the notify action of an
  escalation and the offer and assign action of the distribution all use the
  new helper `enqueuePersonalDeliveries`; an instance-chain row (a delivery
  without a single addressee) stays without a message. The recipient read
  answers the user id next to the topic, so the caller knows the addressee of
  the message.
- The internal notification inbox (WP-M14-120, out of band in phase 14): every
  notification that is enqueued for a user is recorded before it leaves to the
  external channels, so the user sees what went to which channel and whether it
  arrived. The work is split into WP-M14-120a (the database and the contracts),
  WP-M14-120b (the delivery layer), WP-M14-120c (the API), WP-M14-120d (the
  inbox page) and WP-M14-120e (the bell in the shell).
- The database and the contracts of the notification messages (WP-M14-120a, out
  of band in phase 14): the migration `0047_notification_messages.sql` creates
  the table `notification_messages` (one row per personal delivery with its
  channel, its event, its state `PENDING`/`SENT`/`FAILED`, its title, its body
  and its read receipt) and the column `outbox.notification_message_id`, which
  points the outbox row of a personal delivery at its message. The migration is
  registered in the journal of the migrations folder — the Drizzle migrator
  applies only the migrations the journal names.
- The first escalation stage is never deleted (WP-M14-92, out of band in phase
  14): the stage writer rejects a body that omits the stage without predecessor
  or gives it one, and the stage tab hides its remove action and locks its
  predecessor select.
- The first escalation stage fires when a ticket is created (WP-M14-91, out of
  band in phase 14): the rules of the stage without predecessor are due at
  `received_at`, independent of their reference and minutes, and the report form,
  the internal form and the external API evaluate the ticket right after the
  transaction. Conditions still apply; an open pause suppresses the firing.
- The administration selects the notify recipient and priority (WP-M14-90, out
  of band in phase 14): the action editor of the escalation page loads the users
  over `GET /api/v1/users` and offers a recipient kind (`user`, `pool`), the
  matching target list and the five ntfy levels. A selected target hides the
  channel multi-select and saves `channels: ['ntfy']`; the empty target keeps the
  channel broadcast. The labels live under `admin.escalation.action.*` in `de`
  and `en`.
- The notify engine delivers to the selected recipient (WP-M14-89, out of band
  in phase 14): a targeted `notify` action resolves the one user or the
  technicians of the readiness pool and queues one `ticket.escalated` outbox row
  per own ntfy topic; without a target the channel broadcast stays. The selected
  level travels as `ntfyPriority` through `messageOf()` and wins in
  `sendNtfyNotification()` over the ticket default.
- The notify action selects a recipient and an ntfy priority (WP-M14-88, out of
  band in phase 14, `specs/07-escalation.md` §7.5): `escalationNotifyTargetSchema`
  names one user or one readiness pool as the recipient, and the five ntfy levels
  `min`, `low`, `default`, `high` and `urgent` are selectable (`NTFY_PRIORITY_NUMBERS`).
  A notify action stays valid with `channels` alone, so old configurations keep
  working; a target alone is valid as well and replaces the channel broadcast. The
  configuration service writes `target` and `priority` into the action jsonb and
  answers `400 invalid_target` when the user or pool does not exist.
- The ticket view test proves the assignees (WP-M14-85b, the split child of
  WP-M14-85, out of band in phase 14, ADR-0026): the new detail page test
  `apps/web/src/features/tickets/__tests__/ticket-detail-assignees.test.tsx`
  renders the ticket detail page with a mocked answer that carries two assignees
  — the view names both technicians — and with an empty `assignees` list — no
  assignee row appears; the row never carries a contact value.
- The ticket view names the assignees (WP-M14-85, out of band in phase 14,
  ADR-0026): the answer of `GET /api/v1/tickets/:ticketNo` carries `assignees` —
  the rows of `ticket_assignees` with the name of their user (`id` and `name`
  only, never a contact value), an empty list for a ticket that was never
  distributed (`packages/shared/src/schemas/ticket.ts`, `apps/api/src/tickets/detail.ts`).
  The ticket view `apps/web/src/features/tickets/ticket-detail-page.tsx` shows
  the technicians below the status under the label `detail.assignees.title`
  (`Zuweisen` in `de`, `assigned technicians` in `en`); a ticket without
  assignees shows nothing. The split child WP-M14-85b carries the page test.
- The administration offers and assigns (WP-M14-84, out of band in phase 14,
  ADR-0026): the escalation page reads the readiness pools over
  `GET /api/v1/oncall/pools` and the user groups over `GET /api/v1/groups` and
  passes them into the action editor; the type select of the editor offers
  `offer` and `assign` and both render a kind select (`pool` or `group`) and a
  target select over the pools or the groups of that kind — a pool or a group
  without a name is not offered. `shapeOf` and `actionOf` carry the target and
  an action without a target is rejected by the shared schema, so it is never
  saved. The labels `admin.escalation.action.types.offer`,
  `admin.escalation.action.types.assign`, `admin.escalation.action.target`,
  `admin.escalation.action.targetKind`, `admin.escalation.action.targetKinds.*`
  and `admin.escalation.action.targetEmpty` exist in `de` and `en`. The page
  test proves the pool offer, the group assignment with its kind select and the
  offer without a target.
- The configuration service knows the target of an action (WP-M14-83, out of
  band in phase 14, ADR-0026): `actionConfig()` of
  `apps/api/src/escalation/config.ts` writes the target of an `offer` or an
  `assign` action into the `config` jsonb, so `GET /api/v1/escalation/config`
  answers it again; the service checks the id against `oncall_pools`
  (kind `pool`) and `groups` (kind `group`) and answers `400 invalid_target`
  with the field paths, because the jsonb carries no foreign key. The config
  spec proves the round trip of a pool and a group target and the two unknown
  targets.
- The readiness calendar names the state and the pool of every shift (WP-M14-87,
  out of band in phase 14, requested by the office): the row of a shift in a day
  cell of `apps/web/src/features/oncall/readiness-calendar.tsx` showed only its
  technician or `oncall.readiness.unassigned` ("nicht besetzt") — WP-M10-41 had
  moved the state and the pool of that shift into the cell's `title` and into a
  screen-reader span, against WP-M10-33 and against the promise of
  `docs/REPO-MAP.md`. The row now names its state label (`oncall.admin.state.*`),
  its technician or `oncall.readiness.unassigned` and its pool name in visible
  text beside the coloured dot; the day cell may grow (`min-h-20`) and the `title`
  carries the same three labels. The legend, the colour of the day and the on-call
  API stay unchanged, no i18n key is added. The calendar test gains the case of an
  unstaffed `PLANNED` shift.
- The offer names the responsible person and the distribution notifies the
  technicians (WP-M14-82b, the split child of WP-M14-82, out of band in phase
  14, ADR-0026): the `offered` step of `apps/api/src/tickets/workflow.ts` takes
  `offered_to_user_id` and `offer_escalated_at` from the payload, so an
  escalated offer names the on-call person of the pool and sets the offer
  timeout (`oncall.escalate_to_group_after_min`) in the transaction of the
  transition — an unstaffed pool and a group target offer without a person and
  without a timeout. `apps/api/src/notifications/receivers.ts` gains
  `ntfyTopicsOfUsers(database, eventType, userIds)`, and
  `apps/api/src/escalation/distribution.ts` queues one outbox row per
  technician with an ntfy account and a selection (`ticket.escalated` for an
  offer, `ticket.assigned` for an assignment) on the own topic of the
  technician. The integration spec proves the staffed offer, the unstaffed
  offer and the broadcast rows.
- The engine offers and assigns a ticket (WP-M14-82, out of band in phase 14,
  ADR-0026): `apps/api/src/oncall/members.ts` (new) extracts the pool members
  rule of `GET /api/v1/oncall/pools/:id/members` (§4a.5) — the members of the
  group of a pool, otherwise every active user holding the `oncall` role — and
  the on-call members route now shares it. `apps/api/src/escalation/distribution.ts`
  (new) performs the `offered` or `assigned` step of `ticket_transitions`
  through `transitionTicket()` (actor `system`), writes one row of
  `ticket_assignees` per technician of the target for an assignment and appends
  one `escalation_note` event `{ rule, stage, target }`; without a step of the
  transition table or without a technician the action changes nothing. The
  dispatcher `apps/api/src/escalation/actions.ts` runs the two new action types
  with the target from the action `config` and counts `offered` and `assigned`.
  The split child WP-M14-82b carries the responsible person of the offer and
  the notification of the technicians. The new integration spec proves the four
  cases on a throwaway database.
- The shared contracts of the offer and assign actions (WP-M14-81, out of band in
  phase 14, ADR-0026): `ESCALATION_ACTION_TYPES` in
  `packages/shared/src/schemas/escalation-config.ts` carries the two new types
  `offer` and `assign` beside `notify`, `webhook`, `history` and
  `status_change`, and the new union `escalationTargetSchema` describes the
  target of a distribution — `{ kind: 'pool' | 'group', id }`, a readiness pool
  of the on-call calendar or a user group of the administration. Both action
  variants of `escalationActionConfigSchema` carry the target next to their
  condition; a target without a kind, with an unknown kind, without an id or
  with a malformed id is rejected. The unit test of
  `packages/shared/src/__tests__/escalation-config.test.ts` proves the two
  variants and the four rejections.
- The offer and assign actions in the database (WP-M14-80, out of band in phase 14,
  ADR-0026): migration `0043_escalation_action_offer_assign.sql` drops the CHECK
  `escalation_actions_type_check` and recreates it with the two new action types
  `offer` and `assign` — the same widening as WP-M14-40, without touching a row
  of an installed database. The target of such an action lives in the `config`
  jsonb (`{ target: { kind, id } }`): a readiness pool of the on-call calendar or
  a user group of the administration, so no column is added. Migration
  `0044_ticket_assignees.sql` adds the table `ticket_assignees` — the
  many-to-many of the technicians a ticket is assigned to, with `ticket_id` and
  `user_id` as foreign keys (`ON DELETE cascade`), the primary key over
  `(ticket_id, user_id)` and the index over `user_id`
  (`specs/02-data-model.md` §4.13). `apps/api/src/db/schema.ts` mirrors the CHECK
  and the new table, the journal reaches `0044`.
- The escalation may offer and assign a ticket (WP-M14-79, out of band in phase 14,
  requested by the office; spec and decision, no product code): ADR-0026 decides
  that a rule of the escalation configuration carries two more action types
  besides `notify`, `webhook`, `history` and `status_change` — `offer` and
  `assign`. Both carry a `target` (`{ kind: 'pool' | 'group', id }`): a readiness
  pool of the on-call calendar or a user group of the administration. The
  technicians of the target are its active members; the offer performs the
  `offered` step of the transition table and names the on-call person of the pool
  in `offered_to_user_id`, the assignment performs the `assigned` step and
  records the technicians in the new table `ticket_assignees`
  (`specs/02-data-model.md` §4.13). Every technician of the target is notified on
  their own ntfy topic for the event type of `ticket.escalated` (the offer) and
  `ticket.assigned` (the assignment); the other channels of the instance reach
  the office and stay the business of the `notify` action. `specs/07-escalation.md`
  §7.5 gains the two rows, the new §7.14 describes the target, the effect and
  the notification, and §7.12 replaces the boundary „no action changes an
  assignment". The children follow in numeric order: WP-M14-80 (the database),
  WP-M14-81 (the shared contracts), WP-M14-82 (the engine), WP-M14-83 (the
  configuration service), WP-M14-84 (the administration) and WP-M14-85 (the
  assignees in the ticket view).
- The subscription QR of the own channels page shows the stored ntfy topic (WP-M14-72b,
  the announced follow-up of WP-M14-72, phase 14 closed, ADR-0024 point 6):
  `GET /api/v1/notifications/accounts/ntfy` in
  `apps/api/src/notifications/routes.ts` builds the subscription address and the
  `ntfy://<host>/<topic>` deep link from the stored `external_id` of the ntfy
  account of the session user — a drizzle-bound select over `notificationAccounts`
  keyed by the session user id and the `ntfy` channel — so the QR points at the
  topic `ntfyRecipients` publishes to. A user without an ntfy account is
  provisioned through `storeAccount` with a fresh random topic from `newNtfyTopic()`
  (visiting the QR connects the user, the server creates the topic); a repeat visit
  keeps the stored topic and writes nothing. An unconfigured ntfy server still
  answers the empty subscription, the session guard and the deep-link derivation
  (WP-M14-33) are unchanged. No migration or rotation of existing topics, no change
  of the adapters, the outbox or `receivers.ts`, no new route, permission key or
  schema. The extended `apps/api/src/notifications/__tests__/routes.unit.spec.ts`
  proves the stored topic, the provisioning of a `stoerdesk-`-prefixed 128-bit
  random topic and the stable topic over two visits.
- The subscription topic of an ntfy user is a random secret of the server and the
  `ntfy` volume joins the backup profile (WP-M14-72, phase 14 closed, ADR-0024 point
  6 and consequences): `apps/api/src/notifications/accounts.ts` exports
  `newNtfyTopic()` — `stoerdesk-` plus 16 random bytes as hex (128 bits, `node:crypto`,
  matching the `stoerdesk-*` ACL entry the setup script of WP-M14-70 creates) — and
  `storeAccount` replaces an empty `externalId` of an ntfy account with that topic,
  so the server creates the topic of a connecting user and the client never picks
  it. `ntfyRecipients` in `apps/api/src/notifications/receivers.ts` answers the
  **stored** topics of the users who selected ntfy only: the `stoerdesk-<userId>`
  fallback is removed and a user without an ntfy account receives no ntfy message
  (`userTopic` stays exported for the internal paths of `outbox.ts`, where the
  creator's own row still falls back to the derived topic). An account whose topic
  was derived from the user id keeps working until the user re-scans the QR and
  reconnects with a random topic — the server never rewrites topics; the number of
  such accounts is a SQL count over the instance database
  (`SELECT COUNT(*) FROM notification_accounts WHERE channel = 'ntfy' AND external_id
= ('stoerdesk-' || user_id::text)`), unverified here because the development
  container has no instance database. `docker-compose.yml`, the `backup` service: the
  named volume `ntfydata` is mounted read-only at `/data/ntfy` and archived into
  `stoerdesk-<stamp>-ntfy.tar.gz`, so the ntfy user database and its access control
  list travel with the instance; ntfy stores the API token hashed, so the archive
  carries no plaintext token. New `apps/api/src/notifications/__tests__/receivers.unit.spec.ts`
  proves the prefix, the 128 random bits, the missing topic of a user without an
  account and the deduplication; the fixtures of `outbox.unit.spec.ts` and the
  phase-14 exit criterion `phase14-exit.integration.spec.ts` reconnect their user B
  with a stored random topic instead of a derived one. No migration of topics, no
  change of the ntfy adapter (ADR-0022 token handling stays) and no change of the
  subscription route. `docker compose config` is **unverified** — this development
  container has no Docker CLI or daemon; the compose file was checked to parse as
  YAML with the new mount and the still-declared `ntfydata` volume.
- The ntfy server of the `ntfy` Compose profile becomes publicly reachable through
  a Cloudflare Tunnel profile `tunnel` (WP-M14-71, out of band in phase 14, ADR-0024
  points 4 and 5): `docker-compose.yml` gained the service `cloudflared` with
  `profiles: [tunnel]`, the pinned image `${CLOUDFLARED_IMAGE:-cloudflare/cloudflared}`,
  the command `tunnel --no-autoupdate run`, the `backend` network, `depends_on: ntfy`
  with `required: false`, the json-file logging of the stack and **no** `ports:` entry
  — the tunnel is the only public path and the ntfy container keeps no host port.
  `TUNNEL_TOKEN` comes from `CLOUDFLARE_TUNNEL_TOKEN`, required with `:?` as the
  `POSTGRES_PASSWORD` line does, so a missing token stops `docker compose config`
  with a clear message rather than starting a silent tunnel. `.env.example` gained
  `CLOUDFLARED_IMAGE` and an empty `CLOUDFLARE_TUNNEL_TOKEN` with the comment that
  the public hostname of the tunnel must point to `http://ntfy:80` (the hostname
  itself, `NTFY_HOSTNAME`, was announced by WP-M14-69). `docs/DEPLOYMENT.md`
  (Notifications) names the ntfy profile as the exception of "StörDesk ships no
  notification servers" (ADR-0024 consequence), documents start, setup script of
  WP-M14-70 and tunnel and states that the tunnel is the only public path. No DNS
  and no tunnel creation through an API: the operator creates the tunnel in the
  Cloudflare dashboard and copies its token; no Cloudflare Access policy. The
  token is a secret of the class of `POSTGRES_PASSWORD`, written only to `.env`
  and never printed. `docker compose --profile ntfy --profile tunnel config` is
  **unverified**: this development container has no Docker daemon, CI runs the
  smoke test instead; locally the compose file and `.env.example` were checked to
  parse (the `yaml` package and Prettier). No change of `ntfy/server.yml`, of a
  service of the core stack or of any code.
- The ntfy access control list and the API token are created by a setup script
  (WP-M14-70, out of band in phase 14, ADR-0024 point 3): `scripts/ntfy-setup.sh`
  (`npm run ntfy:setup`) runs every ntfy command inside the container of the `ntfy`
  Compose profile over `docker compose --profile ntfy exec --no-tty ntfy ntfy …`, so
  the host needs no ntfy CLI. It refuses without a Docker daemon, without `.env`,
  while the ntfy container is not running and while `auth-default-access` is not
  `deny-all` (the script never widens a looser server); it creates the user
  `stoerdesk-api` with role `user` only when `ntfy user list` does not know it, then
  sets `ntfy access stoerdesk-api "stoerdesk-*" read-write` and `ntfy access
everyone "stoerdesk-*" read-only` — idempotent, a second run changes nothing, and
  the anonymous read entry is what lets a phone subscribe through the QR code without
  a login (ADR-0024 point 6). Only while the `NTFY_TOKEN` line of `.env` is empty it
  runs `ntfy token add stoerdesk-api` and writes the printed `tk_…` value into `.env`
  with a `sed` on that single key: the token is never printed, never logged and a
  non-empty `NTFY_TOKEN` is kept and never shown (the token is a secret of the class
  of `POSTGRES_PASSWORD`). `package.json` gained `npm run ntfy:setup`. The manual
  check on a running profile (403 anonymous publish, 200 with the token, 403
  anonymous read of a foreign topic) is unverified: this development container has
  no Docker daemon. No change of `ntfy/server.yml` (WP-M14-69), of the API or of a
  route.
- The own channels page names the channel administration (WP-M14-54, out of band
  in phase 14, requested by the office): the office asked where the channels behind
  `Settings → Benachrichtigungen` are set — the page reads `GET /v1/admin/channels`
  but only offered a back link to `/settings`, while the administration already
  links to the own page (`admin.channels.verification.personalLink`, WP-M14-48).
  `apps/web/src/settings/notifications-page.tsx` renders one `Link` to
  `/admin/channels` under the header hint with the label `notifications.administration.link`
  (text only, no permission check, no extra fetch) and the ntfy fallback branch
  (no QR because the instance has no target) names the destination as a second
  line with the same link and the hint `notifications.administration.hint`. The two
  i18n keys are added to `de` and `en` of `apps/web/src/i18n/locales/*/common.json`
  (`Kanal-Administration (Administration → Channels)` / `Channel administration
(Administration → Channels)`); the pages are not merged — the administration keeps
  the secrets, the test send and the minimum channels behind `notification.write`
  (`PLAN.md` §17 layer rule) — and `specs/10-notifications.md` §11.12 records the
  one-page-per-direction cross-link. `apps/web/src/settings/__tests__/notifications-page.test.tsx`
  asserts both links with `href="/admin/channels"` and the translated label. No API,
  route, schema or permission change.
- Escalation rules can speak the time of the day (WP-M14-41, the last layer of the
  configurable-workflow chain): the condition leaf `time_of_day` is added to
  `escalationConditionLeafSchema` in `packages/shared/src/schemas/escalation-config.ts`
  with the operators `in`/`notIn` and the interval value `HH:MM-HH:MM` (a single interval
  or an array of them, `TIME_OF_DAY_INTERVAL_PATTERN`). `evaluateEscalationCondition()`
  evaluates the leaf against the wall clock of `Europe/Berlin` — the instance's display
  timezone of `PLAN.md` §Time, resolved as the open question of the WP — with the helpers
  `wallClockMinutes()`, `minutesOfDay()` (DST-safe via `date-fns-tz`) and
  `timeOfDayIntervalMatches()` in `packages/shared/src/escalation.ts`: the start of an
  interval is included, its end excluded, so `06:00-22:00` and `22:00-06:00` partition the
  day and an interval may cross midnight (`22:00-00:00` covers the night until
  midnight); an interval that names no clock time never matches. `EscalationFacts` gained
  the optional `timeOfDay` fact — the evaluation stays deterministic in tests and falls
  back to the current wall clock when it is absent. `specs/07-escalation.md` §7.4 carries
  the new row and its semantics, the settings namespace gained the label
  `admin.escalation.condition.fields.time_of_day` in `de` and `en` so the field of the
  condition builder stays localized, and `packages/shared/src/__tests__/escalation.test.ts`
  proves the match inside/outside an interval, the midnight transition, the array values,
  an impossible interval and the malformed leaf. No route, database or migration change —
  a condition is stored as `condition_json` and the rule already accepts the new leaf.
- The escalation administration offers the `status_change` action (WP-M14-40c, the third layer of
  the action): `apps/web/src/admin/escalation-page.tsx` reads the statuses with the existing
  administration route `GET /api/v1/admin/statuses` (WP-M14-36, `settings.read`) as a TanStack query
  and passes the **active** status keys into `RuleForm` and on into `EscalationActionEditor`.
  `apps/web/src/admin/escalation-action-editor.tsx` renders the new type with its label and a
  single-select target-status field (`admin.escalation.action.statusTarget`) over those keys; `shapeOf`
  and `actionOf` carry `toStatus` and the client validates the key with `ticketStatusKeySchema` before
  the request, so an existing status key never enters an invalid body and a `status_change` action
  without a target stays unsaved. The labels `admin.escalation.action.types.status_change` ("Status
  change") and `admin.escalation.action.statusTarget` ("Ziel-Status"/"Target status") are added to the
  `settings` namespace in `de` and `en`; `apps/web/src/admin/__tests__/escalation-actions-editor.test.tsx`
  proves the option, the target select over the configured statuses (the inactive status is not offered),
  that the saved body carries `toStatus` and that an action without a target stays unsaved. No API,
  schema or migration change (WP-M14-40, WP-M14-40b).
- The `status_change` escalation action gets its contract and its engine (WP-M14-40b, the second
  layer of the action): `ESCALATION_ACTION_TYPES` gains `status_change` and the discriminated union
  of `packages/shared/src/schemas/escalation-config.ts` gains the variant
  `{ key, type: 'status_change', toStatus, condition }` with `toStatus` bound to `ticketStatusKeySchema`.
  `apps/api/src/escalation/config.ts` maps the action onto the `config` jsonb (`{ toStatus }`) in
  `actionConfig` and `writeEscalationConfig` rejects a target status that names no row of
  `ticket_statuses` with `400 invalid_status_key` and the field path
  `rules.<i>.actions.<j>.toStatus` — the service rule of WP-M14-39, now on the escalation side,
  because the jsonb of WP-M14-40 can carry no foreign key. `apps/api/src/escalation/actions.ts`
  performs the step: a `status_change` action whose condition matches finds the **active** row of
  `ticket_transitions` that leads from the current status of the ticket to the target
  (`readTicketTransitions`), runs it through `transitionTicket()` (`actorKind: 'system'`, the payload
  carries the rule and the stage, never a contact), appends one `escalation_note` event
  `{ rule, stage, from, to }` documenting the change and counts the move in the `statusChanged`
  counter of `EscalationActionResult`; without such a step the action changes nothing (ADR-0025,
  §7.13). The shared unit test of the new variant, the fired-rule case of
  `apps/api/src/escalation/__tests__/actions.integration.spec.ts` (status moved once, the step event
  and the note written, a second scan a no-op) and the `400 invalid_status_key` of
  `config-routes.integration.spec.ts` prove it. WP-M14-40c (the administration UI) was already split
  in the WP-M14-40 commit and stays open; the stale `status: planned` of that WP file is corrected to
  `done` in this commit.
- The `status_change` escalation action becomes legal in the database (WP-M14-40, the database
  layer of the action): the planned package mixed database, contract, engine and UI over the four
  source-file limit of `PLAN.md` §17 and named the taken migration number `0036`
  (`0036_notification_verification.sql`), so it is split in this commit into WP-M14-40 (database),
  WP-M14-40b (the shared contract and the engine) and WP-M14-40c (the administration UI) — the three
  documents exist and run in numeric order. Migration `0042_escalation_action_status_change.sql`
  drops `escalation_actions_type_check` of `0031` and recreates it with the fourth type
  `status_change`, widening the CHECK without touching a row of an installed database;
  `apps/api/src/db/schema.ts` mirrors the CHECK and the journal reaches `0042`. The target status
  stays in the `config` jsonb (`{ toStatus }`) — jsonb cannot carry a foreign key, so WP-M14-40b
  validates it against `ticket_statuses` with the `400 invalid_status_key` rule of WP-M14-39 — and
  `specs/07-escalation.md` §7.5 gains the `status_change` row while §7.12 replaces the boundary
  "the escalation never changes a ticket state": only such an action moves the status, and only
  through a step of the `ticket_transitions` table of WP-M14-38a (ADR-0025).
- The transition administration gets its page (WP-M14-39b, the UI of the transition administration):
  `apps/web/src/admin/transition-page.tsx` renders the `ticket_transitions` table of WP-M14-38a —
  the row identity, the step from `from_status` to `to_status`, the `event_key` and the `active`
  switch — behind `settings.read` at the new client route `/admin/transitions` (behind
  `RequireSession`, listed in the administration group of the settings menu as
  `auth.links.transitions` in de and en). `settings.write` adds the per-row edit and delete buttons
  and the create form: both status keys are bound to `ticketStatusKeySchema` and the event key to
  `ticketTransitionEventKeySchema` client-side before the request of WP-M14-39 is sent, an edit is
  PATCHed onto the `id` of the row and a delete confirms in a dialog. A rejected delete names its
  code (`404 transition_not_found`), a step that duplicates the unique `(from_status, event_key)`
  index of migration `0041` answers `409 transition_duplicate` and a status key that names no row
  of `ticket_statuses` answers `400 invalid_status_key`. ADR-0025 keeps the trade-off of an empty
  workflow visible: without rows the page says that no ticket can change its status any more
  (`admin.transition.emptyNotice`). `apps/web/src/admin/__tests__/transition-page.test.tsx` proves
  the table, both guards, both forms, the confirmation dialog, the two rejects and the notice.
- The transition administration reads, writes, edits and deletes the workflow steps (WP-M14-39,
  the follow-up of WP-M14-38c): `apps/api/src/tickets/transition-service.ts` gains
  `createTicketTransition`, `updateTicketTransition` and `deleteTicketTransition` next to the
  read of WP-M14-38b and the new `apps/api/src/tickets/transition-routes.ts` answers
  `GET`/`POST`/`PATCH`/`DELETE /api/v1/admin/transitions` behind `settings.read`/`settings.write`,
  registered in `apps/api/src/index.ts`. A malformed body answers `400 invalid_request` with the
  field paths (both status keys bound to the format of `ticketStatusKeySchema`, the event key
  to `^[a-z][a-z0-9_]{0,39}$`), a status key that names no row of `ticket_statuses` answers
  `400 invalid_status_key` with its field (the foreign keys of migration `0041` are the
  database backstop of that rule), a `POST` or `PATCH` that would duplicate the unique index
  `(from_status, event_key)` of that migration answers `409 transition_duplicate` with the pair
  and an unknown `id` answers `404 transition_not_found`. The `id` of an existing row stays its
  identity and never enters the body; the administration does not block a delete on a step
  count — ADR-0025 keeps the trade-off of an empty workflow visible in the UI of WP-M14-39b.
  `apps/api/src/tickets/__tests__/transition-management.integration.spec.ts` proves the four
  routes, both format rejections, the create of a new step, the `invalid_status_key` of an
  unknown key, the `transition_duplicate` on `POST` and `PATCH`, the edit of the `active`
  switch and the delete of the added row.
- The workflow engine reads the transition rows (WP-M14-38c, the third child of WP-M14-38):
  `transitionTicket()` in `apps/api/src/tickets/workflow.ts` loads the rows of `ticket_transitions`
  once per call with `readTicketTransitions(database)` and resolves the step of `(current status,
event)` with `resolveTransition(transitions, fromStatus, event)`; `undefined` throws the existing
  `INVALID_TRANSITION` (409 `invalid_transition` with `from` and `event` in `params`), the UPDATE
  inside the transaction still re-checks `status = <from>` (the atomic acceptance rule of `PLAN.md`
  §12), the workflow columns stay keyed by `event_key` and the new status comes from the `toStatus`
  of the row — the map lookup and its wildcard `TRANSITIONS['*']` are gone, because the migration
  seeds one `cancelled` row per status. `TRANSITIONS` and `TRANSITION_EVENT_KEYS` stay exported only
  as the view of the escalation layer (WP-M14-40 and WP-M14-41 move it onto the table). The new
  `apps/api/src/tickets/__tests__/transition-table.integration.spec.ts` proves on a migrated
  throwaway database that a `NEW` ticket reaches the status the seeded row names, that an event
  without a row answers 409 and leaves the ticket untouched, that a row set to `active = false`
  blocks its step and that an edited `to_status` moves the ticket to the status the row names.
- The transition rows are read and resolved as configuration (WP-M14-38b, the second
  child of WP-M14-38): `packages/shared/src/schemas/ticket.ts` gains the row contract of
  `specs/07-escalation.md` §7.13 — `TicketTransition { id, fromStatus, toStatus, eventKey,
condition, active }` behind `ticketTransitionSchema` with both statuses bound to the key
  format of `ticketStatusKeySchema`, the event key bound to
  `ticketTransitionEventKeySchema` (`^[a-z][a-z0-9_]{0,39}$`, the form of the events of
  `PLAN.md` §7) and the error code `transition_not_found` — and the new service
  `apps/api/src/tickets/transition-service.ts` exposes `readTicketTransitions(database)`,
  which answers every row of `ticket_transitions` (active and inactive) ordered by
  `from_status` and `event_key`, and the pure `resolveTransition(transitions, fromStatus,
eventKey)`, which returns the row that performs the step or `undefined` when no **active**
  row does. The rows are loaded once per call, so `transitionTicket()` (WP-M14-38c) resolves
  them there; there is still no create, update or delete function (WP-M14-39), no evaluation
  of `condition` (WP-M14-41) and the engine still reads the code map `TRANSITIONS`.
  `apps/api/src/tickets/__tests__/transition-service.integration.spec.ts` proves on a
  migrated throwaway database the 22 seeded rows in that order, the one `cancelled` row per
  status, `NEW`/`review_started` → `IN_REVIEW`, nothing for `NEW`/`closed` and nothing for a
  row that was set to `active = false`.
- The transition table exists in the database (WP-M14-38a): migration
  `0041_ticket_transitions.sql` creates `ticket_transitions` — `from_status` and
  `to_status` as foreign keys to `ticket_statuses.key` with `ON DELETE cascade`,
  `event_key` unique over `(from_status, event_key)`, the nullable `condition_json`
  (stored, evaluated only from WP-M14-41) and `active` — and seeds it idempotently with
  the 22 steps of `PLAN.md` §7 plus the nine default statuses; `tickets_status_check` of
  migration `0004` is dropped (ADR-0025 decision 5: the status key on a ticket stays
  history), `apps/api/src/db/schema.ts` mirrors the table as `ticketTransitions` and the
  journal reaches `0041`.
- The ticket transitions become configuration (WP-M14-38, documentation only, no product
  code): WP-M14-35 … WP-M14-37 made the statuses rows, but the steps stayed the code map
  `TRANSITIONS` in `apps/api/src/tickets/workflow.ts`, so a status an administrator adds has
  no step into it and none out of it — and the CHECK `tickets_status_check` of migration
  `0004` still limits `tickets.status` to the nine keys. `specs/07-escalation.md` gains
  §7.13: `ticket_transitions` (migration `0041`) carries the steps, `from_status` and
  `to_status` are foreign keys to `ticket_statuses.key` with `ON DELETE cascade`, `event_key`
  is unique per `from_status`, `condition_json` is stored now and evaluated only from
  WP-M14-41, the wildcard `cancelled` becomes one row per status and the 22 steps of
  `PLAN.md` §7 — plus the nine status rows the keys need — are seeded idempotently by the
  migration. ADR-0025 decides the shape and rejects a foreign key from `tickets.status`;
  `PLAN.md` §6, §16 and §19 carry it. The announced package exceeded the four-file limit of
  §17, so it is split into WP-M14-38a (the table, the Drizzle mirror, the journal),
  WP-M14-38b (the shared contract `TicketTransition`, `readTicketTransitions`,
  `resolveTransition`) and WP-M14-38c (`transitionTicket()` reads the table, unknown or
  inactive step answers `409 invalid_transition`); the three documents exist in this commit
  and WP-M14-39 now depends on WP-M14-38c.
  answers `/admin/statuses` — the `ticket_statuses` table of WP-M14-35 with key, the names de/en,
  the colour (a swatch next to the hex), the position, the active and terminal flags and the number
  of tickets that carry each status. `settings.read` reads the table, `settings.write` adds the
  create form and the per-row edit and delete buttons; a delete first asks for confirmation and a
  rejected one names its code (`409 status_in_use`, `409 status_last_active`).
  `apps/web/src/admin/status-form.tsx` (`StatusForm`) creates or edits one status and validates the
  body client-side against `ticketStatusCreateRequestSchema`/`ticketStatusUpdateRequestSchema` before
  the request — the key of an existing status never enters an edit body. The administration group of
  the settings menu (`apps/web/src/settings/settings-page.tsx`) links the page (`auth.links.statuses`
  in de and en), the route sits behind `RequireSession` in `apps/web/src/routes/index.tsx` and
  `apps/web/src/admin/__tests__/status-page.test.tsx` proves the table, the guards, the forms and
  both rejects.
- The ticket status administration API (WP-M14-36, WP-M14-35): the status of a ticket is a
  machine key of the `ticket_statuses` table, so `apps/api/src/tickets/status-service.ts` and
  `status-routes.ts` answer `GET`/`POST`/`PATCH`/`DELETE /api/v1/admin/statuses` behind
  `settings.read`/`settings.write` — the list carries the `de`/`en` names, the color, the
  position, the active switch, the terminal flag and the number of the tickets that carry each
  status (`ticketCount`). A malformed body answers `400 invalid_request` with the field paths,
  a taken key `409 status_key_taken`, an unknown key `404 status_not_found`, a status a ticket
  still carries `409 status_in_use` with its count and the last active status is never switched
  off or deleted (`409 status_last_active`); the key of an existing status is immutable, because
  the workflow, the escalation stages and the tickets reference it. The shared contracts
  `ticketStatusCreateRequestSchema`, `ticketStatusUpdateRequestSchema`,
  `ticketStatusResponseSchema` and `ticketStatusListResponseSchema` arrive in
  `packages/shared/src/schemas/ticket.ts` and `apps/api/src/tickets/__tests__/status-management.integration.spec.ts`
  proves the rules on a throwaway database.
- The ticket status key format (WP-M14-35 repair): the fixed-key CHECK of migration `0034`
  allowed only the nine statuses and thus blocked the configurable statuses it was meant to
  open up. Migration `0040_ticket_status_key_format.sql` drops it and checks the key as an
  upper-case machine key of up to 40 characters (`^[A-Z][A-Z0-9_]{0,39}$`), the rule ADR-0023
  states for stage keys; `apps/api/src/db/schema.ts` carries the same constraint.
- The readiness selection of the technician (WP-M14-32, ADR-0021): the readiness block
  of `/settings/notifications` (`apps/web/src/settings/notifications-page.tsx`) renders
  the three readiness event types of §11.4 as their own rows below the ticket-event
  selection section of WP-M14-17 — one row per readiness event type with one checkbox
  per configured channel of §11.1, a channel that is not configured is not offered
  and a user without a saved readiness row sees "the channels of the instance" (the
  fallback of §11.4). Toggling a readiness checkbox feeds the same shared selection
  state that `PUT /api/v1/notifications/preferences` of WP-M14-16 writes, so saving
  the readiness selection never clears the ticket selection of the user and the
  API, the schema and the migration of WP-M14-16 stay unchanged; the ticket event
  rows of WP-M14-17 stay unchanged as well. The settings namespace keys
  `settings.notifications.events.oncall.assigned` = "Bereitschaft allocation" /
  "Readiness allocation", `oncall.swap_requested` = "Swap request" / "Swap
  requested" and `oncall.unconfirmed_reminder` = "Unconfirmed reminder" /
  "Unconfirmed shift reminder" (de and en) carry the labels of the block;
  `apps/web/src/settings/__tests__/readiness-selection.test.tsx` proves the three
  rows, the checkbox state for a saved readiness row, the instance-channel fallback,
  the missing checkboxes for an unconfigured channel and the PUT body shape.
- The reminder of an unconfirmed readiness (WP-M14-31, ADR-0021): `enqueueOncallReminders(database, env, now)`
  in `apps/api/src/oncall/coupling.ts` queues one `oncall.unconfirmed_reminder`
  outbox row per `DRAFT` or `PLANNED` shift that has a technician, has not started
  and starts within `oncall.reminder_unconfirmed_h` — through `enqueueOncallOutbox`
  of WP-M14-28 in its own transaction, skipped while such a row for that shift is
  already `PENDING` or `SENT`, so the scan sends at most one reminder per shift.
  `apps/api/src/jobs/escalation.ts` runs the sweep after the offer timeout in the
  existing per-minute `ticket-escalation` job and logs only the `remindersQueued`
  counter, never a shift id. `apps/api/src/oncall/__tests__/reminder-notification.integration.spec.ts`
  proves the window, the idempotent second scan, the silent `CONFIRMED` shift, the
  out-of-window shift and the slot without a technician plus the counters of the
  scan result.
- An assigned readiness can be accepted (WP-M14-30, ADR-0021): `CONFIRMABLE_STATES`
  in `apps/api/src/oncall/confirm.ts` now holds `DRAFT` and `PLANNED`, so the
  assigned technician — or an admin — confirms a `DRAFT` readiness into `CONFIRMED`
  with `confirmed_at` and the single append-only `confirmed` `oncall_events` row in
  the same transaction; the decline rule, the `oncall_shift_started` rule and the
  `clientUuid` idempotency stay unchanged. `apps/web/src/features/oncall/my-shifts-page.tsx`
  renders the confirm button for a `DRAFT` shift of the own technician next to `PLANNED`;
  a `DRAFT` shift of another technician still shows no action and the decline and swap
  buttons keep their states. `apps/api/src/oncall/__tests__/confirm.integration.spec.ts`
  proves that a `DRAFT` shift answers `200` with the shift in `CONFIRMED`, that a repeat
  with the same `clientUuid` writes no second event and that a `DECLINED` or `UNFILLED`
  shift still refuses with `409 oncall_invalid_shift_state`.
- ntfy as an optional Compose profile (WP-M14-69, ADR-0024): `docker-compose.yml`
  gains the service `ntfy` with `profiles: [ntfy]`, the image pinned by
  `${NTFY_IMAGE:-binwiederhier/ntfy}`, the command `serve`, `restart:
unless-stopped`, the json-file logging of the other services and the `backend`
  network without any `ports:` entry, so a deployment that does not select the
  profile starts nothing and the external ntfy path of `NTFY_URL` /
  `NTFY_PUBLIC_URL` keeps working. `ntfy/server.yml` is mounted read-only at
  `/etc/ntfy/server.yml` with the access control list of ADR-0024
  (`auth-file: /var/lib/ntfy/user.db`, `auth-default-access: deny-all`), the
  behind-proxy settings for the Cloudflare Tunnel (`behind-proxy: true`,
  `proxy-forwarded-header: CF-Connecting-IP`) and `base-url: ${NTFY_BASE_URL}`
  substituted by ntfy from the container environment; the named volume `ntfydata`
  holds `/var/lib/ntfy`. `.env.example` gains `NTFY_IMAGE`, `NTFY_BASE_URL` and
  `NTFY_HOSTNAME` next to the empty `NTFY_TOKEN`, which the setup script of
  WP-M14-70 fills; no secret is in a file of the repository. `docker compose
config` with and without `--profile ntfy` is unverified in the development
  container (no Docker daemon) and proven by the CI Docker smoke test.
- The allocation and a swap request enqueue their rows (WP-M14-29): `createShift`
  and the assign branch of `updateShift` in `apps/api/src/oncall/service.ts`
  enqueue `oncall.assigned` for the technician through `enqueueOncallOutbox` in
  the transaction node the shift write already uses, and `requestSwap` in
  `apps/api/src/oncall/swaps.ts` enqueues `oncall.swap_requested` for the
  requesting technician and for a named target colleague — a request to the whole
  pool notifies only the requester. The rows are written in the transaction of the
  on-call write, never in a channel call (§11.7); `assignedAnnouncementQueued`
  keeps the allocation announcement idempotent: a shift whose `oncall.assigned`
  row is still `PENDING` or already `SENT` queues no second row.
  `apps/api/src/oncall/__tests__/allocation-notifications.integration.spec.ts`
  drives the real routes on a throwaway database and asserts the selected channel
  of a technician who selected one and the instance chain for one who did not.
- ADR-0024 decides that ntfy becomes an optional Compose profile behind a
  Cloudflare Tunnel, with a deny-all access control list, a setup script for the
  API user and token, and random per-user topics. Work packages WP-M14-69 to
  WP-M14-72 are planned; no code has changed yet.
- The outbox and the notification preferences know the readiness (WP-M14-27):
  migration `0039` gives the outbox an `event_type` over the seven ADR-0021
  types, a nullable `shift_id` with the cascade to `oncall_shifts` and a
  nullable `ticket_id`, with the check that exactly one of ticket and shift is
  set; the preferences check widens to the seven types. The drain writes no
  ticket event and queues no ticket fallback for a shift row.
- A readiness row is queued and drained like a ticket row (WP-M14-28): the shared
  contract `oncallShiftMessageSchema` carries pool name, the start and end in
  `Europe/Berlin` formatted from the stored UTC values, the shift state and the
  shift id; `enqueueOncallOutbox` writes one `PENDING` outbox row per selected
  channel of the technician, the instance chain when the technician has no
  selection, and is a no-op while a row for the same shift and event is still
  `PENDING`; the drain branches on `shift_id`, builds the readiness message and
  the `/oncall` deep link, never touches the ticket fields, and reuses the retry,
  backoff and `FAILED` machinery.
- The messenger-channel line of phase 14 is closed by an exit criterion (WP-M14-21): the integration test `apps/api/src/notifications/__tests__/phase14-exit.integration.spec.ts` runs the real API on a throwaway database and proves the three rules of the precedence of `specs/10-notifications.md` §11.4 — a stored ntfy account of a user is used for the send, the selection of the user decides the channels of `ticket.created` (one row per selected user, the instance topic replaced, a user without a selection gets none) and the mandatory minimum channels of a critical ticket are queued whatever the selection says —, the warning of §11.8 (a failed channel is visible in `GET /api/v1/notifications/status` with a failure and no pending row and the drain continues to the next channel of the chain) and the secrecy rule of §11.13 (the ntfy access token and the Matrix token travel only in the `Authorization` header, never in an answer, a log, an event payload or a published body). `GET /api/v1/notifications/status`
  answers the pending rows, the failed rows, the time of the last success and the time of the
  last failure per channel — the same rows of the outbox the dashboard tile reads
  (`resolveChannelStatus` of WP-M9-05, the shared contract `channelStatusListResponseSchema`).
  `/admin/channels` lists the failing channels with their last failure and the number of the
  failed rows, and the settings menu of an administrator shows a badge with the number of the
  failing channels as long as a channel fails (`specs/10-notifications.md` §11.8: a warning that
  only lives in a list of a page is not a warning — the tile of the dashboard and the
  `notification_failed` event of the ticket history keep carrying it as before).
- Every notification message links to its ticket (WP-M14-68, out of band in phase 14,
  requested by the office): a sent message now names the ticket it is about. §11.5
  already demanded "the deep link into the ticket", but every channel adapter had
  linked `env.PWA_URL` — the root of the PWA — so a recipient in Telegram or ntfy
  had to find the ticket again by hand. `drainOutbox` now hands
  `ticketDeepLink(env.PWA_URL, target.ticketNo)` (`<pwa-url>/tickets/<ticket-number>`)
  to `NotificationChannel.send` as `deepLink` and the channel registry passes it to
  every adapter: ntfy's `view` action and the `<label>: <url>` deep link of Telegram,
  Matrix, Signal, e-mail, web push and WhatsApp point into the ticket, also on a
  fallback row of the escalation chain. The link carries the ticket number only —
  no `status_token`, no credential, no contact data; the PWA root stays the fallback
  of an older row without a ticket number and of a test message, and the readiness
  link to `/oncall` (ADR-0021) stays with WP-M14-28.
- The escalation stage chain becomes configurable — specification, ADR-0023 and
  the phase split (WP-M14-58, out of band in phase 14, requested by the office;
  documentation only, no product code): the office needs a configurable number of
  escalation stages. `specs/07-escalation.md` gains §7.11: a stage is a row with
  a free `key`, a nullable `predecessor` and a `reached_by` event list,
  `PUT /api/v1/escalation/stages` replaces the whole set (max. 20 stages) in one
  transaction, the chain is validated (unique keys, predecessor exists, no cycle,
  order consistent with `position`), the predecessor carries the clock
  (otherwise from `received_at`) and removing a stage removes its rules through
  the foreign key `escalation_rules.stage_key` with `ON DELETE cascade`. ADR-0023
  supersedes decision 1 of ADR-0017 (the fixed stage count), every other decision
  of ADR-0017 stays. `PLAN.md` §6, §9, §14 and §19 carry the shape. The split is
  WP-M14-59 … WP-M14-67 (database `0037_escalation_stage_chain` → shared
  contracts and the chain validator → seed → replace-all stage-set API → engine
  on the chain → available stages of the ticket view → administration UI and
  texts → page tests → exit criterion); the files exist in this commit.
- The escalation stage chain lives in the database (WP-M14-59): migration
  `0037_escalation_stage_chain` adds `predecessor` and `reached_by` to
  `escalation_stages`, drops the fixed-key CHECKs and turns
  `escalation_rules.stage_key` into a foreign key with `ON DELETE cascade`. The
  installed five-stage chain is backfilled, so a running installation keeps its
  behaviour; the Drizzle schema mirrors the new columns and the cascade.
- The shared contracts of the stage chain are free of the five fixed keys
  (WP-M14-60): `EscalationStageConfig` carries `predecessor` and `reachedBy`,
  the rule and condition keys use the stage key pattern, the new
  `validateEscalationStageChain` names duplicate keys, missing or self
  predecessors, cycles, contradictory positions and unknown reaching events,
  and `escalationStagesBodySchema` accepts up to 20 stages. The default chain
  keeps its five stages as the seed only.
- The seed writes the default chain (WP-M14-61): every stage row of a fresh
  installation carries its predecessor and its reaching events, while an
  existing row stays untouched and the rule seed keeps its matching clocks.
- `PUT /api/v1/escalation/stages` replaces the whole chain (WP-M14-62): the
  service validates it against the transition event keys, upserts the submitted
  stages and deletes the missing ones in one transaction, so their rules cascade
  away while the firing log stays. A rule must name an existing stage and its
  explicit reference must match the clock of that stage; `null` takes the
  stage clock.
- The escalation engine reads the stage chain (WP-M14-63): it loads the active
  stages once per scan, derives the reached stages and the `stageReached`
  facts from `reached_by`, starts the clock of a stage at the latest event of
  its predecessor (or `received_at` without one) and fires a stage rule only
  while its stage is not reached. The hard-coded `STAGE_EVENTS` and
  `WAITING_STATUS_BY_REFERENCE` maps are gone.
- The available stages of the ticket view come from the chain (WP-M14-64): the
  detail answer offers the active stages whose `reached_by` names a transition
  the current status allows, so a newly added stage appears and a removed or
  inactive one does not. The fixed `ESCALATION_REACHABLE_STAGES` and
  `ESCALATION_STAGE_EVENTS` maps are gone.
- The escalation administration edits the chain itself (WP-M14-65): the stage
  tab renders the served stages instead of the five fixed keys, every stage
  offers its predecessor (or no predecessor), an add row creates a stage and a
  remove action names the affected rules before it saves the set without the
  stage. The German and English texts explain the chain and its cascade.
- A stage rule may take the clock of its stage (`reference = null`) on the
  database too (WP-M14-59/WP-M14-62 correction): migration `0038` replaces the
  clock check, and a stage write resets an explicit reference that no longer
  matches the moved predecessor clock instead of leaving the configuration
  unreadable.
- The configurable stage chain has its exit-criterion test (WP-M14-67): an
  intermediate stage is inserted, its rule fires once, the ticket view offers
  only allowed stages, and removing the stage keeps its firing and event rows.
- The stage tab is covered by page tests (WP-M14-66): served stage order,
  predecessor options, the add row, the remove action with its affected rule
  keys and the empty-key guard are asserted in both languages.
- The channel test send and the verification request carry a JSON body (WP-M14-55):
  the administration showed the untranslated Fastify code
  `FST_ERR_CTP_EMPTY_JSON_BODY` — removing the separate ntfy test topic had also
  removed the request body, while the page kept sending
  `content-type: application/json`. Fastify 5 rejects an empty body with that
  content type before the route runs, so neither the test message nor the one-time
  ntfy code reached the API and the target stayed _unverified_ without outbox rows.
  Both requests now send `{}`; the routes, their schemas and the saved row as the
  test target (WP-M14-51) stay unchanged.
- The ntfy publish request carries a timeout (WP-M14-53): `fetch` has none by
  default, so an ntfy server that accepts the connection but never answers held
  the drain worker and the admin test send open. The request is aborted after
  ten seconds and ends as the machine code `http_timeout` with a translated
  reason; the three attempts with backoff and the fallback chain stay as they
  are.
- The ntfy administration names the access token (WP-M14-52): `401` and `403`
  now say that the access token of the channel is missing or wrong — a claimed
  topic is only the second cause — the ntfy card warns while an enabled channel
  has no key, and the copied curl command carries
  `-H "Authorization: Bearer $NTFY_TOKEN"` while the row has a secret. The stored
  key itself never enters the command, the clipboard, an answer or a log.
- ntfy counts as configured only after the code came back (WP-M14-47): the
  channel showed "konfiguriert" as soon as a value stood in the row, and the
  sender used the environment instead of the saved row. StörDesk now sends a
  six-character code to the effective ntfy topic, stores its fingerprint and
  accepts it back through `POST /api/v1/admin/channels/ntfy/verification` and
  `…/verification/confirm`. Only a confirmed target appears as configured and
  produces outbox rows; the outbox, the drain, the enqueue and the admin test
  send use the saved configuration. A changed address or topic invalidates the
  proof, and an unverified ntfy channel is skipped in the fallback chain and in
  the mandatory minimum channels.
- The administration confirms the ntfy code (WP-M14-48): the ntfy card explains
  the setup in three steps, shows the subscription QR code and address of the
  saved topic, links to the personal subscription page and offers "Code senden"
  and "Code bestätigen". The state badge reads "ungeprüft" until the code came
  back and "geprüft" afterwards.
- A failed ntfy test send explains itself (WP-M14-49): the adapter reports the
  HTTP status as machine code (e. g. `http_407` when the topic is already
  claimed on ntfy.sh), and the administration shows a translated reason with a
  concrete hint instead of a bare "http_error". The verification code send
  carries the same reason in its answer params.

### Changed

- The record of WP-M14-79 is closed (record correction in phase 14): commit
  `6820920` implemented the spec and decision package of the offer and assign
  actions — `specs/07-escalation.md` §7.5 and §7.14, `specs/02-data-model.md`
  §4.13, ADR-0026 with its index row in `docs/DECISIONS.md` and the children
  WP-M14-80 … WP-M14-85 created in the same commit — and the whole chain
  WP-M14-80 … WP-M14-85b is shipped, but the document still carried `status:
planned` and the backlog table of `work-packages/README.md` still listed the
  row as `planned`. Both now read `done`, `PLAN.md` §16 names the correction
  and the phase-14 entry of `docs/REPO-MAP.md` carries the out-of-band office
  items WP-M14-76 … WP-M14-87. No product code, schema, route, UI,
  specification or ADR changes.
- The phase-14 record is closed (WP-M14-73): all 80 packages of phase 14 are
  implemented, the two exit criteria of the phase are proven by their
  integration tests (`phase14-exit.integration.spec.ts` of WP-M14-21 and
  `stage-chain-exit.integration.spec.ts` of WP-M14-67) and no follow-up is open.
  The documents WP-M14-23 … WP-M14-26 still carried `status: planned` although
  their packages landed long ago (`604e9d8`, `8e7c9cf`, `4316b58`, `6f8a93b`);
  the field now reads `done`, so the work packages and the backlog table of
  `work-packages/README.md` agree. `PLAN.md` §16 names the phase as closed, the
  phase row of the table of `work-packages/README.md` marks it as closed and the
  implementation status of `docs/REPO-MAP.md` ends with "Phase 14 complete". No
  code, schema, route, UI, specification or ADR changes — the decisions of the
  phase are settled (ADR-0019 … ADR-0025) and `PLAN.md` §19 carries no open
  decision of the phase.

### Fixed

- The acknowledge result is a selection (WP-M14-86, the follow-up of WP-M14-78):
  the acknowledge panel of the ticket view asked the result as a free text input
  whose placeholder listed the four values of the API (`fixed`,
  `partially_fixed`, `follow_up_required`, `no_fault_found`). A typo, a
  translation or a capital letter answered `400 invalid_request`, so the
  acknowledgement failed. The panel offers the four values as a `<select>` now,
  with a label per value (`detail.acknowledgeResult.*`) and the confirm button
  disabled until one is chosen.
- The offered stages come from the transition table (WP-M14-78): the ticket view
  offered a stage whose step the engine rejected (`409 invalid_transition`)
  whenever the administration had edited the rows of `ticket_transitions`,
  because `readReachableStages()` of `apps/api/src/escalation/config.ts` derived
  the allowed events from the code map `TRANSITIONS` while `transitionTicket()`
  read the table — the consequence ADR-0025 announced for WP-M14-40 and
  WP-M14-41. Both views of the escalation layer read the table now: a stage is
  offered while one of its `reached_by` events is an **active** row whose
  `from_status` is the current status, and the stage chain of
  `PUT /api/v1/escalation/stages` names the event keys of the table.
  `TRANSITIONS` and `TRANSITION_EVENT_KEYS` had no reader left and are removed.
- A failed action names its reason (WP-M14-77): the ticket view answered the
  generic "Die Aktion konnte nicht ausgeführt werden." for every failed
  escalation, because `actionErrorMessage()` looks the error code of the API up
  in `detail.errors` and that namespace only knew the codes of the delete —
  `invalid_request`, `invalid_transition`, `ticket_not_found`, `session_invalid`
  and `forbidden` all fell back to the generic text. The five codes have a text
  in `de` and `en` now, and the message of `invalid_transition` names the status
  of the ticket (the label of `status.values.<key>`, the raw key for a status the
  administration added). An unknown code keeps the generic notice.
- The work order of the office is accepted again (WP-M14-76): the stage selection
  of the ticket view sends the free text field of WP-M14-43 (`{ text }`), but the
  office route `POST /api/v1/tickets/:ticketNo/work-order` still validated the
  body against the schema `{ type, number }` of WP-M2-19c — the contract WP-M14-42
  replaced with the free text. Every work order of the office answered
  `400 invalid_request`, and the ticket view answered the generic "Die Aktion
  konnte nicht ausgeführt werden.", because that error code has no translation in
  `detail.errors`. `apps/api/src/tickets/workflow-routes.ts` uses the shared
  `workOrderRequestSchema` now — the same contract as the external route
  (`PATCH /api/v1/tickets/:ticketNo/work-order`) and as `transitionTicket()`, which
  writes `payload.text` into `tickets.work_order_text`. The row of
  `specs/08-objects-api.md` §9.3 names the new body.
- The compose file of the tunnel profile is valid again (WP-M14-75): the long
  syntax of `depends_on` requires the `condition` beside the `required`, and the
  service `cloudflared` carried only `required: false` — `docker compose` rejected
  the file with `services.cloudflared.depends_on.ntfy missing property
'condition'`. The service now names `condition: service_started`: the ntfy
  server stays optional (the tunnel can start on its own while only the profile
  `tunnel` is enabled) and the file passes the schema of the Compose
  specification. The three other compose files of the repository were valid
  before and stay valid.
- A deployment without a Cloudflare Tunnel starts again (WP-M14-74): the tunnel
  token of the service `cloudflared` was read with the strict
  `${CLOUDFLARE_TUNNEL_TOKEN:?…}`, and `docker compose` interpolates every
  service of the file — also the ones of a profile that is not selected. The
  missing token therefore stopped the config of the **core** stack of every
  deployment without a tunnel (and the Docker smoke test of the CI) with a
  message about a tunnel that was never wanted. `docker-compose.yml` reads the
  token as `${CLOUDFLARE_TUNNEL_TOKEN:-}`: the core stack starts unchanged while
  the token is empty, and the tunnel container of the profile `tunnel` stays
  stopped with the error of `cloudflared` in its log. `npm run ntfy:setup` names
  the state of the key in `.env` (missing, empty or set — never its value)
  before the operator starts the tunnel. The tunnel itself is unchanged
  (image, command, network, `depends_on`, no host port) and the operator
  command `docker compose --profile ntfy --profile tunnel up -d` stays.
- A self-hosted ntfy server that needs an access token now works (WP-M14-51):
  the key saved in the write-only secret field of the channel (and in
  `NTFY_TOKEN`) never reached any send, so the test message and the
  verification code failed with `403`. ADR-0022 makes that secret the access
  token of the server: the test send, the verification code and the outbox
  drain put it into the `Authorization` header of the publish request. The key
  stays out of every answer, log, error text, the subscription address and the
  deep link.
- The own channels page no longer hides the ntfy QR when Telegram is not
  configured (WP-M14-46): the page replaced every section with the Telegram
  error because the code route answered an unhandled `500` without a bot token.
  The route now answers `503 channel_not_configured`, the error is inline in the
  Telegram section, and the ntfy card stays visible — with the subscription
  address as selectable text and the hint that ntfy has to be selected for the
  events.
- The office ticket now notifies as well (WP-M14-20): `POST /api/v1/tickets`
  wrote the ticket and its `created` event but never a notification outbox row,
  so a ticket created in the administration never reached ntfy, Telegram or any
  other channel. The internal creation now enqueues the `ticket.created` rows in
  the same transaction as the ticket — a rollback leaves no outbox row behind.
- The ntfy channel publishes real JSON, not raw text: the adapter sent the JSON
  body to `/{topic}` with the action field `uri` and the string priority
  `default`/`urgent`, so ntfy showed the raw JSON as the message and dropped the
  title and the button. It now publishes to the server root (`POST /`) with the
  topic in the body, the action field `url`, and the numeric priority (`5` for a
  critical ticket, `3` otherwise) — the contract of
  https://docs.ntfy.sh/publish/#publish-as-json. A `view` action with an empty
  PWA URL is invalid and is now omitted instead of being sent. The channel card
  in the administration shows the corrected, copy-pasteable `curl` command.
- ntfy honours the selection of the user (WP-M14-45): the outbox published
  every ticket to the configured instance topic, so a phone that subscribed to
  the topic of the user (`stoerdesk-<userId>`) through the QR of the own
  channels page never received a ticket notification. The enqueue now reads the
  `ticket.created` selection of §11.4 and writes one ntfy row per user who
  selected ntfy, carrying that user's topic (the stored account topic or
  `stoerdesk-<userId>`); the drain passes the topic to the adapter. A user
  without a selection keeps the instance topic, and a critical ticket never
  queues the ntfy channel twice.

### Added

- The ntfy deep link of the subscription QR carries its host (WP-M14-33, out of
  band in phase 14): the ntfy app opens and subscribes a topic only with the
  host-carrying form `ntfy://<host>/<topic>` (the docs state that a
  `https://<host>/<topic>/subscribe` is not possible on Android), so the
  payload `ntfy://<topic>` of WP-M7-03 and WP-M14-13 never landed on a phone.
  The deep-link branch of `subscriptionValue` in
  `apps/web/src/features/settings/NtfySubscription.tsx` and the `deepLink` of
  `GET /api/v1/notifications/accounts/ntfy` in
  `apps/api/src/notifications/routes.ts` now build the documented form (host =
  the public server address without scheme, `?secure=false` for an `http://`
  server). No credential, token or user id enters the QR or the deep link —
  ntfy offers no URL-login scheme and ADR-0005 keeps every secret write-only,
  so a protected topic is unlocked by a login in the ntfy app itself. The
  adapter, the payload and the web-address branch of the card are unchanged.
- The selection of the channels per event type on the own channels page
  (WP-M14-17): `/settings/notifications` shows one row per event type of
  `specs/10-notifications.md` §11.4 with the channels as checkboxes — a
  channel that is not configured is not offered and a configured channel
  without a linked account of the user is marked as such; the selection is
  read from and replaced with `PUT /api/v1/notifications/preferences`
  (WP-M14-16) and its hint names the precedence rule of §11.4. Texts in
  `de` and `en`.
- The WhatsApp Web bridge becomes a channel adapter (WP-M14-14):
  `sendWhatsAppNotification` posts `{ chatId, text }` with
  `Authorization: Bearer <token>` to `POST {baseUrl}/messages` — the ADR-0020
  bridge contract of §11.6, StörDesk ships no browser and keeps no WhatsApp
  session. Only `200` and `202` mean accepted, every other answer is a
  `WhatsAppError('http_error')` with the status only — the bearer never enters
  an error message. The chain entry in `channels/index.ts` places
  `whatsapp` behind `webpush` (§11.1 order); the channel enters the chain only
  with the `WHATSAPP_BRIDGE_URL` / `WHATSAPP_BRIDGE_TOKEN` environment keys,
  and the send prefers the row `whatsapp` of `notification_channels`
  (`config.baseUrl`, `config.chatId`, write-only `secret`) over the
  environment (§11.2) over its own short-lived pool. No compose service, no
  user account and no pairing — that stays WP-M14-15.
- The chats of the bridge and the WhatsApp Web account (WP-M14-15):
  `apps/api/src/notifications/whatsapp-linking.ts` reads the chats of the bridge
  over `GET {baseUrl}/status` with `Authorization: Bearer <token>` (the ADR-0020
  contract of §11.6) — `readBridgeStatus(config)` answers `{ connected, chats:
[{ id, label }] }` and a missing base URL, an unreachable bridge, a non-ok answer
  or an invalid JSON answer all resolve to `{ connected: false, chats: [] }`, never
  an error of the administration; the bearer never enters an answer, a log or an
  error message. `GET /api/v1/notifications/accounts/whatsapp/status` (session)
  answers those chats to the own channels page, `POST /api/v1/notifications/accounts/whatsapp`
  stores the chat id the user picked as the account of the user via `storeAccount` of
  WP-M14-08 (`externalId` the chat id, `label` the bridge label, no secret) and refuses
  a chat the bridge does not know with `422 invalid_request` and stores nothing. The
  bridge bearer is read from the row `whatsapp` of `notification_channels` (public
  `config.baseUrl`, write-only `secret`) over the `WHATSAPP_BRIDGE_URL` /
  `WHATSAPP_BRIDGE_TOKEN` environment fallback (§11.2, ADR-0020). The own channels page
  gains the WhatsApp Web section — the state of the bridge, the list of its chats, the
  account of the user and the button to remove it — and the texts in `de` and `en`.
  No pairing inside StörDesk (ADR-0020), no reply of a chat and no change of the
  adapter of WP-M14-14.
- The selection of the channels per event type — the API (WP-M14-16):
  `apps/api/src/notifications/preferences.ts` reads and writes the rows of
  `notification_preferences` — one row per user, event type and channel
  (§11.4) — with `readPreferences(database, userId)` (ordered by event type
  and channel) and `writePreferences(database, userId, selection)`, which
  deletes the rows of the user and writes the given selection in one
  transaction, so the selection of another user is never touched and a
  repeated `(event_type, channel)` pair is written once. `GET` and `PUT
/api/v1/notifications/preferences` are session routes answering
  `{ preferences: [{ eventType, channel }] }`; the accepted values are the
  seven event types of §11.4 (ADR-0021) and the channel kinds of §11.1, an
  unknown event type or channel is a `422 invalid_request` and writes
  nothing. The shared contracts in `packages/shared/src/schemas/notification.ts`
  name the event types and the selection. A user without a row for an event
  type keeps the channel chain of §11.1; the enqueue is unchanged (WP-M14-18),
  the settings page is WP-M14-17 and the database check of the three readiness
  types is widened by migration `0039` of WP-M14-27.

### Changed

- The ntfy onboarding with the subscription QR (WP-M14-13): the ntfy adapter
  gains an optional `userTopic` and prefers the topic of the ntfy account of
  the user of a message when the caller set one, otherwise the configured
  topic of the instance (§11.3); `GET /api/v1/notifications/accounts/ntfy` is
  a session route that answers the public subscription address
  `${NTFY_PUBLIC_URL}/${topic}` and the `ntfy://<topic>` deep link of the
  signed-in user, whose topic is derived from the user id — `stoerdesk-<userId>`
  — and an empty answer (all fields `''`) when the ntfy server is not
  configured; the `NtfySubscription` card of WP-M7-03 is mounted on
  `/settings/notifications` with the API answer as its props (the build-time
  `VITE_NTFY_PUBLIC_URL` / `VITE_NTFY_TOPIC` fallback stays for an image build
  that carries them). No payload of the ntfy adapter changes beyond the
  urgency of WP-M14-07 and no browser push registration is added.
- The Matrix section of the own channels page (WP-M14-12): `/settings/notifications`
  gains a Matrix section with the homeserver, the matrix id and the access token
  (a password field, `autoComplete="new-password"`, never re-filled and never part
  of the page state after a reload); `Connect the Matrix account` sends them to
  `POST /api/v1/notifications/accounts/matrix` and shows the linked account with its
  `externalId` and the `secretSet` notice afterwards; a `Remove the Matrix account`
  action calls `DELETE /api/v1/notifications/accounts/matrix`; a refused pair or an
  unreachable homeserver is shown as inline text. The texts are added in `de` and `en`.
- The Matrix account linking is an API service and two session routes (WP-M14-11):
  `verifyMatrixAccount` asks `GET /_matrix/client/v3/account/whoami` of the
  homeserver of the user with the submitted access token and compares the
  answered `user_id` with the submitted matrix id;
  `POST /api/v1/notifications/accounts/matrix` stores the verified pair as the
  account of the user with the token as the write-only secret via `storeAccount`
  and answers `secretSet` only, while a refused pair, a homeserver that rejects
  the token, an answer that names no user and a malformed request answer
  `422 invalid_request`; `DELETE /api/v1/notifications/accounts/:channel` removes
  the own account of a channel with `204` and answers `404` for an unknown
  account. The token never appears in an answer, a log or an error message.
- The readiness allocation announces itself (WP-M14-26, spec and ADR-0021 only —
  no product code): `oncall.assigned`, `oncall.swap_requested` and
  `oncall.unconfirmed_reminder` join the notification event types, the
  technician selects their channels for them in `/settings/notifications`, an
  allocated technician and a swap request enqueue outbox rows in the transaction
  of the shift write, the escalation scan writes one
  `oncall.unconfirmed_reminder` per unconfirmed shift within
  `oncall.reminder_unconfirmed_h`, the outbox gains `event_type` and a nullable
  `shift_id` with the rule that exactly one of `ticket_id` and `shift_id` is set
  (migration `0039`) and an assigned `DRAFT` readiness becomes confirmable — the
  acceptance publishes it. `specs/04-oncall.md` §4a.3, §4a.4, §4a.9 and
  `specs/10-notifications.md` §11.4, §11.5, §11.7, §11.10, §11.12, §11.14 carry
  the contract, ADR-0021 the decision.
- The own channels page `/settings/notifications` lists the channels of §11.1 with
  the state of the account of the signed-in user (WP-M14-10): the Telegram section
  asks the linking API of WP-M14-09 for a one-time code, shows it as text with the
  bot guidance, submits it and shows the linked chat id and account; API errors
  arrive as inline text, removing an account is a placeholder section until the
  `DELETE` route of WP-M14-11 (the route is never called) and the settings menu
  gets the entry "Benachrichtigungen" / "Notifications" in the Personal group.
- The Telegram account linking is an API service and two session routes (WP-M14-09):
  `POST /api/v1/notifications/accounts/telegram/code` creates a one-time code
  (six unambiguous characters, ten minutes, used once) in the write-only settings
  row `notifications.telegram.code` bound to the requesting user, and
  `POST /api/v1/notifications/accounts/telegram` reads the pending updates of the
  bot (`getUpdates` with the stored offset), matches the code and stores the chat
  id as the Telegram account of the user via `storeAccount`; a wrong, expired or
  unknown code and a code of another user answer `422 invalid_request`, and the
  bot token never appears in an answer, a log or an error message.
- The prepared send view offers an HTML copy instead of the e-mail button
  (WP-M14-34): a `mailto:` body can only carry plain text, so the "E-Mail
  versenden" button is removed (the send returns later as a server-side WP)
  and "Kopieren (HTML)" copies the prepared ticket block to the clipboard with
  the browser's HTML flavour — `execCommand('copy')` over a programmatic
  selection, `ClipboardItem` as fallback — and the hint names the paste step
  into the e-mail program; the `email.*` texts of both languages are gone.
- The e-mail body of the prepared send view keeps real line breaks (WP-M14-22
  follow-up): the `mailto:` body is joined with `\n` and encoded only once —
  the literal `%0A` in the body is gone — and the title, the reported fault
  types and the deadline are added as their own lines.
- The accounts of the users are a service (WP-M14-08): `listAccounts`,
  `storeAccount` and `deleteAccount` read, upsert and remove the account of a
  user at a channel — at most one per channel, an update without a new secret
  keeps the stored one, and no answer carries the write-only secret (only
  `secretSet`).
- The prepared send view replaces the e-mail and the pdf view (WP-M14-22): the
  ticket detail header carries a paper-plane button ("Versenden" / "Send") that
  opens `/tickets/:ticketNo/send` — one branded, prepared view with the two
  buttons "Als PDF speichern" (`window.print()` with the A4 print CSS) and
  "E-Mail versenden" (a prefilled `mailto:` link) on top; all history events
  are visible in full (date, label, actor and event text), every block avoids
  page-break cuts and the photos appear on screen and in the printout; the
  former views `ticket-email-page.tsx` and `ticket-pdf-page.tsx` and the routes
  `/tickets/:ticketNo/email` and `/tickets/:ticketNo/pdf` are gone.
- A notification message carries the content of `specs/10-notifications.md` §11.5
  (WP-M14-07): the outbox target and `messageOf` now include the ticket number,
  priority, object name and location, system type, short text of the report and
  the AA/SA work order number if present — never a photo or contact data; the
  ntfy adapter publishes a critical ticket as `Priority: urgent` (the normal
  `default` otherwise) in the header and the JSON payload.
- The channels have their administration page (WP-M14-06): `/admin/channels`
  lists the channels of `GET /api/v1/admin/channels` with their state and public
  configuration, saves the editable fields and an optional write-only secret
  through `PATCH /api/v1/admin/channels/:kind` and sends a test message through
  `POST /api/v1/admin/channels/:kind/test`; the secret field never shows a
  stored value, the settings menu links the page as "Kanäle" / "Channels".
- The channel configuration has its API (WP-M14-05): `GET /api/v1/admin/channels`
  answers the effective configuration of every channel behind `notification.read`
  and `PATCH /api/v1/admin/channels/:kind` plus
  `POST /api/v1/admin/channels/:kind/test` behind `notification.write`; a
  non-empty secret replaces the stored one, an empty or missing secret leaves it
  untouched, no answer carries a secret and a failing test send is a `200` with
  `delivered: false` and the adapter code.
- The configuration of the messenger channels lives in the database (WP-M14-04):
  migration `0033_notification_channel_config.sql` extends `notification_channels`
  with `kind` (unique), `enabled`, `label`, `config` (jsonb) and the write-only
  `secret` and creates `notification_accounts` and `notification_preferences`;
  the service `apps/api/src/notifications/config.ts` answers the effective
  configuration per kind (`readChannelConfiguration`) — a row wins over the
  environment, a kind without a row keeps its environment values, a disabled
  channel is not configured — and carries `secretSet` instead of the secret.
- The escalation administration speaks the language of the interface (WP-M13-18):
  the stage headings use the stage name of the current language, the reference
  events, the condition fields and operators, the action types and the channels of
  a notify action show their i18n label instead of the raw key and the broken
  German page texts (English leftovers, the inverted add/remove labels and the
  nonsensical `any` mode) are repaired; the saved payload keeps its technical keys.
- The back links of the administration and settings pages lead to the settings
  menu (WP-M14-02): the twelve pages that carry a back link point to
  `/settings` instead of the retired `/admin`, and the three back-link texts
  say "Zurück zu den Einstellungen" / "Back to settings".
- The standalone administration menu is gone (WP-M14-01): the page `/admin` and
  its module cards are deleted, every administration module is a link of the
  settings menu at `/settings`, the retired address `/admin` and the retired
  update page `/admin/update` redirect there, and the texts of the removed page
  (`settings:admin.home.*`, `common:auth.links.admin`) leave `de` and `en`.
- The escalation logic of phase 13 is complete (WP-M13-09 … WP-M13-17): the ticket
  detail view replaces the workflow buttons with the selection of the stages the
  server answers as reachable (`availableStages`); a choice runs the workflow route of
  that milestone and the comment goes to the comment route. The former manual
  escalation is gone: the route `POST /api/v1/tickets/:ticketNo/escalate`, the settings
  routes `GET/PUT /api/v1/settings/escalation-stages`, the shared contracts of the
  former catalogue, the hard-coded `ESCALATION_RULES` and the administration page
  `/admin/escalation-stages` are removed, `/admin/deadlines` redirects to the new page.
  The new administration page `/admin/escalation` carries the tabs `Fristen` (deadline
  hours per priority) and `Stufen & Regeln` (the stages, their rules with reference,
  minutes per priority, condition and ordered actions); the rule editor saves with one
  `PUT /api/v1/escalation/config`, the condition builder reads the closed field list and
  the operators from the shared contract, the action editor offers the configured
  channels (`GET /api/v1/escalation/channels`), the webhook endpoints and the note text
  with drag-and-drop order. The reaction minutes leave the deadlines settings
  (`GET/PUT /api/v1/settings/deadlines` answers the hours only) and the scan never reads
  the legacy `ticket.escalation.*` rows again — the seed is the only reader. The phase-13
  exit criterion asserts that a stage rule fires once per threshold, its condition
  decides, the three actions write their rows, the deadline rules fire at 80 % and 100 %
  and the removed routes answer `404`.
- CI browser install is resilient (no work package, ADR-0018): the runs `v1.1.2` …
  `v1.1.7` failed in `Install Chromium for the E2E smoke test` with
  `Temporary failure resolving 'azure.archive.ubuntu.com'` and apt exit `100` — the
  runner could not reach its Ubuntu package mirror, the app code and the tests were fine.
  The step now writes `Acquire::Retries "4"`, `Acquire::http::Timeout`,
  `Acquire::ftp::Timeout` and `DPkg::Lock::Timeout` into `/etc/apt/apt.conf.d`, caps one
  attempt with `timeout 300`, repeats the whole `npx playwright install --with-deps
chromium` once 30 seconds later and, if the mirror stays unreachable, takes the browser
  alone from the Playwright CDN and writes a `## Chromium without browser dependencies`
  block into the run summary. A mirror outage costs minutes, not a version without images.
  The gate stays strict: without a browser from apt and from the CDN the step fails, the
  run stays red, `Dispatch publish run` never starts and `scripts/e2e-check.mjs` refuses
  the tests against a browser that does not start (`PLAN.md` §18.2).
  today (out of band, closes WP-M12-09): item 5 clicks the inline acknowledge button of
  the escalation section instead of the dropdown removed by WP-M12-06, item 1 asserts the
  photo previews with `expect(…).toHaveCount(2)` and the run exits with the status code of
  `main()`.
- The escalation stages are the workflow milestones (WP-M13-01, ADR-0017):
  `specs/07-escalation.md` defines the five stages (`review`, `work_order`,
  `assignment`, `acceptance`, `acknowledgement`), a stage as a milestone to be
  reached, the waiting deadline per priority, the typed conditions, the actions
  (`notify`, `webhook`, `history`), the relational data model and the API. The
  manual stage catalogue and the `level` of the hard-coded rules are gone —
  phase 13 implements the decision.

### Added

- The working plan of the messenger channels (WP-M14-03): `specs/10-notifications.md`
  carries the reviewed contract of the channels — the configuration in the
  database with the environment as the fallback, the accounts of the users, the
  linking of Telegram, Matrix, ntfy and WhatsApp Web, the selection of the
  channels per event type, the mandatory minimum channels of critical tickets,
  the content of a message and the warning on a failed channel. ADR-0019 decides
  that the configuration of a channel and the accounts of the users live in the
  database (the environment stays the fallback, the secrets stay write-only),
  ADR-0020 decides that WhatsApp Web is an external bridge of the operator:
  StörDesk speaks a small HTTP contract to it and ships no browser and no
  WhatsApp session. The phase is split into WP-M14-04 … WP-M14-21.
- Acceptance suite for items 1–12 (WP-M12-02, closes phase 12):
  `scripts/e2e-acceptance.mjs` drives the criteria of `specs/16-acceptance.md` §16.1 in
  one ordered run against a throwaway database and the running API/web pair — QR report
  with two photos and office notification, flight-mode report, competing claim, decline
  and acknowledge rules, deadline escalation, object API, fault-free counter, statistics
  median, channel retry/fallback, web-push delivery and the on-call calendar. Every item
  prints `PASS`/`FAIL`/`UNVERIFIED`, the run ends with `acceptance: 11/12 verified`
  (item 11 `UNVERIFIED` by design: the web app has no push-subscription registration).
- The top-right dropdown of the shell is gone (WP-M12-08): the gear next to the version
  opens the settings page directly, the logout moved to the account group of that page
  and the header keeps only the logo, the company name, the top-level links and the
  version.
- Settings overview page (WP-M12-07): `/settings` lists every settings and administration
  destination as a link card, grouped by topic — "Persönlich" (own settings, own
  readiness), "Darstellung" (appearance, dashboard and statistics), "Meldungen"
  (tickets, new report, statistics), "Objekte" (objects, QR stickers), "Verwaltung"
  (administration, users, roles, groups, fault types, detected errors, deadlines,
  escalation stages, on-call plan, BMAcloud sync, API keys, webhooks) and "Konto" with
  the signed-in e-mail and the logout button.
- Ticket detail escalation section (WP-M12-06): the top-right hamburger menu is gone and
  its actions live in one section under the photos — the status-dependent workflow
  buttons, e-mail, cancel, delete and "Zurück zur Liste" as visible buttons with their
  existing confirm panels, plus a stage dropdown offering "Kommentar" and every
  configured escalation stage with the stage after the last manual escalation preselected
  and the text field next to it. A stage is written as `escalation_set` (forwards or
  backwards), the chosen stage is named in the history row and all labels come from the
  new `ticket:detail.escalation.*` keys in `de` and `en`.
- Manual escalation write (WP-M12-05): `POST /api/v1/tickets/:ticketNo/escalate`
  (guarded by `ticket.comment`) appends either a `comment` event or one
  `escalation_set` event with the chosen stage and text. The stage may move
  forwards or backwards; the route changes no status, assignment or deadline.
- Escalation-stage administration (WP-M12-04): `/admin/escalation-stages` manages the
  ordered stages with key, German and English name and deadline minutes, reorders them
  by drag and drop, and stays read-only without `settings.write`.
- Freely definable manual escalation stages (WP-M12-03): the shared contract
  `packages/shared/src/schemas/escalation-stages.ts` orders stages by array position,
  requires German and English names (more locales stay possible) and a deadline per
  stage; the settings service stores the catalog in `ticket.escalation_stages`,
  `GET /api/v1/escalation-stages` serves it to every holder of `ticket.read` and the
  `settings.read`/`settings.write` pair under `/api/v1/settings/escalation-stages`
  administers it.
- One display for both surfaces (WP-M10-36): the wall monitor no longer has its own
  view — `/tv/:token` renders the shared `DashboardDisplay` the start page renders
  (statistics first, then the open tickets). On the wall nothing is clickable: the
  tiles, the ticket numbers and the channel tile are plain blocks and the primary
  action is not offered — a display is never interactive.
- Acceptance criteria as a reviewable slice (WP-M12-01): `specs/16-acceptance.md` is
  filled by mirroring the acceptance summary of `PLAN.md` §20 (items 1–12) — the
  original book chapters 18 + 19 were not supplied — and adds the mapping of every
  item to the already-implemented surfaces (QR report path, offline flight mode,
  offer claim, decline, acknowledge, escalation, object API, dashboard counter,
  statistics, notification fallback, web push, on-call calendar). Documentation only;
  the phase-12 split announces WP-M12-02, an acceptance end-to-end suite for items
  1–12 (`scripts/e2e-acceptance.mjs`, planned).

- "Bereitschaft" becomes a menu entry of its own (WP-M10-35): the header navigation shows
  `Dashboard`, `Tickets` and `Bereitschaft` ("On call"), the entry leads to the readiness
  page `/oncall` and stays active there.
- The readiness page of the office (WP-M10-34): `/oncall` shows the readiness calendar of
  everybody first and the own readiness below it — the personal iCal feed, the own shifts
  with confirm, decline and swap. A button to the administration of the readiness
  (`/admin/oncall`) is visible only for a user with the permission `oncall.admin`.
- The readiness calendar of the office (WP-M10-33): the new `ReadinessCalendar` component
  shows the week of everybody who has the readiness — every shift with its pool, the
  technician and its state — and can step a week back and forward. The names of the
  technicians come from the members of the pool; the times stay Europe/Berlin.
- The start page shows the statistics and the open tickets (WP-M10-32): the fault-free
  counter, the four tiles and the evaluation averages come first, below them the list of
  the open tickets with the mini timeline and the last entry of the history — every row
  links to its ticket. The on-call tile is gone: the readiness has its own page
  (`/oncall`), the snapshot keeps the section for the API.
- One list of the open tickets for the dashboard and the wall display (WP-M10-31): the new
  `OpenTickets` component renders the object, the ticket number, the status, the priority,
  the mini timeline and the last entry of the history of every open ticket. The wall
  display uses it and loses its on-call panel, so both pages show the same blocks. The
  wording "Brennt jetzt" ("Burning now") is gone — the category is called "offene Tickets"
  ("Open tickets") in `de` and `en`.
- The open tickets of the dashboard carry the mini timeline and the last event (WP-M10-30):
  every row of the snapshot's `burningNow` list answers `timelineState`, `percent` and
  `remainingMs` — computed with the shared `computeTicketTimeline` and the same inputs as
  the ticket list — plus `lastEvent`, the newest entry of the history of the ticket (`null`
  when the ticket has no event yet). The dashboard and the wall display can show the same
  thing.
- Festgestellte Fehler (Phase 11): ein Admin-Katalog unter `/admin/detected-errors` (anlegen, bearbeiten, archivieren, löschen mit `409` bei Nutzung) ergänzt die Schließung eines Tickets: im Close-Dialog sind neben dem optionalen Kommentar ein oder mehrere festgestellte Fehler auswählbar, unabhängig von der gemeldeten Störung (WP-M11-01 … WP-M11-07). Die Statistik gruppiert neu nach `byDetectedError` (WP-M11-05, WP-M11-08), Integrationstests decken CRUD, Close-Speicherung und Frequency ab (WP-M11-09).
- The report form and the internal office form now order their fault checkboxes by
  how often a fault was reported in the last 30 days (WP-M10-20): most frequent first,
  ties by key, so the top-left checkbox in reading order is the fault the installation
  saw most often. The fault-catalog administration screen keeps a stable alphabetical
  list and re-sorts itself (WP-M10-20b).
- The dashboard snapshot and start page now surface the most frequent fault of the
  last 30 days (WP-M10-21, WP-M10-21b): a language-neutral `topFault` block (`key` plus
  `count`, ADR-0015 window) rendered on the start page with the localized fault label
  and the ticket count. The block is absent (not shown) when no fault qualifies.
- The uploads volume joins the backup cycle (WP-M10-17): the `backup` profile of
  `docker-compose.yml` mounts the `uploads` volume read-only and every cycle writes a
  pair into the `backups` volume — the database dump `stoerdesk-<timestamp>.sql.gz` and
  the uploads archive `stoerdesk-<timestamp>-uploads.tar.gz` — bounded by the same
  `BACKUP_RETENTION_DAYS`. `docs/DEPLOYMENT.md` documents restoring database and uploads
  **of one cycle together** (a `ticket_photos` row without its file is a broken ticket
  gallery). `scripts/restore-drill.sh` proves the pair end to end on throw-away targets:
  it starts the real `db` and `backup` services in its own Compose project and volumes,
  seeds rows and two photo files, lets the profile write dump + archive, restores both
  into a fresh database and a fresh uploads volume and compares the row counts and the
  photo manifest; without a Docker daemon it exits 1 as `UNVERIFIED`, never green.
  `scripts/docker-smoke.sh` runs the drill after the health checks, so the Docker CI job
  proves it (ADR-0014 decisions 5 and 6).
- Phase 10 is complete (WP-M10-18): the exit integration test mints an API key, drives
  the external object and ticket API, verifies the signed webhook delivery, and covers
  the CSV import and the personal-data export and erasure paths. The phase closes with
  no open follow-up; phase 11 starts next.
- A saved comment is visible at once (WP-M5-17): the service worker serves the ticket
  detail from its `internal-tickets` cache, so the read after a write answered with the
  copy from before the write and the comment stayed invisible until the next reload. A
  write to a ticket now drops that copy — the service worker owns the cache, so it
  invalidates it itself.
- The comment composer warns before it writes (WP-M5-18): clicking "Kommentar speichern"
  opens a dialog that names the append-only rule — a saved comment can no longer be
  changed or deleted — shows the text again and offers "Speichern" and "Abbrechen". The
  write runs only after the confirmation.
- The comment field checks the spelling with the dictionary of the browser (WP-M5-18): it
  carries the interface language (`de` or `en`) and `spellCheck`, and a line under the
  field names the browser spell check. It works offline and ships no extra download.

- Dashboard evaluation block on the start page (WP-M10-19b): below the tiles the page
  shows the four averages of the snapshot's `evaluations` block — review, first response,
  acknowledge and processing time — as whole minutes, `keine Daten` for a `null` average,
  with the ticket count of the 30-day window in the panel header. Averages only: the
  worst reaction time (max/p90) is neither part of the snapshot query nor of the page.
- Dashboard evaluations (WP-M10-19): the snapshot gains an `evaluations` block
  (`specs/11-dashboard.md` §11.4a, ADR-0015) with the last-30-day ticket count of the
  counter's qualifying set and four nullable whole-minute averages —
  `averageReviewMinutes`, `averageFirstResponseMinutes`, `averageAcknowledgeMinutes`
  (the §12.2 phases measured from `reported_at`) and `averageProcessingMinutes`
  (`closed_at` minus `reported_at`). Averages only: the SQL has no median, no p90 and no
  max, so the worst reaction time is never calculated and never displayed on the
  dashboard; a window without samples answers `null`. The statistics API and the
  statistics page keep their p90 columns.
- Personal-data export and erasure routes (WP-M10-16): `GET /api/v1/privacy/tickets/:ticketNo/export`
  answers the reporter contact fields, the photo metadata and the audit rows without their
  payloads (never the status token, never the internal notes of other users) and
  `POST /api/v1/privacy/tickets/:ticketNo/erase` takes a 5–1000-character reason, nulls
  `reporter_name`/`reporter_phone`/`reporter_email` and appends exactly one `personal_data_erased`
  event with the reason length and the actor; both are session routes guarded by `user.write` (no
  API-key scope reaches them), erasure is idempotent (a repeat answers `200 alreadyErased` and
  writes no second event) and never deletes the ticket.
- The ticket detail shows the reporter metadata (WP-M2-98e): a backdated report gets
  a `Meldung gemeldet` history row at its real `reportedAt`, and the info table adds
  the channel (Telefon/E-Mail/Messenger) and the reporter kind (intern/extern) from
  the `created` event payload; historic tickets without the payload show `–`.
- The ticket timeline shows `Gemeldet am` and `Erfasst am` (WP-M2-98d): a backdated
  report draws a `reported` marker at the start of the bar while the `created` marker
  stays at the server capture time, so both times are visible; a normal report keeps
  the single `created` marker.
- The internal create form at `/tickets/create` groups the reporter fields
  (WP-M2-98c): a `Meldender` section with the internal/external radio, the active-user
  picker and name/phone/e-mail, a `Meldezeit` field defaulting to now and accepting past
  times, and a `Meldungskanal` radio with exactly one of Telefon, E-Mail or Messenger.
- The internal ticket API accepts a backdated `reportedAt`, the reporter channel,
  the reporter kind and the internal reporter (WP-M2-98b): a report time in the future
  answers `400 invalid_request` (five-minute grace), `received_at` stays server time,
  the deadline starts at `reportedAt`, an internal kind requires an active
  `reportedByUserId` (name and e-mail are filled from that user) and
  `GET /api/v1/tickets/reporter-users` lists the active users for the form.
- Internal reports carry reporter metadata (WP-M2-98): `tickets.reporter_channel`
  (`phone`, `email`, `messenger`), `tickets.reporter_kind` (`internal`, `external`) and
  `tickets.reported_by_user_id` (the internal employee who handed the fault to the
  recorder, FK to `users` with `ON DELETE SET NULL`) arrive with migration `0028`.
  Existing tickets keep `NULL`; the columns are written by the follow-up API, form and
  detail packages.
- Closed tickets older than the retention window lose their reporter contact data (WP-M10-15): the daily `privacy-retention` pg-boss job at 03:30 sets `reporter_name`, `reporter_phone` and `reporter_email` to `NULL` for tickets whose `closed_at` is at or before `now - privacy.contact_retention_months` (24-month default) in batches of 500, removes the `ticket_photos` rows and their files below `UPLOAD_DIR` after `privacy.photo_retention_months` (a missing file is never an error), drops `report_throttle` rows after 30 days and `bma_sync_runs` rows after 365 days — the two open retention questions of phase 2 settle with ADR-0014. The run is idempotent, never edits an append-only event row and never deletes a ticket, and the log carries the four aggregate counters (`anonymized`, `photosDeleted`, `throttleDeleted`, `syncRunsDeleted`) only; the scheduler starts only from the direct API start and the two settings keys are readable through `readPrivacyRetentionSettings`.
- The object list can be imported from a spreadsheet file at `/objects/import` (WP-M10-14): the browser reads the CSV file and posts its text as JSON, so no multipart parser and no server-side upload directory exist. The page shows the header of the file with the target every column resolves to (the submitted mapping first, otherwise the German aliases of §9.4), offers a mapping control per column and keeps an unmapped column out of the import, previews every row with its line, its `new`/`changed`/`unchanged`/`error` action, its changed fields and its row error inline, counts the four actions in a summary and answers the commit action with the `applied` counters of the database. Without `object.import` the page stays read-only — the file never leaves the browser and the notice says why — and the object list links the page.
- The object list can be imported through `POST /api/v1/objects/import/preview` and `POST /api/v1/objects/import` (WP-M10-13): both routes are office-internal and guarded by `object.import` — a session without that permission gets `403 forbidden`, an anonymous one `401 session_invalid` and no bearer scope reaches them. A malformed body or an unknown mapping target answers `400 invalid_request` with the field paths of the failed schema (an unknown target is reported as `mapping.<header>`), an empty file, a duplicated header or an over-limit document as `csv`. The preview answers rows and action counts and writes nothing; the commit repeats it and answers the same shape plus `applied: { created, updated, unchanged, failed }`, so a row error stays visible in its line and never blocks the other rows. Registered from `apps/api/src/index.ts` next to the object routes; the page comes with WP-M10-14.
- The object list can be imported from a spreadsheet file (WP-M10-12): the CSV service reads comma or semicolon files (UTF-8, quoted cells with doubled quotes, LF or CRLF, max. 2 MB and 5,000 data rows), maps the header case-insensitively through the German aliases `objektnummer`, `bezeichnung`, `strasse`, `hausnummer`, `plz`, `ort`, `ansprechpartner`, `telefon`, `email` and `notiz` or an explicit mapping, and previews every row as `new`, `changed`, `unchanged` or `error` with its line, its `{ code, params }` errors and the changed field names. `applyObjectImport` commits the valid rows by `object_no` in one transaction — new rows get a generated QR token, changed rows replace only the mapped fields, unchanged rows stay untouched, a row error never blocks the other rows and a second identical import reports `unchanged` and writes nothing. `qrToken`, `externalId`, `externalType` and `active` are never import fields; the routes and the page come with WP-M10-13 and WP-M10-14.
- The webhook administration lives at `/admin/webhooks` (WP-M10-11): list, create, edit and delete endpoints with URL validation, event checkboxes, an active switch and the signing secret shown once; the settings menu links the page, writes are hidden without `settings.write`, and the OpenAPI document now carries the `/webhooks` and `/webhooks/{id}` admin paths.
- Webhook delivery runs every minute (WP-M10-10): `ticket_events` rows for `created` and status-changing events become one `PENDING` delivery per active subscribed endpoint, the unique endpoint/event key makes the scan idempotent, and each request carries `X-StoerDesk-Signature: t=<timestamp>,v1=<hmac>` plus `X-StoerDesk-Event`. A non-2xx answer, timeout or network error retries after 1, 5, 25 and 125 seconds and ends `FAILED` on the fifth attempt; the log carries status and duration only.
- Webhook endpoints are managed under `GET/POST/PATCH/DELETE /api/v1/webhooks` (WP-M10-09): `settings.read`/`settings.write`, URL validation, the two subscribed events `ticket.created` and `ticket.status_changed`, and a signing secret that is answered once on create and never listed again. The new `webhook_endpoints` and `webhook_deliveries` tables keep the delivery history after an endpoint is deleted.
- The external ticket API accepts bearer keys (WP-M10-08): `POST /api/v1/tickets` resolves the object by `objectNo`, writes `source = API` and records a `system` actor with the key id; `GET /api/v1/tickets` supports `updated_since`, `status`, `objectNo` and `limit`; `PATCH /api/v1/tickets/:ticketNo/work-order` uses the existing state machine and answers `409 invalid_transition` or `404 ticket_not_found`.
- The external object API accepts bearer keys (WP-M10-07): `GET /api/v1/objects` supports `updated_since` and `limit`, `PUT /api/v1/objects/:objectNo` creates or replaces an object, `POST /api/v1/objects/bulk` reports one result per item without rolling back valid rows, and the soft delete accepts the `objects:write` scope.
- The external API is published as OpenAPI 3.1 under `/api/docs` and `/api/docs/json` (WP-M10-06): bearer authentication, API-key management, object list/read/upsert/bulk/soft-delete and ticket list/create/work-order paths, generated from the shared Zod contracts; office-internal routes stay out.
- External requests can authenticate with `Authorization: Bearer sk_...` (WP-M10-05): `apiKeyPlugin` verifies the hashed key, rejects malformed, revoked and expired keys with `401 api_key_invalid`, and the dual guard `requireScopeOrPermission` accepts a session permission or an API-key scope while a key without its scope gets `403 forbidden`.
- The admin page `/admin/api-keys` lists, creates and revokes external API keys (WP-M10-04): scope checkboxes, optional expiry, the plaintext token shown exactly once with a dismiss action, and read-only mode without `apikey.write`.
- Phase 10 (API and hardening) is split and started (WP-M10-01): `specs/08-objects-api.md`
  now defines CSV object import (§9.4) and the external REST API (§9.5) — bearer API keys
  with the four scopes `objects:read`, `objects:write`, `tickets:read`, `tickets:write`,
  object upsert/bulk/updated-since, external ticket creation and work-order updates,
  HMAC-signed webhooks with five backoff retries and OpenAPI under `/api/docs`.
  `specs/14-nfr.md` defines the privacy retention (contact data and photos 24 months after
  closing, throttle rows 30 days, BMA sync history 365 days), personal-data export and
  erasure, the uploads backup and the restore drill. ADR-0013 and ADR-0014 record the
  decisions; the phase is split into WP-M10-02 … WP-M10-18.
- Phase 9 (dashboard and statistics) is complete (WP-M9-01 … WP-M9-18): the live
  dashboard at `/` reads one snapshot (`GET /api/v1/dashboard`) and updates through the
  authenticated SSE stream (`/api/v1/dashboard/stream`, 30-second refetch fallback) with
  the fault-free counter and record, the open/overdue/unreviewed/pool tiles, the on-call
  and channel tiles; the token-protected wall display `/tv/:token` polls every 15 seconds
  without a session and never renders contact data; `/admin/dashboard` rotates the TV
  token, toggles anonymisation and sets the conspicuous threshold; the statistics page
  `/stats` filters by range and dimensions in the URL and renders reaction times, an
  inline-SVG frequency series, the three groupings, top objects with the conspicuous
  marker and the compliance and decline cards; `/api/v1/stats/*` answers the JSON sections
  and `/api/v1/stats/export.csv` streams the semicolon-separated export under `stats.export`.
  The exit criterion (counter reset on a new report, ignored test/cancelled tickets and the
  printed reaction-time median) is proven by `phase9-exit.integration.spec.ts`.

### Changed

- The ticket detail view carries its e-mail export and its cancel button in the header
  (WP-M12-09): the export is an icon button (envelope, 44 px target, the localized label
  as `aria-label`) next to the cancel button, both at the top right beside the status and
  priority badges. The escalation section keeps the status-dependent workflow actions and
  the permanent delete. The way back to the list is deleted for good — the button, its
  handler branch and the `detail.back` / `detail.menu.back` labels of `de` and `en` are
  gone.

- The i18next line of the web app is aligned so one copy resolves: `apps/web/package.json`
  now pins `i18next: ^27.0.1` and `react-i18next: ^17.1.13` instead of `^26.5.11` and
  `^17.1.9`. `react-i18next` 18 declares the peer `i18next >= 27.0.0`, so Dependabot's
  bump of `react-i18next` installed a second, workspace-local copy of `i18next` next to
  the hoisted one — two different `i18n`/`TFunction` types, and `tsc --noEmit` rejected
  every hand-over between `apps/web/src`, `packages/shared` and the tests. The 27 line is
  the one 17.1.13 was released with, so the app keeps its 17-line behaviour.

- The ticket detail history (`Verlauf`) always names the date next to the clock time: the
  event rows used to carry a bare `hh:mm:ss` stamp, so two entries of different days were
  indistinguishable. They now render date and time through the same formatter the
  backdated-report row already used, and both timestamp columns of the section widened
  from `w-32` to `w-36` so the en-US form no longer overflows its gutter.

- The ticket detail names the fault field "Gemeldete Störungsart" ("Reported fault type",
  WP-M11-11): the chips under title and description are the fault types this report was made
  for, not the whole catalogue. The shared key `ticket:detail.field.faults` changed in `de`
  and `en`, so the ticket e-mail export shows the same label; the report form, the internal
  creation form and the fault-catalog administration keep their wording.
- The object list lost its external indicator (record WP-M9-26 — the commit `d1e34eb`
  landed without a work package): the rows no longer carry the "extern gepflegt" badge of
  WP-M2-39 next to the object number and the `Typ` column of WP-M2-66 (header, cells and the
  `externalTypeCategory` import) is gone, so the list shows object number, name, address,
  active badge and the edit/delete actions as a flex row side by side. The keys
  `list.externalBadge`, `list.externalHint` and `list.columns.type` were deleted in `de` and
  `en`. Nothing else changed: the API still answers `externalId` and `externalType`, the BMAcloud
  sync still writes them and the object detail still carries the external information — the
  list simply stopped presenting them. The record also corrects the off-by-one WP references
  in the `branding-state.ts` module comment (internal creation gate WP-M9-25, ticket view
  gate WP-M9-24).

- The branding title switch has one reading point (WP-M9-23): the `titleEnabled`
  flag of the branding row was read four times with four copies of the same rule.
  `apps/api/src/settings/branding-state.ts` exports `readTitleEnabled` (the row
  read), `parseTitleEnabled` (the value rule) and the `BRANDING_KEY` constant;
  the branding route, the public QR resolve, the public report and the internal
  creation read the flag through it. A missing or malformed row still means
  `false`, so the behaviour is unchanged.

### Fixed

- Acknowledging a ticket stops its timeline (WP-M12-02, acceptance item 5): the
  workflow transition only wrote `status` and `updated_at`, so `acknowledged_at`
  (and with it `timeline.stoppedAt`) stayed `null` even though the status was
  `ACKNOWLEDGED`. `transitionTicket` now writes the workflow columns of `PLAN.md` §7
  for its milestones in the same statement as the status — `review_started_at` and
  `reviewed_by_user_id`, `work_order_type` and `work_order_number`, `accepted_at`,
  `acknowledged_at` and `closed_at`. A ticket therefore never shows a status whose
  timestamp is missing; `apps/api/src/tickets/__tests__/workflow-columns.integration.spec.ts`
  proves it.
- The offline conflict banner of the open ticket detail updates without a reload
  (WP-M5-06): after the replay of an offline write answered `409 invalid_transition`,
  the conflict row was written to the outbox but the banner of the page kept the rows
  it had read on mount — a CI run of the phase-5 E2E lost the reload race and reported
  `getByText('Konflikt: invalid_transition – aktueller Status CANCELLED')` as not found
  (one of fourteen Playwright tests failed, the check run exited 1). `apps/web/src/lib/outbox.ts`
  announces every write to an `internal_actions` row through `onActionChange`, the hook
  `useInternalActions` re-reads the rows of its ticket on that announcement and the E2E
  asserts the conflict on the open page before it reloads.

- The phase-5 offline E2E (`apps/web/e2e/offline-internal.spec.ts`) is green again after
  WP-M12-06 and WP-M12-08 removed the dropdowns: both tests still opened the options
  dropdown with `getByRole('button', { name: /Optionen|Options/ })` before choosing the
  acknowledge entry, so the locator waited 30 s for a button that no longer exists and four
  of the fourteen Playwright tests failed. The acknowledge button of the escalation section
  is clicked directly; its inline confirmation panel is addressed as before.

- The administration-home test located the deadlines card by `/Fristen|Deadlines/`, which
  stopped being unique once WP-M12-04 added the escalation-stage card with the hint
  "Stufen, Namen und Fristen …": `screen.findByRole('link', …)` found two links and the
  assertion failed. The locator is anchored to the card title (`/^(Fristen|Deadlines)/`)
  and keeps the href and the "not planned" checks.

- The future-report-time warning of the internal creation form is German again (WP-M11-12):
  the `de` value of `ticket:internal.create.errors.reportTimeFuture` held an English
  sentence inside a German article (`Die reported time must not be in the future. …`). It now
  reads `Die Meldezeit cannot be in the future. Please choose now or a past time.`, using the
  `Meldezeit` term of the form; `en` already carried the correct English text and stays
  unchanged, so `i18n:check` keeps de/en parity.
- The dashboard stream no longer drops a change that arrives while a client reacts to the
  first snapshot (WP-M9-39): `GET /api/v1/dashboard/stream` sent its first snapshot **before**
  it captured the probe baseline. A client that reacts to the snapshot — the integration test
  inserts a ticket right away — could commit its change before the baseline query read the
  table, and the baseline then already contained it. The probe saw no difference and sent no
  second snapshot, so the client waited for a snapshot that never came. The window is one
  database round trip: on a developer machine it is a millisecond, on a loaded CI runner it
  grew past the five-second test budget and the run failed with a timeout in
  `dashboardStream.integration.spec.ts` while the rest of the suite passed. The baseline is
  now captured before the first snapshot, so every change that arrives after the baseline is
  visible to the probe; a change between the baseline and the snapshot is delivered twice,
  which the client ignores.

### Added

- The statistics services of the phase 9 read the tickets and answer the reaction times and
  the frequency (WP-M9-10): `apps/api/src/stats/filters.ts` turns the shared statistics filter
  into a SQL predicate over the `stats_tickets` view — the local days `from` … `to` of
  `Europe/Berlin` become UTC instants with `date-fns-tz`, so a DST day keeps its real length,
  `objectNo` matches case-insensitively, `systemType`, `priority` and `technician` match
  exactly, and test and suspected-spam tickets stay excluded unless the caller opts in.
  `apps/api/src/stats/reaction-times.ts` computes one aggregate per phase (`review`,
  `firstResponse`, `acknowledge`) with the count, the median, the average and the p90 in whole
  minutes, and reports the paused tickets and the pause minutes next to the phases without
  subtracting them (ADR-0012 decision 8). `apps/api/src/stats/frequency.ts` answers the bucket
  series (`day`, `week`, `month` — a week starts on Monday) on the Berlin local date of
  `reported_at`; an empty bucket is answered with `total: 0`, so the chart has a continuous
  axis, and the `bySystemType`, `byFaultTemplate` and `bySource` groupings count the same
  filtered set. The routes, the CSV export and the statistics page follow in WP-M9-11 and
  WP-M9-12.

- The internal creation form honours the branding title switch (WP-M9-25): the form reads
  `GET /api/v1/settings/title-switch` before it renders and shows its title field only while
  `titleEnabled` is on, so the office never fills in a title the installation does not keep;
  a missing, pending or failed answer means off, and the title travels in the submit body only
  while the switch is on (the server already drops it — WP-M2-95).

- The ticket view honours the branding title switch (WP-M9-24): `GET /api/v1/tickets/:ticketNo` answers `title: null` while `titleEnabled` is off, so the ticket detail view and the branded e-mail view show no title; the stored title stays in the database and reappears when the switch is turned back on. `GET /api/v1/settings/title-switch` (guarded by `ticket.create`) lets the internal creation form learn the switch before it renders its title field; all reads share `readTitleEnabled` from `apps/api/src/settings/branding-state.ts` (WP-M9-23).

- The ticket purge log is append-only (WP-M9-27, audit SEC-013): migration `0024_ticket_purges_append_only` adds triggers to `ticket_purges` — any `UPDATE`/`DELETE` raises `ticket_purges_append_only`, and an inserted `reason` longer than 1000 characters raises `ticket_purges_reason_too_long`.

- Ticket and object search match literally now (WP-M9-28, SEC-012): both searches escape `\`, `%` and `_` through one shared helper (`escapeLikePattern`), so a search string is matched exactly instead of widening the result set (the ticket list search had fixed `%`/`_` — the object search had inherited the same drift).

- Ticket numbers are validated at the entry points (WP-M9-29, SEC-015): `GET /api/v1/tickets/:ticketNo` and the two comment routes reject a malformed `ticketNo` (`ST-<year>-<counter>`) with `400 invalid_request` before touching the database.

- Workflow, delete, photo and comment routes are hardened (WP-M9-30): the decline reason is capped at 1000 characters, decline requires `ticket.decline` (not `ticket.accept`), `ticketNo` is validated at every path parameter, `delete` no longer leaks the raw PostgreSQL message, photo serve is permission-gated with a containment check and `Cache-Control: private, no-store`.

- A report with an invalid photo array no longer leaves an orphan ticket behind (WP-M9-31, SEC-014): `validateReportPhotos` runs count, data-URL prefix, decoded size and magic-byte checks before the ticket transaction; a repeat keeps its old gallery and is not re-validated.

- The branding logo is byte-checked now (WP-M9-32, SEC-019): `validateLogo` reuses `detectImageType` and rejects any `data:image/png`/`data:image/jpeg` payload whose magic bytes disagree with the claim, so arbitrary bytes no longer land in the settings jsonb.

- The iCal feed expires and rechecks (WP-M9-33, SEC-005/SEC-011): the HMAC of the capability token is salted with a rolling 1-year bucket so an abandoned URL expires within ~2 years; the route filters `users.active = true` and re-checks `PERMISSIONS.oncall.read` on every request; `Cache-Control: no-store` and a raised route `logLevel` keep the token out of the JSON file log, `docker logs` and browser/proxy caches.

- `SESSION_SECRET` needs 32 characters (WP-M9-34, SEC-016) and logout requires the session cookie (SEC-006): the env schema adds `.min(32)` (the 37-char dev default still passes), and the logout route only calls `destroySession` when the `SESSION_COOKIE_NAME` cookie is present, so a cross-site POST (which browsers strip cookies for under SameSite) can no longer force a logout.

- The dead `prefix: '/api/v1/oncall'` option on the on-call pools plugin is gone (WP-M9-35, SEC-010): `fastify-plugin` skip-override ignored it, so the option was misleading dead code that would have doubled the prefix if the plugin ever became encapsulating.

- The public comment route is bounded (WP-M9-36, SEC-004, API side): the schema requires the ticket's `statusToken` and a fresh `clientUuid` per submission; the service rejects a comment whose `statusToken` disagrees with the stored one with `403 comment_status_token_mismatch`, replays the same `clientUuid` via `internal_action_receipts` and runs the report spam throttle (suspicious comments are tagged with `suspected_spam: true` in the event payload).

- The web comment path now carries the report spam contract (WP-M9-37, SEC-004 web side): the comment POST body adds `clientUuid`, `website`, `verification` and the reporter's own `statusToken`; `handledErrorCodes` grows `comment_status_token_mismatch` so the form shows the API notice instead of an unhandled error page.

- BMAcloud credentials GET now needs `object.import` (WP-M9-38, SEC-009): the route used to be readable by every role with `object.read` (reporter_internal, office, oncall, manager), which exposed the metadata of "is the API key set and where does it come from"; the admin-side PUT/DELETE already required `object.import`, so the GET now matches.

- The ticket data model gains the test-data flag (WP-M9-02): migration `0023_ticket_is_test`
  adds `tickets.is_test` as a not-null boolean with default `false`, plus the partial
  `tickets_is_test_reported_at_idx` index for `is_test = false`. Drizzle declares the
  column as `isTest`, and the ticket-table integration test proves that default inserts
  are real data, explicit test data survives, and `NULL` is rejected.

- The dashboard snapshot service lands (WP-M9-05): `apps/api/src/dashboard/service.ts`
  computes the dashboard snapshot — fault-free counter and record, the open/per-status/
  overdue/unreviewed/pool-size tiles, the on-call tile (name, shift end, warning) and the
  per-channel outbox status (last sent/failed, pending/failed), plus the ten nearest
  burning-now deadlines. Every read goes through the `stats_tickets` view, `outbox` or
  the on-call coupling, never a ticket detail; optional sections (`onCall`, `channels`)
  are `null` when the caller lacks the permission. Covered by an integration test against
  a throwaway database (`dashboardService.integration.spec.ts`, skips without
  `TEST_DATABASE_URL`).

- The dashboard of the office ends with its tiles (WP-M9-19): the "Brennt jetzt" list is
  gone from the start page — the wall display of phase 9 keeps it
  (`specs/11-dashboard.md` §11.5) — and every tile ("Meldungen gesamt", "offen",
  "überfällig", "ohne Prüfung") is one link over its whole area instead of a link on the
  text only. The pending and the failed state of the four count queries stays visible
  below the tiles.

- Phase 9 (dashboard and statistics) is split and started (WP-M9-01): `specs/11-dashboard.md`
  and `specs/12-stats.md` carry the reviewed contract of the live dashboard, the wall display
  `/tv/:token` and the statistics slices with their API shapes and boundaries. ADR-0012
  settles the phase-9 decisions: SSE instead of a five-second polling probe, plain SQL views
  instead of materialized views, a computed fault-free record, a stored rotatable TV token,
  `tickets.is_test` for test data, inline SVG charts and `stats.conspicuous_threshold`. The
  phase is split into WP-M9-02 … WP-M9-18 in `work-packages/m9/`, implemented in numeric
  order; the exit criterion is the test flag, the counter reset and the reference data of
  WP-M9-18. No product code in this commit.

- The phase-8 exit criterion (WP-M8-16): the new integration test
  `apps/api/src/oncall/__tests__/phase8-exit.integration.spec.ts` proves the DST
  rule of the slot generator (167 h in the spring week of 2026-03-23, 169 h in the
  autumn week of 2026-10-19, 168 h in a neutral week) and the atomic swap rule of
  `specs/04-oncall.md` §4a.5 — two concurrent acceptances of one `PENDING` request
  yield exactly one winner, one acceptance event and a `409` for the loser, with the
  shift carrying the winner after approval (approval on) or immediately (approval
  off). Phase 8 is complete.

- Offline on-call shift confirm and decline (WP-M8-15): the web outbox gains a
  Dexie v3 `shift_actions` table keyed by `client_uuid`. `useShiftActions(shiftId)`
  tries the online route first and, while the browser is offline, queues the write
  for replay on app start and `online`; the decline reason is validated before it
  is queued. The my-shifts page shows the queued/failed/rejected state on the shift
  card with retry and, for server rejections such as `oncall_shift_started`, discard.

- The personal on-call iCal feed (WP-M8-12): `GET /api/v1/oncall/ical/:token.ics` is
  public and answers the `PLANNED` and `CONFIRMED` shifts of one user from 30 days ago
  to 180 days ahead as an RFC 5545 calendar with UTC `DTSTART`/`DTEND`, stable UIDs and
  escaped text. The token is the stateless HMAC of ADR-0011 and is verified with a
  timing-safe comparison; any malformed, forged or unknown-user token answers
  `404 ical_not_found`. `SUMMARY`/`DESCRIPTION` come from the user's server locale.

- On-call ticket coupling and warnings (WP-M8-10): `POST /api/v1/tickets/:ticketNo/offer`
  now resolves the on-call person of the default pool in one transaction — a `CONFIRMED`
  (or `SWAP_REQUESTED`) shift wins over a `PLANNED` one and sets `offered_to_user_id` plus
  `offer_escalated_at`; an unstaffed slot clears both and returns the `oncall_unstaffed`
  warning. The `offered` event carries `onCall`, `shiftId`, `poolId` and an optional
  `warning`, and the route accepts an optional `poolId`. `GET /api/v1/oncall/warnings`
  (`oncall.read`) lists unstaffed shifts inside `oncall.unfilled_warning_days` and
  `PLANNED` shifts starting within `oncall.reminder_unconfirmed_h` next to the default
  pool. Offer timeout and group escalation stay in WP-M8-11.

- The deadline administration (WP-M6-14, WP-M6-14b, WP-M6-15, WP-M6-16): the four deadline
  hours per priority and the reaction minutes (standard and critical) of the escalation rules
  are editable at `/admin/deadlines`, backed by `GET/PUT /api/v1/settings/deadlines`. The menu
  entry "Fristen" of the administration is now available. Per-object-type deadlines are not
  implemented; no spec defines them yet.

- Phase 8 (on-call calendar) is split and started (WP-M8-01): `specs/04-oncall.md` now
  carries the reviewed contract for pools, local-time weekly slots, the six shift states,
  confirm/decline, swap requests, ticket coupling, warnings and the personal iCal feed.
  ADR-0011 settles the open swap-approval decision (default `true`, atomic first
  acceptance, original technician responsible until approval) plus local wall-clock weeks
  in `Europe/Berlin`, group-based pool membership, `oncall.default_pool_id` and the
  stateless HMAC iCal token. The phase is split into WP-M8-02 … WP-M8-16 in
  `work-packages/m8/`, implemented in numeric order; the exit criterion is the DST and
  atomic-swap test of WP-M8-16. No product code in this commit.

- The on-call schema lands with migration `0020_oncall_tables` (WP-M8-02):
  `oncall_pools` (unique case-insensitive trimmed name, optional `group_id` with
  `ON DELETE SET NULL`), `oncall_shifts` (range index on
  `(pool_id, starts_at, ends_at)`, unique `(pool_id, starts_at)`, six-state check,
  `ends_at > starts_at`), `oncall_swap_requests` (partial unique `PENDING` per
  shift) and append-only `oncall_events` with a unique nullable `client_uuid` for
  idempotent confirm/decline replays. The `oncall_event_append_only` trigger
  blocks `UPDATE` and direct `DELETE`; the `ON DELETE CASCADE` of a shift still
  passes (`stoerdesk.allow_oncall_event_delete` session bypass, like ticket
  hard-delete). Covered by
  `apps/api/src/db/__tests__/oncallTables.integration.spec.ts`.

- The Web Push channel sends notifications to installed PWAs (WP-M7-09): `apps/api/src/notifications/channels/web-push.ts`
  is the sixth channel adapter of the phase-7 chain and delivers `${title}\n${body}` plus the
  `\n\n<label>: <pwaUrl>` deep link labelled `t(locale, 'notification.action_label')` through the
  `web-push` library (ADR-0010 — encrypted payloads and VAPID JWT signing are not hand-written
  locally). `WebPushConfig` reads `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT` — configured
  only when all three are set — `sendWebPushNotification` throws `WebPushError('no_keys')` without
  keys and wraps transport failures as `send_failed`, never leaking the endpoint, the keys or the
  private key; an empty subscription list is a successful no-op. The chain entry in
  `channels/index.ts` reads the `push_subscriptions` rows of WP-M2-95 (endpoint, p256dh, auth) over
  a short-lived database pool, so the escalation chain of WP-M7-05 is now signal → matrix → ntfy →
  email → telegram → webpush. PWA push registration (subscribe in the web app, `notification_permissions`
  and the admin failure warning of §12), per-event channel selection and `pushUrl` as an escalation
  parameter stay unimplemented.

- The Telegram channel sends notifications over the Telegram Bot API (WP-M7-08): `apps/api/src/notifications/channels/telegram.ts`
  is the fifth channel adapter of the phase-7 chain and posts the notification as JSON (`chat_id`,
  `text`) to `sendMessage` of an existing bot with plain `fetch` — no library, no ADR, the transport
  of ntfy and Matrix. It keeps the adapter shape of WP-M7-07 — `TelegramConfig` from the existing
  `TELEGRAM_*` keys, `TelegramError` with the codes `no_token` (no request) and `http_error` (status
  only, never the token), `fetch` as its injectable last parameter — and the message content of
  WP-M7-04: `${title}\n${body}` plus a `\n\n<label>: <pwaUrl>` deep link labelled
  `t(locale, 'notification.action_label')` while a PWA url exists, never a photo, never contact
  data. `configuredChannels(env)` gained the `telegram` entry (configured when `TELEGRAM_BOT_TOKEN`
  and `TELEGRAM_CHAT_ID` are both set, appended last), so the escalation chain of WP-M7-05 is now
  signal → matrix → ntfy → email → telegram; `drainOutbox`, `escalationChain` and migration `0019`
  needed no change. Telegram account linking via a one-time code and Web Push (VAPID) keep their
  own WPs.

- The CI pipeline is hardened (WP-M1-28). `.husky/pre-push` refuses a push with more
  than three tags, because GitHub creates no tag push event for such a batch, and
  `AGENTS.md` now requires a push after every work package. The `promote` job of
  `build.yml` runs only after a successful `publish`, so a failed image build cannot
  split `latest`. A new `deploy` job runs after `promote`, only for the highest
  `v[0-9]*` tag, and calls `DEPLOY_WEBHOOK_URL` with `X-Signature-256` and
  `X-Deploy-Token`; a missing target is a skipped notice. `docs/DEPLOYMENT.md`
  documents both secrets and the payload. The `docker-smoke` job now fails when the
  runner has no usable Docker instead of skipping silently.

- A database dump is forced before the API applies pending migrations (WP-M3-17):
  `docker-compose.yml` gained the one-shot `db-backup-pre-migrate` service. It has no
  profile, writes and verifies `/backups/pre-migrate-<stamp>.sql.gz` in the backup
  volume and `api` depends on it with `condition: service_completed_successfully`, so a
  failed or empty dump stops the deployment before any migration runs. A broken
  migration therefore never reaches the database without a fresh dump. The dump lives
  in the existing backup volume and `BACKUP_RETENTION_DAYS` also bounds these copies;
  the periodic `backup` profile service is unchanged. `README.md`, `docs/DEPLOYMENT.md`
  and `.env.example` document the gate. The Docker commands remain unverified in the
  development container (no Docker daemon).

- The e-mail channel sends notifications over SMTP (WP-M7-07): `apps/api/src/notifications/channels/email.ts`
  is the fourth channel adapter of the phase-7 chain and talks to an existing mail server through
  `nodemailer` (ADR-0009 — the plan fixed no SMTP library and the `SMTP_PORT=587` default needs a
  STARTTLS upgrade Node cannot express). It keeps the adapter shape of WP-M7-01 — `EmailConfig`
  from the existing `SMTP_*` keys (`user`/`password` become an `auth` block only when a user is set),
  `EmailError` with the codes `no_sender` and `send_failed`, the transport factory as its injectable
  last parameter — and the message content of WP-M7-04: ticket number as subject, priority and object
  name as body, plus a `\n\n<label>: <pwaUrl>` deep link labelled `t(locale, 'notification.action_label')`
  while a PWA url exists, never a photo, never contact data. `configuredChannels(env)` gained the
  `email` entry (configured when `SMTP_HOST` and `SMTP_FROM` are both set, appended last), so the
  escalation chain of WP-M7-05 is now signal → matrix → ntfy → email and an exhausted row of ntfy
  falls back to e-mail; `drainOutbox`, `escalationChain` and migration `0019` needed no change.
  Telegram and Web Push keep their own WPs, and so do the per-event-type channel choice and the
  mandatory minimum channel for `critical`.

- The phase-7 exit criterion is proven (WP-M7-06): `apps/api/src/notifications/__tests__/notification-exit.integration.spec.ts`
  runs the real API on a throwaway database — a ticket whose only outbox row sits
  on the failing signal channel gets that row `FAILED` after three attempts, the
  fallback row of the next chain channel (`matrix`) is queued in the same
  transaction, drains `SENT` in the same run and really reaches a local Matrix
  mock — and the `GET /api/v1/tickets/:ticketNo` answer carries exactly one
  `notification_failed` (`attempts: 3`) and one `notification_sent` event next to
  the `created` event; a second drain over the terminal rows writes no event and
  no row, and the last channel of the chain ends `FAILED` without a fallback.
  Phase 7 is closed: channel failure retries and falls back, and the history shows
  it (`PLAN.md` §16 phase 7, §20 acceptance 10). No product code changed.

- The channel fallback chain (WP-M7-05): an outbox row that exhausts its three attempts no
  longer simply ends `FAILED` — `drainOutbox` takes the next channel of
  `escalationChain(env)` (the configured channels in `configuredChannels` order,
  `PLAN.md` §12 "then the next channel in the escalation chain"), ends the row `FAILED`
  with its `notification_failed` event and queues one `PENDING` fallback row for that
  channel in the same transaction — same ticket, same machine-readable `{ ticketNo,
priority, objectName }` target params, no photo, no contact data — but only if the ticket
  has no pending row for that channel already, so a channel is never notified twice. The
  drain loop claims the fallback row in the same run, which the chain length bounds.
  `OutboxDrainResult` gained `fallback` (log code `channel_fallback`). Covered by a
  mocked-channel unit spec (escalation, pending guard, chain end) and a PostgreSQL
  integration spec asserting both rows, both states and both events of one escalation.

- The ntfy `view` action label is localized (WP-M7-04b): `server.de.json` and
  `server.en.json` gained the `notification.action_label` key (`Öffnen` in the German
  reference locale, `Open` in English) and `NtfyConfig` in
  `apps/api/src/notifications/channels/ntfy.ts` gained the optional `locale` of the
  shared `ServerLocale`. The label of a payload is now
  `t(config.locale ?? 'de', 'notification.action_label')` through the shared server
  `t()`, so the hard-coded German literal of WP-M7-01 never reaches a payload again
  (`PLAN.md` §3.1); an unset locale keeps the `de` default and
  `configuredChannels(env)` stays unchanged, because the environment carries no channel
  locale yet. The package announced as "the outbox worker and the localized ntfy action
  label" was split before any code was written (`PLAN.md` §17 file limit): the drain
  worker, its retries and the `notification_sent`/`notification_failed` events moved to
  **WP-M7-04c**.

- The outbox drain worker (WP-M7-04c): `apps/api/src/notifications/outbox.ts` claims the
  oldest `PENDING` outbox row atomically (`UPDATE ... WHERE state = 'PENDING'` plus the
  `(state, created_at)` index of migration 0019), sends through `configuredChannels(env)`,
  retries up to three attempts with backoff, writes `SENT`/`FAILED` and appends exactly one
  `notification_sent`/`notification_failed` event (`actorKind: 'system'`, payload
  `{ channel, ticketNo, attempts }`) to the ticket history per row. Rows whose channel is no
  longer configured end `FAILED`. `startNotificationOutboxJob` runs the drain on a per-minute
  pg-boss schedule with one short-lived pool per job, started only from the direct API start
  next to the other pg-boss jobs; `buildServer()` stays job-free. Covered by a mocked-channel
  unit spec and a PostgreSQL integration spec asserting claims, states, `attempts`, the
  ticket's `created` event and the localized ntfy `view` action label of WP-M7-04b in the
  payload.

- The notification outbox is written with the ticket (WP-M7-04): the
  `notification_channels`, `push_subscriptions` and `outbox` tables land in
  migration `0019_notification_outbox` (the `state` check `PENDING`/`SENT`/`FAILED`,
  `attempts` default `0`, the `outbox(state, created_at)` index; the first two are
  rows only, no routes). `notifications/outbox.ts` adds `enqueueOutbox(database, ticket, env)`,
  which inserts one `PENDING` row per channel of `configuredChannels(env)` with a pure insert
  and no HTTP call, and `apps/api/src/tickets/report.ts` calls it inside the create transaction
  right after the ticket and its `created` event — the row carries only the machine-readable
  message parameters `{ ticketNo, priority, objectName }` (no photo, no contact data). The
  channel failure can therefore never lose the event; draining the rows with retries
  remains the announced follow-up WP-M7-04c.

  `apps/web/src/features/settings/NtfySubscription.tsx` renders a `qrcode.react`
  card whose QR carries the public subscription address
  `${NTFY_PUBLIC_URL}/${NTFY_TOPIC}` from `docs/DEPLOYMENT.md` — the values are
  component props with a build-time `VITE_NTFY_PUBLIC_URL` / `VITE_NTFY_TOPIC`
  fallback, so no API route exposes them; a `deepLink` switch carries the
  `ntfy://<topic>` payload of the ntfy app instead. The card labels itself with
  the new `ntfy.subscribe`, `ntfy.qrLabel` and `ntfy.appHint` keys of the
  `common` namespace (`de` and `en`) and renders nothing while the channel is
  not configured. The follow-up chain WP-M7-04 (outbox rows in the create
  transaction) and WP-M7-04b (the outbox worker and the localized ntfy action
  label) is planned.

- Every user gets a sortable klarmname (WP-M2-93): the `users` table gains
  `given_name` and `family_name` (`NOT NULL`, default `''`, length ≤ 64, stored
  trimmed) behind migration `0018_user_klarmname`, indexed by `users_name_idx` over
  `lower(family_name), lower(given_name)`. The migration and the base seed derive the
  family name of the bootstrap administrator from the e-mail local part, so a fresh
  deployment has a sortable name without inventing a given name.

- Every user gets a theme in the user management (WP-M2-92e): the create and the
  edit form of `/admin/users` carry a select for `auto` (the system preference),
  `light` and `dark`; the value is stored with the user and the shell applies it.

- The web shell knows a light mode (WP-M2-92d): the theme of the user (`auto`,
  `light` or `dark`) is applied as a class on the shell root, `auto` follows the
  system preference of the browser. The light palette only remaps the Tailwind
  color variables, so every page keeps its colors without a new utility class.

- The theme is part of the user contract (WP-M2-92c): `userThemeSchema` knows
  `auto`, `light` and `dark`, the user summary, the create and update requests
  and the `/me` answer carry it. The admin user API reads and stores the theme,
  so an admin can set the appearance of every user.

- The theme of a user travels through the session (WP-M2-92b): the session user and
  the login response carry the stored `theme` next to the locale, so the web shell
  can apply the user's own appearance.

- Every user gets a theme setting (WP-M2-92): the `users` table gains a `theme`
  column (`auto`, `light` or `dark`, default `auto`) with the check constraint
  `users_theme_check`; migration `0016_user_theme` is part of the journal.

- The ticket detail page (WP-M2-91) shows an always visible action panel below the
  title instead of an "Aktionen" toggle: payload actions carry inline input fields
  (placeholders from the former prompts), missing required values and API failures
  show as an inline alert line, the hard delete confirms by typing the ticket
  number — no `window.prompt`/`alert`/`confirm` dialogs any more. New i18n keys
  `detail.errors.fieldRequired`, `detail.errors.deleteConfirmMismatch` and
  `detail.prompt.deleteConfirmNumber` in de and en.

- The public report form offers the optional short title (WP-M2-90c): with
  `titleEnabled` from the QR resolve the form renders a `Kurztitok (optional)`
  input between the fault chips and the free text, and the submit body (also the
  offline outbox body) carries the trimmed value; without the switch no title
  input exists at all. New i18n key `report.titleField.label` in de and en.

- The branding page gains a `titleEnabled` checkbox (WP-M2-90b): it prefills
  from the branding response, is disabled without `settings.write` and the
  `PUT` body carries the switch together with the company name; new i18n keys
  `branding.field.titleEnabled` and `branding.hintTitleEnabled` in de and en.

- `scripts/update.sh` compares the version of the running `api` container with
  GitHub instead of the folder `VERSION` (WP-M3-16); a folder that is already
  newer than the containers no longer blocks the rebuild.

- A host deploy hook for the update menu (WP-M3-15): `npm run deploy:hook`
  listens for the webhook of the administration, checks the token and starts
  `scripts/update.sh --yes` in the background. Setup in `docs/DEPLOYMENT.md`.

- The update menu of the administration (WP-M3-10): the version badge of the
  shell header is a button for a user with `system.update` and opens a panel
  with the installed version, the installed commit, the newest upstream commit,
  the commits behind it and a button that starts the deployment after an
  explicit confirmation. Every other user keeps the plain version text.

- The update control of the administration is replaced by a GitHub check and a
  deploy webhook (ADR-0007, WP-M3-07 … WP-M3-08): `GET /api/v1/admin/update/check`
  answers the installed version, the newest commit of the branch and the
  commits behind it (cached for a minute), `POST /api/v1/admin/update/start`
  checks again on the server, calls the deploy webhook with the header
  `X-Deploy-Token` and answers immediately — the deployment replaces the API
  container. A second start inside five minutes is refused. The tokens belong
  to the API and never reach the browser.

- The stack carries the configuration of the update control (WP-M3-09): the
  `api` image takes the build argument `GIT_COMMIT` and the tracked `VERSION`
  file, the compose file passes the keys `GITHUB_REPO`, `GITHUB_BRANCH`,
  `GITHUB_TOKEN`, `UPDATE_WEBHOOK_URL` and `UPDATE_WEBHOOK_TOKEN` to the API
  and gives it `host.docker.internal:host-gateway`, so a deploy hook on the
  host is reachable. `.env.example` documents the keys.

### Changed

- The ticket list shows one line per ticket (WP-M9-21): instead of a card grid every
  ticket is a line — the ticket number and the object on the left, the mini timeline with
  the remaining or overdue time in the middle, the status, the priority and the times on
  the right. The whole line is one link to the ticket detail instead of a link on the
  ticket number only, and the rows come in the deadline order of WP-M9-20, so the nearest
  deadline is on top. Below `md` the line stacks, so the phone shows the same information
  without a horizontal scroll, and the dates follow the language of the interface.

- The ticket list can be ordered by the deadline (WP-M9-20): `GET /api/v1/tickets` with
  `order=deadlineAt` sorts the rows by the deadline in the requested direction and puts the
  open tickets before the finished ones, so the nearest deadline is on top and the list
  does not start with the oldest closed ticket. The ticket number is the tie-breaker, so
  the pages of a long list stay stable.

- The ticket list becomes mobile first (WP-M2-91b): instead of a wide table with
  horizontal scrolling every ticket is a card — number and status badge, priority,
  object and object number, the mini timeline with the remaining time and the
  reported time, then the link to the ticket. One column on the phone, two from
  `sm` and three from `xl`; status and priority are read from the i18n keys now
  (the hardcoded German labels are gone) and the list controls get 44 px touch
  targets.

- The update menu tells the failures of a start apart (WP-M3-14): a refused
  webhook, an unknown answer of the API (with its HTTP status) and a **lost
  connection** — the last one is the normal case of a deployment that replaces
  the API container, so the panel says that the stack is probably restarting
  and offers a reload of the page.
- The router shows a page of the application instead of the developer page of
  React Router (WP-M3-13): an unknown address gets a "not found" page with a
  link to the dashboard, an unexpected error gets an error page, and the
  retired address `/admin/update` leads to the administration home — the update
  menu lives in the version badge of the header.
- The page `/admin/update` and its host update section are gone (WP-M3-10); the
  update lives in the version badge of the header now. The PWA updates itself
  (`registerType: autoUpdate`), so the manual cache control of the old page is
  not needed any more.
- The update agent is retired (WP-M3-11, ADR-0007): the workspace `apps/agent`,
  the compose service `update-agent`, the `agent` target of the `Dockerfile`, the
  environment keys `UPDATE_AGENT_*` and the state volume `update-state` are
  gone. The deployment of the stack is triggered by the webhook of the operator
  (or by `scripts/update.sh` on the host), the application needs no privileged
  container any more. The table `update_runs` stays as the history of the
  retired runs.

- The Dexie outbox learns the offline internal writes (WP-M5-01): a v2 table
  `internal_actions` queues acknowledge, comment and decline with their own
  `client_uuid` idempotency key, replays oldest-first on app start and the
  `online` event and reports both queues through `pendingWrites()`. The rows
  wait for their endpoints (WP-M5-02 … WP-M5-04); nothing sends yet beyond the
  delivery skeleton.
- Phase 5 (offline internal actions) is planned in nine work packages (WP-M5-01 … WP-M5-09 in `work-packages/m5/`): the Dexie v2 internal action
  queue, the `internal_action_receipts` table with its replay-safe helper, the
  `clientUuid` idempotency on the acknowledge/decline routes plus an internal
  comment route, the offline queue and conflict UI, stale-while-revalidate
  ticket reads, the E2E exit-criterion test and the cache clear on sign-out.
  No product code yet — this is the split required by `PLAN.md` §16/§17.
- The update agent removes the images it replaces (WP-M3-02b): it snapshots the
  image ids of the three owned image names before the compose rebuild, removes by
  id whatever neither a current tag nor a container of the compose project needs
  and keeps the project-labelled `docker image prune -f` as the last best-effort
  command. It never runs an unscoped prune; `--gc` remains a property of
  `scripts/update.sh`.
- Admins can permanently delete cancelled tickets (`ticket.delete`,
  `DELETE /api/v1/tickets/:ticketNo`): the deletion is recorded in the
  append-only `ticket_purges` log and the ticket's photos are removed from the
  uploads volume; the ticket detail page shows an "Endgültig löschen" button
  once a ticket has been storniert (WP-M2-75 … WP-M2-78).
- The host update page shows the comparison of the built-in version and the
  newest GitHub tag (WP-M2-74). If the agent knows no checkout version, the
  version of the web app is used; an unparseable version is named instead of
  claiming the latest version. The run button only appears when the agent is
  reachable; otherwise the page carries a one-time command that discovers the
  compose project and its directory from the running web container.
- A panel deployment without git metadata now builds the current sources
  (WP-M2-73): the agent and `scripts/update.sh` set `IMAGE_BUILD_CONTEXT` to the
  repository URL when `.env` has no Git build context, so a synced project
  folder cannot rebuild the old files and report success.

- The host update runs as a shell script without the agent (WP-M2-72):
  `sh scripts/update.sh` compares `VERSION` with the newest GitHub tag, pulls a
  git checkout or lets the compose build fetch the sources in a panel
  deployment, rebuilds the running stack and prunes the old images. The admin
  page now points to that command; the update agent remains optional for the
  in-UI button.

- The host update works in panel deployments (WP-M2-71): without a git work
  tree the pull step is skipped instead of failing the run, so an Arcane project
  folder updates through the compose build. The agent reads the compose project
  from its own container label (no second stack), keeps running optional
  profiles such as `backup`, never recreates itself through the `update`
  profile, and prunes only the dangling images of its own project.

- The host update page shows the raw failure detail (WP-M2-70): below the
  translated error code of the last run, a scrollable monospace block renders the
  sanitized output tail stored by the agent; no block appears when the run has
  no detail.
- A host update names why it failed (WP-M2-68, WP-M2-69): the update agent keeps
  the output tail of the failing step — stderr first, control characters dropped,
  every credential redacted and cut to `UPDATE_ERROR_DETAIL_MAX_CHARS` — and the
  API stores it in `update_runs.error_detail` (migration
  `0011_update_runs_error_detail`) and answers it with the last run.

- The object list shows the system type (WP-M2-66): a new `Typ` column renders the
  category derived from `external_type` as a quiet badge whose title carries the stored
  BMAcloud name; a locally maintained object shows a dash instead.

- The BMAcloud sync writes the system type (WP-M2-65b): every run fetches the
  `GET /anlagentypen` reference list best-effort and stores the resolved type name in
  `objects.external_type`; an unknown `typ` stays `null` and a failed reference call leaves
  the stored name untouched instead of clearing it.

- The BMAcloud contract knows the system type (WP-M2-65): `bmaAnlageSchema` reads
  the `typ` id, `GET /anlagentypen` resolves it to a name and
  `externalTypeCategory()` classifies the German type keywords into `BMA`, `LICHTRUF`,
  `RWA`, `EMA` and `SPRACHALARM` — an unknown name stays `null`, no `SONSTIGE` guess.

- The host update section checks for a newer version (WP-M2-63): „Update prüfen“
  reads the newest StörDesk release from GitHub, offers „Jetzt updaten“ when that
  version is newer than the running one and reports „Sie nutzen die neueste
  Version“ otherwise; a failed lookup never blocks the manual update.
- Every object answer of the API carries the read-only `externalType` (WP-M2-64):
  `objects` gains the nullable `external_type` behind migration
  `0010_object_external_type` — the human-readable system type name of an externally
  maintained object; locally created objects keep it `null` and the create/update
  inputs never accept it.
- The host update works without a configured secret (WP-M2-59, WP-M2-60): the
  agent creates its own bearer and writes it into the state volume, the API
  mounts that volume read-only and reads the value there. `UPDATE_AGENT_TOKEN`
  in the `.env` is optional and only pins a fixed bearer — the operator has to
  configure nothing.
- The administration carries the guide for the host update (WP-M2-61): while the
  agent does not answer, the section shows the two steps and the command that
  starts it on the host, with a button that copies it to the clipboard.

- The host update page names why the agent is not reachable (WP-M2-57,
  WP-M2-58): the status of the API carries the cause — the token
  `UPDATE_AGENT_TOKEN` is missing in the `.env` of the host, the agent answered
  something invalid, or the agent does not run. The page shows the matching
  text; the last one names the command that starts the agent.
- The host update section in the admin update page (WP-M2-55): `/admin/update` shows
  the state of the update agent, the version on the server and the last run, and starts
  a host update with an explicit confirmation — a confirm step, never a password. The
  section is hidden without the permission `system.update`; the guard of the server
  stays the only enforcement point. During the rebuild the API is briefly unreachable,
  and the page says that instead of failing.
- The admin update API (WP-M2-54): `GET /api/v1/admin/update/status`,
  `POST /api/v1/admin/update/run` and `GET /api/v1/admin/update/runs`, guarded
  with the new permission `system.update`. The API stays a client: it calls the
  agent over the internal network with the bearer `UPDATE_AGENT_TOKEN` and
  validates every answer, so a malformed answer becomes an error and never a
  crash. A run is written before the agent starts — the rebuild replaces the
  API container — and a `RUNNING` row is reconciled with the state of the agent
  after the restart. A second run is refused with `409`, a run inside the
  cooldown with `429`.
- The compose invocation of the agent and its image in the smoke test
  (WP-M2-53b): the compose client of the agent runs in the project directory,
  so it reads the `.env` of the checkout and therefore the project name of the
  host — without it the agent would deploy a second stack next to the running
  one. The smoke test builds the image of the agent, so CI proves that the
  Alpine packages for `git` and the Docker CLI exist.
- The image, the compose service and the environment of the update agent
  (WP-M2-53): the image `stoerdesk-agent` is `node:22-alpine` with `git`,
  `docker-cli` and `docker-cli-compose`; the service `update-agent` lives
  behind the compose profile `update`, so the normal `docker compose up -d
--build` never touches it and the agent survives the redeploy it triggers. It
  is mounted with the checkout, the Docker socket and a state volume, listens
  only on the internal network and publishes no host port. `npm run env:create`
  generates the bearer `UPDATE_AGENT_TOKEN`.
- The update agent HTTP server (WP-M2-52): the agent speaks three paths —
  `GET /status`, `POST /run` and `GET /runs` — on the internal network only,
  behind the bearer `UPDATE_AGENT_TOKEN`, which is compared in constant time
  over the digests. Without a web framework, so the agent image stays free of
  runtime dependencies; a request carries no command, no path and no argument.
  The last run is written to the state file of the agent, so a restart of the
  agent does not lose it.
- The update agent service core (WP-M2-51): the new workspace `apps/agent` holds the
  logic of a host update — `git pull` → `docker compose up -d --build` → `docker image
prune -f` — with the command runner injected, so the whole logic is tested without a
  shell and without a Docker daemon. A run knows three steps and three error codes, never
  the output of a command, and the owner of the checkout is restored after the pull.
- The `update_runs` table (WP-M2-50): one row per host update — status, the
  versions before and after the pull, the error code and the id of the agent run,
  so a run stays visible in the administration after the restart of the API.
  Migration `0009_update_runs`.
- Permission `system.update` and the update schemas (WP-M2-49): the new key belongs
  to the role `admin` only — a host update is a deployment decision. `@stoerdesk/shared`
  exports the schemas of the update contract (the run row, the agent status, the answers
  of the admin routes), so the API and the update agent speak one protocol.
- Host update agent — decision and work plan (WP-M2-48, ADR-0006): stage 2 of the
  self-update runs the real host update (`git pull` → `docker compose up -d --build` →
  `docker image prune -f`) without giving the `api` container any host access. The agent is a
  service of the **same** compose project behind the profile `update`, so the normal
  `docker compose up -d --build` never touches it and it survives the redeploy it triggers; it
  is mounted with the checkout and the Docker socket, listens only on the internal network
  behind the bearer `UPDATE_AGENT_TOKEN` and decides itself what a run is. The chain
  WP-M2-49 … WP-M2-56 implements the contracts (`system.update`), the `update_runs` table, the
  agent, its image and compose wiring, the admin API, the page section and the documentation.
  `specs/18-self-update.md` §18.4–§18.6 now describe the topology and the agent protocol.
- API-key field on the BMAcloud sync page (WP-M2-47): `/admin/bma-sync` shows the effective
  source (`db`, `env` or `none`), a write-only key field, `Schlüssel speichern` / `Save key`
  and — only for a stored key — `Gespeicherten Schlüssel löschen` / `Delete stored key`. The
  field is gated on `object.import`, never prefilled and never echoed back; after save the
  credentials query refreshes to the stored source.
- The scheduled BMAcloud pull resolves the same key as the manual trigger (WP-M2-46): one
  startup read of the `bma.api.key` row with `BMA_API_KEY` as fallback decides whether the
  `bma-anlage-sync` queue is scheduled at all, and every run reads the key again — a key
  stored or removed on the admin page takes effect without an API restart. Without a key in
  either source the job still refuses to start and logs only the fixed reason.
- BMAcloud bearer key configurable in the administration (WP-M2-45, ADR-0005): the key
  may now live in the `settings` row `bma.api.key` and wins over the `BMA_API_KEY`
  environment, so an image-based deployment that cannot edit `.env` is no longer stuck
  on `bma_not_configured`. New admin routes `GET`/`PUT`/`DELETE
/api/v1/admin/bma-sync/credentials` — the status answers `{ configured, source }`
  (`db` / `env` / `none`) only, the stored key is never echoed, never logged and never
  written into a run row. ADR-0005 supersedes only the credential rule of ADR-0003; the
  read-only client and the `object.read` / `object.import` guards stay. The key field on
  the sync page followed in WP-M2-47.
- Self-update decision and spec (WP-M2-43, ADR-0004): the admin update control is
  an out-of-band host update agent, never shell execution in the `api` container
  and never an OS/Linux password. Stage 1 is implemented as a client-only clean PWA
  update on the guarded `/admin/update` page (WP-M2-44): it shows the app and
  service-worker versions, checks for a waiting worker, activates it with
  `SKIP_WAITING`, can clear PWA caches and blocks reload/cache-clear while the
  offline outbox still has queued or sending reports. Stage 2 (agent container on the
  Docker socket, `UPDATE_AGENT_TOKEN`, an `update_runs` table and a `system.update`
  permission) stays planned. New `specs/18-self-update.md`.

### Fixed

- The milestone markers of the ticket timeline sat above the bar instead of on it: the
  report marker (`created`) was a half dot floating over the start point of the axis,
  because the markers were drawn inside the clipped box of the bar. The markers now live
  in an overlay next to the bar — every dot is a whole circle centered on its own time
  position and on the bar, so the report marker sits on the start point of the axis. The
  tooltip names the milestone in the language of the interface ("Meldung eingegangen ·
  09.11.26, 08:00") instead of the machine key and the raw ISO string, the tick of the
  deadline is no longer clipped at the end of the axis, and the numbers of the scale start
  and end with the axis (WP-M9-22).

- The iCal token test was flaky: the "tampered" signature replaced the last character of
  the base64url HMAC with `A`, but that character carries only four significant bits, so in
  about one of sixteen runs the tampered token was byte-identical to the valid one and the
  route answered `200` instead of `404` (this is what failed the check run `v1.0.115`). Both
  tests now tamper with the first character of the signature, which always changes the
  signature; the assertion itself is unchanged.

- The settings gear and the administration home did not link every available page:
  the menu now carries "Fristen" (`/admin/deadlines`) and an explicit "Meine
  Einstellungen" (`/settings/me`) entry in a new personal group, and the
  administration home links "Darstellung" (`/admin/branding`) after the on-call
  module. The administration menu order now matches the module order of the
  administration home.

- `generateOncallSlots` produced wrong UTC instants when the process time zone was
  not UTC: it read the zoned wall clock with `getUTC*` while `fromZonedTime` reads the
  candidate's local fields, so under the shipped `TZ=Europe/Berlin` every slot moved
  by the UTC offset and the 167/169-hour DST weeks came out wrong. The generator now
  uses local getters and `setDate`, making the DST rule independent of `TZ`
  (WP-M8-16).

- The ticket workflow E2E timed out clicking the top-right options button of the
  ticket detail (`getByRole('button', { name: /Optionen|Options/ })`). The button now
  carries `data-testid="ticket-options-button"` and the workflow E2E targets it by test
  id instead of the localized accessible name, waits for network idle after navigating
  to the ticket detail, and only opens the options menu when it is not already open —
  `performAction` previously toggled the menu and closed it on the second workflow step,
  hiding the action entry ('Annehmen' / 'Accept'). Both `de` and `en` runs of
  `full ticket workflow with audit trail` pass again.
- The ticket workflow E2E asserted the localized actor kind of the audit trail with
  `getByTestId('ticket-history').locator('.text-xs.text-slate-400')` against a single
  text: all seven history rows carry those classes, so the strict-mode locator
  resolved to seven elements and both locale runs of the test aborted. The
  expectation is an array now — one localized `actorKind.user` label per element —
  with a `toHaveCount(7)` guard, and the history must not contain the raw
  `actorKind.` key any more. The check runs of the versions v1.0.7 and v1.0.8 stay
  red: they predate the repair, and a published tag cannot be changed afterwards.
  The working build is the version v1.0.9.
- The ticket workflow and the offline internal E2E expect the labels of the
  internal detail page again: the status badge and the history rows render
  `status.values.*` and `status.events.*`, so the six Playwright tests of
  `workflow.spec.ts` and `offline-internal.spec.ts` that searched for the raw
  event types — and for the German status labels in the English run — failed.
  The badge and the history carry a test id now, so every expectation is scoped
  to its own element, and the English run uses the English labels. The check runs
  of the versions v0.1.173 … v0.1.195 and v1.0.0 stay red: they predate the
  repair, and a published tag cannot be changed afterwards. The working build is
  the version v1.0.1.
- The self-update groundwork for the step deadline (WP-M3-05): the shared update
  schema now carries the fixed error code `update_step_timeout`, the spec §18.4
  records the deadline rule and `/admin/update` labels the code in de and en.
- The update agent no longer stays `running` forever (WP-M3-06): every run
  step (`git pull`, `docker compose up -d --build`, the image clean-up) runs
  against `UPDATE_STEP_TIMEOUT_MS` (default ten minutes). When a step passes
  its deadline, the run fails with `update_step_timeout`, reaches
  `finishedAt` and shows the error instead of staying `Läuft` endlessly.
- The ticket detail page reaches the workflow routes: every action event is
  mapped to its API route segment (`/review`, `/work-order`, `/assign`, …)
  instead of posting the internal event name, and the JSON content type is only
  sent together with a body (Fastify rejects an empty JSON body with 400). The
  WP-M4-01 workflow E2E, whose CI check runs v0.1.123 … v0.1.125 were red, now
  drives every transition through the "Actions" panel and passes 10/10 against
  a real database and Chromium.
- The start command of the update button runs in the project folder and no longer
  follows a container-internal path (WP-M3-03, WP-M3-04). It used the
  `com.docker.compose.project.working_dir` label of the running web container as
  a host path, but that label names the folder as the machine that ran compose
  saw it: a panel such as Arcane runs compose inside its own container, so the
  label says `/app/data/projects/<project>`, the host does not know that path and
  the copied command failed with `cd: …: No such file or directory`. The command
  now keeps only the project name from the `com.docker.compose.project` label,
  pins the folder it is copied into with `--project-directory "$PWD"` and stops
  guessing directories.
- A panel deployment without a project `.env` can start the update agent
  (WP-M3-04): the compose file requires `POSTGRES_PASSWORD` and `SESSION_SECRET`
  and the `api` service declares `env_file: .env`, so compose failed before the
  agent started. The start command now appends only the missing keys to `.env`,
  reading every value inside the running `api` container with `printenv` (never
  on the host command line), creates the file under `umask 077` and never
  rewrites an existing secret.
- Der Startbefehl bricht ab, wenn er nicht im Projektordner liegt (WP-M3-04b):
  fehlt die `docker-compose.yml` im aktuellen Verzeichnis, endet der Befehl mit
  `exit 1` und einer klaren Meldung, bevor Compose oder die `.env` angerührt
  werden.
- The permanent ticket deletion typechecks again (WP-M2-77): `tickets` has no
  `object_no` column, only the `object_id` foreign key, and the deletion used
  `sql` without importing it. The object number that `ticket_purges` requires is
  now selected through the object of the ticket — objects are only soft-deleted,
  so that join always finds the row.
- The host update script no longer leaves an untagged image behind on every
  update (WP-M3-02). `docker compose up -d --build` moves the fixed
  `stoerdesk-{api,web,agent}:latest` tags to the new images, so the previous
  image of each service turns tagless; the only cleaner was `docker image prune
-f --filter label=com.docker.compose.project=<project>`, and that filter finds
  a tagless image only when the build wrote the label into it. Builds from a
  remote build context (`IMAGE_BUILD_CONTEXT`, the Arcane path), the
  `docker-compose` v1 fallback the script accepts and every aborted build carry
  no such label, so each of them left a `<none>` image on the host.
  `scripts/update.sh` now snapshots the image ids it owns before the rebuild —
  `STOERDESK_OWN_IMAGES` plus the Compose default names of the project — and
  afterwards removes by id whatever is neither the current image of one of its
  names nor the image of a container of this project (`docker rmi` without `-f`,
  so an image still held by a container stays), also after a failed rebuild. It
  adds `--remove-orphans`, never runs an unscoped `docker image prune -f`, and
  gains `--cleanup` (no pull, no rebuild) plus `--gc` (`STOERDESK_GC_UNTIL`,
  default 168 h) for the backlog of tagless images and build cache an older
  version left behind. The update agent keeps its label-only prune until
  WP-M3-02b ports this to it.
- The background-sync queue of the service worker matches the public report path
  through its API base (WP-M3-01): the route compared the bare `/v1/public/tickets`
  while the app requests `/api/v1/public/tickets`, so the queue never matched. The
  predicate now lives in `apps/web/src/lib/sw-routes.ts` and is unit-tested; the Dexie
  outbox, the online path and the API are unchanged. The phase 3 closure also filled
  the previously placeholder `specs/09-offline.md`.
- The public report E2E smoke tests use the live fault catalog label `Line interruption`
  in English. The old expectation still waited for `Fire alarm system completely out of
service`, which the bootstrapped standard fault types no longer offer.
- The version of the web shell reads the nearest **version** tag only. A moving pointer
  tag such as `latest` is not a version and must neither become the version in the
  header nor break the quality gate: the check run of the release `v0.1.0` failed
  because `git describe` answered `latest` instead of the version tag.
- The promotion of the `latest` image tag runs in a job of its own and the promotions of
  one image are serialised (concurrency group `latest-<image>`). Without that, two
  parallel publish runs could write `latest` in the wrong order and move it back to an
  older version.
- The publish chain of the GitHub Actions no longer loses a version and no longer
  leaves `latest` behind. A queued publish run was cancelled when a newer publish run
  was queued (the versions `v0.0.87` and `v0.0.97` never reached the registry),
  because all publish runs shared one concurrency group; every version now has its
  own group. `latest` was written by every build, so the version that happened to
  finish last won and `latest` pointed to `v0.0.98` while `v0.0.99` was already
  published; the build writes only the version tags now and a promotion step points
  `latest` at the newest version that exists in the registry.
- The version in the web shell is the application version produced by the development
  workflow. The pre-commit hook writes the next version into the tracked `VERSION` file,
  the post-commit hook tags exactly that value, and image builds read it without git
  metadata or an `.env` entry; the misleading `VITE_APP_VERSION` name and the manual
  `env:version` refresh are gone.

### Changed

- The phase 2 record is closed. Commit `a6804ed` landed the BMAcloud contract
  (`specs/17-bmacloud-sync.md`, ADR-0003, the `PLAN.md` §11 block) without a work package
  and without a WP id in its subject, and it committed a stray test file at
  `apps/web/apps/web/src/__tests__/diag.test.tsx`, outside the source tree. `WP-M2-32`
  records that commit, deletes the stray file and announces the implementation as
  `WP-M2-33` … `WP-M2-39` — the commit wrote no client, no `bma_sync_runs` table, no
  `BMA_*` environment key, no route and no page, so `PLAN.md` §11 is documentation until
  that chain runs. The stale `status:` lines of the `m2` documents `09` … `31` now say what
  the code already does, and the stale `Follow-up WP:` line of `WP-M2-26` is corrected: it
  named a work-package file that never existed.
- The phase 1 record is complete. Seven phase 1 commits had landed without a work
  package — `3e1c0f8` (centred login card and version display), `71fd066` (RBAC and
  administrator bootstrap on API start), `f0e0fcc`, `1d56aad` and `d994911` (PostgreSQL
  service in the `check` job, the dead Playwright job, the publish queue),
  `4da1c7b`/`ad0b45b` (configurable login rate limit) and `7e64dd1` (the end-of-session
  commit rule). `WP-M1-23` … `WP-M1-27` are the retroactive work-package documents for
  them, and every `m1` work-package document now carries a `status:` line.
- `.env.example` documents `LOGIN_RATE_LIMIT_MAX` and `LOGIN_RATE_LIMIT_WINDOW`; the API
  environment has had both since `ad0b45b`, but the template of `PLAN.md` §15 was missing
  them.

### Added

- The external-maintained badge in the object list (WP-M2-39): a row whose `external_id` is
  set carries a quiet "extern gepflegt" / "externally maintained" badge next to the object
  number, with a `title` naming BMAcloud and the overwrite rule. The badge is independent of
  the active badge and neither is colour-only. The object list had no page test before, so
  the WP adds one. With this the BMAcloud chain WP-M2-32 … WP-M2-39 is complete.
- The BMAcloud sync card on the administration home (WP-M2-38): `MODULES` gains
  `bmaSync` → `/admin/bma-sync` directly after the roles card, labelled
  "BMAcloud-Abgleich" / "BMAcloud sync" and saying that the object list is pulled
  read-only. The admin home had no page test before, so the WP adds one covering the
  new card and the planned badge.
- The BMAcloud sync page in the administration (WP-M2-37): `/admin/bma-sync` lists the run
  history with the localized status label (never colour alone) and the five counters, shows
  the conflicts of the newest run, triggers a manual pull with "Jetzt abgleichen" and carries
  the schedule form, prefilled from the stored or effective pair. The trigger needs
  `object.import`, the schedule needs `object.write`, and `bma_not_configured`,
  `bma_request_failed`, `bma_bad_response` and `invalid_request` answer localized hints.
- `GET /api/v1/admin/bma-sync/schedule` (WP-M2-36b): the admin page of WP-M2-37 prefills
  its schedule form, and the effective pair — the stored `bma.sync.enabled` /
  `bma.sync.cron` settings with the `BMA_SYNC_*` environment as fallback — was not
  readable anywhere. The route is guarded by `object.read` and answers the existing
  `bmaSyncScheduleResponseSchema`; it closes the open question of WP-M2-36.
- The standard fault types are bootstrapped into `text_templates` when the API
  starts (WP-M2-42): the eight texts with their `de`/`en` row, marked as done in
  `settings`, so a deleted type stays deleted and an edited translation is kept.
- The fault type administration (WP-M2-40 … WP-M2-40f): the eight standard fault
  types of the report form are bootstrapped in `text_templates`, an administrator
  creates, edits, archives and deletes them at `/admin/text-templates`, an archived
  type keeps labelling existing tickets but leaves the form, and a type that a ticket
  carries cannot be deleted (`409 text_template_in_use`). The forms read the catalog
  from the API instead of a compile-time list.
- The BMAcloud admin API and scheduled sync job (WP-M2-36): the guarded admin routes
  `GET /api/v1/admin/bma-sync/runs`, `POST /api/v1/admin/bma-sync/run` and
  `PATCH /api/v1/admin/bma-sync/schedule`, the effective schedule from the
  `bma.sync.enabled` and `bma.sync.cron` settings with `BMA_SYNC_*` fallback, and a
  pg-boss job that starts only when `BMA_API_KEY` is present.
- The BMAcloud mapping and sync service (WP-M2-35): `mapAnlage` per §17.3, and
  `syncBmaAnlagen` that matches objects by `external_id` then `object_no`,
  reports `object_no_taken` instead of overwriting a local object, soft-deactivates
  objects that disappeared from the pull and records every run with its counters.
- The `bma_sync_runs` table behind migration `0007_bma_sync_runs` (WP-M2-34): one row per
  BMAcloud pull with the status check `RUNNING`/`SUCCESS`/`PARTIAL`/`FAILED`, the five
  counters, the conflicts as jsonb and an index on `started_at` for the run history.
- The read-only BMAcloud client of the object sync (WP-M2-33): `GET /anlagen` and
  `GET /anlagen/{aid}`, a hard-coded `GET` in the private request helper (the write
  endpoints stay unreachable), `BMA_API_BASE_URL` / `BMA_API_KEY` / `BMA_SYNC_ENABLED` /
  `BMA_SYNC_CRON` in the environment schema and `.env.example`, and `bma_not_configured`
  before any request when the key is empty. The key never reaches an error message or a log.
- The administration pages `/admin/users` and `/admin/roles` carry a quiet back link to the
  administration home `/admin` (WP-M2-26), labelled `settings:admin.back` in `de` and `en`.
- The duplicate hint of the public report form. The form asks the API for the open
  tickets of the object and offers the two answers of the plan: "Ergänzen" appends the
  text of the reporter to the open ticket as a public comment event, "Trotzdem neu
  melden" creates a new ticket that points at the open one (`tickets.parent_ticket_id`).
  The QR token of the object is the capability of the public comment, so the status
  token of a foreign ticket is never handed out.
- `npm run release:push` pushes the current branch and every version tag the remote does
  not have yet, one tag per push. GitHub creates no tag push event when more than three
  tags are pushed at once, so a batch push of several tags left the older commits without
  a check run and without published images (`v0.0.93`, `v0.0.94`, `v0.0.95`).
- Monorepo skeleton with npm workspaces (`apps/web`, `apps/api`, `packages/shared`).
- Configuration: TypeScript strict, ESLint (flat config, i18next rule), Prettier,
  Vitest (root and per workspace), Husky, commitlint.
- Scripts: `npm run check`, `npm run i18n:check`, `npm run spec:split`,
  `npm run orchestrate`, `npm run wp:check`.
- Docker setup: `Dockerfile` (targets `api`, `web`), `docker-compose.yml`,
  `docker-compose.dev.yml`, `.env.example`.
- CI: `.github/workflows/check.yml` (Node 22, `npm ci`, `npm run check`).
- Specification structure `specs/` (17 chapter files), work packages
  `work-packages/m1` (12) and `work-packages/m2` (10), documentation `docs/`
  including REPO-MAP and ADR-0001.
- WP-M1-03: Drizzle base schema `apps/api/src/db/schema.ts` with `users`,
  `sessions`, `groups`, `user_groups`, `settings`; UUID v7 as server-side default
  via `gen_uuid_v7()` (ADR-0002), migration `0000_base_tables`, Drizzle client.
- WP-M1-03: migration test (without DB) and integration test against a real
  PostgreSQL 16 database (`TEST_DATABASE_URL`, disposable database per run,
  skipped without a reachable DB).
- Complete Compose stack: `db`, `api`, `web` and the optional `backup` profile
  (`pg_dump`).
- `.env.example` with every variable and explanation; `npm run env:create`
  creates `.env` with generated secrets, so the Compose file never has to be
  edited.
- Persistent volumes for database, uploads and backups; all volume names are
  configurable.
- Notification channels talk only to existing instances (ntfy server,
  signal-cli bridge, Matrix homeserver, SMTP, Telegram); StörDesk ships no
  notification servers. A channel stays disabled while its address is empty.
- `docs/DEPLOYMENT.md`: deployment, volumes, backups/restore, notification
  channels.
- `PLAN.md`: binding build plan with scope, stack decisions, phases, small-model
  work-package limits, acceptance summary and open decisions.
- `docs/WP-TEMPLATE.md` and `scripts/wp-check.mjs`: template and validation for
  work packages that fit a 64k–128k context model.
- Phase 0 work packages in `work-packages/m0/` for local startability, Compose
  resilience, plan anchoring and a Docker smoke test.
- `docker-compose.debug.yml`: optional override that publishes the API host port
  for direct curl and monitoring.
- `scripts/docker-smoke.sh` (WP-M0-04): repeatable Docker smoke test — builds the
  images from the checkout, starts the stack in an isolated Compose project with
  its own volumes and web port `3180`, checks `/healthz` and `/api/v1/health`,
  asserts that the API publishes no host port and removes everything again. Runs
  as the CI job `docker-smoke`, which skips on runners without Docker.
- WP-M0-05: `.github/workflows/build.yml` (`build and push`) publishes the
  versioned `api` and `web` images to GHCR after the `check` workflow succeeded;
  it requires an exact `vMAJOR.MINOR.PATCH` tag at the pushed commit and tags the
  images with the version, the version without `v`, the commit SHA and `latest`
  on `main`.
- `specs/01-rbac.md`: filled RBAC slice (chapters 3 + 4.1) — role model, effective
  permission rule, 37-key catalog, role–permission matrix and the RBAC tables,
  taken from `PLAN.md` §5/§6.
- WP-M1-05: permission catalog of 37 keys plus `DEFAULT_ROLES` for the five system
  roles in `packages/shared/src/permissions.ts`; RBAC tables `roles`,
  `permissions`, `role_permissions`, `user_roles`, `user_permissions` with
  migration `0001_rbac_tables` and the `protect_system_roles()` trigger that
  blocks `DELETE` of system roles.
- WP-M1-05: idempotent seed `apps/api/src/db/seed-rbac.ts`
  (`npx tsx src/db/seed-rbac.ts`) — upserts the catalog and the five system roles,
  rewrites their grants, leaves custom roles and `user_permissions` untouched.
- WP-M1-05: catalog/`DEFAULT_ROLES` unit tests and the integration spec
  `apps/api/src/db/__tests__/rbac.integration.spec.ts`; the CI `check` job now
  provides PostgreSQL 16 as a service, so the database integration tests run
  instead of skipping.
- WP-M1-06: Argon2id password hashing in `apps/api/src/auth/password.ts`
  (`hashPassword`, `verifyPassword` — a malformed stored hash never throws) with
  the `argon2` library, whose prebuilds cover glibc and musl, so the
  `node:22-alpine` API image needs no compiler toolchain.
- WP-M1-06: idempotent bootstrap administrator `apps/api/src/db/seed-base.ts`
  (`npx tsx src/db/seed-base.ts`) from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`,
  linked to the system role `admin`; existing accounts keep their password hash,
  locale and `active` flag, and the CLI output never contains an e-mail or a
  password. `SEED_ADMIN_*` is validated as a pair (valid e-mail, password of at
  least 12 characters) and documented in `.env.example`; seed order is
  migrate → `seed-rbac` → `seed-base`.
- WP-M1-06 (plan): the legacy WP-M1-06 scope was split — the `objects`, `systems`,
  `text_templates` tables and the demo data moved to the new
  `work-packages/m2/00-core-tables-seed.md` (WP-M2-00, phase 2 per `PLAN.md` §16),
  and WP-M2-01 now depends on it.
- `specs/01-rbac.md` §3.6: session and `me` endpoint decisions for WP-M1-07, taken
  from `PLAN.md` §4 (Auth) and §15 (Security) — cookie name/attributes, token hash
  in `sessions.token_hash`, single `401` for unknown e-mail/wrong password/inactive
  accounts, login rate limit, delete-on-read of expired rows, the `me` payload and
  the phase 1 CSRF stance.
- WP-M1-07 (plan): the legacy auth package was rewritten into the small-model format
  and split, because it would have written six source files (`PLAN.md` §17 allows
  3–4): **WP-M1-07** keeps the shared login/me schemas and the session core, the new
  **WP-M1-07b** (`work-packages/m1/07b-auth-routes.md`) holds the session plugin, the
  `requireUser` preHandler and the login/logout/me routes. WP-M1-08 now depends on
  WP-M1-07b and references §3.2/§3.6 instead of the non-existent §3.7.
- WP-M1-07: session core `apps/api/src/auth/session.ts` — the cookie holds a 256-bit
  base64url token, the database holds only its SHA-256 hash in `sessions.token_hash`;
  `createSession`, `loadSession`, `destroySession`, `loadUserRoleKeys` (role keys read
  per request) and `sessionCookieOptions` from `COOKIE_SECURE`/`COOKIE_SAME_SITE` with
  `httpOnly` always on. Expired rows are deleted on read, and a session of a
  deactivated account is no session at all.
- WP-M1-07: shared auth schemas `packages/shared/src/schemas/auth.ts` —
  `loginRequestSchema` (normalized e-mail, capped password length) and
  `meResponseSchema` (`id`, `email`, `locale`, role keys); unit tests for token, hash
  and cookie attributes, plus the integration spec for create/load/expiry/logout,
  inactive account and role keys.
- WP-M1-07b: auth HTTP layer in `apps/api/src/auth/` — `sessionPlugin.ts` decorates
  `request.user` from the `session` cookie (`onRequest`, roles read per request) and
  exports the preHandler `requireUser` (`401` `session_invalid`); `routes.ts` serves
  `POST /api/v1/auth/login` (Argon2id verify, decoy hash for unknown e-mails so the
  response time does not leak accounts, one `401 invalid_credentials` for unknown,
  wrong-password and deactivated logins, route-level rate limit `5` per minute and
  IP), `POST /api/v1/auth/logout` (`204`, session row deleted, cookie cleared) and
  `GET /api/v1/me`. `src/index.ts` owns the database pool (`onClose` releases it),
  registers the plugin and the routes, and maps thrown envelope errors to
  `{ code, params }` — `@fastify/rate-limit` throws the builder result, so the
  `429 rate_limited` body needs that handler. New API dependency `fastify-plugin`.
- `specs/01-rbac.md` §3.7: permission guard decisions for WP-M1-08 — the effective
  permission service (role union plus allows minus denials, denial wins), the
  per-request cache, `requirePermission` with OR semantics and its `401`/`403`
  codes, the `permissions` array in `/me`, and the probe route that is registered
  only when `NODE_ENV=test`.
- WP-M1-08 (plan): the legacy guard package was rewritten into the small-model
  format (`work-packages/m1/08-require-permission.md`) — it now names its four
  source files (guard, `/me` route, `index.ts`, shared `me` schema), the read set,
  the interfaces and the required test cases.
- WP-M1-09 (plan): the legacy admin UI package was rewritten into the small-model
  format and split. WP-M1-09 now covers only the admin user API; the role API,
  `usePermission`, the admin users UI and the admin roles UI become follow-up
  packages WP-M1-09b–WP-M1-09d.
- WP-M1-08: effective permissions and the only enforcement point of the API in
  `apps/api/src/auth/requirePermission.ts` — `loadEffectivePermissions` resolves
  the union of the role permissions plus the explicit `allow` rows of
  `user_permissions` and drops every key with a `deny` row (denial wins,
  `specs/01-rbac.md` §3.2) as two queries, returning sorted catalog keys through
  `isPermissionKey`. `effectivePermissions(request, database)` caches that promise
  on the request, so several guards in one request mean one resolution while a
  role or permission change still acts without a new login.
- WP-M1-08: `requirePermission(database, ...keys)` preHandler factory with OR
  semantics — `401 { code: 'session_invalid' }` without a session (authentication
  before authorization), `403 { code: 'forbidden', params: {} }` without a
  matching key, unknown keys never match. `permissionProbeRoutes` registers
  `GET /api/v1/_test/require-permission/:keys` (comma-separated keys) in
  `src/index.ts` only when `NODE_ENV=test`; verified `404` in development.
- WP-M1-08: `meResponseSchema` gains the effective `permissions` array, so login
  and `GET /api/v1/me` answer role keys plus permission keys; the integration spec
  `apps/api/src/auth/__tests__/requirePermission.integration.spec.ts` covers
  anonymous `401`, admin role, a user without any role `403`, OR semantics through
  an explicit allow, an explicit denial beating the whole admin union, the sorted
  `permissions` in `/me` and an unknown key.
- WP-M1-09: admin users API in `apps/api/src/admin/users.ts` —
  `GET /api/v1/users` answers user summaries with role keys,
  `POST /api/v1/users` creates a normalized account with an Argon2id hash and
  inserts the requested `user_roles` links in one transaction, and
  `PATCH /api/v1/users/:id` updates locale, active flag, password hash and role
  links. The routes are guarded by `user.read` or `user.write`; duplicate e-mail
  answers `409 email_taken`, unknown role keys answer `422 unknown_role_key`, and
  the last active `admin` cannot be deactivated or un-roled. Shared user Zod
  schemas live in `packages/shared/src/schemas/user.ts`; the integration spec
  `apps/api/src/admin/__tests__/users.integration.spec.ts` covers permission
  guards, list/create/update responses, duplicate handling and the last-admin
  lockout guard.
- WP-M1-09b: admin role API in `apps/api/src/admin/roles.ts` —
  `GET /api/v1/roles` (`role.read`) answers every role with `isSystem`, its sorted
  `permissionKeys` and `userCount`, `POST /api/v1/roles` creates a custom role
  (`is_system = false`) with de-duplicated catalog keys,
  `PATCH /api/v1/roles/:key` replaces the grant set and `DELETE /api/v1/roles/:key`
  removes an unused custom role (`role_permissions` cascade). The write routes are
  guarded by `role.write`; unknown permission keys answer
  `422 unknown_permission_key`, an existing or reserved key `409 role_key_taken`, a
  seeded system role `409 system_role_protected` (the service-level guard of
  `specs/01-rbac.md` §3.5, the DB trigger stays the backstop) and a role still held
  by users `409 role_in_use`. Shared role schemas live in
  `packages/shared/src/schemas/role.ts`, `specs/01-rbac.md` gained §3.8; the
  integration spec `apps/api/src/admin/__tests__/roles.integration.spec.ts` covers
  the guards, the seeded grant counts, create/replace/delete, the protected system
  roles and that a replaced grant set acts in `GET /api/v1/me` without a new login.
- WP-M1-10e: follow-up closure rule — `AGENTS.md` gained the section
  _Open follow-ups (mandatory closure)_ (a split creates its child WP files in the
  same commit, open items are collected with
  `git grep -n "Follow-up WP:\|Open question:" -- work-packages/<phase>/` before a WP
  starts and are implemented in numeric order before the next phase), `PLAN.md` §16
  gained the subsection _Current state and open backlog_,
  `work-packages/README.md` gained the `Open follow-ups` table as the backlog of
  record, and `docs/WP-TEMPLATE.md` gained the `status:` field plus the split-child
  handoff rule. This closes the hole that let WP-M1-09b–WP-M1-09d be overtaken by
  WP-M1-10, WP-M1-10b and WP-M1-10c.
- WP-M1-09c: admin users UI in `apps/web/src/admin/users-page.tsx` —
  `UsersPage` at route `/admin/users` lists users (e-mail, locale, active state,
  role keys) for `user.read` and offers a create form plus per-row editing
  (locale, active, role keys, optional new password) for `user.write`, using the
  role list of `GET /api/v1/roles` for the checkboxes. `apps/web/src/auth/usePermission.ts`
  adds `useMe` (query on `['me']`) and `usePermission` with the OR semantics of the
  server guard; hiding is cosmetic, the API stays the enforcement point. `apiFetch`
  parses the `{ code, params }` error body into `ApiError`, so `email_taken`,
  `last_admin` and the other codes map to `settings:admin.users.errors.*` keys.
  All page text lives in the `settings` namespace (de and en complete).
- WP-M1-09d: admin roles UI in `apps/web/src/admin/roles-page.tsx` — `RolesPage` at route
  `/admin/roles` lists roles (key, system or custom, permission count, user count) for
  `role.read`; `role.write` adds a create form (key plus the `PERMISSION_KEYS` checkbox
  grid), a per-row grant editor PATCHing `/api/v1/roles/:key` and a delete button, while
  seeded system roles stay read-only because the seed rewrites their grants. `apiFetch`
  answers `204 No Content` with `undefined` instead of throwing on the empty body, so
  `DELETE /api/v1/roles/:key` works. The role error codes map to
  `settings:admin.roles.errors.*` keys (de and en complete). The announced follow-up
  WP-M1-09e got its work-package document
  `work-packages/m1/09e-login-form-guard.md`.
- WP-M1-09e: session UI in `apps/web/src/auth` — `LoginForm` posts `/api/v1/auth/login` through
  `useMutation` + `apiFetch<MeResponse>` and writes the response into the `['me']` cache, so the
  guarded area swaps without a second round-trip; unknown e-mail, wrong password and a
  deactivated account all render the same `common:auth.errors.invalid_credentials` notice
  (no account enumeration), a `429` renders `rate_limited`. `LogoutButton` posts
  `/api/v1/auth/logout` and invalidates `['me']`, `['users']` and `['roles']`.
  `RequireSession({ children })` is the parent route of both `/admin/*` routes: loading text
  while `/me` is pending, the login form while it answers `401`, otherwise the children —
  cosmetic only, `requirePermission` stays the enforcement point. `App.tsx` shows the
  signed-in e-mail, the admin links and the logout button. All strings live in the `common`
  namespace under `auth.*` (de and en complete: 80 keys each).
- WP-M1-12: Playwright smoke E2E — `apps/web/e2e/auth.spec.ts` runs the phase 1 exit
  criterion "login as admin works" in Chromium, once with the German UI and once with the
  English one: login form of the seeded bootstrap administrator, the signed-in shell,
  `GET /api/v1/me` answering role `admin` plus `user.read`, and `/admin/users` with the
  seeded row and its role cell. `apps/web/playwright.config.ts` starts the API and the Vite
  dev server (only the dev server proxies `/api`; the nginx path is the Docker smoke test)
  on the E2E-only ports 3174/5174. `scripts/e2e-check.mjs` creates the throwaway database
  `stoerdesk_e2e_<run>` from `TEST_DATABASE_URL`, runs the migrations and both seeds against
  it, runs Playwright and drops it again; missing prerequisites produce one notice and a
  green gate locally, in CI (`CI=true`) they are an error. `npm run test:e2e` is the last
  gate of `npm run check`, and the `check` job installs Chromium with
  `npx playwright install --with-deps chromium` — no extra CI job, because that job already
  provides the Postgres-16 service. `E2E_CHROMIUM_PATH` selects a distribution browser in
  containers that cannot run the bundled build.
- WP-M1-13: UI layout shell — `apps/web/src/components/Shell.tsx` wraps the app in a sticky
  header (app title, signed-in account, logout button), a left navigation with the admin
  routes and a centred main area; the shell shows the login form while `/me` answers `401`.
  `App.tsx` renders the shell, the admin routes are nested below `/` so the shell wraps them,
  and the shell reuses the existing `common` keys (`app.title`, `auth.signedInAs`,
  `auth.links.*`) — no locale file changed.
- WP-M1-14: the base seed keeps an existing administrator untouched again — the bootstrap
  insert uses `onConflictDoNothing` on `users.email` and the status `created`/`existing` is
  decided by looking the user up before the insert. The Argon2id hash is only computed when
  a row is really inserted. The role link to `admin` is still repaired on every run.
- WP-M2-00: core object tables — migration `0002_core_object_tables` adds `objects`
  (user-input `object_no`, unique over `lower(object_no)`, address, contact, nullable
  `qr_token`, `external_id`, `active`, `notes`), `systems` (object FK with `ON DELETE
CASCADE`, type check over `BMA`/`LICHTRUF`/`RWA`/`EMA`/`SPRACHALARM`/`SONSTIGE`, own
  optional `qr_token`), `text_templates` and `text_template_translations` (composite key,
  `de`/`en` check) with the indexes of `specs/02-data-model.md` §4.6.
- WP-M2-00: demo seed `apps/api/src/db/seed-demo.ts` (`npx tsx src/db/seed-demo.ts`) —
  three example objects with one `BMA` system each plus the nine standard text templates
  from the new localized resource `STANDARD_TEXTS` in `packages/shared/src/seed/`;
  idempotent over the natural keys and never overwrites edits, the CLI prints counts only.
- `specs/02-data-model.md` is filled from `PLAN.md` §6 and reviewed: the object list is the
  maintained table, `object_no` is user input, unique case-insensitively, format
  `^[A-Z0-9][A-Z0-9_-]{0,31}$` (e.g. `12345_01`), tickets link by UUID foreign key, and
  external referencing (CSV, object API, stickers) uses `object_no`.
- WP-M2-01: object list CRUD API — `apps/api/src/objects/service.ts` serves
  `GET /api/v1/objects` (search plus the `active`/`city`/`systemType` filters),
  `GET /api/v1/objects/:objectNo`, `POST`, `PATCH /:objectNo` and `DELETE /:objectNo`
  (soft delete, `active = false`). Guards are `object.read`, `object.write` and
  `object.delete`; systems are synced by id; duplicate object numbers answer
  `422 object_no_taken`. The shared Zod schemas live in
  `packages/shared/src/schemas/object.ts`, and `specs/08-objects-api.md` §9.1 is filled
  from `PLAN.md` §11.
- WP-M2-02: QR tokens — `POST /api/v1/objects` now generates a 22-character
  `base64url` token, migration `0003_old_qr_tokens` adds `old_qr_tokens`
  (`token` unique, `expires_at`, object FK cascade),
  `POST /api/v1/objects/:objectNo/regenerate-qr` rotates it and retires the old
  token for 30 days (`blockOldToken: true` blocks it immediately), and the public
  `GET /api/v1/public/qr/:token` resolves current and retired active tokens for
  the web route `/m/:token`. `apps/api/src/objects/qr.ts` owns the routes and
  `generateQrToken()`; the object summary carries `qrToken`. The daily pg-boss
  cleanup and the demo-seed token backfill are WP-M2-02b.
- WP-M2-02b: QR token lifecycle — `apps/api/src/jobs/qr-cleanup.ts` adds
  `deleteExpiredQrTokens(database, now?)` (deletes `old_qr_tokens` rows with
  `expires_at <= now` and returns the count) and `startQrTokenCleanup(connectionString)`,
  which starts pg-boss, creates the queue `qr-token-cleanup`, registers the worker
  (one short-lived pool per job) and schedules it daily at `0 3 * * *`. The job is
  started only from the direct API start and stopped by an `onClose` hook, so
  `buildServer` and the test suite never create the pg-boss schema. The demo seed now
  generates a `qr_token` for every object it inserts and backfills an existing demo
  object whose token is `NULL`; a non-null token is never overwritten.
- WP-M2-03: printable QR stickers — `apps/web/src/features/objects/sticker-page.tsx`
  adds `StickerPage` at the guarded route `/objects/stickers`: the active objects of
  `GET /api/v1/objects?active=true` as a checklist (all selected by default, client-side
  search over number, name and city), an A6/A4 sheet format select and a print button
  (`window.print()`). Every card is an A6 sheet card (105 × 148 mm) with the QR of
  `<origin>/m/<qr_token>` (`qrcode.react`, SVG), the object name, the object number, the
  report call and the 112 notice of `PLAN.md` §2; an object with a `NULL` token prints
  without a QR. `apps/web/src/styles.css` carries the mm print geometry, the chosen
  format writes one `@page` rule, and header, nav, toolbar and checklist are
  `print:hidden`. No API route and no PDF endpoint were added — the browser print path is
  the primary path of `PLAN.md` §4/§11.
- WP-M2-04 (spec preparation): `specs/06-report-form.md` chapter 7 and
  `specs/02-data-model.md` §4.8–§4.11 are filled from `PLAN.md` §6/§10 and reviewed —
  the report endpoint contract, the ticket tables, the `ST-<year>-NNNN` counter and the
  note that the rate limit per IP and per QR token is the existing WP-M2-07.
- WP-M2-04 (work packages): the legacy `work-packages/m2/04-report-form-api.md` is
  rewritten into the small-model format and split into **WP-M2-04** (tables, counter,
  append-only trigger), **WP-M2-04b** (`04b-public-report-api.md`, public
  `POST /api/v1/public/tickets` with `client_uuid` idempotency) and **WP-M2-04c**
  (`04c-report-photo-upload.md`, photo files).
- WP-M2-04: ticket schema — migration `0004_ticket_tables` adds `tickets` (UUID v7
  `id`, `ticket_no` default `next_ticket_no()` producing `ST-<year>-NNNN` over the
  per-year row of `ticket_no_counters`, object FK `ON DELETE RESTRICT`, system FK
  `ON DELETE SET NULL`, checks over the `NEW`…`CANCELLED` statuses, the
  `low`…`critical` priorities and the `QR`/`INTERNAL`/`API` sources, `fault_template_keys`
  as `text[]`, the timestamps `reported_at`/`received_at`/`deadline_at`, `clock_skewed`,
  `suspected_spam`, the reporter contact fields and the unique `client_uuid`,
  `status_token` and `ticket_no`, plus the `parent_ticket_id` self FK), the append-only
  `ticket_events` (no `updated_at`, `payload` jsonb, trigger
  `ticket_events_is_append_only` raising `ticket_event_append_only` on a direct
  `UPDATE`/`DELETE` while the ticket's own `ON DELETE CASCADE` passes through
  `pg_trigger_depth() > 1`) and `ticket_photos` (unique `file_path` relative to
  `UPLOAD_DIR`, `image/jpeg`/`image/png` check). Drizzle tables `tickets`,
  `ticketEvents`, `ticketPhotos`, `ticketNoCounters` plus their inferred types in
  `apps/api/src/db/schema.ts`. `apps/api/src/db/__tests__/ticketTables.integration.spec.ts`
  proves the counter under five concurrent inserts, the unique `client_uuid`, the checks,
  the append-only rule, the `RESTRICT`/`SET NULL` behaviour and the cascade. No route,
  no service and no shared schema yet — that is WP-M2-04b and WP-M2-04c.
- WP-M2-04b: public report endpoint — `POST /api/v1/public/tickets` (no authentication)
  in `apps/api/src/tickets/report.ts` with the request/response schemas
  `publicReportRequestSchema`, `publicReportContactSchema`,
  `publicReportResponseSchema` and `faultTemplateKeySchema` in
  `packages/shared/src/schemas/ticket.ts`. The QR token travels in the body and must
  resolve to an **active** object — an unknown, inactive or retired token answers
  `404 qr_token_not_found`. `201` for a new report, `200` with the existing ticket for a
  repeat of the same `client_uuid` (`ON CONFLICT DO NOTHING` over the unique index, so an
  offline outbox replay never creates a second ticket). `422 report_text_required`
  without text and template keys, `422 contact_required` without phone and e-mail,
  `422 system_not_found` for a system of another object, `400 invalid_request` with
  `params.fields` outside the schema. `reported_at` is the device time unless it deviates
  from server time by more than ten minutes — then `reported_at = received_at` and
  `clock_skewed = true` — and `deadline_at` is that base plus 72 h. `status_token` is
  generated with the ticket by the existing `generateQrToken()`, `ticket_no` comes from
  the `next_ticket_no()` column default, and one append-only `created` event
  (`actor_kind = 'public'`, payload with locale, source, template keys and text length)
  is written in the same transaction. No photo field (WP-M2-04c) and no per-IP or
  per-token rate limit (WP-M2-07).
- WP-M2-04c: report photo upload — `apps/api/src/tickets/photos.ts` plus the
  `photoDataUrlSchema` and the `photos` array of `publicReportRequestSchema` in
  `packages/shared/src/schemas/ticket.ts`. `POST /api/v1/public/tickets` accepts up to
  **six** base64 data URLs (`data:image/jpeg;base64,…`) in the same JSON body; every photo
  is decoded, capped against `UPLOAD_MAX_BYTES` (default 10 MB) by its **decoded** size and
  verified by magic bytes — `FF D8 FF` for `image/jpeg`,
  `89 50 4E 47 0D 0A 1A 0A` for `image/png` — so the client claim never decides.
  `422 photo_limit_exceeded` for a seventh photo, `422 photo_too_large` for an oversized
  one, `422 photo_type_unsupported` when claim and bytes disagree; a rejected photo
  aborts the request before a single byte is written, so no half-filled gallery survives.
  Files land at `<UPLOAD_DIR>/tickets/<ticketId>/<file_uuid>.<ext>` (UUID v4 name, never an
  object number) and `ticket_photos` stores the path **relative** to `UPLOAD_DIR`, the
  detected MIME type and the decoded byte count; the route raises its `bodyLimit` to
  `6 × UPLOAD_MAX_BYTES × 1.4` and the response carries the real `photoCount`. The photo
  array of an idempotent repeat is ignored (§7.4). Reading a photo stays phase 10 — the
  uploads volume is never served.
- WP-M2-05: public report form UI — `apps/web/src/features/tickets/report-form-page.tsx`
  adds `ReportFormPage` at the unguarded top-level route `/m/:token`, outside the
  `Shell`/`RequireSession` tree. The page validates the token with `qrTokenSchema`,
  resolves current/retired active QR tokens through `GET /v1/public/qr/:token`, renders the
  prefilled object header, system select when the object has systems, localized fault chips
  from `STANDARD_TEXT_KEYS`/`STANDARD_TEXTS`, free text, contact fields, the 112 notice above
  the submit button and a confirmation with `ticketNo`, `deadlineAt`, `clockSkewed` and the
  `/s/<statusToken>` link. Submit posts `POST /v1/public/tickets` with one `clientUuid` per
  opened form, the current token (not a scanned retired token), selected catalog keys,
  locale and empty `photos` for now; client-side rules mirror the API `422`s before the
  round trip and known error codes map to `ticket:report.errors.*`.
- WP-M2-05b: report photo upload UI — `apps/web/src/features/tickets/image-compress.ts`
  adds `compressImage` (shortest edge capped at `MAX_PHOTO_DIMENSION = 1600`, JPEG
  `PHOTO_JPEG_QUALITY = 0.8`, `scaledSize` math and `photo_type_unsupported` for an
  undecodable or 0 px bitmap) and `photo-upload.tsx` adds `PhotoUpload` with previews,
  byte sizes, remove buttons and the client limit `MAX_REPORT_PHOTOS = 6`. The report form
  now holds `photos: string[]` in state, sends the data URLs in the same
  `POST /v1/public/tickets` body and maps `photo_limit_exceeded`, `photo_too_large` and
  `photo_type_unsupported` to `ticket:report.errors.*`; the confirmation shows
  `report.done.photoCount`. The real canvas path is proven by WP-M2-05c.
- WP-M2-06: public ticket status API — `apps/api/src/tickets/status.ts` adds
  `GET /api/v1/public/tickets/:token/status`, guarded by nothing but the unguessable
  `status_token`: an unknown or malformed token is `404 status_token_not_found`, a known one
  answers `200` with `ticketNo`, the current `status`, `reportedAt`, `deadlineAt` and the
  timeline. `packages/shared/src/schemas/ticket.ts` carries
  `PUBLIC_TICKET_EVENT_TYPES`, `publicTicketEventSchema` and
  `publicTicketStatusResponseSchema`, so only `created`, `work_order_set`, `accepted`,
  `acknowledged` and `closed` are read and the response never carries an event `payload`, an
  actor, contact data, the description or an internal comment. The page itself is WP-M2-06b.
- WP-M2-06b: public status page — `apps/web/src/features/tickets/status-page.tsx` adds
  `StatusPage` at the top-level route `/s/:token`, outside the `Shell`/`RequireSession` tree.
  The token is validated with `qrTokenSchema` before the request, `usePublicStatus(token)`
  reads `GET /v1/public/tickets/:token/status`, and the page shows the ticket number, the
  status as a badge whose colour is paired with the localized text label of
  `ticket:status.values.*` (never colour alone), the deadline and the timeline with the
  localized labels `ticket:status.events.*` plus the localized timestamps — in `de` and `en`.
  A malformed token renders `ticket:status.errors.invalidToken` without a request, an unknown
  one renders `ticket:status.errors.not_found`.
- WP-M2-07: report throttle — migration `0005_report_throttle` adds the append-only
  `report_throttle` table (one row per public report attempt: `ip` as `inet`, `qr_token`,
  `created_at`, indexed by `(ip, created_at)` and `(qr_token, created_at)`) and
  `apps/api/src/tickets/spam.ts` adds `recordReportAttempt`, `recentReportCount` (the higher of
  the per-IP and the per-token count inside the window) and `isReportSuspicious` (more than
  `SUSPICION_MAX` = 3 attempts inside `SUSPICION_WINDOW_MS` = 10 minutes) — the window is a
  `count(*)` in PostgreSQL because the stack has no cache and no Redis. No route consults it
  yet: the honeypot, the Altcha proof of work and the `tickets.suspected_spam` write are
  WP-M2-07b/07c/07d. The retention of the stored IP stays an open decision.
- WP-M2-07b: Altcha captcha primitives — `apps/api/src/tickets/altcha.ts` adds
  `createAltchaChallenge` (SHA-256 proof of work, difficulty `ALTCHA_MAX_NUMBER`, the
  expiry carried inside the `salt` so one solved payload cannot be replayed forever),
  `verifyAltchaPayload` (recomputes `hash(salt + number)`, the HMAC signature over that
  hash and the expiry) and the unauthenticated
  `POST /api/v1/public/altcha/challenge`; `apps/api/src/index.ts` registers it next to the
  other public routes. `ALTCHA_SECRET` empty means "no captcha configured" and answers
  `404 altcha_not_configured`. `altcha-lib` is held on its v1 major: its challenge format
  `{ algorithm, challenge, salt, signature, maxnumber }` is the one the `altcha` web
  component answers with. Nothing on the create path reads it yet — that is WP-M2-07c.
- WP-M2-07c: spam decision on the report create path — the public report request accepts
  the optional honeypot field `website` and an optional Altcha `verification` payload, and
  `apps/api/src/tickets/report.ts` records every new public report attempt in the
  `report_throttle` table before writing the ticket. A filled honeypot is stored with
  `tickets.suspected_spam = true`; a suspicious report (more than three attempts per IP
  or QR token inside 10 minutes) asks for the proof of work with `400 captcha_required`,
  stores it as suspected spam when no captcha is configured and otherwise accepts only a
  verified `altcha-lib` payload. An idempotent repeat returns the existing ticket before
  the spam decision, so replay does not create or flag a second ticket.
- WP-M2-07d: honeypot and Altcha widget in the public report form — the form at `/m/:token`
  now sends the hidden `website` honeypot with every report (invisible for a human: no
  label, no tab stop), and only a `400 captcha_required` makes the Altcha widget appear:
  the challenge is fetched from `POST /api/v1/public/altcha/challenge`, the solved proof
  of work travels back in the `verification` field of the next attempt, and the widget
  itself is loaded on demand — a reporter of a normal report never sees a captcha.
  The `altcha` web component is held on its v3 major, which answers the v1 challenge
  format of `altcha-lib`.

### Changed

- Governance split: `AGENTS.md` now regulates only the agent behaviour and the
  workflow — plan anchor, before-you-start checklist, work-package discipline, the
  follow-up closure rule, the quality-gate and CI-after-push behaviour, commits,
  version tags, the mandatory todo list, structure discipline and the security rules.
  Every project-specific fact moved into `PLAN.md`: the i18n mechanics (§3.1), the
  coding conventions beyond the stack table (§4.1), the data model lessons (§6.1), the
  six `check` gates with the WP-M1-01 deviation (§18.1), the development commands for
  database, migrations, seeds and E2E (§18.2) and the CI run-name, publish-dispatch,
  version-tag and credential-store mechanics (§18.3); `PLAN.md` §16 names
  `docs/REPO-MAP.md` as the only inventory of the code. The section references of the
  removed `AGENTS.md` chapters were repointed to `PLAN.md` in
  `specs/02-data-model.md`, ADR-0002, `docs/REPO-MAP.md`, `apps/web/src/lib/api.ts`,
  `.github/workflows/check.yml` and `scripts/e2e-check.mjs`.
- WP-M1-12: `apps/web/src/i18n/index.ts` reads the stored language preference
  (`i18nextLng`, only `de`/`en`) as the initial language, with `de` still the default and
  the reference locale and a broken storage never breaking init. Without it the `en` bundle
  was unreachable in a running app, so no English test could exist; a later language
  switcher UI writes exactly this key. `npm run check` gained the sixth gate `test:e2e`, and
  the `check` job step is named `Quality gates (typecheck, lint, tests, i18n, wp, e2e)`.
- WP-M1-10f (completed): `build.yml` closes the CI naming rule — `permissions:
actions: write`, the job `Resolve version tag` gained the guarded step
  `Name the run after the version` (`gh api --method PATCH` renames the run to
  `publish <version>`, `continue-on-error: true`), the publish jobs are named
  `Publish <service> image <version>`, the step `Build and push image` and the new
  `Write image summary` step write image names, tags, version, source SHA and
  source run URL into the job summary. `AGENTS.md` states the run-naming rule and
  `CONTRIBUTING.md` speaks of `publish images`.
- WP-M1-10f (partial): CI runs are self-describing now. `check.yml` gained
  `run-name: check · <ref> · <event>` and the step names `Quality gates
(typecheck, lint, tests, i18n, wp)` and `Build web and API artifacts (no publish)`.
  `.github/workflows/build.yml` is displayed as **publish images** instead of
  `build and push` and gained `run-name: publish images · <event> · <source branch>`.
  The first attempt used `${{ substring(github.sha, 0, 7) }}` in both labels — GitHub
  Actions has no `substring()` function, so the push produced four runs named after the
  workflow file that failed instantly with zero jobs; the labels carry no short SHA now.
  GHCR image names and the tag set are unchanged; the run rename to `publish <version>`,
  the publish job/step names and the image run summary are still open
  (see `work-packages/m1/10f-ci-run-naming.md`).
- CI housekeeping (no work package): the `playwright` job of `check.yml` was removed —
  the repository has no `playwright.config` and no E2E spec, so the job only re-ran the
  web unit tests with an installed Chromium. It comes back with WP-M1-12. All publish
  runs now share one serialising concurrency group (`publish-queue`), so a slower build
  of an older commit can no longer overwrite `latest`.
- WP-M1-10g (superseded by WP-M1-10h): attempted to version the run names by letting
  `check.yml` rename its own run through `gh api --method PATCH
actions/runs/<run_id>`. It never took effect: the run stayed `check · main · push` and
  the publish run inherited that plain title as `publish check · main · push · main`
  (runs 41034256724 and 41034380131). Two wrong assumptions — see WP-M1-10h.
- WP-M1-10h: the quality gates hang on the version tag. **A workflow run cannot be renamed
  at all**: the REST reference of the workflow-runs API lists rerun, cancel, delete, logs,
  approvals and timing only, and the PATCH call of WP-M1-10g answers `404` (hidden by
  `continue-on-error: true` since WP-M1-10f). A label therefore has to be right when the run
  starts, and the only payload carrying the version is a tag push — which `git push
--follow-tags` produces for every commit. `check.yml` triggers on
  `push: tags: ['v[0-9]*']` (plus `pull_request` and `workflow_dispatch`) instead of
  `push: branches: [main]`, its `run-name` is `github.ref_name` so the run is titled
  `v0.0.NN`, and the dead `Resolve version tag` rename job plus `actions: write` are gone.
  `build.yml` drops the `branches: [main]` filter of its `workflow_run` trigger, gates the
  version job on `workflow_run.event == 'push'` so pull request runs never publish, and its
  `run-name` is `publish <title of the calling check run>` → `publish v0.0.NN`. Consequence:
  a commit pushed without its tag gets no quality-gate run, so the one-tag-per-commit rule
  is now a build precondition in `AGENTS.md`.
- WP-M1-10i: the publish run label says what is new. A `workflow_run` payload only carries
  the title of the calling run, so `publish v0.0.NN` was the ceiling, and no Actions
  expression can turn `head_commit.message` of a tag push into one line (that field is the
  whole multiline commit message — verified through the Actions API: the runs of `v0.0.49`
  and `v0.0.50` carry the commit SHAs `b13e9d4`/`ca4c948` as `head_sha`, while the annotated
  tag objects are different SHAs). The green `check` run of a tag now ends with the job
  `Dispatch publish run`, which posts a `workflow_dispatch` event for `build.yml` with the
  inputs `version`, `notes` (the commit subject), `source_run` and `mode=check` — the only
  payload that carries usable free text. `build.yml` triggers on `workflow_dispatch` alone,
  titles itself `publish <version> · <notes>` (manual runs:
  `publish <version> · manual · <ref>`), checks that the tag at HEAD equals the requested
  `version`, and moves `latest` only for `mode=check`. Side effect: the empty `publish
images` runs of finished pull request runs are gone, and the check↔publish link now lives
  in the `source_run` input and both job summaries. Lesson from the first push: a job
  without `runs-on` fails the Actions schema and with it the whole file — the run then has
  zero jobs, is titled with the workflow path and ignores its trigger filters, so one
  `git push --follow-tags` produced two failed `check` runs. `js-yaml` only validates YAML
  syntax, so the fix push was preceded by a `js-yaml` pass over both workflows that asserts
  `runs-on`, a non-empty `steps` list and resolvable `needs` for every job.
- WP-M1-11: `docs/REPO-MAP.md` is English and current through phase 1, which closes the
  deviation note that WP-M1-10, WP-M1-10c and WP-M1-10d carried. The tree now shows the
  folders phase 1 actually created (`apps/web/src/{admin,auth,lib,routes}`,
  `apps/api/src/{admin,auth,config,notifications}`) and marks the folders that are still
  empty on purpose (`components/`, `features/*`, `tickets|objects|oncall|stats|jobs`). The
  module table gained the rows that were missing: `apps/api/src/index.ts` (`buildServer` with
  the `{ code, params }` error envelope and `/api/v1/health`),
  `packages/shared/src/schemas/user.ts`, `packages/shared/src/i18n/t.ts`,
  `apps/web/src/routes/index.tsx`, `apps/web/src/App.tsx` and `main.tsx`,
  `apps/api/drizzle.config.ts`, `apps/api/scripts/copy-migrations.mjs`, the Husky hooks with
  the one-tag-per-commit rule, the three Compose overrides, the ADR files and the governance
  documents. The map is 168 lines (limit 200) and the legacy WP document
  `work-packages/m1/11-repo-map.md` was rewritten into the small-model format.
- WP-M1-10d: `docs/DECISIONS.md` and the ADRs are English, as the language rule of
  `AGENTS.md` requires. The index titles the records "Monorepo with npm workspaces" and
  "UUID v7 as the database primary key", the template block asks for `Status`, `Date` and
  `Stakeholders` above `Context`, `Decision`, `Alternatives` and `Consequences`, and
  ADR-0002 keeps every technical statement: Postgres 16 has no `uuidv7()` (that arrives
  with Postgres 18), migration `0000_base_tables` provides `gen_uuid_v7()` (48-bit
  millisecond timestamp, version 7, RFC 9562 variant bits, random remainder) written as
  `CREATE OR REPLACE` and declared `VOLATILE`, the four rejected alternatives, and the
  caveat that the ticket timeline follows event timestamps and event sequences rather than
  IDs. The English slugs and the ADR-0001 translation had already landed in the
  work-in-progress commit `b573fb5`, so the German remainder was the index, the template
  and ADR-0002. `docs/REPO-MAP.md` shrinks its deviation note to the map itself, which
  WP-M1-11 normalizes.
- WP-M1-10c: the four `docs/` placeholders `ARCHITECTURE.md`, `COMPLIANCE.md`,
  `GLOSSARY.md` and `I18N.md` are English now, as the language rule of `AGENTS.md`
  requires. `ARCHITECTURE.md` separates what is live (`/api/v1/health`, the auth
  routes, the admin users routes) from what is still planned (public report route,
  ticket state machine, notification outbox, pg-boss jobs, Dexie working copy), the
  permission source of truth is corrected to `packages/shared/src/permissions.ts`,
  and the locale table states `de` as default and reference while `en` must be
  complete.
- WP-M1-10: `CONTRIBUTING.md`, `SECURITY.md` and `CODE_OF_CONDUCT.md` are English
  now, and `CODE_OF_CONDUCT.md` carries the full Contributor Covenant 2.1 text
  instead of a paraphrase; the last German step name in
  `.github/workflows/check.yml` is English too. `SECURITY.md` no longer points at a
  `SECURITY_CONTACT` variable that `.env.example` does not define — the reporting
  channel is the operator of the instance or a private GitHub report.
- WP-M1-08: `POST /api/v1/auth/login` answers the same user object as
  `GET /api/v1/me` — the shared `meResponseSchema` now requires `permissions`, so
  the UI needs no second round trip to know what to show.
- Language rule tightened: code, comments, test names, commit messages and
  developer documentation are English; the app stays multilingual (`de` default,
  `en` complete) and UI text uses i18n keys only.
- README and `AGENTS.md` switched to English.
- Default image build context is now the local checkout (`.`). Deployment panels
  that clone the repository themselves set `IMAGE_BUILD_CONTEXT` to the Git URL.
- The web container no longer waits for a healthy API, so the UI is reachable
  even while the API is starting or failing.
- The emergency notice uses 112 only; no other emergency number is part of the
  product text.
- The production stack publishes only the web port (`WEB_PORT`): `api` and `db`
  stay on the internal `backend` network, so they cannot collide with ports of
  other projects on the same Docker host. `API_PUBLISHED_PORT` and
  `API_BIND_ADDRESS` apply to the debug override only.

### Fixed

- WP-M1-14: the base seed broke the contract of `work-packages/m1/06-seeds-base.md` §4 in
  commit 82a9fc7 — a re-run overwrote the `password_hash` of an existing administrator,
  although the seed must never reset a changed password, and the status was derived from
  `inserted.length === 1`, which PostgreSQL `RETURNING` also reports for an upsert, so the
  second run claimed `created` instead of `existing`. The failing assertion in
  `seed-base.integration.spec.ts` encoded the specified behaviour. This fixes the red
  `check` runs v0.0.58 … v0.0.61.
- WP-M0-05: the Docker smoke test no longer treats the internal `expose: 3000`
  of the API as a published host port; `docker compose port` reports it as
  `:0`, so only a real non-zero public port fails the guard.
- WP-M0-05: version tags are now annotated, so `git push --follow-tags`
  actually publishes them and the `build and push` workflow can resolve the
  version of the pushed commit.
- WP-M1-10b: the three GitHub issue forms in `.github/ISSUE_TEMPLATE/` render as
  forms again — they had no closing front-matter delimiter and no nested
  indentation for `attributes` and `validations`, so GitHub showed them as plain
  text. The emergency notice in `bug.md` and `feature.md` names 112 only (no 110),
  and `.prettierignore` keeps Prettier from rewriting the form YAML.

### Deviations

- WP-M1-01: `npm run check` uses per-workspace typechecks instead of a single
  `tsc --noEmit` across all packages (see `AGENTS.md`); ESLint uses a flat config
  (`eslint.config.js`) instead of `.eslintrc.cjs`.
- WP-M1-03: the first migration uses drizzle-kit's number `0000` instead of
  `0001`; exactly one migration exists.
- WP-M0-04: the acceptance command `sh scripts/docker-smoke.sh` was not executed
  locally because the development container has no Docker; verified with `sh -n`
  and `npm run check`, the CI job `docker-smoke` runs the real smoke test.
- WP-M1-10b: while adding the `.github/ISSUE_TEMPLATE/` entry, the German
  drizzle-kit comment in `.prettierignore` was translated — `AGENTS.md` requires
  English everywhere.
- WP-M1-10c: the glossary names each term in English and keeps the German UI label in
  parentheses (`Objekt`, `Anlage`, `Rolle`), so the vocabulary of the German product
  text stays findable from English developer documentation.
- WP-M1-12: the bundled Playwright Chromium is a glibc build and cannot start in this
  Alpine (musl) development container, so the two tests ran locally against the
  distribution browser — `E2E_CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`
  printed `2 passed` after `prepared throwaway database …` and `dropped throwaway
database …`. Without that variable the runner prints its skip notice and `npm run check`
  stays green, which is why the CI job installs the browser and reports the real run.
- WP-M1-12: the legacy WP document `work-packages/m1/12-smoke-e2e.md` was rewritten into
  the small-model format, and its four-line task list gained the ten-line stored-language
  read in `apps/web/src/i18n/index.ts`: the acceptance demands an EN test, and the app had
  no path to the `en` bundle.

### Fixed

- The ticket detail dropdown of WP-M4-07 now performs body-less workflow actions
  (review, assign, accept, close) on confirmation and navigates back to the ticket
  list via "`Zurück zur Liste`": the redesign left them without any working target,
  so the phase-4 and phase-5 E2E exit criteria (WP-M4-01, WP-M5-08) were red in CI
  for runs v1.0.25 … v1.0.29 against a real database and Chromium. The E2E specs
  now drive the dropdown menu instead of the removed buttons
  (`select[name="ticketAction"]`, payload inputs addressable via their `name`
  attributes). `npm run check` is green end to end.

### Not implemented (by design)

- All domain logic (tickets, objects, on-call, notifications, UI).
  Implementation happens only as a work package from `work-packages/` — so far
  WP-M1-01 to WP-M1-12 (foundation, base data model, RBAC, seeds, session core,
  the auth HTTP layer, the permission guard, the admin users and roles APIs with their
  UI, the CI chain and the Playwright smoke test) are
  implemented.

### Fixed

- The click on a pushed alarm opens the ticket in the app that is already
  running (**WP-M14-179**, phase 14): the service worker compared the whole
  url of an open window with the target of the click. The app is a
  **single-page application**, so the url of an open window is the url of the
  document that was loaded and never changes while the user navigates inside
  the app — and the target of a payload without a deep link is the **relative**
  path `/` while the url of a window is always absolute. The comparison could
  therefore never match, and every click opened **another** window: on Windows a
  new top-level window of the installed app with a process of its own, while the
  running app stayed on the old page. The window of the app is now found by its
  **origin** and navigated to the deep link (`client.navigate`), so the ticket
  opens in the running app and the browser keeps one window.

### Fixed

- The band of the alarm asks the API without a second prefix (**WP-M25-10**,
  phase 25, ADR-0048): the three queries of the band wrote their path with the
  prefix of the base already — `/api/v1/notifications/…` — while `apiFetch`
  puts the base in front of the path. The request went to
  `/api/api/v1/notifications/…` and the API answered `404`: the band never
  stood, the tone of the browser never played and the silence of the user was
  never read. The paths of the band carry no prefix any more — the bell of the
  shell asked the same number without one and worked.
