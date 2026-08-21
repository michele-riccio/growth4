# Domande per la revisione clinica

Elenco delle scelte che ho dovuto fare senza una fonte clinica certa. Sono
tutte già implementate con un'opzione ragionevole: servono a **confermare o
correggere**, non a sbloccare il lavoro.

Ogni domanda indica cosa fa oggi l'applicazione, così la risposta può anche
essere semplicemente «va bene così».

---

## 1. Tabelle di riferimento

**Oggi:** l'applicazione usa curve ricostruite, non le tabelle ufficiali. Sono
plausibili nella forma ma i valori non sono validati.

- Quali standard usi nella pratica quotidiana? SIEDP/Cacciari 2006, oppure
  l'aggiornamento 2014?
- Per quali fasce d'età usi il WHO al posto dell'italiano?
- Hai accesso alle tabelle LMS ufficiali (i tre parametri L, M, S per età e
  sesso)? In che formato le hai — file, allegato di un articolo, software?

Questa è la domanda che conta più di tutte: con le tabelle vere l'applicazione
diventa utilizzabile, senza resta una dimostrazione.

## 2. Età corretta per i nati pretermine

**Oggi:** correzione applicata fino a 24 mesi per tutti i parametri.

- È la prassi che segui? Alcuni centri differenziano — per esempio
  circonferenza cranica fino a 18 mesi, peso fino a 24, statura fino a 40.
- Sotto quale settimana di gestazione applichi la correzione? Ho usato la 37ª.

## 3. Target parentale

**Oggi:** formula di Tanner con intervallo ±8.5 cm.

- Usi questa convenzione o un intervallo diverso (±10 cm è comune)?
- Il target lo confronti con la statura attuale del bambino espressa in SD,
  come fa l'applicazione, o in un altro modo?

## 4. Velocità di crescita

**Oggi:** calcolata fra due visite consecutive e confrontata con un valore
atteso derivato dalla curva di riferimento. Segnalo come poco affidabili gli
intervalli sotto i 6 mesi.

- Su quale intervallo minimo la consideri attendibile?
- Usi tabelle di velocità pubblicate (Tanner)? Se sì, quali?
- Ti serve espressa in SD, in centili, o basta in cm/anno?

## 5. Criteri per sovrappeso e obesità

**Oggi:** criteri WHO — sotto i 5 anni sovrappeso oltre +2 SD e obesità oltre
+3 SD; da 5 a 19 anni sovrappeso oltre +1 SD, obesità oltre +2 SD, obesità
severa oltre +3 SD.

- In Italia si usano spesso anche i cut-off IOTF (Cole). Ti servono entrambi, o
  uno solo? Quale come predefinito?

## 6. Previsione della statura adulta

**Oggi:** due metodi, Khamis-Roche (senza radiografia) e Bayley-Pinneau (con
età ossea secondo Greulich & Pyle).

- Quale usi abitualmente?
- Serve anche Tanner-Whitehouse (TW2/TW3) per l'età ossea?
- I coefficienti che uso sono ricostruiti: hai le tabelle originali?

## 7. Nota 39 AIFA

**Oggi:** implementati i criteri per GHD, sindrome di Turner, SGA e
sindrome di Prader-Willi, secondo il testo della determina.

- La versione implementata è quella aggiornata che usate?
- Il vostro centro applica criteri aggiuntivi rispetto alla Nota?
- Mancano indicazioni che vi servono (per esempio insufficienza renale cronica,
  deficit del gene SHOX)?

## 8. Cosa serve davvero nella scheda

**Oggi:** statura, peso, BMI, circonferenza cranica, circonferenza vita, età
ossea.

- Quali di questi usi effettivamente e quali no?
- Cosa manca? Le più probabili: stadiazione puberale di Tanner, rapporto
  vita/statura, pressione arteriosa, dati di laboratorio.
- Serve tracciare la terapia in corso (dosaggio GH, date di inizio e modifica)?

## 9. Come lavori con lo strumento

- Aprendo la scheda di un paziente, qual è la prima cosa che guardi?
- Il referto stampato a chi va — famiglia, cartella clinica, altro specialista?
  Cosa deve contenere obbligatoriamente?
- Quante visite storiche tieni tipicamente per paziente?
- Ti serve confrontare più pazienti, o si lavora sempre su uno alla volta?

## 10. Fedeltà all'originale

- Se hai Growth 4 SIEDP installato, mi bastano due o tre schermate per
  allineare il layout. Al momento ho seguito solo la descrizione scritta.
- Ci sono cose dell'originale che trovi scomode e che vale la pena cambiare
  invece di replicare?
