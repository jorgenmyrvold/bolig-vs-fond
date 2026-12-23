# Bolig eller aksjefond?

Sammenligner netto formue over tid etter norske skatteregler:

- **Første bolig:** leie, eie bolig eller eie bolig med utleiedel.
- **Eier allerede:** bli boende, eller bytte til bolig med eller uten utleiedel på et valgt tidspunkt.

https://jorgenmyrvold.github.io/bolig-vs-fond/

Ikke finansiell rådgivning.

## Utvikling

Krever Node 26 (LTS). Versjonen står i `.nvmrc`.

```
nvm install 26
nvm use 26
npm install
npm run dev
npm test
npm run lint
npm run build
```

Push til `main` tester, bygger og publiserer til GitHub Pages.

## Vedlikehold

- Skattesatser og standardverdier: `src/model.ts`. Gevinstskatt, skjermingsrente og dokumentavgift bør kontrolleres mot Skatteetaten.
- Usikkerhetssimuleringen (Monte Carlo): `src/uncertainty.ts`.
- Felter og grenseverdier: `src/fields.ts`.
- Historiske tall og kilder: `src/Sources.tsx` og hjelpetekstene i `src/fields.ts`. De oppdateres manuelt.

Delte lenker inneholder tallene i scenarioet. De ligger etter `#` i adressen og sendes ikke til serveren.
Lagrede scenarioer ligger bare i nettleserens `localStorage`.
