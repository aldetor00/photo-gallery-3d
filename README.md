# Galleria

Una galleria d'arte in 3D da visitare con un avatar: un atrio e tre sale, 46 cornici, le tue foto alle pareti.
Funziona nel browser su Mac, iPhone, iPad, Android, Windows e Linux.

## Aprirla

```bash
./avvia.sh
```

Per vederla da un telefono o un altro computer sulla stessa rete Wi-Fi:

```bash
./avvia.sh telefono
```

e apri sul telefono l'indirizzo `Network` che compare. Usalo solo su reti di cui ti fidi.

## Comandi

| | Computer | Telefono e tablet |
|---|---|---|
| Camminare | WASD o frecce (Maiusc per correre) | Leva in basso a sinistra |
| Guardarsi intorno | Trascina col mouse | Trascina col dito |
| Avvicinare la visuale | Rotella | Due dita |
| Vedere un quadro | Clic sul quadro, oppure E o Invio da vicino | Tocca il quadro |

## Due modi per mettere le foto

1. **Pulsante "Aggiungi foto"** (o trascinando i file nella pagina). Restano solo nel browser di quel
   dispositivo: non vengono inviate a nessuno, ma non compaiono sugli altri dispositivi. Conserva gli originali:
   se cancelli i dati del browser si perdono.
2. **Cartella `foto`**. Queste foto entrano nel sito e le vede chiunque lo apra, da ogni dispositivo. Il nome
   del file diventa il titolo; un numero davanti decide l'ordine (`01 - Tramonto.jpg`). Formati: JPG, PNG, WebP,
   AVIF, GIF, TIFF. Le foto HEIC dell'iPhone vanno prima convertite in JPG.

Durante la build le foto della cartella vengono ridotte a 2048 pixel e perdono i metadati, posizione GPS compresa.

## Creare una versione personale, per esempio da regalare

```bash
cp personale.esempio.js personale.js
```

Scrivi in `personale.js` il nome della galleria, metti le immagini in `foto` e poi:

```bash
npm run build
```

La cartella `dist` è il sito pronto da caricare su un hosting per siti statici. `personale.js`, `foto` e `dist`
sono esclusi da Git, quindi non finiscono nella repo. Attenzione: chiunque abbia l'indirizzo del sito pubblicato
può vedere le foto; il sito chiede solo ai motori di ricerca di non indicizzarlo.

Le impostazioni di partenza sono in `src/config.base.js`; sale, porte e arredi in `src/layout.js`.

## Licenza

MIT: vedi [LICENSE](LICENSE).
