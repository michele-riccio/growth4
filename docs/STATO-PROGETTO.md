# Stato del progetto

Ultimo aggiornamento: 21 agosto 2026

---

## In sintesi

L'applicazione è **completa e funzionante**: si inseriscono i pazienti e le
visite, calcola tutto in tempo reale, disegna le curve di crescita, verifica i
criteri della Nota 39 e produce il referto PDF.

Il limite non è nel software ma nei **dati di riferimento**: le tabelle su cui
si basano i calcoli sono ricostruite, non ufficiali. Finché non vengono
sostituite lo strumento resta una dimostrazione, non un ausilio clinico.

---

## Cosa è stato fatto

### Calcoli

- Trasformazione LMS di Cole & Green: da una misura si ottengono Z-Score
  (deviazioni standard) e percentile, e viceversa dal percentile si ricava il
  valore corrispondente per disegnare le curve.
- Età decimale calcolata sull'anno gregoriano medio, immune agli errori da
  anni bisestili.
- Età corretta per i nati pretermine, fino ai 2 anni.
- Target parentale con la formula di Tanner e intervallo ±2 SD (±8.5 cm), più
  lo scarto in SD fra statura attuale e target.
- Previsione della statura adulta con Khamis-Roche e Bayley-Pinneau.
- Velocità di crescita fra visite consecutive, in cm/anno, SD e percentile.
- Classificazione WHO di sovrappeso e obesità, con le soglie diverse per le due
  fasce d'età.
- Verifica dei criteri della Nota 39 AIFA per quattro indicazioni.

### Dati

Sei standard di riferimento: SIEDP/Cacciari, WHO 0-19 anni, e le carte
specifiche per acondroplasia, sindrome di Down, sindrome di Turner e sindrome
di Prader-Willi. Si commutano da un pulsante e tutti i valori già in tabella si
riallineano immediatamente.

### Interfaccia

Due colonne: a sinistra l'anagrafica e la tabella delle visite, modificabile
direttamente; a destra la carta auxologica, gli avvisi clinici e la scheda
Nota 39. In alto un riepilogo sempre visibile del paziente.

Il grafico è vettoriale: si può ingrandire quanto si vuole senza sgranare e si
stampa bene. Si passa da centili a deviazioni standard, si cambia metrica, e si
può restringere l'asse delle età alle sole visite registrate.

### Referto

PDF A4 con intestazione, anagrafica, target parentale, tabella completa dello
storico, valutazione dell'ultima visita, previsioni di statura adulta, esito
dei criteri Nota 39 e spazio per timbro e firma.

### Verifiche

92 test automatici coprono i calcoli, i dati, i criteri clinici, lo stato
dell'applicazione e il referto. Girano a ogni modifica e impediscono che una
correzione ne rompa un'altra.

L'applicazione è stata anche avviata davvero in un browser e verificata
schermata per schermata, referto PDF compreso.

---

## Cosa è approssimato, e perché

| Elemento | Stato | Cosa serve |
|---|---|---|
| Tabelle LMS dei sei standard | Ricostruite per interpolazione | Le tabelle ufficiali |
| Riferimento velocità di crescita | Derivato dalla curva staturale | Tabelle di velocità pubblicate |
| Coefficienti Khamis-Roche | Calibrati numericamente | La tabella originale |
| Tabelle Bayley-Pinneau | Approssimate | I valori originali |

Un dato invece è **esatto per costruzione**: i cut-off WHO del BMI a 19 anni.
Ho risolto i parametri della curva perché +1 SD corrisponda esattamente a BMI
25 e +2 SD a BMI 30, come previsto dalla Growth Reference. Un test lo verifica
a ogni modifica.

La provenienza dei dati non è nascosta: è dichiarata nel codice, appare come
banda gialla in cima all'applicazione e come nota nel referto stampato. Quando
i dati verranno sostituiti, gli avvisi spariranno da soli.

---

## Problemi trovati e risolti durante lo sviluppo

- Alcune curve di peso e BMI (Prader-Willi, adolescenza SIEDP) erano troppo
  disperse: la formula diventava matematicamente indefinita già a +3.5 SD. Un
  test l'ha rivelato, i parametri sono stati corretti e il controllo è ora
  permanente.
- Le etichette dei centili si sovrapponevano dove le curve convergono verso la
  statura adulta. Aggiunto un meccanismo che le distanzia mantenendo l'ordine.
- Nel referto PDF il simbolo «≤» veniva stampato come la lettera «d», perché i
  font standard dei PDF non lo contengono. Ora viene convertito in «<=».
- Il colore del WHO era troppo simile al verde della linea del paziente:
  cambiato.

---

## Prossimi passi

**Prioritario** — sostituire le tabelle di riferimento con quelle ufficiali.
La procedura è documentata in `src/data/README.md`. Non richiede di toccare né
i calcoli né l'interfaccia: è un'operazione circoscritta al solo livello dati.

**Da confermare con la revisione clinica** — le scelte elencate in
[`DOMANDE-CLINICHE.md`](DOMANDE-CLINICHE.md).

**Miglioramenti possibili, non ancora fatti:**

- Salvataggio dei pazienti. Oggi i dati vivono solo nella sessione del browser:
  chiudendo la pagina si perdono. Va deciso dove salvarli, e se ci vanno dati
  personali di pazienti reali la scelta ha implicazioni di privacy da valutare
  prima di procedere.
- Esportazione e importazione della cartella di un paziente.
- Inserimento del grafico dentro il referto PDF (ora contiene solo la tabella).
- Pubblicazione online dell'applicazione.
- Stadiazione puberale, se serve.

---

## Come è organizzato il codice

```
src/
├── utils/        i calcoli, senza alcun legame con l'interfaccia
├── data/         le tabelle di riferimento
├── store/        lo stato dell'applicazione
└── components/   l'interfaccia
```

La separazione è netta e a senso unico: l'interfaccia usa lo stato, lo stato
usa i dati, i dati usano i calcoli. Mai il contrario. Questo permette di
sostituire le tabelle senza toccare nient'altro, e di verificare i calcoli in
isolamento.

Il dettaglio tecnico è nel [`README.md`](../README.md) principale.
