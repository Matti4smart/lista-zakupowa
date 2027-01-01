'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// "Żółty ser" -> "zolty ser": szukanie bez ogonków i wielkości liter
const norm = s => String(s ?? '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const DZIEN = 864e5;
const PTAK = '<svg viewBox="0 0 24 24"><path d="m5 12 5 5L19 7"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';
const odm = (n, a, b, c) => n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? b : c;
const dni = n => n + ' ' + (n === 1 ? 'dzień' : 'dni');

/* ---------- Dane ----------
   p produkty, l pozycje listy, b zakupy, m ustawienia wspólne, z odłożone podpowiedzi.
   Każdy rekord ma czas zmiany u; przy łączeniu wygrywa nowszy. x = usunięty. */
let R = { p: {}, l: {}, b: {}, m: {}, z: {} };
let brudne = new Set();
let C = { api: '', key: '', rev: 0, sort: 'dzial' };
const czyt = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
R = { ...R, ...czyt('koszyk.r', {}) };
brudne = new Set(czyt('koszyk.d', []));
C = { ...C, ...czyt('koszyk.c', {}) };
let zapisT;
function zapisz() {
  clearTimeout(zapisT); zapisT = 0;
  try {
    localStorage.setItem('koszyk.r', JSON.stringify(R));
    localStorage.setItem('koszyk.d', JSON.stringify([...brudne]));
    localStorage.setItem('koszyk.c', JSON.stringify(C));
  } catch { tost('Brak miejsca w pamięci telefonu. Zmiany mogą się nie zapisać.'); }
}
function put(t, id, d) {
  const old = R[t][id];
  R[t][id] = { ...d, u: Math.max(Date.now(), (old?.u || 0) + 1) };
  brudne.add(t + '/' + id);
  if (!zapisT) zapisT = setTimeout(zapisz, 60);
  zaplanuj(700);
}

const BAZA = {};
for (const [k, s] of Object.entries(START)) s.split(';').forEach(w => {
  const [a, f] = w.split('|'), i = a.indexOf(' '), n = a.slice(i + 1), [code, img] = (f || '').split(':');
  BAZA['s-' + norm(n).replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')] = { n, e: a.slice(0, i), c: k, ...(code ? { code, img: +img } : {}) };
});
const prod = id => R.p[id] ? { ...BAZA[id], ...R.p[id] } : BAZA[id];
const produkty = () => [...new Set([...Object.keys(BAZA), ...Object.keys(R.p)])].filter(id => !prod(id).x).map(id => ({ id, ...prod(id) }));
const naLiscie = id => R.l[id] && !R.l[id].x ? R.l[id] : null;
const dzialy = () => {
  const o = R.m.dzialy?.o || [];
  return [...DZIALY].sort((a, b) => (o.indexOf(a[0]) + 1 || 99) - (o.indexOf(b[0]) + 1 || 99));
};
const ikDz = c => (DZIALY.find(d => d[0] === c) || DZIALY[10])[2];
function zgadnij(tekst) {
  const t = norm(tekst);
  for (const [k, re] of REGULY) if (re.test(t)) return k;
  return 'in';
}

/* ---------- Zdjęcia ----------
   Oryginał (~25 KB) pobierany raz, zmniejszany do 112 px (~3 KB) i trzymany w telefonie. */
const MIN = new Map(); let idb;
const baza = new Promise(ok => {
  try {
    const r = indexedDB.open('koszyk', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('min');
    r.onsuccess = () => ok(idb = r.result); r.onerror = () => ok(null);
  } catch { ok(null); }
});
const minGet = async k => { await baza; return idb && new Promise(ok => { const r = idb.transaction('min').objectStore('min').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(); }); };
const minPut = (k, v) => { try { idb?.transaction('min', 'readwrite').objectStore('min').put(v, k); } catch {} };
async function zmniejsz(blob) {
  const b = await createImageBitmap(blob), N = 112, k = Math.min(b.width, b.height), c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
  g.drawImage(b, (b.width - k) / 2, (b.height - k) / 2, k, k, 0, 0, N, N); b.close?.();
  const w = c.toDataURL('image/webp', .72);
  return w.startsWith('data:image/webp') ? w : c.toDataURL('image/jpeg', .75);
}
const adresS3 = p => { const c = String(p.code).padStart(13, '0'); return `https://openfoodfacts-images.s3.eu-west-3.amazonaws.com/data/${c.slice(0, 3)}/${c.slice(3, 6)}/${c.slice(6, 9)}/${c.slice(9)}/${+p.img}.400.jpg`; };
const kol = []; let wTrakcie = 0; const wKolejce = new Set();
function zdjecie(p) {
  if (p.t) return String(p.t).startsWith('data:image/') ? p.t : null;
  if (!p.code || !p.img || !/^\d{4,24}$/.test(p.code)) return null;
  const k = p.code + ':' + p.img;
  if (MIN.has(k)) return MIN.get(k);
  if (!wKolejce.has(k)) { wKolejce.add(k); kol.push([k, p]); pobieraj(); }
  return null;
}
async function pobieraj() {
  if (wTrakcie >= 4 || !kol.length) return;
  wTrakcie++;
  const [k, p] = kol.shift();
  try {
    let d = await minGet(k);
    if (!d) {
      let r = await fetch(adresS3(p), { signal: AbortSignal.timeout(12000) }).catch(() => null);
      if (!r?.ok && /^https:\/\/images\.openfoodfacts\.org\//.test(p.fu || '')) r = await fetch(p.fu, { signal: AbortSignal.timeout(8000) });
      if (r?.ok) { d = await zmniejsz(await r.blob()); minPut(k, d); }
      else if (!r) wKolejce.delete(k); // brak sieci: spróbuj przy następnym wyświetleniu
    }
    if (d) { MIN.set(k, d); document.querySelectorAll(`[data-f="${CSS.escape(k)}"]`).forEach(x => { x.innerHTML = `<img src="${esc(d)}" alt="">`; }); }
  } catch { wKolejce.delete(k); }
  wTrakcie--; pobieraj();
}
const foto = p => {
  const z = zdjecie(p);
  return `<span class="fot" ${p.code && p.img && !p.t ? `data-f="${esc(p.code + ':' + p.img)}"` : ''} aria-hidden="true">${z ? `<img src="${esc(z)}" alt="">` : esc(p.e || ikDz(p.c))}</span>`;
};

/* ---------- Historia i podpowiedzi ---------- */
const dzienNr = ts => { const d = new Date(ts); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DZIEN); };
function staty() {
  const S = {}, dzis = dzienNr(Date.now());
  for (const b of Object.values(R.b)) if (!b.x) (S[b.p] ??= []).push(b);
  for (const [id, a] of Object.entries(S)) {
    const D = [...new Set(a.map(b => dzienNr(b.ts)))].sort((x, y) => x - y);
    const g = D.slice(1).map((d, i) => d - D[i]).slice(-8).sort((x, y) => x - y);
    const co = g.length ? Math.max(1, Math.round((g[(g.length - 1) >> 1] + g[g.length >> 1]) / 2)) : 0;
    S[id] = { razy: D.length, szt: a.reduce((s, b) => s + (+b.q || 1), 0), co, minelo: dzis - D[D.length - 1] };
  }
  return S;
}
const opisCo = s => s.co ? `zwykle co ${dni(s.co)}, minęło ${s.minelo}` : `kupione raz, ${s.minelo ? dni(s.minelo) + ' temu' : 'dzisiaj'}`;
function podpowiedzi(S) {
  return Object.entries(S).filter(([id, s]) => {
    const p = prod(id), z = R.z[id];
    // po czterech pominiętych cyklach uznajemy, że produktu już nie kupujecie
    return p && !p.x && s.co && !naLiscie(id) && s.minelo / s.co >= .8 && s.minelo / s.co < 5 && !(z && z.do > Date.now());
  }).sort((a, b) => b[1].minelo / b[1].co * Math.log(1 + b[1].razy) - a[1].minelo / a[1].co * Math.log(1 + a[1].razy)).slice(0, 12);
}

/* ---------- Widoki ---------- */
let S = {}, filtr = '', wynikiQ = '', wyniki = null, limitH = 40;
let czeka = 0;
function rysuj() { if (!czeka) czeka = requestAnimationFrame(() => { czeka = 0; S = staty(); rLista(); rDodaj(); rHist(); }); }

function rLista() {
  const L = Object.entries(R.l).filter(([id, l]) => !l.x && prod(id)).map(([id, l]) => ({ id, l, p: prod(id) }));
  const kup = L.filter(i => i.l.d).sort((a, b) => b.l.d - a.l.d), do_ = L.filter(i => !i.l.d);
  const alf = (a, b) => a.p.n.localeCompare(b.p.n, 'pl');
  document.body.classList.toggle('sakupione', kup.length > 0);
  $('#pasek').hidden = !L.length; $('#pasek i').style.width = (L.length ? kup.length / L.length * 100 : 0) + '%';
  $('#stan').textContent = (L.length ? `${kup.length} z ${L.length} w koszyku` : 'Lista jest pusta') + stanSync();
  const rz = ({ id, l, p }) => `<div class="rz ${l.d ? 'kup' : ''}"><button class="cel" role="checkbox" aria-checked="${!!l.d}" data-a="ptak" data-id="${esc(id)}"><span class="ptak">${PTAK}</span>${foto(p)}<span style="flex:1"><b>${esc(p.n)}</b>${l.o || p.m ? `<small>${esc([l.o, p.m].filter(Boolean).join(' · '))}</small>` : ''}</span>${l.q > 1 ? `<span class="ile">${+l.q} szt.</span>` : ''}</button><button class="wiecej" data-a="edytuj" data-id="${esc(id)}" aria-label="Zmień: ${esc(p.n)}">⋮</button></div>`;
  const pod = podpowiedzi(S);
  let h = '';
  if (pod.length) h += `<h2>Pewnie się kończy <span>${pod.length}</span><button class="lnk" data-a="wszystkie">Dodaj wszystkie</button></h2><div class="rol jeden">` + pod.map(([id, s]) => {
    const p = prod(id); return `<div class="pod">${foto(p)}<b>${esc(p.n)}</b><p>${esc(opisCo(s))}</p><div><button class="bt" data-a="niet" data-id="${esc(id)}">Nie teraz</button><button class="bt gl" data-a="dodaj" data-id="${esc(id)}">Dodaj</button></div></div>`;
  }).join('') + '</div>';
  if (do_.length > 1) h += `<div class="rol" style="margin-top:14px" role="group" aria-label="Sortowanie">` + [['dzial', 'Według działów'], ['az', 'A–Z'], ['czas', 'Ostatnio dodane']].map(([k, n]) => `<button class="chip" data-a="sort" data-id="${k}" aria-pressed="${C.sort === k}">${n}</button>`).join('') + '</div>';
  if (C.sort === 'dzial') for (const [k, n] of dzialy()) {
    const g = do_.filter(i => (i.p.c || 'in') === k).sort(alf);
    if (g.length) h += `<h2>${esc(n)} <span>${g.length}</span></h2>` + g.map(rz).join('');
  } else if (do_.length) h += '<div style="height:8px"></div>' + do_.sort(C.sort === 'az' ? alf : (a, b) => (b.l.a || 0) - (a.l.a || 0)).map(rz).join('');
  if (!L.length) h += `<div class="pusto"><strong>Nic do kupienia</strong>Dodaj produkty z katalogu albo wyszukaj po dowolnym fragmencie nazwy.<br><button class="bt gl" data-a="idz">Dodaj produkty</button></div>`;
  else if (!do_.length) h += `<div class="pusto"><strong>Wszystko w koszyku</strong>Zakończ zakupy, żeby zapisać je w historii.</div>`;
  if (kup.length) h += `<h2>W koszyku <span>${kup.length}</span></h2>` + kup.map(rz).join('');
  $('#lw').innerHTML = h;
}

const wierszP = (p, dop) => {
  const jest = p.id && naLiscie(p.id);
  return `<div class="rz"><button class="cel" data-a="${p.id ? 'edytuj' : 'zbazy'}" data-id="${esc(p.id ?? p.nr)}">${foto(p)}<span><b>${esc(p.n)}</b><small>${esc(dop)}</small></span></button><button class="plus ${jest ? 'jest' : ''}" data-a="${p.id ? 'przel' : 'zbazy'}" data-id="${esc(p.id ?? p.nr)}" aria-label="${jest ? 'Zdejmij z listy' : 'Dodaj do listy'}: ${esc(p.n)}">${jest ? PTAK : PLUS}</button></div>`;
};
const nazwaDz = c => (DZIALY.find(d => d[0] === c) || DZIALY[10])[1];
function pasuje(p, tok) { const t = norm(p.n + ' ' + (p.m || '') + ' ' + nazwaDz(p.c)); return tok.every(x => t.includes(x)); }
function rDodaj() {
  const q = $('#q').value.trim(), tok = norm(q).split(/\s+/).filter(Boolean);
  let P = produkty().filter(p => (!filtr || p.c === filtr || (filtr === '*' && S[p.id])) && pasuje(p, tok));
  const waga = p => (S[p.id]?.razy || 0) + (tok.length && tok.every(t => norm(p.n).includes(t)) ? 1000 : 0) + (tok.length && norm(p.n).startsWith(tok[0]) ? 500 : 0);
  P.sort((a, b) => waga(b) - waga(a) || a.n.localeCompare(b.n, 'pl'));
  let h = `<div class="rol" role="group" aria-label="Dział"><button class="chip" data-a="filtr" data-id="" aria-pressed="${!filtr}">Wszystko</button>${Object.keys(S).length ? `<button class="chip" data-a="filtr" data-id="*" aria-pressed="${filtr === '*'}">Kupowane</button>` : ''}` +
    dzialy().map(([k, n]) => `<button class="chip" data-a="filtr" data-id="${k}" aria-pressed="${filtr === k}">${esc(n)}</button>`).join('') + '</div>';
  if (q) h += `<div class="wr" style="margin:10px 0 4px"><button class="bt gl" data-a="szukajb">Szukaj w bazie ze zdjęciami</button><button class="bt" data-a="wlasny">Dodaj „${esc(q)}”</button></div>`;
  if (q && wynikiQ === q && wyniki) {
    h += `<h2>Baza produktów <span>${Array.isArray(wyniki) ? wyniki.length : ''}</span></h2>`;
    h += wyniki === '...' ? '<p class="pusto">Szukam…</p>' : typeof wyniki === 'string' ? `<p class="pusto">${esc(wyniki)}</p>` :
      wyniki.map((p, nr) => wierszP(prod('o' + p.code) && !prod('o' + p.code).x ? { id: 'o' + p.code, ...prod('o' + p.code) } : { ...p, nr }, [p.m, p.lidl ? 'w Lidlu' : ''].filter(Boolean).join(' · ') || nazwaDz(p.c))).join('');
    if (P.length) h += '<h2>Twój katalog</h2>';
  }
  h += P.slice(0, 220).map(p => wierszP(p, S[p.id] ? `${S[p.id].razy}× · ${opisCo(S[p.id])}` : [p.m, nazwaDz(p.c)].filter(Boolean).join(' · '))).join('');
  if (!P.length && !(wynikiQ === q && wyniki)) h += `<div class="pusto"><strong>Nie ma tego w katalogu</strong>Naciśnij „Szukaj w bazie ze zdjęciami” albo dodaj własny produkt.</div>`;
  h += '<p class="zr">Zdjęcia i nazwy: <a href="https://pl.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, licencje ODbL i CC BY-SA.</p>';
  $('#dw').innerHTML = h;
}

function rHist() {
  const B = Object.values(R.b).filter(b => !b.x), T = dzienNr(Date.now());
  if (!B.length) { $('#hw').innerHTML = '<div class="pusto"><strong>Historia zacznie się od pierwszych zakupów</strong>Odhacz produkty i naciśnij „Zakończ zakupy”. Po drugim zakupie tego samego produktu aplikacja policzy, co ile dni go kupujecie.</div>'; return; }
  const okr = (a, b) => { const x = B.filter(z => { const d = T - dzienNr(z.ts); return d >= a && d < b; }); return [x.length, new Set(x.map(z => dzienNr(z.ts))).size]; };
  const [p1, w1] = okr(0, 30), [p0, w0] = okr(30, 60);
  const por = (a, b) => !b ? 'brak wcześniejszych 30 dni do porównania' : a === b ? `tyle samo co w poprzednich 30 dniach` : `${a > b ? '▲' : '▼'} ${Math.abs(a - b)} wobec poprzednich 30 dni (${b})`;
  let h = `<div class="kaf"><div><strong>${w1}</strong><small>${odm(w1, 'dzień', 'dni', 'dni')} z zakupami, ostatnie 30 dni</small><small>${por(w1, w0)}</small></div><div><strong>${p1}</strong><small>${odm(p1, 'pozycja kupiona', 'pozycje kupione', 'pozycji kupionych')}, ostatnie 30 dni</small><small>${por(p1, p0)}</small></div></div>`;
  const tyg = [...Array(8)].map((_, i) => okr((7 - i) * 7, (8 - i) * 7)[0]), mx = Math.max(...tyg, 1);
  h += `<h2>Kupione pozycje tydzień po tygodniu</h2><div class="sl">` + tyg.map((n, i) => { const d = new Date(Date.now() - (7 - i) * 7 * DZIEN - 6 * DZIEN); return `<div><b>${n || ''}</b><i style="height:${n / mx * 68}%"></i>${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}</div>`; }).join('') + '</div><p class="zr" style="padding:6px 0 0">Data to pierwszy dzień tygodnia.</p>';
  const W = Object.entries(S).filter(([id]) => prod(id)).sort((a, b) => b[1].razy - a[1].razy || a[1].minelo - b[1].minelo);
  h += `<h2>Co ile kupujecie <span>${W.length}</span></h2>` + W.slice(0, limitH).map(([id, s]) => {
    const p = prod(id), pr = s.co ? s.minelo / s.co : 0;
    return `<div class="rz"><button class="cel" data-a="edytuj" data-id="${esc(id)}">${foto(p)}<span style="flex:1"><b>${esc(p.n)}</b><small>${s.razy}× · ${esc(opisCo(s))}</small>${s.co ? `<span class="cykl ${pr >= .8 ? 'juz' : ''}" style="display:block"><i style="width:${Math.min(100, pr * 100)}%"></i></span>` : ''}</span></button></div>`;
  }).join('');
  if (W.length > limitH) h += '<button class="bt" style="width:100%;margin-top:14px" data-a="wiecejh">Pokaż więcej</button>';
  h += '<p class="zr">Pasek pokazuje, ile zwykłego odstępu już minęło. Zielony: czas kupić.</p>';
  $('#hw').innerHTML = h;
}

/* ---------- Baza produktów (Open Food Facts) ---------- */
let cacheQ = new Map(), nrSz = 0;
async function szukajBaza(q) {
  const tok = q.toLowerCase().replace(/[^\p{L}\p{N}%,.\s-]/gu, ' ').split(/\s+/).map(t => t.replace(/^[-.,%]+|[-.,%]+$/g, '')).filter(t => t.length > 1).slice(0, 5);
  if (!tok.length) return [];
  const k = tok.join(' ');
  if (cacheQ.has(k)) return cacheQ.get(k);
  const pyt = async (t, n) => {
    const l = t.map(x => /^[\p{L}\p{N}]+$/u.test(x) ? `(${x}* OR brands:"xx:${x}")` : `"${x}"`).join(' ') + ' countries:"en:poland"';
    const r = await fetch('https://search.openfoodfacts.org/search?langs=pl,en&page_size=' + n + '&q=' + encodeURIComponent(l), { signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error(r.status);
    return (await r.json()).hits || [];
  };
  let H = await pyt(tok, 40);
  if (H.length < 5 && tok.length > 1) H = H.concat(await pyt([tok.reduce((a, b) => b.length > a.length ? b : a)], 40));
  const byl = new Set(), w = [];
  for (const h of H) {
    const code = String(h.code || ''), n = String(h.product_name_pl || h.product_name || '').trim();
    if (!n || byl.has(code) || !/^\d{4,24}$/.test(code)) continue;
    byl.add(code);
    const f = h.images?.selected?.front, z = f && (f.pl || f.en || Object.values(f)[0]);
    const m = [].concat(h.brands || []).map(b => String(b).replace(/^\w\w:/, '').replace(/-/g, ' ')).filter(Boolean);
    const lidl = /lidl|pilos|milbona|pikok|vemondo|snack day|solevita|freeway|crownfield|chef select|kania|alesto|belbake|golden sun|vitasia|saguaro|w5|cien|formil/.test(norm([m, h.stores].join(' ')));
    const p = { code, n: n.slice(0, 90), m: [m[0], h.quantity].filter(Boolean).join(', ').slice(0, 60), c: zgadnij(n + ' ' + [].concat(h.categories || []).join(' ')), lidl };
    if (z?.imgid) { p.img = +z.imgid; if (h.image_front_small_url) p.fu = String(h.image_front_small_url); }
    const t = norm(p.n + ' ' + p.m), traf = tok.filter(x => t.includes(norm(x))).length;
    w.push([traf * 10 + (lidl ? 4 : 0) + (p.img ? 3 : 0), p]);
  }
  const out = w.sort((a, b) => b[0] - a[0]).slice(0, 24).map(x => x[1]);
  cacheQ.set(k, out);
  return out;
}
async function pokazBaze() {
  const q = $('#q').value.trim(); if (!q) return;
  const nr = ++nrSz; wynikiQ = q; wyniki = '...'; rDodaj();
  let w;
  try { w = await szukajBaza(q); if (!w.length) w = 'Baza nie zna tego produktu. Dodaj go jako własny, zdjęcie możesz zrobić sam.'; }
  catch { w = navigator.onLine === false ? 'Brak internetu. Dodaj produkt jako własny, zdjęcie dobierzesz później.' : 'Baza zdjęć teraz nie odpowiada. Spróbuj za chwilę albo dodaj produkt jako własny.'; }
  if (nr === nrSz) { wyniki = w; rDodaj(); }
}
function zBazy(p) {
  const id = 'o' + p.code, { lidl, ...d } = p;
  if (!prod(id) || prod(id).x) put('p', id, d);
  return id;
}

/* ---------- Akcje ---------- */
function dodaj(id, cicho) {
  if (naLiscie(id)) return;
  put('l', id, { n: prod(id).n, q: 1, a: Date.now() });
  if (!cicho) tost(`Dodano: ${prod(id).n}`, () => zdejmij(id));
  rysuj();
}
function zdejmij(id) { if (R.l[id]) put('l', id, { ...R.l[id], x: 1 }); rysuj(); }
// Identyfikator zakupu wynika z produktu i chwili odhaczenia, więc dwa telefony nie policzą go podwójnie.
function archiwizuj(ids) {
  const cof = [];
  for (const id of ids) {
    const l = R.l[id]; if (!l?.d) continue;
    const b = id + '@' + l.d;
    put('b', b, { n: prod(id)?.n, p: id, q: l.q || 1, ts: l.d });
    put('l', id, { ...l, x: 1 });
    cof.push([id, l, b]);
  }
  rysuj(); return cof;
}
const starocie = () => { const s = Object.keys(R.l).filter(id => !R.l[id].x && R.l[id].d && Date.now() - R.l[id].d > DZIEN / 2); if (s.length) archiwizuj(s); };

const A = {
  ptak(id) { const l = naLiscie(id); if (l) { put('l', id, { ...l, d: l.d ? 0 : Date.now() }); navigator.vibrate?.(12); rysuj(); } },
  dodaj(id) { dodaj(id); }, przel(id) { naLiscie(id) ? zdejmij(id) : dodaj(id); },
  zbazy(nr) { dodaj(zBazy(wyniki[+nr])); },
  wszystkie() { const p = podpowiedzi(S).map(x => x[0]); p.forEach(id => dodaj(id, 1)); tost(`Dodano ${p.length} ${odm(p.length, 'produkt', 'produkty', 'produktów')}`, () => p.forEach(zdejmij)); },
  niet(id) { put('z', id, { do: Date.now() + Math.max(2, Math.ceil((S[id]?.co || 6) / 3)) * DZIEN }); rysuj(); },
  sort(k) { C.sort = k; zapisz(); rysuj(); },
  filtr(k) { filtr = k; rDodaj(); },
  idz() { widok('dodaj'); if (innerWidth >= 900) $('#q').focus(); },
  szukajb: pokazBaze,
  wlasny() { const n = $('#q').value.trim(); if (!n) return; const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); put('p', id, { n: n[0].toUpperCase() + n.slice(1, 90), c: filtr.length === 2 ? filtr : zgadnij(n) }); $('#q').value = ''; dodaj(id); },
  koniec() {
    const c = archiwizuj(Object.keys(R.l).filter(id => !R.l[id].x && R.l[id].d));
    if (c.length) tost(`Zapisano zakupy: ${c.length} ${odm(c.length, 'pozycja', 'pozycje', 'pozycji')}`, () => { c.forEach(([id, l, b]) => { put('l', id, l); put('b', b, { ...R.b[b], x: 1 }); }); rysuj(); });
  },
  wiecejh() { limitH += 60; rHist(); },
  zamknij() { $('#dlg').close(); },
  edytuj: edytuj,
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b) { A[b.dataset.a]?.(b.dataset.id, b); return; }
  if (e.target === $('#dlg')) $('#dlg').close();
});
function widok(w) { document.body.dataset.w = w; document.querySelectorAll('nav button').forEach(b => b.dataset.w === w ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); if (innerWidth < 900) scrollTo(0, 0); }
document.querySelectorAll('nav button').forEach(b => b.onclick = () => widok(b.dataset.w));
$('#q').oninput = () => { if ($('#q').value.trim() !== wynikiQ) wyniki = null; rDodaj(); };
$('#sf').onsubmit = e => { e.preventDefault(); $('#q').blur(); pokazBaze(); };

let tT;
function tost(t, cofnij) {
  const x = $('#tost'); clearTimeout(tT);
  x.textContent = t; x.style.paddingRight = cofnij ? '' : '16px';
  if (cofnij) { const b = document.createElement('button'); b.textContent = 'Cofnij'; b.onclick = () => { x.hidden = true; cofnij(); }; x.append(b); }
  x.hidden = false; tT = setTimeout(() => x.hidden = true, cofnij ? 5000 : 3500);
}
function okno(t, h) { $('#dtyt').textContent = t; $('#dtr').innerHTML = h; if (!$('#dlg').open) $('#dlg').showModal(); $('#dtr').scrollTop = 0; }

/* ---------- Karta produktu ---------- */
let edId = null;
function edytuj(id) {
  edId = id;
  const p = prod(id), l = naLiscie(id), s = S[id];
  const os = Object.entries(R.b).filter(([, b]) => !b.x && b.p === id).sort((a, b) => b[1].ts - a[1].ts).slice(0, 6);
  okno(p.n, `
   ${l ? `<div class="wr"><span style="flex:1;font-weight:600">Ile kupić</span><div class="krok"><button class="plus" data-a="mn" aria-label="Mniej"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button><b id="eq">${+l.q || 1}</b><button class="plus" data-a="wi" aria-label="Więcej">${PLUS}</button></div></div>
   <label>Dopisek na liście<input id="eo" maxlength="80" value="${esc(l.o || '')}" placeholder="np. bez laktozy, duże opakowanie"></label>` : ''}
   <label>Nazwa<input id="en" maxlength="90" value="${esc(p.n)}"></label>
   <label>Dział<select id="ec">${dzialy().map(([k, n]) => `<option value="${k}" ${k === p.c ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
   <div class="wr">${foto(p)}<button class="bt" data-a="fbaza">Zdjęcie z bazy</button><button class="bt" data-a="fplik">Własne zdjęcie</button></div>
   <div id="fw"></div>
   ${s ? `<h4>Historia</h4><p>Kupione ${s.razy}×, ${esc(opisCo(s))}.</p><p>${os.map(([, b]) => new Date(b.ts).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' }) + (b.q > 1 ? ` (${+b.q} szt.)` : '')).join(', ')}</p>` : ''}
   <div class="wr">${l ? '<button class="bt" data-a="ezd">Zdejmij z listy</button>' : '<button class="bt gl" data-a="edo">Dodaj do listy</button>'}<button class="bt zl" data-a="eus">Usuń z katalogu</button></div>`);
}
const zmP = d => { const { id, ...o } = { ...R.p[edId] }; put('p', edId, { ...prod(edId), ...o, ...d }); rysuj(); };
$('#dtr').addEventListener('change', e => {
  const v = e.target.value.trim();
  if (e.target.id === 'en' && v) { zmP({ n: v }); $('#dtyt').textContent = v; }
  if (e.target.id === 'ec') zmP({ c: v });
  if (e.target.id === 'eo' && naLiscie(edId)) { put('l', edId, { ...R.l[edId], o: v }); rysuj(); }
});
const ile = k => { const l = naLiscie(edId); if (l) { const q = Math.min(99, Math.max(1, (+l.q || 1) + k)); put('l', edId, { ...l, q }); $('#eq').textContent = q; rysuj(); } };
Object.assign(A, {
  mn: () => ile(-1), wi: () => ile(1),
  ezd() { const id = edId; zdejmij(id); $('#dlg').close(); tost('Zdjęto z listy', () => { put('l', id, { ...R.l[id], x: 0 }); rysuj(); }); },
  edo() { dodaj(edId); $('#dlg').close(); },
  eus() { const id = edId, st = prod(id), l = naLiscie(id); put('p', id, { ...st, x: 1 }); zdejmij(id); $('#dlg').close(); tost('Usunięto z katalogu', () => { put('p', id, { ...st, x: 0 }); if (l) put('l', id, l); rysuj(); }); },
  fplik() { $('#plik').value = ''; $('#plik').click(); },
  async fbaza() {
    const id = edId, fw = $('#fw'); fw.innerHTML = '<p>Szukam zdjęć…</p>';
    try {
      const w = (await szukajBaza(prod(id).n)).filter(p => p.img);
      if (edId !== id) return;
      A.wybf = nr => { const p = w[+nr]; zmP({ code: p.code, img: p.img, fu: p.fu || '', t: '' }); edytuj(id); };
      fw.innerHTML = w.length ? `<div class="siat">${w.map((p, i) => `<button data-a="wybf" data-id="${i}">${foto(p)}<span>${esc(p.n)}</span></button>`).join('')}</div>` : '<p>Nie znalazłem zdjęcia. Zmień nazwę na dokładniejszą albo zrób własne.</p>';
    } catch { fw.innerHTML = '<p>Baza zdjęć teraz nie odpowiada. Spróbuj za chwilę.</p>'; }
  },
});
$('#plik').onchange = async e => {
  const f = e.target.files[0], id = edId; if (!f) return;
  try { const t = await zmniejsz(f); edId = id; zmP({ t }); edytuj(id); } catch { tost('Nie udało się odczytać tego zdjęcia.'); }
};

/* ---------- Synchronizacja ---------- */
let syncT, trwa = false, blad = '', pusty = 0;
const stanSync = () => !C.api ? '' : blad ? ' · ' + blad : brudne.size ? ' · zapisuję…' : ' · wspólna lista';
function zaplanuj(ms) { if (C.api) { clearTimeout(syncT); syncT = setTimeout(sync, ms); } }
async function sync() {
  if (!C.api || trwa) return;
  trwa = true; clearTimeout(syncT);
  const api = C.api, wys = [...brudne].slice(0, 200).map(k => { const i = k.indexOf('/'), t = k.slice(0, i), id = k.slice(i + 1); return { t, id, d: R[t]?.[id] }; }).filter(c => c.d);
  const bylBlad = blad, byloBr = brudne.size;
  try {
    const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: C.key, since: C.rev, ch: wys }), signal: AbortSignal.timeout(25000) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.err);
    if (api !== C.api) return;
    for (const c of wys) if (R[c.t][c.id]?.u === c.d.u) brudne.delete(c.t + '/' + c.id);
    let zm = 0;
    for (const c of j.ch) { const m = R[c.t]?.[c.id]; if (R[c.t] && (!m || c.d.u > m.u)) { R[c.t][c.id] = c.d; brudne.delete(c.t + '/' + c.id); zm++; } }
    C.rev = j.rev; blad = ''; pusty = zm || wys.length ? 0 : pusty + 1;
    if (zm || wys.length) zapisz();
    if (zm || bylBlad || byloBr) rysuj();
  } catch (e) {
    blad = e.message === 'klucz' ? 'zły klucz, połącz ponownie' : 'offline, zapiszę później'; pusty++;
    if (blad !== bylBlad) rysuj();
  } finally {
    trwa = false;
    // co 6 s, gdy coś się dzieje; rzadziej, gdy spokój; wcale, gdy aplikacja w tle
    if (!document.hidden) zaplanuj(brudne.size && !blad ? 300 : pusty < 20 ? 6000 : 30000);
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (zapisT) zapisz(); if (brudne.size) sync(); } else { pusty = 0; starocie(); sync(); rysuj(); ekranOn && blokada(); } });
addEventListener('pagehide', () => { if (zapisT) zapisz(); });
addEventListener('online', () => { pusty = 0; sync(); rysuj(); });
addEventListener('pointerdown', () => { if (pusty >= 20) { pusty = 0; zaplanuj(100); } });

const zaszyfr = o => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const odszyfr = s => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')));
const dobryApi = u => /^https:\/\/script\.google\.com\/(a\/)?macros\/[\w./-]+\/exec$/.test(u) || (/^http:\/\/localhost[:/]/.test(u) && location.hostname === 'localhost');
function polacz(api, key) {
  C.api = api; C.key = key; C.rev = 0; blad = '';
  for (const t in R) for (const id in R[t]) brudne.add(t + '/' + id);
  zapisz(); sync(); rysuj();
}
const linkZapr = () => location.href.split('#')[0] + '#p=' + zaszyfr([C.api, C.key]);
async function wyslij(d) { try { if (navigator.share) { await navigator.share(d); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText([d.text, d.url].filter(Boolean).join('\n')); tost('Skopiowano. Wklej do wiadomości.'); } catch { okno('Skopiuj i wyślij', `<label>Treść<input readonly value="${esc([d.text, d.url].filter(Boolean).join(' '))}"></label>`); } }
function tekstListy() {
  let t = 'Lista zakupów:';
  for (const [k, n] of dzialy()) { const g = Object.keys(R.l).filter(id => naLiscie(id) && !R.l[id].d && (prod(id).c || 'in') === k); if (g.length) t += `\n\n${n}\n` + g.map(id => `- ${prod(id).n}${R.l[id].q > 1 ? ' x' + R.l[id].q : ''}${R.l[id].o ? ' (' + R.l[id].o + ')' : ''}`).join('\n'); }
  return t;
}
$('#udo').onclick = () => okno('Udostępnij', (C.api ? `<h4>Wspólna lista na żywo</h4><p>Druga osoba otwiera link raz i od tej pory widzicie tę samą listę. Kto ma ten link, ten widzi i zmienia listę, więc wyślij go tylko domownikom.</p><button class="bt gl" data-a="zapros">Wyślij zaproszenie</button>` : `<h4>Wspólna lista na żywo</h4><p>Najpierw połącz aplikację z Arkuszem Google. Robi się to raz.</p><button class="bt gl" data-a="ustaw">Połącz z arkuszem</button>`) + `<h4>Sama treść listy</h4><p>Zwykły tekst do wysłania SMS-em albo komunikatorem.</p><button class="bt" data-a="tekst">Wyślij jako tekst</button>`);
let instal = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instal = e; });
function ustawienia() {
  okno('Ustawienia', `
  ${instal ? '<button class="bt gl" data-a="instal">Zainstaluj na tym urządzeniu</button>' : ''}
  <h4>Wspólna lista</h4>
  ${C.api ? `<p>Połączono z Arkuszem Google. ${blad ? 'Stan: ' + esc(blad) + '.' : brudne.size ? `Do wysłania: ${brudne.size}.` : 'Wszystko zapisane.'}</p><div class="wr"><button class="bt" data-a="udo">Zaproś domownika</button><button class="bt zl" data-a="rozlacz">Rozłącz</button></div>` :
    `<p>Masz link z zaproszeniem? Wklej go tutaj.</p><label>Link z zaproszeniem<input id="ul" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="https://…/#p=…"></label><button class="bt gl" data-a="zlinku">Dołącz do wspólnej listy</button><p>Albo połącz pierwsze urządzenie adresem i kluczem z Apps Script.</p><label>Adres aplikacji internetowej (kończy się na /exec)<input id="ua" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec"></label><label>Klucz<input id="uk" autocomplete="off"></label><button class="bt" data-a="polacz">Połącz</button>`}
  <h4>Kolejność działów w Twoim sklepie</h4>
  <div>${dzialy().map(([k, n], i, a) => `<div class="rz" style="min-height:52px"><span style="flex:1">${esc(n)}</span><button class="plus" data-a="gora" data-id="${k}" ${i ? '' : 'disabled style="opacity:.3"'} aria-label="${esc(n)} wyżej"><svg viewBox="0 0 24 24"><path d="m6 14 6-6 6 6"/></svg></button><button class="plus" data-a="dolu" data-id="${k}" ${i < a.length - 1 ? '' : 'disabled style="opacity:.3"'} aria-label="${esc(n)} niżej"><svg viewBox="0 0 24 24"><path d="m6 10 6 6 6-6"/></svg></button></div>`).join('')}</div>`);
}
const przes = (k, o) => { const a = dzialy().map(d => d[0]), i = a.indexOf(k), j = i + o; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; put('m', 'dzialy', { o: a }); const y = $('#dtr').scrollTop; ustawienia(); $('#dtr').scrollTop = y; rysuj(); };
$('#ust').onclick = ustawienia;
Object.assign(A, {
  ustaw: ustawienia, udo: () => $('#udo').click(), gora: k => przes(k, -1), dolu: k => przes(k, 1),
  zapros: () => wyslij({ title: 'Lista zakupowa', text: 'Nasza wspólna lista zakupów. Otwórz i zainstaluj:', url: linkZapr() }),
  tekst: () => wyslij({ text: tekstListy() }),
  async instal() { instal.prompt(); await instal.userChoice; instal = null; $('#dlg').close(); },
  zlinku() {
    const m = $('#ul').value.match(/#p=([\w-]+)/);
    try { const [a, k] = odszyfr(m[1]); if (!dobryApi(a) || !k) throw 0; polacz(a, k); $('#dlg').close(); tost('Połączono ze wspólną listą'); }
    catch { tost('To nie wygląda na link z zaproszeniem. Skopiuj go w całości.'); }
  },
  polacz() { const a = $('#ua').value.trim(), k = $('#uk').value.trim(); if (!dobryApi(a)) return tost('Adres powinien zaczynać się od https://script.google.com i kończyć na /exec'); if (!k) return tost('Wklej klucz z dziennika Apps Script'); polacz(a, k); $('#dlg').close(); tost('Łączę z arkuszem…'); },
  rozlacz() { C.api = C.key = ''; C.rev = 0; blad = ''; zapisz(); rysuj(); $('#dlg').close(); tost('Rozłączono. Lista została na tym urządzeniu.'); },
  dolacz() { const [a, k] = A._zap; polacz(a, k); $('#dlg').close(); tost('Połączono ze wspólną listą'); },
});
function zaproszenie() {
  const m = location.hash.match(/^#p=([\w-]+)$/); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const [a, k] = odszyfr(m[1]);
    if (!dobryApi(a) || !k) throw 0;
    if (C.api === a && C.key === k) return;
    A._zap = [a, k];
    okno('Wspólna lista zakupów', '<p>Ktoś zaprasza Cię do wspólnej listy. To, co masz teraz na swojej liście, zostanie do niej dołączone.</p><button class="bt gl" data-a="dolacz">Dołącz</button>');
  } catch { tost('Ten link do listy jest uszkodzony. Poproś o nowy.'); }
}
addEventListener('hashchange', zaproszenie);

/* ---------- Ekran bez wygaszania ---------- */
let ekranOn = false, wl = null;
async function blokada() { try { wl = await navigator.wakeLock.request('screen'); return true; } catch { return false; } }
$('#ekran').onclick = async () => {
  if (ekranOn) { ekranOn = false; wl?.release(); tost('Ekran wygasza się normalnie'); }
  else { ekranOn = await blokada(); tost(ekranOn ? 'Ekran nie zgaśnie podczas zakupów' : 'To urządzenie nie pozwala zablokować wygaszania'); }
  $('#ekran').setAttribute('aria-pressed', ekranOn);
};
if (!navigator.wakeLock) $('#ekran').hidden = true;

/* ---------- Start ---------- */
addEventListener('storage', e => { if (e.key === 'koszyk.r') { R = { ...R, ...czyt('koszyk.r', {}) }; brudne = new Set(czyt('koszyk.d', [])); C = { ...C, ...czyt('koszyk.c', {}) }; rysuj(); } });
widok('lista'); starocie(); rysuj(); zaproszenie(); sync();
if (location.protocol.startsWith('http') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.();
