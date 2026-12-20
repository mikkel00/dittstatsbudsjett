(function () {
  "use strict";
  const numeric = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 });
  const decimal = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 1 });
  const collate = new Intl.Collator("nb-NO", { sensitivity: "base", numeric: true });
  const icons = {
    pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    external: '<path d="M14 4h6v6m0-6-9 9"/><path d="M10 6H5v13h13v-5"/>',
    back: '<path d="m11 5-7 7 7 7m-7-7h16"/>',
    check: '<path d="m5 12 4 4 10-10"/>'
  };
  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.65");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = icons[name];
    return svg;
  }
  function el(tag, cls, txt) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (txt !== undefined) node.textContent = txt;
    return node;
  }
  function btn(cls, txt, onClick) {
    const node = el("button", cls, txt);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
  }
  function link(url, title) {
    const node = el("a", "geo-source-link", title);
    node.href = url;
    node.target = "_blank";
    node.rel = "noopener noreferrer";
    node.append(icon("external"));
    return node;
  }
  function compact(val) {
    if (val == null) return "Ikke oppgitt";
    for (const [cut, unit] of [[1e9, " mrd."], [1e6, " mill."], [1e3, " tusen"]]) {
      if (Math.abs(val) >= cut) return decimal.format(val / cut) + unit;
    }
    return numeric.format(val);
  }
  function exact(val) { return val == null ? "Ikke oppgitt" : numeric.format(val) + " kr"; }
  function searchKey(s) {
    return String(s).toLocaleLowerCase("nb-NO").replace(/æ/g, "ae").replace(/ø/g, "o").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  }
  let loaded;
  function dataset() {
    if (window.GEO_DATA) return Promise.resolve(window.GEO_DATA);
    const embedded = document.getElementById("geo-data");
    if (embedded) return Promise.resolve(JSON.parse(embedded.textContent));
    if (!loaded) loaded = fetch("./geo.json").then(response => {
      if (!response.ok) throw new Error("Geografidata");
      return response.json();
    }).catch(error => { loaded = null; throw error; });
    return loaded;
  }
  const collection = { fylke: "counties", kommune: "municipalities", bydel: "districts" };
  const months = ["Januar", "Februar", "Mars", "April", "Mai", "Juni", "Juli", "September", "Oktober", "November", "Desember"];
  const plural = { fylke: "Fylker", kommune: "Kommuner", bydel: "Bydeler" };
  const labels = { fylke: "Fylke", kommune: "Kommune", bydel: "Bydel", land: "Hele landet" };
  const rootKey = { level: "land", code: "" };
  function mount(container, db, options) {
    const ch = parseInt(options.ch, 10), post = parseInt(options.post, 10);
    let series = db.sets.find(s => s.id === options.series)
      || db.sets.find(s => Number(s.ch) === ch && s.post != null && Number(s.post) === post)
      || db.sets.find(s => Number(s.ch) === ch && s.post == null)
      || db.sets.find(s => s.id === "nav2670")
      || db.sets[0];
    let chosen = rootKey;
    if (Object.hasOwn(collection, options.level)) {
      const code = String(options.code ?? "");
      if (Object.hasOwn(series[collection[options.level]], code)) chosen = {level: options.level, code};
    }
    const prevSet = { [series.org]: series.id };
    let visibleCount = 20;
    let query = "";
    const wrap = el("section", "geo-explorer");
    const head = el("header", "geo-heading");
    head.append(el("h1", "", "Kommunefordeling"), el("p", "", "Utforsk NAV-ytelser der mottakerne bor, eller se hva kommunene og fylkeskommunene fikk i rammetilskudd i 2025."));
    const controls = el("div", "geo-controls");
    const chooseSource = el("div", "geo-source-options");
    chooseSource.setAttribute("role", "group");
    chooseSource.setAttribute("aria-label", "Velg datakilde");
    const label = el("label", "geo-select-area");
    const labelText = el("span", "geo-caption");
    const select = el("select", "geo-select");
    label.append(labelText, select);
    controls.append(chooseSource, label);
    const view = el("div", "geo-layout");
    const summary = el("aside", "geo-side");
    const main = el("section", "geo-table-panel");
    const crumb = el("nav", "geo-crumb");
    crumb.setAttribute("aria-label", "Valgt sted");
    const terms = el("div");
    const top = el("div", "geo-table-top");
    const tableTitle = el("h2", "geo-list-heading");
    tableTitle.tabIndex = -1;
    const searchBox = el("label", "geo-search");
    const search = el("input", "");
    search.type = "search";
    search.autocomplete = "off";
    const searchLabel = el("span", "geo-sr", "Søk etter sted eller kommunenummer");
    searchBox.append(icon("search"), searchLabel, search);
    top.append(tableTitle, searchBox);
    const results = el("div", "geo-results");
    main.append(crumb, top, results, terms);
    view.append(summary, main);
    const notes = el("section", "geo-notes");
    wrap.append(head, controls, view, notes);
    container.replaceChildren(wrap);

    function placeName(p) { return p.level === "land" ? "Hele landet" : db[collection[p.level]][p.code] || p.code; }
    function vals(p) { return p.level === "land" ? series.national : series[collection[p.level]][p.code] || [null, null]; }
    function placeType(p) { return series.ch == 572 && p.level === "fylke" ? "Fylkeskommune" : labels[p.level]; }
    function ancestry(p) {
      const arr = [rootKey];
      if (p.level === "land") return arr;
      arr.push({ level: "fylke", code: p.code.slice(0, 2) });
      if (p.level === "kommune" || p.level === "bydel") arr.push({ level: "kommune", code: p.code.split(":")[0] });
      if (p.level === "bydel") arr.push(p);
      return arr;
    }
    function nextLevel(p) {
      if (p.level === "land") return "fylke";
      if (p.level === "fylke" && series.level !== "fylke") return "kommune";
      if (p.level === "kommune" && Object.keys(series.districts).some(k => k.split(":")[0] === p.code)) return "bydel";
      return null;
    }
    function switchPlace(p) {
      if(p.level==='kommune') window.StatsatlasAnalyse?.hendelse('kommune_sokt');
      chosen = p;
      visibleCount = 20;
      query = "";
      search.value = "";
      renderDetails();
      tableTitle.focus({preventScroll:true});
    }
    function setSeries(next) {
      series = next; prevSet[series.org] = series.id;
      if (chosen.level !== "land" && !Object.prototype.hasOwnProperty.call(series[collection[chosen.level]], chosen.code)) {
        const ancestors = ancestry(chosen).reverse();
        chosen = ancestors.find(p => p.level === "land" || Object.prototype.hasOwnProperty.call(series[collection[p.level]], p.code)) || rootKey;
      }
      visibleCount = 20; query = ""; search.value = "";
      renderControls(); renderDetails();
    }
    function renderControls() {
      chooseSource.replaceChildren();
      for (const [org, txt] of [["nav", "NAV-ytelser"], ["kdd", "Rammetilskudd"]]) {
        const button = btn("geo-tab", txt, () => {
          if (series.org === org) return;
          const next = db.sets.find(s => s.id === prevSet[org]) || db.sets.find(s => org === "nav" ? s.id === "nav2670" : Number(s.ch) === 571 && s.post == null) || db.sets.find(s => s.org === org);
          if (next) setSeries(next);
        });
        button.setAttribute("aria-pressed", String(series.org === org));
        chooseSource.append(button);
      }
      labelText.textContent = series.org === "nav" ? "Ytelse" : "Mottaker og tilskudd";
      select.replaceChildren();
      const all = db.sets.filter(s => s.org === series.org);
      const groups = series.org === "nav" ? [[null, all.slice().sort((a,b) => collate.compare(a.title,b.title))]]
        : [["Rammetilskudd til kommuner", all.filter(s => Number(s.ch) === 571)], ["Rammetilskudd til fylkeskommuner", all.filter(s => Number(s.ch) === 572)]];
      for (const [name, choices] of groups) {
        if (!choices.length) continue;
        const group = name ? el("optgroup") : select;
        if (name) { group.label = name; select.append(group); }
        for (const s of choices) {
          const txt = name ? (s.post == null ? name + " samlet" : (s.accountLabel || ("Kap. " + Number(s.ch) + ", post " + s.post)) + " · " + s.title) : s.title;
          const o = el("option", "", txt); o.value = s.id; o.selected = s.id === series.id; group.append(o);
        }
      }
    }
    function renderCrumb() {
      crumb.replaceChildren();
      const path = ancestry(chosen);
      path.forEach((p,i) => {
        if (i) crumb.append(icon("chevron"));
        const last = i === path.length-1;
        const node = last ? el("span", "geo-crumb-current", placeName(p)) : btn("geo-crumb-link", placeName(p), () => switchPlace(p));
        if (last) node.setAttribute("aria-current", "location");
        crumb.append(node);
      });
    }
    function renderSummary() {
      const [amount, recipients] = vals(chosen);
      const card = el("div", "geo-card");
      const loc = el("div", "geo-loc");
      loc.append(icon("pin"), document.createTextNode(chosen.level === "land" ? "Norge" : placeType(chosen) + (chosen.level === "bydel" ? "" : " " + chosen.code)));
      card.append(loc, el("h2", "", placeName(chosen)), el("p", "geo-card-sub", series.title));
      const sum = el("div", "geo-principal");
      sum.append(el("span", "geo-caption", series.org === "nav" ? "Utbetalt til personer" : "Utbetalt rammetilskudd"), el("strong", "", compact(amount) + (amount == null ? "" : " kr")));
      if (amount != null) sum.append(el("span","geo-exact",exact(amount)));
      sum.firstChild.append(atlas.geo(series,placeName(chosen),amount));
      card.append(sum);
      const base = series.national[0];
      if (chosen.level !== "land" && amount != null && base > 0) {
        const percent = amount * 100 / base;
        const shareText = percent > 0 && percent < 0.1 ? "< 0,1" : decimal.format(percent);
        const pct = el("div","geo-pct");
        pct.append(el("span", "", "Andel av landssummen"), el("strong", "", shareText + " %"));
        const track = el("div","geo-track");
        const fill = el("span"); fill.style.width = Math.max(0, Math.min(percent,100))+"%";
        track.append(fill); card.append(pct, track);
      }
      if (series.org === "nav" && recipients != null) {
        const rec = el("div","geo-card-row");
        rec.append(el("span","","Mottakere i løpet av året"), el("strong","",numeric.format(recipients)));
        card.append(rec);
      }
      const ctx = el("div", "geo-context");
      const account = series.accountLabel || (series.org === "kdd" && series.post == null ? (Number(series.ch) === 571 ? "Terminutbetalinger til kommunene" : "Terminutbetalinger til fylkeskommunene") : "Kapittel " + Number(series.ch) + (series.post != null ? " · Post " + series.post : ""));
      ctx.append(el("span", "geo-caption", series.org === "nav" || series.post != null ? "Regnskapsreferanse" : "Utbetalingsgrunnlag"), el("p", "", account));
      if (series.note) ctx.append(el("p", "geo-help", series.note));
      if (series.org === "nav") {
        ctx.append(el("p", "geo-help", "Fordelingen følger mottakerens sist registrerte bosted. Landssummen gjelder personer bosatt i Norge."));
        if (chosen.level === "land" && series.abroad != null) ctx.append(el("p","geo-help", "I tillegg ble " + compact(series.abroad) + " kr utbetalt til personer bosatt i utlandet."));
      } else {
        ctx.append(el("p", "geo-help", Number(series.ch) === 571 ? "Fylkestallene summerer utbetalingene til kommunene i hvert fylke." : "Her vises tilskudd utbetalt direkte til fylkeskommunene."));
      }
      summary.replaceChildren(card, ctx);
    }
    function entryList() {
      const q = searchKey(query);
      const next = nextLevel(chosen);
      const levels = q ? ["fylke","kommune","bydel"] : next ? [next] : [];
      const items = [];
      for (const level of levels) {
        const key = collection[level];
        for (const [code, values] of Object.entries(series[key])) {
          const item = {level, code};
          if (!q && chosen.level === "fylke" && code.slice(0,2) !== chosen.code) continue;
          if (!q && chosen.level === "kommune" && code.split(":")[0] !== chosen.code) continue;
          if (q && !searchKey(placeName(item)+" "+(level==="bydel" ? "" : code)).includes(q)) continue;
          items.push({...item, amount:values[0]});
        }
      }
      items.sort((a,b) => {
        if (q) {
          const exactA = searchKey(placeName(a)) === q, exactB = searchKey(placeName(b)) === q;
          if (exactA !== exactB) return exactA ? -1 : 1;
          if (a.level !== b.level && exactA && exactB) return a.level === "kommune" ? -1 : b.level === "kommune" ? 1 : 0;
        }
        if (a.amount == null && b.amount != null) return 1;
        if (a.amount != null && b.amount == null) return -1;
        return (b.amount || 0) - (a.amount || 0) || collate.compare(placeName(a),placeName(b));
      });
      return items;
    }
    function renderRows() {
      const next = nextLevel(chosen);
      const searching = Boolean(searchKey(query));
      const entries = entryList();
      tableTitle.textContent = searching ? "Søkeresultater" : next ? (next === "fylke" && Number(series.ch) === 572 ? "Fylkeskommuner" : plural[next]) + (next === "fylke" ? "" : " i " + placeName(chosen)) : placeName(chosen);
      results.replaceChildren();
      if (!entries.length) {
        const empty = el("div", "geo-empty");
        empty.append(el("strong","",searching ? "Ingen steder funnet" : "Fineste publiserte geografiske nivå"),el("p","geo-help",searching ? "Prøv et annet stedsnavn eller kommunenummer." : "Denne tabellen har ingen ytterligere inndeling for " + placeName(chosen) + "."));
        if (!searching && chosen.level !== "land") {
          const path = ancestry(chosen);
          const back = btn("geo-back","",()=>switchPlace(path[path.length-2]));
          back.append(icon("back"),document.createTextNode("Tilbake til "+placeName(path[path.length-2]))); empty.append(back);
        }
        results.append(empty); return;
      }
      const caption = el("div","geo-list-cap");
      caption.append(el("span","",entries.length + (searching ? " treff" : " steder")),el("span","","Utbetalt i 2025"));
      const list = el("ol","geo-rows");
      const max = Math.max(1,...entries.map(e => Math.abs(e.amount || 0)));
      for (const p of entries.slice(0,visibleCount)) {
        const row = el("li");
        const b = btn("geo-result","",()=>switchPlace({level:p.level,code:p.code}));
        const info = el("span","geo-result-label");
        info.append(el("span","geo-result-name",placeName(p)));
        const context = searching ? ancestry(p).slice(1,-1).map(placeName).join(" · ") : "";
        const identifier = p.level === "bydel" ? placeType(p) : placeType(p) + " " + p.code;
        info.append(el("span","geo-result-code", identifier + (context ? " · "+context : "")));
        const track = el("span","geo-row-track"); track.setAttribute("aria-hidden","true");
        if (p.amount != null) {
          const bar = el("span",p.amount < 0 ? "is-negative" : ""); bar.style.width = (Math.abs(p.amount)/max*100)+"%"; track.append(bar);
        }
        const amount = el("span","geo-result-amount",p.amount == null ? "Ikke oppgitt" : compact(p.amount) + " kr");
        amount.title = exact(p.amount);
        b.append(info,track,amount,icon("chevron"));
        b.setAttribute("aria-label", placeType(p)+" "+placeName(p)+", "+exact(p.amount)+". Vis detaljer");
        row.className="with-info"; row.append(b,atlas.geo(series,placeName(p),p.amount)); list.append(row);
      }
      results.append(caption,list);
      if (entries.length>visibleCount) results.append(btn("geo-more","Vis flere (" + (entries.length-visibleCount) + " igjen)",()=>{ visibleCount+=40; renderRows(); }));
    }
    function renderTerms() {
      terms.replaceChildren();
      const amounts = series.terms?.[chosen.code || "NO"];
      if (!amounts || series.org !== "kdd") return;
      const details = el("details","geo-terms");
      details.append(el("summary","","Utbetaling per termin"));
      const table = el("table");
      const head = el("thead"), headRow = el("tr");
      for (const txt of ["Termin", "Måned", "Utbetalt"]) {
        const cell = el("th", "", txt); cell.scope = "col"; headRow.append(cell);
      }
      head.append(headRow); table.append(head);
      const body = el("tbody");
      amounts.forEach((amount,i) => {
        const row = el("tr");
        row.append(el("td","",String(i+1)),el("td","",months[i]),el("td","",exact(amount)));
        body.append(row);
      });
      table.append(body);
      table.setAttribute("aria-label","Terminutbetalinger til "+placeName(chosen)+" i 2025");
      details.append(table); terms.append(details);
    }
    function renderNotes() {
      const nav = series.org === "nav";
      const details = el("details", "geo-method");
      details.append(el("summary","","Kilde og avgrensning"));
      details.append(el("p","",nav
        ? "NAVs utbetalingsstatistikk viser utbetalinger til personer etter bosted. Geografien gjelder hele ytelsen på kapittelnivå. Utbetalinger til utlandet, ukjent bosted og forskjeller i registreringen kan gi avvik mot statsregnskapet."
        : "Kommunal- og distriktsdepartementets tabeller viser terminutbetalinger i 2025. Beløpene omfatter utbetalingene gjennom inntektssystemet. Tidspunkt, avregninger og utbetalinger utenfor terminene kan gi avvik mot kapittelet i statsregnskapet."));
      if (nav) details.append(el("p","","NAV offentliggjør enkelte beløp bare på høyere nivå. «Ikke oppgitt» betyr at kilden mangler en publisert verdi. Antall mottakere er unike personer innenfor hvert geografisk område. Antall på tvers av områder kan overlappe."));
      details.append(link(series.url, nav ? "Åpne statistikken hos NAV" : "Åpne termintabellene hos regjeringen"));
      notes.replaceChildren(details);
    }
    function renderDetails() {
      search.placeholder = series.level === "fylke" ? "Søk fylkeskommune" : "Søk sted eller kommunenummer";
      renderCrumb(); renderSummary(); renderRows(); renderTerms(); renderNotes();
      if (typeof options.onSelection === "function") {
        options.onSelection({series: series.id, level: chosen.level, code: chosen.code});
      }
    }
    select.addEventListener("change", () => {
      const next = db.sets.find(s => s.id === select.value);
      if (next) setSeries(next);
    });
    search.addEventListener("input",()=>{query=search.value;visibleCount=20;renderRows();});
    renderControls(); renderDetails();
  }
  window.renderGeo = async function renderGeo(container, options = {}) {
    const pending = el("p","geo-loading","Henter kommunetall …"); pending.setAttribute("role","status");
    container.replaceChildren(pending);
    try {
      const db = await dataset();
      if (container.contains(pending)) mount(container, db, options || {});
    } catch {
      if (!container.contains(pending)) return;
      pending.textContent = "Kunne ikke hente kommunetallene. ";
      pending.append(btn("geo-back","Prøv igjen",()=>window.renderGeo(container,options)));
    }
  };
})();
