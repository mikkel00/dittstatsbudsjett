(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const input = $('#skatt'), total = $('#r-total'), status = $('#r-status'), share = $('#r-share');
  const lines = [...document.querySelectorAll('.r-paper li')];
  const quick = [...document.querySelectorAll('[data-amount]')];
  const number = n => n.toLocaleString('nb-NO');
  const hint = status.textContent;
  let amount = 0;
  function update(value) {
    amount = value;
    let left = amount;
    for (const line of lines) {
      const part = 'rest' in line.dataset ? left : Math.round(amount * line.dataset.share);
      left -= part;
      line.querySelector('b').textContent = number(part);
    }
    total.textContent = number(amount) + '\u00a0kr';
    quick.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.amount === amount)));
    share.disabled = !amount;
    status.textContent = hint;
  }
  const digits = text => Number(text.replace(/\D/g, '').slice(0, 9));
  input.oninput = () => {
    // Keep the caret after the same digit when the thousands separators move.
    const before = input.value.slice(0, input.selectionStart).replace(/\D/g, '').length;
    const value = digits(input.value);
    input.value = value ? number(value) : '';
    let at = 0;
    for (let seen = 0; at < input.value.length && seen < before; at++) if (/\d/.test(input.value[at])) seen++;
    input.setSelectionRange(at, at);
    update(value);
  };
  quick.forEach(b => { b.onclick = () => { input.value = number(+b.dataset.amount); update(+b.dataset.amount); }; });

  async function picture() {
    await Promise.all(['500 34px "Schibsted Grotesk"', '800 34px "Schibsted Grotesk"'].map(f => document.fonts.load(f)));
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 1080; c.height = 1350;
    const text = (t, x, y, font, align = 'left') => { g.font = font + ' "Schibsted Grotesk",Arial,sans-serif'; g.textAlign = align; g.fillText(t, x, y); };
    g.fillStyle = '#c6f24e'; g.fillRect(0, 0, 1080, 1350);
    g.fillStyle = '#0b211b'; text('Hit gikk skatten min', 80, 132, '900 86px');
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(80, 186); g.lineTo(1000, 186); g.lineTo(1000, 1220);
    for (let i = 1; i <= 23; i++) g.lineTo(1000 - i * 40, i % 2 ? 1240 : 1220);
    g.closePath(); g.fill();
    g.fillStyle = g.strokeStyle = '#0b211b'; g.lineWidth = 3; g.setLineDash([12, 9]);
    text('Skattekvittering', 120, 244, '700 30px'); text('Regneeksempel 2025', 960, 244, '700 30px', 'right');
    const rule = y => { g.beginPath(); g.moveTo(120, y); g.lineTo(960, y); g.stroke(); };
    rule(270);
    lines.forEach((line, i) => {
      const y = 324 + i * 57;
      text(line.querySelector('a').textContent, 120, y, '500 34px');
      text(line.querySelector('b').textContent, 960, y, '800 34px', 'right');
    });
    rule(1102);
    text('Totalt', 120, 1172, '900 54px'); text(number(amount) + ' kr', 960, 1172, '900 54px', 'right');
    text('Lag din egen på dittstatsbudsjett.no', 80, 1302, '700 34px');
    return new Promise((done, fail) => c.toBlob(b => b ? done(b) : fail(Error('Tomt bilde')), 'image/png'));
  }
  const touch = matchMedia('(pointer: coarse)').matches;
  const canShare = touch && navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] });
  if (!canShare) share.textContent = 'Last ned som bilde';
  $('.r-share').hidden = false;
  share.onclick = async () => {
    share.disabled = true;
    try {
      const image = await picture();
      if (canShare) {
        await navigator.share({ files: [new File([image], 'skattekvittering.png', { type: 'image/png' })] });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(image); a.download = 'skattekvittering.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        status.textContent = 'Bildet er lastet ned.';
      }
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = 'Bildet kunne ikke lages. Prøv igjen.';
    } finally { share.disabled = !amount; }
  };
  update(digits(input.value));
})();
