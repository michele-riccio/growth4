# Growth 4 SIEDP

Replica full-stack dell'applicazione clinica di auxologia pediatrica **Growth 4
SIEDP**: motore LMS di Cole & Green, carte auxologiche vettoriali interattive,
verifica dei criteri della Nota 39 AIFA e refertazione PDF.

> **Prototipo dimostrativo.** I vettori LMS di questa installazione sono
> ricostruiti per interpolazione e non sono le tabelle ufficiali validate. Gli
> Z-Score prodotti non sono utilizzabili per decisioni cliniche. Vedi
> [`src/data/README.md`](src/data/README.md) per la sostituzione con i dataset
> ufficiali.

## Avvio

```bash
npm install
npm run dev        # server di sviluppo
npm test           # suite di test (92 test)
npm run build      # build di produzione
```

Il pulsante **Caso dimostrativo** in testata popola l'applicazione con una serie
di sette visite che attiva i percorsi clinici principali (bassa statura,
discordanza dal target parentale, velocità di crescita ridotta).

## Architettura

```
src/
├── utils/                        Logica di calcolo pura, priva di stato
│   ├── auxologyEngine.ts         Motore LMS, età decimale/corretta, target,
│   │                             Khamis-Roche, Bayley-Pinneau, CDF normale
│   ├── growthVelocity.ts         Riferimento e valutazione della VC staturale
│   └── clinicalCriteria.ts       Adiposità WHO e criteri Nota 39 AIFA
├── data/                         Layer dei dataset di riferimento
│   ├── types.ts                  Tipi condivisi (metriche, standard, curve)
│   ├── curveBuilder.ts           Interpolazione cubica monotona → tabelle dense
│   ├── referenceData.ts          Registry, memoizzazione, lookup LMS per età
│   ├── standards/                SIEDP, WHO, carte sindrome-specifiche
│   ├── khamisRoche.ts            Coefficienti β calibrati
│   └── bayleyPinneau.ts          Percentuali di statura adulta per età ossea
├── store/useAuxologyStore.ts     Stato globale Zustand e serie derivata
└── components/                   Livello di presentazione
```

La separazione è netta e a senso unico: `components` → `store` → `data` →
`utils`. Il motore matematico non conosce React, lo stato non conosce il DOM.

### Schema dello stato

Lo store distingue il **dato grezzo** dal **dato derivato**:

| Campo | Natura | Contenuto |
|---|---|---|
| `patient` | grezzo | anagrafica, età gestazionale, stature parentali |
| `visits` | grezzo | misurazioni inserite dall'operatore |
| `records` | derivato | età decimale e corretta, BMI, Z-Score, centili, VC, adiposità |
| `selectedStandard` | selezione | standard di riferimento attivo |
| `selectedMetric` | selezione | metrica tracciata dal grafico |
| `aifaInput` | grezzo | dati clinici e di laboratorio della scheda Nota 39 |

Ogni mutazione che invalida i valori derivati — inserimento, modifica o
rimozione di una visita, variazione dell'anagrafica, cambio di standard —
innesca il ricalcolo integrale della serie tramite `computeRecords`. La scelta
elimina per costruzione gli stati misti fra standard diversi: commutando da
SIEDP a WHO **tutti** gli Z-Score già in tabella si riallineano nella stessa
transizione.

`computeRecords` è esportata come funzione pura e testata indipendentemente
dallo store.

## Modello di calcolo

### Trasformazione LMS (Cole & Green)

```
Z = ((X/M)^L − 1) / (L·S)     se L ≠ 0
Z = ln(X/M) / S               se L = 0
X(Z) = M·(1 + L·S·Z)^(1/L)    trasformazione inversa
P = Φ(Z)·100                  percentile, via erfc
```

La CDF normale usa l'approssimazione di Abramowitz & Stegun 7.1.26
(|err| < 1.5·10⁻⁷); l'inversione percentile → Z usa l'algoritmo di Acklam
(|err| < 1.15·10⁻⁹), necessaria per i criteri normativi espressi in centili.

### Gestione temporale

L'età decimale adotta l'anno gregoriano medio (365.2425 giorni), immune alle
distorsioni da anni bisestili. Per i nati prima della 37ª settimana l'età è
corretta sottraendo le settimane mancanti alle 40 teoriche (52.1775 settimane
per anno), fino al compimento del 24° mese. Il campo `evaluationAge` di ogni
record espone l'età effettivamente usata per la lettura delle tabelle.

