(() => {
  const sources = {
    report: 'https://www.regjeringen.no/no/dokumenter/meld.-st.-3-20252026/id3157098/?ch=1',
    accounts: 'https://www.regjeringen.no/no/tema/okonomi-og-budsjett/statlig-okonomistyring/statsregnskapet/id438868/',
    dfo: 'https://statsregnskapet.dfo.no/last-ned',
    nav: 'https://www.nav.no/no/nav-og-samfunn/statistikk/flere-statistikkomrader/utbetalinger-til-personer-i-norge-per-fylke-og-kommune',
    kdd: 'https://www.regjeringen.no/no/tema/kommuner-og-regioner/kommuneokonomi/inntektssystemet-for-kommuner-og-fylkeskommuner/utbetaling-av-rammetilskudd-til-kommuner/terminutbetalinger/id548801/',
  };

  const publications = [
    [sources.report, 'Finansdepartementet', 'Statsrekneskapen 2025', 'Meld. St. 3 (2025–2026), kapittel 1, tabell 1.4. Hovedtallene for statsbudsjettet og Statens pensjonsfond.'],
    [sources.accounts, 'Finansdepartementet', 'Uttrekk av bevilgningsregnskapet', 'Kapittel, post, bokført årsbeløp og budsjettversjoner. Se uttrekket for 1999–2025.'],
    [sources.dfo, 'Direktoratet for forvaltning og økonomistyring', 'Årsfil for statsregnskapet 2025', 'Måned, virksomhet, regnskapsfører, artskonto og underpost der den finnes.'],
    ['https://www.regjeringen.no/no/dokumenter/prop.-1-s-20242025/id3057699/?ch=2', 'Finansdepartementet', 'Gul bok 2025', 'Regjeringens budsjettforslag. Forklaringene ved hver post har også lenker til relevante fagbudsjetter og andre offentlige kilder.'],
    ['https://www.dfo.no/node/92927/print', 'Direktoratet for forvaltning og økonomistyring', 'Standard kontoplan', 'Hvordan statlige virksomheter klassifiserer inntekter og utgifter på artskontoer.'],
    [sources.nav, 'Nav', 'Utbetalinger til personer i Norge', 'Utbetalinger etter mottakerens bosted i 2025. Nav oppgir hvilke ytelser og mottakere som inngår.'],
    [sources.kdd, 'Kommunal- og distriktsdepartementet', 'Terminutbetalinger av rammetilskudd', 'Departementets utbetalingstabeller for kommuner og fylkeskommuner i 2025.'],
  ];

  const bridgeRows = [
    ['Inntekter før fond og finansiering', '2 290,1', ''],
    ['Utgifter før fond og finansiering', '−2 101,8', ''],
    ['Overskudd før overføring til Oljefondet', '188,3', 'mid'],
    ['Netto kontantstrøm fra petroleum til Oljefondet', '−664,0', ''],
    ['Oljekorrigert underskudd', '−475,7', 'mid'],
    ['Overføring fra Oljefondet til statsbudsjettet', '+480,2', ''],
    ['Overskudd før lånetransaksjoner', '4,5', 'total'],
  ];

  window.renderMethod = function renderMethod(container) {
    const publicationsHtml = publications.map(([url, owner, title, description]) => `
      <li><div><span class="mp-owner">${owner}</span><a href="${url}" target="_blank" rel="noopener noreferrer">${title} <span aria-hidden="true">↗</span></a></div><p>${description}</p></li>
    `).join('');
    const bridgeHtml = bridgeRows.map(([label, amount, style]) => `
      <tr class="${style ? 'mp-' + style : ''}"><th scope="row">${label}</th><td>${amount}</td></tr>
    `).join('');

    container.innerHTML = `
      <article class="method-page" lang="nb">
        <h1>Kilder og metode</h1>
        <p class="mp-intro">Tallene viser statens bokførte inntekter og utgifter i 2025. Du kan følge hvert beløp tilbake til et kapittel og en post i bevilgningsregnskapet.</p>

        <dl class="mp-facts">
          <div><dt>Regnskapsår</dt><dd>2025</dd></div>
          <div><dt>Kapitler</dt><dd>605</dd></div>
          <div><dt>Kapittel- og postkombinasjoner</dt><dd>1 700</dd></div>
        </dl>

        <section class="mp-section">
          <h2>Fra hovedtall til overskudd</h2>
          <p>I hovedvisningen inngår oljeinntektene én gang. Statens netto kontantstrøm fra petroleum går til Statens pensjonsfond utland (SPU), også kalt Oljefondet. Stortinget vedtar hvor mye som skal hentes tilbake til budsjettet.</p>
          <div class="mp-table-wrap">
            <table aria-label="Avstemming av statsregnskapet mot Finansdepartementets tabell 1.4">
              <thead><tr><th scope="col">Statsregnskapet 2025</th><th scope="col">Mrd. kr</th></tr></thead>
              <tbody>${bridgeHtml}</tbody>
            </table>
          </div>
          <p class="mp-note">Netto kontantstrøm fra petroleum er 692,7 mrd. kroner i inntekter fratrukket 28,7 mrd. i utgifter. Overføringen fra Statens pensjonsfond Norge på 11,7 mrd. er med i «Andre inntekter», slik den er i departementets hovedtall.</p>
        </section>

        <section class="mp-section">
          <h2>Hva måler tallene?</h2>
          <dl class="mp-definitions">
            <div><dt>Regnskap og budsjett</dt><dd>Regnskapet viser det bokførte beløpet for året. Saldert budsjett var Stortingets opprinnelige vedtak. Nysaldert budsjett inkluderer endringene gjennom året. Gul bok var regjeringens forslag.</dd></div>
            <div><dt>Mitt statsbudsjett</dt><dd>Dette er en simulator med regnskapet for 2025 som utgangspunkt. Du endrer beløp direkte, uten beregning av skattesatser, ringvirkninger eller automatiske endringer i lån og fond. En justering gir alle månedspostene i utvalget samme prosentvise endring fra det bokførte beløpet, avrundet til nærmeste øre. En senere endring erstatter tidligere valg i overlappende deler. Negative beløp skaleres med samme faktor. Endringene lagres lokalt i nettleseren. Lenker deler stien, mens CSV-filen inneholder dine egne tall.</dd></div>
            <div><dt>Fra hovedgruppe til post</dt><dd>Stien viser navnet på hovedgruppen, undergruppen, kapitlet og posten. Når én virksomhet rapporterer hele beløpet eller alt er ført på én artskonto, ser du det direkte på posten. Der beløpet er delt mellom flere virksomheter eller kontoer, kan du utforske fordelingen videre.</dd></div>
            <div><dt>Avtaler og prosjekter</dt><dd>Utvalgte årsrapporter og kunngjøringer viser mer om et prosjekt eller en virksomhet. Hver spesifikasjon har sin egen kilde og avgrensning. Koblingen til en konto er tematisk. DFØs årsfil viser ingen leverandør per transaksjon. Et avtaletak sier hvor mye avtalen kan omfatte i hele perioden. Slike beløp inngår ikke som egne linjer i simulatoren.</dd></div>
            <div><dt>Kontantprinsippet</dt><dd>Staten fører som hovedregel pengene når de betales eller mottas. Et sykehus kan for eksempel motta en overføring som er en utgift for staten. Sykehusets egne lønns- og driftskostnader føres i dets eget regnskap.</dd></div>
            <div><dt>Lån og andre finanstransaksjoner</dt><dd>Postene 90–99 dekker blant annet utlån, avdrag og kjøp eller salg av aksjer. Det fullstendige regnskapet inkluderer også statslånemidler og finansposter overført til SPU. Negative beløp beholder fortegnet sitt innenfor hver side av regnskapet.</dd></div>
            <div><dt>Hovedgrupper og enkeltposter</dt><dd>De seks hovedgruppene på hver side er laget for denne oversikten. Kapittel og post følger kildene. For eksempel ligger petroleumsskatten under «Olje og gass», og folketrygdens refusjoner av helsetjenester under «Folketrygden».</dd></div>
            <div><dt>Forklaringer og eksempler</dt><dd>Infoknappene viser korte forklaringer basert på budsjettomtaler, postnavn og regnskapsdata. Eksempler illustrerer hva en post kan dekke. Tallene for artskontoer er faktiske føringer fra DFØ, som ikke viser den enkelte fakturaen. De største beløpene vises først etter absoluttverdi.</dd></div>
            <div><dt>Detaljgrad</dt><dd>Finansdepartementets uttrekk har 1 696 kapittel- og postkombinasjoner. Fire ekstra kombinasjoner i DFØs årsfil har føringer som summerer til null. DFØ gir månedsdetaljer for 1 677 kombinasjoner. Fire poster har til sammen 19 formelle underposter.</dd></div>
            <div><dt>Kommuner og fylker</dt><dd>Rammetilskudd viser betalinger til kommuner og fylkeskommuner. Navs statistikk viser ytelser til personer etter bosted. Kildene dekker ulike mottakere, og geografitallene holdes utenfor summene i statsregnskapet.</dd></div>
          </dl>
        </section>

        <section class="mp-section mp-sources">
          <h2>Offentlige kilder</h2>
          <ul>${publicationsHtml}</ul>
          <p class="mp-note">Nettobudsjetterte virksomheter, som universiteter, mottar en nettobevilgning. DFØ publiserer også <a href="https://statsregnskapet.dfo.no/nedlasting/statsregnskapet_SRS_aar_2025.zip">virksomhetenes egne regnskapstall</a> etter artskonto og måned. Disse tallene har ingen direkte kobling til kapittel og post.</p>
          <p class="mp-note">Fotografiet av Stortinget er fra perioden 1890–1900. <a href="https://www.loc.gov/item/2001699461/" target="_blank" rel="noopener noreferrer">Library of Congress, Photochrom Print Collection</a>.</p>
        </section>
      </article>`;
  };
})();
