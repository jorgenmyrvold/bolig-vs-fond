import { TAX, type Mode } from './model.ts'

const SOURCES: [url: string, title: string, note: string][] = [
  ['https://www.ssb.no/statbank/table/07230', 'SSB tabell 07230: Prisindeks for brukte boliger', 'Grunnlaget for boligprisveksten over. Årlig standardavvik 1992–2025 er 4 %.'],
  ['https://www.ssb.no/statbank/table/14711', 'SSB tabell 14711: Konsumprisindeksen', 'Grunnlaget for prisveksten over.'],
  ['https://www.ssb.no/statbank/table/10748', 'SSB tabell 10748: Renter på nye boliglån', 'Flytende rente på nedbetalingslån til husholdninger var 5,39 % i oktober 2026.'],
  [
    'https://www.finansnorge.no/artikler/2026/02/revidert-bransjeavtale-om-avkastningsprognoser/',
    'Finans Norge: Avtale om avkastningsprognoser (februar 2026)',
    'Forventet realavkastning for aksjer er 4,5 % (geometrisk). Prisvekst og gebyr kommer i tillegg.',
  ],
  [
    'https://www.finansnorge.no/dokumenter/avtaler/avkastningsprognoser/',
    'Finans Norge: Avtale om avkastningsprognoser, vedlegg med volatilitet',
    'Forventet standardavvik for aksjer er 16 % per år.',
  ],
  ['https://www.ssb.no/statbank/table/07200', 'SSB tabell 07200: Renter på utestående utlån', 'Årssnittet for lån til husholdninger har hatt et standardavvik på 1,5 prosentpoeng siden 2002.'],
  [
    'https://www.nbim.no/no/investeringene/avkastning/',
    'Norges Bank Investment Management: Oljefondets avkastning',
    'Hele fondet (aksjer og renter) har gitt 6,9 % i året siden 1998, målt i fondets valutakurv.',
  ],
]

export function Sources({ mode }: { mode: Mode }) {
  return (
    <>
      <div className="panel sources">
        <h2>Datagrunnlag og kilder</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Historisk, snitt per år til 2025</th>
              <th scope="col">10 år</th>
              <th scope="col">20 år</th>
              <th scope="col">30 år</th>
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row">Prisvekst brukte boliger, hele landet</th><td>4,3 %</td><td>5,3 %</td><td>6,5 %</td></tr>
            <tr><th scope="row">Konsumprisindeksen (KPI)</th><td>3,3 %</td><td>2,6 %</td><td>2,4 %</td></tr>
          </tbody>
        </table>
        <ul>
          {SOURCES.map(([url, title, note]) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">{title}</a>. {note}
            </li>
          ))}
        </ul>
        <p>Hentet desember 2026. Historisk utvikling er ingen garanti for fremtiden, og boligprisene varierer mye mellom regioner.</p>
      </div>

      <details className="panel">
        <summary>Slik er det regnet</summary>
        <ul>
          {mode === 'owner' && (
            <>
              <li>Salget av dagens bolig regnes som skattefritt. Det gjelder normalt når du har eid den i over ett år og bodd der ett av de to siste.</li>
              <li>Alt salget gir etter restgjeld og salgskostnader går inn i ny bolig. Ekstra egenkapital og dokumentavgift tas fra konto og fond.</li>
              <li>Prisen på ny bolig stiger med boligmarkedet frem til kjøpet. Dagens og neste bolig har samme rente og faste kostnader.</li>
            </>
          )}
          <li>Alle alternativer bruker samme månedsbeløp. Det som ikke går til bolig, spares i aksjefond (ASK).</li>
          <li>Boligutgift er lån (inkl. avdrag) og drift, minus leieinntekt og rentefradrag.</li>
          <li>Rentefradrag {TAX.interestDeduction * 100} %. Gevinst på aksjefond skattlegges med {(TAX.shareGain * 100).toFixed(2)} % etter skjerming (antatt {(TAX.shield * 100).toFixed(1)} %).</li>
          <li>Gevinst ved salg av primærbolig og leie fra utleiedelen er skattefri.</li>
          <li>Formuesskatt med 2027-satser, betales fra fondet. Annen formue er ikke med.</li>
          <li>Kjøpet betales med penger på konto, så skattefritt uttak av innskudd, til slutt gevinst med skatt.</li>
          <li>Penger på konto som ikke går til kjøpet, settes i fondet fra start. Det gjelder også når du leier.</li>
          <li>Usikkerheten er en Monte Carlo-simulering: årlig aksjeavkastning er lognormal, mens boligpris og rente følger en AR(1)-prosess, så gode og dårlige år henger sammen.</li>
          <li>Simuleringen antar at aksjer, boligpris og rente svinger uavhengig av hverandre. Husleie, leieinntekt og kostnader følger prisveksten uten usikkerhet.</li>
          <li>Usikkerheten om hva den langsiktige forventningen egentlig er, er ikke med. Det reelle intervallet er derfor trolig bredere.</li>
          <li>Tallene er ikke justert for prisvekst. Ikke finansiell rådgivning.</li>
        </ul>
      </details>
    </>
  )
}