### Target parentale

Formula di Tanner con dimorfismo sessuale e intervallo di confidenza ±2 SD
(±8.5 cm). Lo scarto della statura attuale dal target è espresso in SD usando la
SD staturale adulta dello standard selezionato: è la grandezza richiesta dal
terzo criterio auxologico della Nota 39.

### Criteri diagnostici

**Adiposità WHO** — le due fasce hanno soglie diverse, ed è una differenza
sostanziale: sotto i 5 anni sovrappeso oltre +2 SD e obesità oltre +3 SD; da 5 a
19 anni sovrappeso oltre +1 SD, obesità oltre +2 SD, obesità severa oltre +3 SD.

**Nota 39 AIFA** — quattro indicazioni (GHD, Turner, SGA, Prader-Willi). Per
ciascuna i criteri auxologici e i requisiti diagnostici sono valutati
separatamente; l'esito distingue *compatibile*, *non compatibile* e *dati
incompleti*, così che un requisito non ancora documentato non venga confuso con
un requisito non soddisfatto. Per il GHD i tre criteri auxologici sono
alternativi, per l'SGA sono cumulativi.

## Modulo grafico

`AuxologyChart` è SVG puro, senza librerie di charting: definito da un `viewBox`,
scala senza perdita di qualità ed è direttamente stampabile. Traccia curve dei
centili canonici o linee di deviazione standard (commutabili), banda di
normalità ±2 SD, fascia del target parentale in trasparenza, punti misurati e
spezzata di crescita, con tooltip per rilevazione.

Due accorgimenti di leggibilità: le etichette di curva sul margine destro sono
de-collise mantenendo l'ordine (dove le curve convergono si sovrapporrebbero), e
lo zoom sul paziente restringe l'asse delle età all'intervallo delle rilevazioni
— su una carta 0-20 anni una serie concentrata in poche annate risulta
altrimenti illeggibile. Il target parentale, essendo una statura adulta, viene
mostrato solo quando l'asse arriva in prossimità della statura definitiva.

Il grafico non estrapola mai: fuori dal dominio dello standard l'età viene
troncata all'estremo e il record marcato `outOfRange`, con avviso in interfaccia.

## Referto PDF

`ClinicalReportPDF` produce un A4 impaginato con `@react-pdf/renderer`:
intestazione formale, anagrafica, target parentale con range ±2 SD, griglia
completa dello storico antropometrico, valutazione corrente con previsioni di
statura adulta, esito dei criteri Nota 39 e nota metodologica sulla provenienza
dei dati. Il renderer è importato dinamicamente: pesa più del resto
dell'applicazione e non serve al caricamento iniziale.

I font standard PDF usano la codifica WinAnsi, priva dei simboli di
disuguaglianza debole: `toPdfSafeText` li sostituisce prima del rendering,
altrimenti `≤` verrebbe reso come `d`.

## Test

92 test su sei file:

| File | Copertura |
|---|---|
| `auxologyEngine.test.ts` | LMS e reciprocità Z↔valore, CDF e sua inversa, età decimale e corretta, target parentale, BMI, VC, modelli predittivi |
| `referenceData.test.ts` | interpolazione monotona, validità e ordinamento delle tabelle, troncamento al dominio, stature mediane alle età sentinella |
| `whoBmiCutoffs.test.ts` | invariante normativo BMI 25/30 a 19 anni |
| `clinicalCriteria.test.ts` | soglie WHO nelle due fasce, quattro indicazioni Nota 39 |
| `useAuxologyStore.test.ts` | calcolo reattivo, età corretta, commutazione di standard, previsioni, purezza |
| `ClinicalReportPDF.test.ts` | rappresentabilità WinAnsi del testo del referto |

## Limiti

- I dataset sono ricostruiti, non ufficiali (vedi `src/data/README.md`).
- Il riferimento per la velocità di crescita è derivato dalla mediana staturale,
  non da tabelle VC pubblicate.
- I coefficienti di Khamis-Roche sono calibrati, non trascritti.
- Nessuna persistenza: lo stato vive nella sessione del browser.

## Avvertenza

Strumento di supporto alla decisione clinica. Non sostituisce la valutazione
dello specialista. La verifica dei criteri di rimborsabilità e la prescrizione
dell'ormone della crescita restano di competenza del centro prescrittore
autorizzato.
