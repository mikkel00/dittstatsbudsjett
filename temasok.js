(() => {
  const field = document.querySelector('#temasok');
  const status = document.querySelector('#treff');
  const normalize = s => s.toLowerCase().replace(/ø/g, 'o').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const rows = [...document.querySelectorAll('.directory .topic-row')].map(el =>
    [el, normalize(el.innerText + ' ' + el.dataset.related)]);
  function search() {
    const words = normalize(field.value).trim().split(/\s+/);
    let count = 0;
    for (const [el, text] of rows) {
      el.hidden = !words.every(w => w === 'politi' ? /\bpoliti(?!kk|sk)/.test(text) : text.includes(w));
      if (!el.hidden) ++count;
    }
    for (const s of document.querySelectorAll('.directory section')) {
      s.hidden = !s.querySelector('.topic-row:not([hidden])');
      document.querySelector('.jump a[href="#' + s.id + '"]').hidden = s.hidden;
    }
    status.textContent = count ? count + ' av ' + rows.length + ' temaer' : 'Ingen treff. Prøv et kortere søkeord.';
  }
  field.closest('.topic-filter').hidden = false;
  field.addEventListener('input', search);
  window.addEventListener('pageshow', search);
  search();
})();
