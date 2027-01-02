/* Lee el libro de las NIF desde el PDF de la persona y lo separa en normas y capítulos.
   Se usa igual en el iPhone, el iPad y la Mac. El texto nunca sale del aparato. */
const sinA = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const RN = /^(?:\d{1,3}(?:\.\d{1,2})*|IN\d{1,3}[A-Z]?|BC\d{1,3}[A-Z]?|[A-Z]{1,2}\d{1,3}(?:\.\d+)*)$/;
export const idNIF = s => s.replace(/[\s-]/g, '');
function lineas(items) {
  const L = [];
  for (const i of items) {
    if (!i.str) continue; const x = i.transform[4], y = i.transform[5], h = Math.hypot(i.transform[2], i.transform[3]) || i.height;
    if (!i.str.trim()) { continue }
    let l = L.find(z => Math.abs(z.y - y) < 2.2 || h < 7 && y > z.y && y - z.y < 6 && z.h > 7.5 && x > z.x);
    if (!l) { l = { y, x, h, p: [] }; L.push(l) }
    l.p.push({ x, h, w: i.width, s: i.str, f: i.fontName }); if (h > l.h) l.h = h; if (x < l.x) l.x = x;
  }
  for (const l of L) {
    l.p.sort((a, b) => a.x - b.x); let t = '', fin = null; const c = [];
    for (const k of l.p) {
      if (k.h < 6.2 && l.h > 7.5 && /^\d{1,2}$/.test(k.s.trim())) { continue }
      if (fin !== null) { const g = k.x - fin; if (g > 11 && t) { c.push(t.trim()); t = '' } else if (g > 1.1 && !/\s$/.test(t) && !/^\s/.test(k.s)) t += ' ' }
      t += k.s; fin = k.x + k.w;
    }
    c.push(t.trim()); l.c = c.filter(Boolean); l.t = l.c.join(' ');
  }
  return L.filter(l => l.t).sort((a, b) => b.y - a.y);
}
const txtDe = p => { let t = '', f = null; for (const k of p) { if (f !== null && k.x - f > 1.1 && !/\s$/.test(t) && !/^\s/.test(k.s)) t += ' '; t += k.s; f = k.x + k.w } return t.trim() };
const titulo = s => { const t = s.toLowerCase().replace(/\s+/g, ' ').trim(); return (t[0] || '').toUpperCase() + t.slice(1).replace(/\b(nif|cinif|rif|orI)\b/gi, x => x.toUpperCase()).replace(/\bnif ([a-e])-/gi, (_, a) => 'NIF ' + a.toUpperCase() + '-').replace(/ i(\d)/g, ' I$1') };
export async function leeNIF(doc, avance = () => {}) {
  const N = doc.numPages, libros = []; let anio = '', B = null, it = null, prev = null, futuro = false, parte = 'Cuerpo';
  const abre = (sig, nom) => { const id = idNIF(sig) + (libros.some(b => b.sig === sig) ? 'N' : ''); B = { id, sig, nombre: titulo(nom), items: [], nueva: id.endsWith('N') }; libros.push(B); it = null; prev = null; parte = 'Norma' };
  const pon = (n, h, p) => { const y = B.items.find(z => z.n === n); if (y) { it = y } else { it = { n, h, p: [p], t: [] }; B.items.push(it) } prev = null };
  const une = (a, b) => /[a-zñáéíóúü]-$/.test(a) && /^[a-zñáéíóúü]/.test(b) ? a.slice(0, -1) + b : a + (/ $/.test(a) ? '' : ' ') + b;
  let col = null, G = null, g1 = null, yd = null;
  for (let n = 1; n <= N; n++) {
    const pg = await doc.getPage(n), L = lineas((await pg.getTextContent()).items); pg.cleanup(); if (n % 10 === 0 || n === N) avance(n, N);
    if (!L.length) continue;
    if (n < 8 && !anio) { const m = L.map(l => l.t).join(' ').match(/(?:NIF\)?|Financiera|[Ee]dici[oó]n|enero de)\s*(20\d\d)/); if (m) anio = m[1] }
    const alto = pg.view[3], cab = L.find(l => l.y > alto * .945);
    const m = cab && cab.t.match(/^((?:IN|ON|)IF \d+|NIF [A-E]-\d+),\s*(.+)$/);
    const todo = L.map(l => l.t).join('\n');
    const glos = cab && /^GLOSARIO/.test(cab.t) || /^Glosario\b/i.test(L[0].t) && L[0].h > 12;
    if (glos) { if (B?.sig !== 'Glosario') { B = { id: 'NIFGLO', sig: 'Glosario', nombre: 'Glosario de las NIF', items: [] }; libros.push(B); it = null; prev = null } }
    else if (m) { if (!B || B.sig !== m[1] || B.corte) abre(m[1], m[2]) }
    else { if (B && !/^(?:Norma|Interpretaci[oó]n|Orientaci[oó]n)/.test(L[0].t) && B.sig !== 'Glosario') {} if (B) { B.corte = true; if (B.sig === 'Glosario') B = null } continue }
    if (B.corte && m) delete B.corte;
    if (/Cap[ií]tulo\s*\/\s*Secci[oó]n|(?:[.\uFFFD…]\s?){25}/.test(todo) || L.filter(l => /[\uFFFD…·.]{12}/.test(l.t)).length > 6) continue;
    const C = L.filter(l => l !== cab && l.y > alto * .045 && !/^(\d+\s+)?D\. ?R\. ?©/.test(l.t)); if (!C.length) continue;
    // columna del texto: la más usada
    const cu = {}; for (const l of C) { const q = l.p.find(k => !RN.test(k.s.trim())) || l.p[0]; const r = Math.round(q.x / 2) * 2; cu[r] = (cu[r] || 0) + 1 } const ct = +Object.entries(cu).sort((a, b) => b[1] - a[1])[0][0];
    const mg = Math.min(...C.map(l => l.x)); let yA = null, nota = false;
    for (const l of C) {
      let c = l.c.slice(), num = null; const gr = yA === null ? null : yA - l.y; yA = l.y; const chico = l.h < 8.4; if (l.h < 6.2 && /^\d{1,2}$/.test(l.t)) { yA = null; continue }
      if (B.sig === 'Glosario') {
        const E = ['Concepto', 'Definición', 'Referencia'].map(w => l.p.find(k => k.s.trim() === w)); if (E.every(Boolean)) { col = E.map(k => k.x - 4); g1 = null; continue }
        if (!col) { if (!it) pon('Presentación', '', 'Glosario'); if (l.h < 12) { const a = it.t.at(-1); gr !== null && gr < 12.8 && a ? it.t[it.t.length - 1] = une(a, txtDe(l.p)) : it.t.push(txtDe(l.p)) } continue }
        const [a, b, c3] = [0, 1, 2].map(k => txtDe(l.p.filter(z => z.x >= (k ? col[k] : -9) && z.x < (col[k + 1] ?? 999))));
        if (a) { const k = sinA(a)[0].toUpperCase(); if (g1 !== null && g1 - l.y < 12.3 && G) { const u = it.t[G.i]; it.t[G.i] = une(u, a) } else { if (/[A-Z]/.test(k) && it?.n !== k) pon(k, 'Letra ' + k, 'Glosario'); G = { i: it.t.push('§' + a) - 1, r: [] }; yd = null } g1 = l.y } else if (g1 !== null && g1 - l.y > 12.3) g1 = null;
        if (b && G) { const u = it.t.length - 1; if (u > G.i && !/^[a-z]\)\s/.test(b)) it.t[u] = une(it.t[u], b); else it.t.push(b) }
        if (c3 && G) it.ref = (it.ref || []).concat([[G.i, c3]]);
        continue;
      } else if (!chico && l.p[0].h > 8.4 && RN.test(c[0]) && l.x < mg + 9 && l.x < ct - 8 && (c.length > 1 || l.p.length === 1)) num = c.shift();
      else { const z = c[0].match(/^(\d{2}(?:\.\d{1,2})*|IN\d+|BC\d+)\s+(.+)$/); if (z && l.x < mg + 9 && l.x < ct - 8) { num = z[1]; c[0] = z[2] } }
      const txt = c.join(' ');
      if (!num && /^AP[EÉ]NDICE(S| [A-Z]\b|$)/.test(txt) && l.h > 9.2) { const k = txt.match(/^AP[EÉ]NDICE ([A-Z])\b/); pon(k ? 'Apéndice ' + k[1] : 'Apéndice', '', 'Apéndices'); parte = 'Apéndices'; const r = txt.replace(/^AP[EÉ]NDICES?( [A-Z]\b)?[\s.,:–-]*/, ''); if (r) it.h = titulo(r); continue }
      if (!num && /^INTRODUCCI[OÓ]N$/.test(txt) && !B.items.length) { pon('Introducción', '', 'Introducción'); continue }
      if (!num && /^Bases para (las )?conclusiones/i.test(txt) && l.h > 9.2) { pon('Bases para conclusiones', '', 'Apéndices'); parte = 'Apéndices'; continue }
      const fn = num && l.p[0].f, cab1 = num && l.p.length > 1 && l.p.filter(k => k.s.trim() && k.x > l.p[0].x + 4).every(k => k.f === fn);
      if (num && /^\d{1,3}$/.test(num) && cab1 && parte !== 'Apéndices') { pon(num, titulo(txt), 'Norma'); it.cap = true; prev = { h: true, cap: true, y: l.y }; continue }
      if (num && /^\d/.test(num) && parte !== 'Apéndices' && it && /^\d+$/.test(it.n) && num.split('.')[0] !== it.n && +num.split('.')[0] > +it.n) pon(num.split('.')[0], '', 'Norma');
      if (num && /^BC/.test(num) && it?.n !== 'Bases para conclusiones') { pon('Bases para conclusiones', '', 'Apéndices'); parte = 'Apéndices' }
      if (num && /^IN/.test(num) && !B.items.length) pon('Introducción', '', 'Introducción');
      if (!it) pon('Presentación', '', 'Introducción');
      if (num) { if (!txt) { prev = { num: true, t: false, i: it.t.push(num + ' ') - 1, y: l.y }; continue } it.t.push((cab1 ? '§' : '') + num + ' ' + txt); prev = { h: cab1, i: it.t.length - 1, t: false, y: l.y }; continue }
      // renglón que sigue del título de capítulo
      if (prev?.cap && gr !== null && gr < 13 && !it.t.length) { it.h = titulo(it.h + ' ' + txt); continue }
      const lista = /^(?:[a-zñ]{1,2}\)|[ivx]{1,5}[.)]|\(?[ivxa-z\d]{1,3}\)|[•●▪○–—-])$/.test(c[0]) && c.length > 1 || /^(?:[a-zñ]\)|[ivx]{1,5}\.|[•●▪○])\s/.test(c[0]);
      if (chico && !(c.length > 1 && !/^\d{1,2}$/.test(c[0]))) { it.z ??= []; const q = txt.replace(/^\d{1,2}\s+/, ''); nota && gr !== null && gr < 11 && !/^\d{1,2}\s/.test(txt) && !l.p.some((k, j) => !j && k.h < 6.2) ? it.z[it.z.length - 1] = une(it.z.at(-1), q) : it.z.push(q); nota = true; continue } nota = false;
      const tab = !lista && c.length > 1 && !chico;
      if (tab) { it.t.push('¦' + c.join('¦')); prev = { tab: true, y: l.y }; continue }
      const tit = !chico && l.h > 9.3 && l.p.every(k => k.h > 9.3 || !k.s.trim());
      const sigue = prev && !prev.tab && !lista && it.t.length && gr !== null ? gr < (chico ? 11 : 12.8) && prev.t === tit | 0 : prev && !prev.tab && !prev.h && gr === null && !lista && !tit && !chico && !/[.:;]$/.test(it.t.at(-1)) ? 1 : 0;
      if (sigue && (prev.chico || false) === chico && (!!prev.t === tit)) { const a = it.t.at(-1); it.t[it.t.length - 1] = /[a-zñáéíóúü]-$/.test(a) && /^[a-zñáéíóúü]/.test(txt) ? a.slice(0, -1) + txt : une(a, txt); prev.y = l.y; continue }
      it.t.push((tit ? '§' : '') + (chico ? 'Nota: ' : '') + (lista ? c.join(' ') : txt)); prev = { t: tit, chico, y: l.y };
    }
  }
  const out = libros.map(b => ({ id: b.id, sig: b.sig, nombre: b.nombre, nueva: !!b.nueva, items: b.items.map(x => ({ n: x.n, h: x.h, p: x.p[0], t: x.t.map((v, i) => { const r = (x.ref || []).filter(z => z[0] === i).map(z => z[1]).join(' '); return r ? `${v} (${r})` : v }).concat([...new Set(x.z || [])].map(v => 'Nota: ' + v)).join('\n').replace(/\uFFFD/g, '').replace(/\u00ad/g, '').replace(/ +/g, ' ').trim() })).filter(x => x.t || x.h) })).filter(b => b.items.length);
  return { anio, libros: out };
}
