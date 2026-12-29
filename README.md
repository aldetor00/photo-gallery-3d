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
2. **Cartella `public/foto`**. Queste foto fanno parte del sito e le vede chiunque lo apra, da ogni dispositivo.
   Il nome del file diventa il titolo; un numero davanti decide l'ordine (`01 - Tramonto.jpg`). Formati: JPG,
   PNG, WebP, AVIF, GIF. Meglio foto da non più di 2000 pixel di lato, così si caricano in fretta.

## Personalizzare

In `src/config.js` ci sono il nome della galleria, i colori dell'avatar e `permettiModifiche`: mettilo a `false`
quando pubblichi, così chi visita può solo guardare. Sale, porte e arredi sono in `src/layout.js`.

## Pubblicarla

```bash
npm run build
```

crea la cartella `dist`: basta caricarla su un qualsiasi hosting per siti statici.
