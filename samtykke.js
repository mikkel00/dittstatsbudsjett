/*
 * Statsatlas, én GA4-nettstrøm. Slå også av automatisk page_view i
 * Google Tag Manager (send_page_view = false). Her teller vi hver side selv. Slå av utvidet måling,
 * Google-signaler og annonsekoblinger i GA4 før ready settes til 'yes'.
 * <button type="button" data-samtykke hidden>Personvernvalg</button> er valgfri.
 * Kall StatsatlasAnalyse.hendelse med ett av navnene under, aldri beløp/søk.
 */
(() => {
  'use strict';
  if (window.StatsatlasAnalyse) return;
  const id = 'G-15L2W60NS1', ready = 'yes';
  const container = 'GTM-MTGSQ4CS';
  const domain = 'dittstatsbudsjett.no';
  const enabled = ready === 'yes' && /^G-[A-Z0-9]{6,16}$/.test(id) &&
    !/^G-X+$/.test(id) && [domain, 'www.' + domain].includes(location.host) &&
    location.protocol === 'https:';
  const events = new Set(['budsjett_endret', 'budsjett_lastet_ned',
    'kommune_sokt', 'regnskap_lastet_ned', 'detaljer_lastet_ned']);
  const sections = new Map([
    ['', ['/', 'Statsatlas']],
    ['regnskap', ['/regnskap.html', 'Statsregnskapet 2025']],
    ['statsregnskapet-2025', ['/regnskap.html', 'Statsregnskapet 2025']],
    ['statsbudsjettet-2026', ['/statsbudsjettet-2026.html', 'Statsbudsjettet 2026']],
    ['kvittering', ['/kvittering.html', 'Skattekvittering']],
    ['historikk', ['/historikk.html', 'Statsbudsjettet over tid']],
    ['budsjett', ['/lag-ditt-eget-statsbudsjett.html', 'Mitt statsbudsjett']],
    ['lag-ditt-eget-statsbudsjett', ['/lag-ditt-eget-statsbudsjett.html', 'Mitt statsbudsjett']],
    ['kommune', ['/kommune.html', 'Kommuneoppslag']],
    ['kilder', ['/kilder.html', 'Kilder og metode']],
    ['folketrygden', ['/folketrygden.html', 'Folketrygden']],
    ['oljeinntekter', ['/oljeinntekter.html', 'Oljeinntekter']],
    ['forsvar', ['/forsvar.html', 'Forsvar']],
    ['sykehus', ['/sykehus.html', 'Sykehus og spesialisthelsetjenester']],
    ['samferdsel', ['/samferdsel.html', 'Samferdsel']],
    ['bistand', ['/bistand.html', 'Internasjonal bistand']],
    ['alderspensjon', ['/alderspensjon.html', 'Alderspensjon']],
    ['justis', ['/justis.html', 'Politi og justis']],
    ['merverdiavgift', ['/merverdiavgift.html', 'Merverdiavgift']],
    ['sykepenger-uforetrygd', ['/sykepenger-uforetrygd.html', 'Sykepenger og uføretrygd']],
    ['rammetilskudd', ['/rammetilskudd.html', 'Rammetilskudd']],
    ['barnetrygd', ['/barnetrygd.html', 'Barnetrygd og familie']],
    ['temaer', ['/temaer.html', 'Temaer i statsregnskapet']],
    ['personvern', ['/personvern.html', 'Personvern']]
  ]);
  function page() {
    const hash = location.hash.slice(1).split('?')[0];
    const path = location.pathname.replace(/index\.html$/, '').split('/')[1].replace(/\.html$/, '');
    let section = path === 'historikk' ? path : hash || path;
    if (hash === 'regnskap' && ['folketrygden','oljeinntekter'].includes(path)) {
      const params = new URLSearchParams(location.hash.split('?')[1]);
      const group = params.get('n') ?? (params.get('side')==='ut' ? 'Folketrygden' : 'Olje og gass');
      if (!params.has('tema') && !params.has('omfang') &&
          group === (path==='folketrygden' ? 'Folketrygden' : 'Olje og gass')) section = path;
    }
    const [route, title] = sections.get(section) || sections.get(path) || sections.get('');
    return { page_location: 'https://' + domain + route, page_title: title,
      page_referrer: '', ignore_referrer: true };
  }
  const key = 'statsatlas.samtykke';
  const version = '1.' + id; // Oppdateres ved endring av formål eller informasjon.
  const lifetime = 180 * 86400;
  let active = false, lastPage = '', timer;
  function saved() {
    try {
      const choice = JSON.parse(localStorage.getItem(key));
      if (choice?.version === version && typeof choice.yes === 'boolean' &&
          Number.isFinite(choice.time) && choice.time <= Date.now() &&
          Date.now() < choice.time + lifetime * 1000) return choice;
      if (choice) localStorage.removeItem(key);
    } catch { /* Valgfri lagring er blokkert. */ }
    return null;
  }
  function tag() { window.dataLayer.push(arguments); }
  function emit(name) {
    if (!active || !saved()?.yes) return;
    tag('event', name, { ...page(), ...(name === 'page_view' ? acquisition() : {}), send_to: id });
  }
  function view() {
    if (!active) return;
    const current = page();
    if (current.page_location === lastPage) return;
    lastPage = current.page_location;
    tag('set', current);
    emit('page_view');
  }
  window.StatsatlasAnalyse = Object.freeze({
    hendelse(name) { if (events.has(name)) emit(name); }
  });

  // Only fixed campaign labels. Never forward arbitrary URL values, click IDs or search terms.
  function acquisition() {
    const query = new URLSearchParams(location.search);
    if (query.get('utm_source')==='google' && query.get('utm_medium')==='cpc' &&
        query.get('utm_campaign')==='statsatlas_simulator') {
      return { campaign_source:'google', campaign_medium:'cpc', campaign_name:'statsatlas_simulator' };
    }
    if (query.has('gclid') || query.has('gbraid') || query.has('wbraid') || query.has('utm_medium')) return {};
    try {
      const from = new URL(document.referrer);
      if (from.protocol==='https:' && ['google.no','www.google.no','google.com','www.google.com'].includes(from.hostname)) {
        return { campaign_source:'google', campaign_medium:'organic' };
      }
    } catch { /* No usable referrer. */ }
    return {};
  }
  function start() {
    if (active || !saved()?.yes) return;
    active = true;
    window.dataLayer = window.dataLayer || [];
    const denied = { analytics_storage: 'denied', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied' };
    tag('consent', 'default', denied);
    tag('consent', 'update', { ...denied, analytics_storage: 'granted' });
    // Set privacy defaults before initialization, including for Google's managed container.
    const config = { send_page_view: false, ...page(), ...acquisition(),
      allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_expires: lifetime, cookie_update: false, cookie_domain: domain, cookie_flags: 'SameSite=Lax;Secure' };
    tag('set', config);
    // GTM initializes our only GA4 destination. A separate gtag config would initialize it again.
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    view();
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtm.js?id=' + container;
    document.head.append(script);
  }

  function stop() {
    if (active) {
      active = false;
      window['ga-disable-' + id] = true;
      tag('consent', 'update', { analytics_storage: 'denied' });
    }
    try {
      for (const name of ['_ga', '_ga_' + id.slice(2)]) {
        for (const suffix of ['', ';Domain=' + domain]) {
          document.cookie = name + '=;Max-Age=0;Path=/;Secure;SameSite=Lax' + suffix;
        }
      }
    } catch { /* Lagring blokkert. */ }
  }

  function init() {
    const buttons = [...document.querySelectorAll('[data-samtykke]')];
    if (!enabled) {
      buttons.forEach(button => { button.hidden = true; button.disabled = true; });
      return;
    }
    if (!buttons.length) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('data-samtykke', '');
      button.textContent = 'Personvernvalg';
      (document.querySelector('footer, [role="contentinfo"]') || document.body).append(button);
      buttons.push(button);
    }
    const style = document.createElement('style');
    style.textContent = `
      [data-samtykke] { font:inherit; color:inherit; background:transparent; border:0; padding:.6em;
        cursor:pointer; text-decoration:underline; text-underline-offset:.25em }
      #sa-valg[hidden], [data-samtykke][hidden] { display:none!important }
      #sa-valg { position:fixed; inset:auto auto max(12px,env(safe-area-inset-bottom)) 50%; transform:translateX(-50%);
        box-sizing:border-box; width:min(570px,calc(100% - 24px)); z-index:2147483645;
        max-height:80vh; overflow:auto; padding:clamp(16px,3vw,24px); border:2px solid #10201b;
        background:#fff; color:#10201b;
        font:400 16px/1.5 "Schibsted Grotesk",system-ui,sans-serif; text-align:left; color-scheme:light }
      #sa-valg h2 { margin:0; font:650 21px/1.3 "Schibsted Grotesk",system-ui,sans-serif; color:inherit }
      #sa-valg p { margin:10px 0; font:inherit; color:inherit }
      #sa-valg a { color:#10201b; text-decoration:underline }
      #sa-valg div { display:flex; flex-wrap:wrap; gap:10px; margin-top:16px }
      #sa-valg button { flex:1 1 120px; min-height:46px; background:#10201b; border:2px solid #10201b;
        padding:10px; font:700 16px/1.25 "Schibsted Grotesk",system-ui,sans-serif; color:white; cursor:pointer }
      #sa-valg button:hover { background:#c6f24e; color:#10201b }
      #sa-valg :focus-visible, [data-samtykke]:focus-visible { outline:3px solid #b54c00; outline-offset:3px }
    `;
    document.head.append(style);
    const box = document.createElement('section');
    box.id = 'sa-valg';
    box.hidden = true;
    box.setAttribute('aria-labelledby', 'sa-heading');
    box.innerHTML = `
      <h2 id="sa-heading" tabindex="-1">Vil du tillate besøksstatistikk?</h2>
      <p>Med ditt samtykke bruker Mikkel Braastad informasjonskapsler fra Google Analytics i opptil 180 dager for å forbedre Statsatlas.
      Google mottar en nettleser-ID og informasjon om enheten, trafikkilden, sidevisninger og bruk av funksjoner.
      Vi sender ikke beløpene du velger eller teksten du søker etter.</p>
      <p>Du kan bruke hele siden uansett og trekke samtykket tilbake under «Personvernvalg».
      <a href="/personvern.html">Les om personvern</a></p>
      <p role="status"></p>
      <div><button type="button" id="sa-nei">Avvis</button><button type="button" id="sa-ja">Godta</button></div>`;
    document.body.append(box);
    const status = box.querySelector('[role="status"]');
    let opener;
    for (const button of buttons) {
      button.hidden = false;
      button.disabled = false;
      button.setAttribute('aria-controls', box.id);
      button.addEventListener('click', () => {
        opener = button;
        status.textContent = active ? 'Statistikk er på. Velg «Avvis» for å trekke samtykket tilbake.' : 'Statistikk er av.';
        box.hidden = false;
        box.querySelector('h2').focus();
      });
    }
    function hide() {
      box.hidden = true;
      opener?.focus();
      opener = null;
    }
    function sync() {
      clearTimeout(timer);
      const choice = saved();
      if (!choice?.yes) {
        const wasActive = active;
        stop();
        if (wasActive) { location.reload(); return; } // Fjern også kode som allerede er lastet.
      } else {
        start();
        const remaining = choice.time + lifetime * 1000 - Date.now();
        timer = setTimeout(sync, Math.max(1, Math.min(remaining, 2147483647)));
      }
      if (!choice && !location.pathname.startsWith('/personvern')) box.hidden = false;
      else hide();
    }
    function decide(yes) {
      try {
        localStorage.setItem(key, JSON.stringify({version, yes, time: Date.now()}));
      } catch {
        if (yes) {
          status.textContent = 'Nettleseren hindrer lagring. Statistikk forblir av.';
          return;
        }
        try { localStorage.removeItem(key); } catch {}
        stop();
        hide();
        return;
      }
      sync();
    }
    box.querySelector('#sa-ja').onclick = () => decide(true);
    box.querySelector('#sa-nei').onclick = () => decide(false);
    box.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (opener) hide(); else decide(false); }
    });
    window.addEventListener('storage', e => { if (e.key === key || e.key === null) sync(); });
    window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
    window.addEventListener('hashchange', view);
    window.addEventListener('popstate', view);
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
