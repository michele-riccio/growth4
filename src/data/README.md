# Dataset auxologici — provenienza e sostituzione

## Stato attuale dei dati

Tutti gli standard erogati da questa installazione sono marcati
`provenance: 'MODELLED'`. Significa che i vettori LMS **non sono le tabelle
ufficiali pubblicate**: sono ricostruiti per interpolazione cubica monotona a
partire da nodi di ancoraggio che riproducono i valori mediani e la dispersione
di riferimento di ciascuna popolazione.

Le curve così ottenute sono internamente coerenti e verificate dalla suite di
test (monotonia della mediana, ordinamento stretto dei centili, validità della
trasformazione inversa a ±3 SD, plausibilità della dispersione). Riproducono
fedelmente la *forma* delle carte e le stature adulte attese, ma gli Z-Score che
ne derivano **non sono utilizzabili per decisioni cliniche**.

Un solo vincolo normativo è esatto per costruzione: i nodi LMS del BMI WHO a 19
anni sono risolti numericamente perché `Z = +1 → BMI 25` e `Z = +2 → BMI 30`,
come previsto dalla Growth Reference 5-19. L'invariante è protetto da
`whoBmiCutoffs.test.ts`.

## Sostituzione con le tabelle ufficiali

Il layer dati è progettato perché la sostituzione non tocchi né il motore
matematico né i componenti. Una tabella LMS ufficiale è tipicamente distribuita
come CSV con una riga per età e le colonne `L`, `M`, `S`.

### Opzione A — sostituire i nodi di ancoraggio

Adatta quando si dispone dei valori a intervalli radi (annuali o semestrali).
In `src/data/standards/<standard>.ts` si sostituiscono le triplette
`[età, valore]` dei campi `m`, `l`, `s` della `CurveSpec`. Il curve builder
provvede all'infittimento.

### Opzione B — iniettare la tabella densa (consigliata)

Adatta quando si dispone della tabella LMS completa, che va usata **verbatim**
senza reinterpolazione dei nodi. Il registry
(`src/data/referenceData.ts`) costruisce le tabelle in `getLMSTable` e le
memoizza in `tableCache`: è sufficiente popolare la cache con la tabella
importata prima del primo accesso, oppure sostituire il ramo di costruzione.

```ts
// La tabella ufficiale sostituisce quella generata dai nodi.
const table: LMSTable = {
  minAge: 0,
  maxAge: 20,
  step: 1 / 12,
  rows: rowsFromOfficialCsv, // [{ age, L, M, S }, ...] ordinate per età
};
```

Requisiti che la tabella deve soddisfare — sono gli stessi verificati dai test:

- `rows` ordinate per età **strettamente** crescente;
- `M > 0` e `S > 0` su ogni riga;
- per `L ≠ 0`, `|L · S| < 1/3.5`, così che `(1 + L·S·Z)` resti positivo su tutto
  l'intervallo tracciato (±3 SD) con un margine di sicurezza.

Aggiornare infine `provenance` a `'OFFICIAL_LMS'` e il campo `source` con la
citazione bibliografica esatta: l'avviso di prototipo mostrato in testata e la
nota metodologica del referto PDF sono condizionati a quel flag e spariscono
automaticamente.

## Riferimenti VC (velocità di crescita)

`src/utils/growthVelocity.ts` non usa una tabella dedicata: deriva la VC attesa
differenziando la mediana staturale dello standard selezionato e ne modella la
dispersione come frazione della VC attesa (con un pavimento assoluto). È una
approssimazione dichiarata. Disponendo delle tabelle di velocità pubblicate,
vanno sostituite le funzioni `expectedGrowthVelocity` e `growthVelocitySD`
mantenendone la firma: `assessGrowthVelocity` e tutti i consumatori a valle
(criteri Nota 39 inclusi) restano invariati.

## Coefficienti dei modelli predittivi

- `khamisRoche.ts` — i β sono calibrati numericamente su due vincoli di
  consistenza interna (identità sulla mediana, conservazione dello SDS
  staturale). Sostituire con la tabella semestrale pubblicata.
- `bayleyPinneau.ts` — le percentuali di statura adulta raggiunta sono
  approssimate dalle tabelle pubblicate. Sostituire i nodi delle tre tabelle
  (normale / accelerata / ritardata) con i valori verbatim.
