/* Henter tidsseriene til historikk.html og lagrer dem i historikk_tall.json.
   1. Last ned «Uttrekk bevilgningsregnskap 1999–20xx» (xlsx) fra
      https://www.regjeringen.no/no/tema/okonomi-og-budsjett/statlig-okonomistyring/statsregnskapet/id438868/
   2. node _tools/hent_historikk.js uttrekk.xlsx        (Node 21.2 eller nyere, og nett mot data.ssb.no)
   3. python3 _tools/generate_historikk.py
   Hvilke kapitler som hører til hver post, står i historikk_regler.json: [fra kapittel, til kapittel, fra år, til år]. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const read = f => JSON.parse(fs.readFileSync(path.join(__dirname, f)));

function unzip(buf) {
  let end = buf.length - 22;
  while (buf.readUInt32LE(end) !== 0x06054b50) end--;
  const files = {};
  for (let i = 0, o = buf.readUInt32LE(end + 16); i < buf.readUInt16LE(end + 10); i++) {
    const [name, extra, comment] = [28, 30, 32].map(n => buf.readUInt16LE(o + n));
    files[buf.toString('utf8', o + 46, o + 46 + name)] = { method: buf.readUInt16LE(o + 10), size: buf.readUInt32LE(o + 20), at: buf.readUInt32LE(o + 42) };
    o += 46 + name + extra + comment;
  }
  return name => {
    const f = files[name], start = f.at + 30 + buf.readUInt16LE(f.at + 26) + buf.readUInt16LE(f.at + 28);
    const raw = buf.subarray(start, start + f.size);
    return (f.method ? zlib.inflateRawSync(raw) : raw).toString('utf8');
  };
}

/* Kolonner i uttrekket: A år, B kapittel, D kapittel + post, I regnskap i kroner. */
function accounts(file) {
  const get = unzip(fs.readFileSync(file)), rows = [];
  for (const [, row] of get('xl/worksheets/sheet1.xml').matchAll(/<row [^>]*>(.*?)<\/row>/gs)) {
    const cell = {};
    for (const [, col, attr, body] of row.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) {
      const v = /<v>(.*?)<\/v>/.exec(body || '');
      if (v) cell[col] = /t="s"/.test(attr) ? strings(get)[+v[1]] : v[1];
    }
    if (/^\d{4}$/.test(cell.A) && /^\d{4}$/.test(cell.B || '')) rows.push({ year: +cell.A, ch: +cell.B, post: +cell.D.slice(-2), amount: +(cell.I || 0) });
  }
  return rows;
}
let shared;
function strings(get) {
  return shared ??= [...get('xl/sharedStrings.xml').matchAll(/<si>(.*?)<\/si>/gs)].map(([, s]) => [...s.matchAll(/<t[^>]*>(.*?)<\/t>/gs)].map(t => t[1]).join(''));
}

/* Poster fra 90 og oppover er lån og andre finansposter. De er ikke med, som ellers på siden. */
function series(rows, years, rule, sign) {
  return years.map(year => year < (rule.fra || 0) ? null : Math.round(sign * rows.reduce((sum, r) =>
    r.year === year && r.post < 90 && (rule.post === undefined || r.post === rule.post) &&
    rule.kap.some(([a, b = a, from = 0, to = 9999]) => r.ch >= a && r.ch <= b && year >= from && year <= to) ? sum + r.amount : sum, 0) / 1e5) / 10);
}

async function ssb(table, query) {
  const res = await fetch('https://data.ssb.no/api/v0/no/table/' + table, { method: 'POST', body: JSON.stringify({
    query: Object.entries(query).map(([code, values]) => ({ code, selection: { filter: 'item', values } })), response: { format: 'json-stat2' } }) });
  if (!res.ok) throw new Error(`SSB ${table}: ${res.status}`);
  return (await res.json()).value;
}

(async () => {
  const rows = accounts(process.argv[2]), rules = read('historikk_regler.json');
  const years = [...new Set(rows.map(r => r.year))].sort(), Tid = years.map(String);
  const pick = (side, sign) => Object.fromEntries(Object.entries(rules[side]).map(([id, rule]) => [id, series(rows, years, rule, sign)]));
  const bnp = 'bnpb.nr23_9fn';
  const [bnpLopende, bnpFast, lonn, kpi, produktivitet, folk] = await Promise.all([
    ssb('09189', { Makrost: [bnp], ContentsCode: ['Priser'], Tid }),
    ssb('09189', { Makrost: [bnp], ContentsCode: ['Faste'], Tid }),
    ssb('14858', { ContentsCode: ['Arslonn'], Tid }),
    ssb('14711', { ContentsCode: ['KpiAar'], Tid }),
    ssb('09174', { NACE: ['nr23_6fn'], ContentsCode: ['BruttoprodTimev'], Tid }),
    ssb('06913', { Region: ['0'], ContentsCode: ['Folkemengde'], Tid })]);
  const out = { aar: years, bnpLopende, bnpFast, lonn, kpi, produktivitet, folk, ut: pick('ut', 1), inn: pick('inn', -1) };
  fs.writeFileSync(path.join(__dirname, 'historikk_tall.json'), '{\n' + Object.entries(out).map(([k, v]) =>
    Array.isArray(v) ? `"${k}":${JSON.stringify(v)}` : `"${k}":{\n${Object.entries(v).map(([id, s]) => `"${id}":${JSON.stringify(s)}`).join(',\n')}}`).join(',\n') + '\n}\n');
})();
