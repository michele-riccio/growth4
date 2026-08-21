# Requisiti per l'ambulatorio di obesità infantile

> Versione condivisibile con impaginazione:
> https://claude.ai/code/artifact/d60c6502-d804-43d9-9fd3-ae70b451b39a
>
> Prototipo online: https://growth4-siedp.vercel.app

Il prototipo attuale è tarato sulla **bassa statura** e sulla prescrizione dell'ormone
della crescita, non sull'obesità: il pannello clinicamente più elaborato è la verifica
dei criteri della Nota 39 AIFA, che in un ambulatorio di obesità non si apre mai.

Le domande che seguono servono a riorientarlo. Ogni domanda ha un codice, così si può
rispondere a voce citandolo.

**Nota preliminare da comunicare a chi apre il prototipo:** i valori mostrati non sono
attendibili, perché le curve sono ricostruite e non ufficiali. Va guardata la struttura,
non i numeri. L'unico dato esatto per costruzione sono i cut-off OMS del BMI a 19 anni.

---

## Blocco A — Le fondamenta (bloccanti)

**A1 — Quali riferimenti si usano per definire sovrappeso e obesità?**
OMS, IOTF (Cole), CDC, o le curve italiane di Cacciari? Se più di uno, quale è il
primario e quali vanno affiancati nella stessa schermata.
*Oggi:* solo criteri OMS, con la distinzione fra le due fasce (sotto i 5 anni
sovrappeso oltre +2 SD e obesità oltre +3; dai 5 in su sovrappeso oltre +1, obesità
oltre +2, obesità severa oltre +3).

**A2 — Sono disponibili le tabelle di riferimento come file?**
Servono i parametri L, M, S per età e sesso. Qualsiasi formato: Excel, CSV, allegato di
un articolo, PDF della pubblicazione. È l'elemento che cambia di più: con le tabelle
vere lo strumento diventa utilizzabile, senza resta una dimostrazione.

**A3 — Come si classifica la gravità dell'obesità?**
Deviazioni standard, classi, percentuale rispetto al 95° percentile, altro?

Va segnalato un limite noto del metodo implementato: **le deviazioni standard del BMI
perdono risoluzione agli estremi superiori.** Sopra circa il 97° percentile la scala si
comprime e due soggetti con adiposità molto diversa possono avere SD quasi identiche. È
una proprietà della trasformazione LMS, non un difetto dell'implementazione, ma diventa
rilevante quando l'obesità grave è la casistica ordinaria. L'OMS stessa gestisce le code
oltre ±3 SD con una regola diversa dalla formula ordinaria, che **non è implementata**.

---

## Blocco B — Cosa si raccoglie, visita per visita

**B1 — Prima visita: l'elenco esatto dei dati registrati.** Misure, anamnesi familiare,
peso alla nascita, abitudini. Una foto della scheda cartacea o del foglio Excel vale più
di qualsiasi descrizione.

**B2 — Controlli successivi: cosa si rimisura, e ogni quanto.** Il follow-up ha una lista
più corta: sapere quale permette una schermata veloce invece di un modulo lungo.

**B3 — Come si stabilisce che un paziente sta migliorando?** Qual è il numero di
riferimento e se esiste una soglia. È la domanda più importante del blocco: quel numero
dovrebbe essere l'elemento più evidente della schermata, e oggi non lo è.

**B4 — Si registra lo stadio puberale?** Con quale scala e come vederlo sul grafico.
Oggi assente.

---

## Blocco C — Rischio e comorbidità

Di questo blocco nel prototipo non esiste nulla.

**C1 — Quali esami di routine, a chi, con quali soglie.** Interessano sia l'elenco sia i
criteri di richiesta (per età, gravità, familiarità).

**C2 — Pressione arteriosa:** si misura? Interpretata in percentili per età, sesso e
statura, o su valori assoluti? I percentili vanno implementati apposta.

**C3 — Quali indici calcolati servono già pronti.** Rapporto vita/statura, indici di
insulino-resistenza, altro, con le rispettive soglie.
*Nota:* il rapporto vita/statura va aggiunto comunque — vengono già raccolte entrambe le
misure e non viene calcolato.

**C4 — Cosa deve essere segnalato automaticamente.** Oggi vengono segnalate obesità
secondo OMS e velocità di crescita ridotta, avvisi pensati per un altro ambulatorio.

---

## Blocco D — Cosa esce dall'ambulatorio

**D1 — Il referto: destinatario e contenuto obbligatorio.** Famiglia, cartella clinica,
pediatra di libera scelta, altro specialista? Oggi è impaginato per la cartella clinica.

**D2 — Serve un materiale per la famiglia?** Un grafico semplificato da portare a casa.
In un percorso di modifica dello stile di vita conta spesso più del referto clinico, ma
è un oggetto diverso e va disegnato apposta.

**D3 — I dati devono confluire in una cartella clinica esistente?** Se sì, quale sistema:
determina se lo strumento può essere autonomo o deve esportare in un formato preciso.

---

## Blocco E — Contesto

**E1 — Dove nasce l'ambulatorio** (ospedale, ASL, privato) e quali vincoli esistono sugli
strumenti utilizzabili. Determina anche dove possono essere conservati i dati dei
pazienti: decisione da prendere prima di scrivere il codice.

**E2 — Chi inserisce materialmente i dati.** Medico durante la visita, infermiere prima,
famiglia da casa? Cambia il disegno della schermata di inserimento.

**E3 — Lavoro singolo o in equipe.** Se dietista, psicologo o altri devono accedere, e
con quale visibilità.

---

## Blocco F — Materiali richiesti

In ordine di utilità. I primi due valgono più di tutte le risposte scritte.

1. **Tabelle di riferimento (L, M, S)** — anche solo per il BMI, anche solo per una
   fascia d'età.
2. **Le linee guida seguite per l'obesità pediatrica** — il documento di consenso o il
   percorso diagnostico di riferimento. Permette di allineare lo strumento a quello
   invece che a una ricostruzione.
3. **La scheda in uso o prevista** — cartacea, Excel, appunti. Mostra l'ordine reale di
   raccolta.
4. **Un modello di referto gradito** — anche di un altro ambulatorio.
5. **Elenco esami con i range del laboratorio di riferimento** — solo se il blocco C è
   rilevante.

---

## Blocco G — Schermate utili

1. **Growth 4 SIEDP**, se installato: schermata principale, grafici, referto stampato.
   L'implementazione si basa solo sulla descrizione scritta.
2. **Altri software di crescita già usati**, soprattutto quelli insoddisfacenti: cosa
   funzionava e cosa no è informazione di progettazione.
3. **La cartella clinica ospedaliera**, solo se il dato deve confluire lì.

> **Nessun dato di pazienti reali nelle schermate.** Niente nomi, date di nascita o altri
> dati identificativi. Coprirli prima di fotografare, o meglio inserire un paziente di
> prova inventato.

---

## Come rispondere

Non serve un documento scritto: un vocale va benissimo, anche disordinato e in più
riprese, citando i codici delle domande.

Con poco tempo: **rispondere al solo blocco A e mandare i primi due materiali del blocco
F.** Con quelli si può iniziare a lavorare sul serio.

Se la conclusione è che uno strumento del genere non serve, o che ne esiste già uno
migliore, è un'informazione utile quanto le altre — e arriva molto meglio adesso.
