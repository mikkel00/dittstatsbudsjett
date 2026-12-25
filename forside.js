(() => {
  'use strict';
  const spent = document.getElementById('f-spent'), perSecond = +spent.dataset.second;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const start = Date.now();
  let timer;
  const show = () => { spent.textContent = Math.round((Date.now() - start) / 1000 * perSecond).toLocaleString('nb-NO') + '\u00a0kr'; };
  const run = () => { clearInterval(timer); if (!document.hidden) timer = setInterval(show, calm.matches ? 5000 : 100); };
  document.getElementById('f-live').hidden = false;
  calm.addEventListener('change', run);
  document.addEventListener('visibilitychange', run);
  show(); run();

  const buttons = [...document.querySelectorAll('.f-picks button')];
  const coins = document.querySelectorAll('.f-coins i');
  const note = document.getElementById('f-note'), more = document.getElementById('f-more');
  buttons.forEach((button, i) => {
    button.onclick = () => {
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      coins.forEach(c => c.classList.toggle('dim', !c.classList.contains('k' + i)));
      note.textContent = button.dataset.note;
      more.href = button.dataset.link;
    };
  });
})();
