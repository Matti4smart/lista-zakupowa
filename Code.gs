/**
 * KOSZYK - wspólna lista zakupów. Backend w Arkuszu Google.
 *
 * 1. script.google.com > Nowy projekt, wklej cały ten plik, zapisz. Arkusz utworzy się sam.
 * 2. Uruchom funkcję  ustaw  (raz). W dzienniku zobaczysz KLUCZ.
 * 3. Wdróż > Nowe wdrożenie > Aplikacja internetowa
 *      Wykonaj jako: Ja        Kto ma dostęp: Każdy
 * 4. Adres (kończy się na /exec) i KLUCZ wpisz w aplikacji: Ustawienia > Wspólna lista.
 */

var ARKUSZ = 'Dane';
var TYPY = { p: 'produkt', l: 'na liście', b: 'zakup', m: 'ustawienie', z: 'odłożone' };

function ustaw() {
  var stareId = PropertiesService.getScriptProperties().getProperty('ARKUSZ_ID');
  var ss = SpreadsheetApp.getActive() || (stareId ? SpreadsheetApp.openById(stareId) : SpreadsheetApp.create('Koszyk - lista zakupów'));
  var sh = ss.getSheetByName(ARKUSZ) || ss.insertSheet(ARKUSZ);
  sh.getRange('A:G').setNumberFormat('@'); // wszystko jako tekst, bez formuł
  sh.getRange(1, 1, 1, 7).setValues([['klucz', 'rodzaj', 'nazwa', 'kiedy', 'wersja', 'czas', 'dane']]);
  sh.setFrozenRows(1);
  var pr = PropertiesService.getScriptProperties();
  pr.setProperty('ARKUSZ_ID', ss.getId());
  if (!pr.getProperty('KLUCZ')) {
    pr.setProperty('KLUCZ', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40));
  }
  if (!pr.getProperty('REV')) pr.setProperty('REV', '0');
  Logger.log('KLUCZ: ' + pr.getProperty('KLUCZ'));
}

/** Uruchom, jeśli link trafił w niepowołane ręce. Potem połącz telefony od nowa. */
function nowyKlucz() {
  PropertiesService.getScriptProperties().deleteProperty('KLUCZ');
  ustaw();
}

function doGet() {
  return odp_({ ok: true, app: 'koszyk' });
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (x) { return odp_({ ok: false, err: 'json' }); }
  var pr = PropertiesService.getScriptProperties();
  var klucz = pr.getProperty('KLUCZ');
  if (!klucz || body.key !== klucz) return odp_({ ok: false, err: 'klucz' });

  var since = Number(body.since) || 0;
  var zmiany = Array.isArray(body.ch) ? body.ch.slice(0, 300) : [];

  // Nic nowego: odpowiedź bez czytania arkusza
  if (!zmiany.length && Number(pr.getProperty('REV')) === since) {
    return odp_({ ok: true, rev: since, ch: [] });
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return odp_({ ok: false, err: 'zajete' });
  try {
    var rev = Number(pr.getProperty('REV')) || 0;
    var sh = SpreadsheetApp.openById(pr.getProperty('ARKUSZ_ID')).getSheetByName(ARKUSZ);
    var n = sh.getLastRow() - 1;
    var rows = n > 0 ? sh.getRange(2, 1, n, 7).getValues() : [];
    var idx = {};
    rows.forEach(function (r, i) { idx[r[0]] = i; });

    var stare = rows.length, ruszone = {};
    zmiany.forEach(function (c) {
      if (!c || !TYPY[c.t] || typeof c.id !== 'string' || !c.id || c.id.length > 80 || !c.d) return;
      var json = JSON.stringify(c.d);
      if (json.length > 45000) return;
      var k = c.t + '/' + c.id, i = idx[k], u = Number(c.d.u) || 0;
      if (i !== undefined && Number(rows[i][5]) >= u) return; // na serwerze jest nowsze
      var kiedy = c.d.ts ? Utilities.formatDate(new Date(Number(c.d.ts)), 'Europe/Warsaw', 'yyyy-MM-dd HH:mm') : '';
      var row = [k, TYPY[c.t] + (c.d.x ? ' (usunięte)' : ''), String(c.d.n || '').slice(0, 200), kiedy, String(++rev), String(u), json];
      if (i === undefined) { idx[k] = rows.length; rows.push(row); }
      else { rows[i] = row; if (i < stare) ruszone[i] = 1; }
    });
    Object.keys(ruszone).forEach(function (i) {
      sh.getRange(Number(i) + 2, 1, 1, 7).setValues([rows[i]]);
    });
    if (rows.length > stare) {
      var brak = rows.length + 1 - sh.getMaxRows();
      if (brak > 0) sh.insertRowsAfter(sh.getMaxRows(), brak + 200);
      sh.getRange(stare + 2, 1, rows.length - stare, 7).setNumberFormat('@').setValues(rows.slice(stare));
    }
    SpreadsheetApp.flush();
    pr.setProperty('REV', String(rev));

    var out = [];
    rows.forEach(function (r) {
      if (Number(r[4]) > since) {
        var p = String(r[0]).indexOf('/');
        try { out.push({ t: r[0].slice(0, p), id: r[0].slice(p + 1), d: JSON.parse(r[6]) }); } catch (x) {}
      }
    });
    return odp_({ ok: true, rev: rev, ch: out });
  } finally {
    lock.releaseLock();
  }
}

function odp_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
