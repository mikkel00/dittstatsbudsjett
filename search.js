(() => {
  "use strict";

  const formatAmount = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 1 });
  const sideNames = { inn: "Inntekter", ut: "Utgifter" };
  const scopeNames = { fund: "Fondsoverføring", finance: "Finanstransaksjon" };
  let cache;
  let activeDialog;

  const clean = value => String(value ?? "").toLowerCase()
    .replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

  const groupAliases = {
    "Folketrygden": "trygd trygden nav",
    "Skatt på inntekt og formue": "inntektsskatt formuesskatt personskatt inntekts og formuesskatt",
    "Merverdiavgift": "mva moms merverdiavgift",
    "Trygde- og arbeidsgiveravgift": "trygdeavgift arbeidsgiveravgift aga",
    "Olje og gass": "oljeinntekter gassinntekter petroleum oljeskatt",
    "Helse og omsorg": "sykehus sjukehus helsevesenet",
    "Overføringer til og fra Oljefondet": "spu oljefond oljepenger",
    "Lån og andre finanstransaksjoner": "utlan avdrag statslan"
  };
  const subAliases = {
    "Alderspensjon": "pensjonist pensjonister pensjon til eldre eldre alderstrygd alderspensjon",
    "Toll og tollkvoter": "toll tollinntekter importavgift",
    "Statens direkte eierandeler (SDØE)": "sdoe sdøe statens direkte økonomiske engasjement",
    "Personlige skattytere": "personskatt skatt pa lonn inntektsskatt",
    "Arbeidsgiveravgift": "aga",
    "Selskapsskatt": "bedriftsskatt selskapsskatter",
    "Utbytte fra Equinor": "statoil",
    "Petroleumsskatt og sokkelavgifter": "oljeskatt"
  };
  const groupTypes = ["", "Hovedgruppe", "Undergruppe", "Kapittel", "Post"];

  function amountLabel(value) {
    const magnitude = Math.abs(value);
    const [div, unit] = magnitude >= 1e9 ? [1e9, "mrd. kr"] : magnitude >= 1e6 ? [1e6, "mill. kr"] : [1, "kr"];
    return formatAmount.format(value / div) + " " + unit;
  }

  function indexRows(posts) {
    if (cache && cache.posts === posts) return cache.entries;
    const entries = new Map();
    for (const row of posts) {
      const parts = [row.side, row.scope];
      const names = [row.group, row.sub, row.chapter, row.title];
      const ids = [row.group, row.sub, row.ch, row.post];
      for (let depth = 1; depth <= 4; depth++) {
        parts.push(ids[depth - 1]);
        const key = JSON.stringify(parts);
        let item = entries.get(key);
        if (!item) {
          const name = names[depth - 1];
          let aliases = depth === 1 ? groupAliases[row.group] : depth === 2 ? subAliases[row.sub] : "";
          if(depth>=3)aliases+=" "+(atlas.lookup(row,depth)?.[0]||"");
          if(depth===4 && row.ch==="2445" && row.post==="45")aliases+=" bygg og vedlikehold bygningsvedlikehold eiendomsvedlikehold vedlikehold av statlige bygg";
          if(depth===4 && row.ch==="2445" && row.post==="24")aliases+=" bygg og vedlikehold vedlikehold av egne bygninger husleie";
          const context = [sideNames[row.side], scopeNames[row.scope], ...names.slice(0, depth - 1)];
          if (depth >= 3) context.push(row.dept, row.area, row.category, "kapittel", row.ch, String(Number(row.ch)));
          if (depth === 4) context.push("post", row.post);
          if (depth >= 2) context.push(groupAliases[row.group]);
          if (depth >= 3) context.push(subAliases[row.sub]);
          const label = depth >= 3 ? (depth === 3 ? "Kap. " + row.ch : "Kap. " + row.ch + " · post " + row.post) : groupTypes[depth];
          const breadcrumbs = [sideNames[row.side], scopeNames[row.scope], depth >= 3 ? row.sub : "", depth === 4 ? row.chapter : ""].filter(Boolean).join(" · ");
          item = { row, depth, name, label, breadcrumbs, value: 0, nameKey: clean(name), aliases: clean(aliases), context: clean(context.filter(Boolean).join(" ")) };
          entries.set(key, item);
        }
        item.value += row.amount;
      }
    }
    const all = [...entries.values()];
    cache = { posts, entries: all };
    return all;
  }

  function codeQuery(value) {
    const raw = value.trim().toLowerCase().replace(/kap(?:ittel)?\.?\s*/g, "").replace(/post\.?\s*/g, "");
    const code = raw.match(/^(\d{1,4})(?:[\s.,:/-]+(\d{1,2}))?$/) || raw.match(/^(\d{4})(\d{2})$/);
    return code ? [Number(code[1]), code[2] === undefined ? null : Number(code[2])] : null;
  }

  function textualScore(item, phrase, words) {
    let score = 0;
    for (const word of words) {
      if (item.nameKey.split(" ").includes(word)) score += 50;
      else if (item.nameKey.startsWith(word)) score += 39;
      else if (item.nameKey.includes(word)) score += 28;
      else if (item.aliases.split(" ").includes(word)) score += 36;
      else if (item.aliases.includes(word)) score += 22;
      else if (item.context.includes(word)) score += 3;
      else return -1;
    }
    if (item.nameKey === phrase) score += 85;
    else if (item.nameKey.startsWith(phrase)) score += 23;
    if (item.aliases.split(" ").includes(phrase)) score += 15;
    return score;
  }

  function rank(entries, input) {
    const code = codeQuery(input);
    if (code) {
      return entries.filter(item => item.row && item.depth >= 3 && Number(item.row.ch) === code[0] &&
        (code[1] === null || (item.depth === 4 && Number(item.row.post) === code[1])))
        .sort((a, b) => a.depth - b.depth || a.row.post.localeCompare(b.row.post));
    }
    const phrase = clean(input);
    if (!phrase) return [];
    const words = phrase.split(" ");
    return entries.map(item => [item, textualScore(item, phrase, words)])
      .filter(([, score]) => score >= 0)
      .sort(([a, as], [b, bs]) => bs - as || a.depth - b.depth || Math.abs(b.value) - Math.abs(a.value))
      .map(([item]) => item);
  }

  function el(tag, cls, value) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function shortcut(name, desc, terms, action) {
    return { name, nameKey: clean(name), label: "Side", breadcrumbs: desc, depth: 0, value: 0, aliases: clean(terms), context: "", action };
  }

  window.openAccountsSearch = function({ posts, select, goGeo, goMethod, quick=[], additional=[] }) {
    if (activeDialog) { activeDialog.querySelector("input").focus(); return; }
    const caller = document.activeElement;
    const indexed = indexRows(posts);
    const shortcuts = quick.map(args=>shortcut(...args));
    if (goGeo) shortcuts.push(shortcut("Kommuneoppslag", "Utbetalinger fordelt geografisk", "kommune kommuner kommuneoppslag geografi fylke", goGeo));
    if (goMethod) shortcuts.push(shortcut("Kilder og metode", "Datagrunnlag og regnskapsavgrensning", "kilder datakilde metode datagrunnlag avstemming", goMethod));
    const entries = [...shortcuts, ...additional.map(args=>shortcut(...args)), ...indexed];
    const suggestions = [
      indexed.find(item => item.depth === 2 && item.name === "Alderspensjon"),
      indexed.find(item => item.depth === 1 && item.name === "Merverdiavgift"),
      indexed.find(item => item.depth === 1 && item.name === "Olje og gass"),
      ...shortcuts
    ].filter(Boolean);

    const dialog = el("dialog", "accounts-search");
    activeDialog = dialog;
    dialog.setAttribute("aria-labelledby", "accounts-search-title");
    const top = el("div", "acs-top");
    const heading = el("h2", "", "Søk i regnskapet");
    heading.id = "accounts-search-title";
    const close = el("button", "acs-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Lukk søk");
    top.append(heading, close);
    const field = el("div", "acs-field");
    const icon = el("span", "acs-search-icon"); icon.setAttribute("aria-hidden", "true");
    const input = el("input");
    input.type = "search";
    input.autocomplete = "off";
    input.placeholder = "Søk etter navn, kapittel eller post";
    input.setAttribute("aria-label", "Søk etter navn, kapittel eller post");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", "acs-list");
    field.append(icon, input);
    const status = el("p", "acs-status");
    status.setAttribute("role", "status");
    const scroll = el("div", "acs-scroll");
    const list = el("div", "acs-list"); list.id = "acs-list"; list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Søkeresultater");
    const more = el("button", "acs-more", "Vis flere treff"); more.type = "button";
    const empty = el("p", "acs-empty", "Prøv et annet navn eller et kapittelnummer, for eksempel 2670.");
    scroll.append(list, empty, more);
    dialog.append(top, field, status, scroll);
    document.body.append(dialog);
    let matches = [], selected = 0, limit = 30;

    function dismiss() {
      if (dialog.open) dialog.close();
      if (activeDialog === dialog) activeDialog = null;
      dialog.remove();
      if (caller instanceof HTMLElement && caller.isConnected) caller.focus({ preventScroll: true });
    }
    function choose(i) {
      const item = matches[i];
      if (!item) return;
      dismiss();
      if (item.action) item.action(); else select(item.row, item.depth);
    }
    function highlight(next, shouldScroll) {
      if (!list.children.length) { input.removeAttribute("aria-activedescendant"); return; }
      const old = list.children[selected]; if (old) old.setAttribute("aria-selected", "false");
      selected = Math.max(0, Math.min(next, list.children.length - 1));
      const node = list.children[selected];
      node.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", node.id);
      if (shouldScroll) node.scrollIntoView({ block: "nearest" });
    }
    function display() {
      list.replaceChildren();
      matches.slice(0, limit).forEach((item, i) => {
        const node = el("div", "acs-hit"); node.id = "acs-hit-" + i;
        node.setAttribute("role", "option"); node.setAttribute("aria-selected", "false");
        const text = el("div", "acs-hit-copy");
        text.append(el("span", "acs-name", item.name), el("span", "acs-meta", item.label + " · " + item.breadcrumbs));
        node.append(text);
        if (item.row) node.append(el("span", "acs-amount", amountLabel(item.value)));
        node.addEventListener("mousedown", e => e.preventDefault());
        node.addEventListener("click", () => choose(i));
        if(item.row)node.append(atlas.rowDot(item.row,item.depth));
        list.append(node);
      });
      empty.hidden = Boolean(matches.length);
      more.hidden = matches.length <= limit;
      const shown = Math.min(matches.length, limit);
      status.textContent = input.value.trim() ? (matches.length ? matches.length + " treff" + (matches.length > shown ? " · viser " + shown : "") : "Ingen treff") : "Snarveier";
      highlight(selected, false);
    }
    function update() {
      matches = input.value.trim() ? rank(entries, input.value) : suggestions;
      selected = 0; limit = 30; scroll.scrollTop = 0; display();
    }
    close.addEventListener("click", dismiss);
    dialog.addEventListener("cancel", e => { e.preventDefault(); dismiss(); });
    dialog.addEventListener("click", e => {
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dismiss();
    });
    input.addEventListener("input", update);
    more.addEventListener("click", () => { const next = limit; limit += 30; display(); highlight(next, true); input.focus({preventScroll: true}); });
    input.addEventListener("keydown", e => {
      if (e.isComposing) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const next = selected + (e.key === "ArrowDown" ? 1 : -1);
        if (next === limit && limit < matches.length) { limit += 30; display(); }
        highlight(next, true);
      }
      if (e.key === "Enter") { e.preventDefault(); choose(selected); }
    });
    dialog.showModal(); update(); input.focus();
  };
})();
