// Nabootsing van Google Apps Script (alleen wat Code.gs gebruikt), om het echte script lokaal te testen.
// Gedraagt zich zoals Sheets: tekst die op een getal of datum lijkt wordt omgezet, tenzij de cel "@" (platte tekst) is.
const vm = require('vm');
const fs = require('fs');

class Range {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
  _each(f) { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) f(this.r + i, this.c + j, i, j); return this; }
  getValues() { const o = []; for (let i = 0; i < this.nr; i++) { const rij = []; for (let j = 0; j < this.nc; j++) rij.push(this.sh._get(this.r + i, this.c + j)); o.push(rij); } return o; }
  getValue() { return this.sh._get(this.r, this.c); }
  getDisplayValues() { return this.getValues().map(r => r.map(v => v instanceof Date ? v.toISOString() : String(v))); }
  setValues(v) {
    if (v.length !== this.nr || v.some(r => r.length !== this.nc)) throw new Error('Het aantal rijen of kolommen in de gegevens komt niet overeen met het bereik (' + v.length + 'x' + (v[0] || []).length + ' tegen ' + this.nr + 'x' + this.nc + ')');
    return this._each((r, c, i, j) => this.sh._set(r, c, v[i][j]));
  }
  setValue(v) { return this._each((r, c) => this.sh._set(r, c, v)); }
  setNumberFormat(f) { return this._each((r, c) => { this.sh.fmt[r + ':' + c] = f; }); }
  setNumberFormats() { return this; }
  setFontWeight() { return this; } setBackground() { return this; } setFontColor() { return this; } setWrap() { return this; } setNote() { return this; }
  setDataValidation() { return this; } setHorizontalAlignment() { return this; } setVerticalAlignment() { return this; }
  clearContent() { return this._each((r, c) => { if (this.sh.d[r - 1]) this.sh.d[r - 1][c - 1] = ''; }); }
  getRow() { return this.r; } getColumn() { return this.c; } getNumRows() { return this.nr; } getNumColumns() { return this.nc; }
}
function kolNr(s) { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n; }
class Sheet {
  constructor(ss, naam) { this.ss = ss; this.naam = naam; this.d = []; this.fmt = {}; this.colFmt = {}; this.max = 1000; }
  getName() { return this.naam; } setName(n) { this.naam = n; return this; }
  _fmt(r, c) { return this.fmt[r + ':' + c] || this.colFmt[c] || ''; }
  _get(r, c) { const v = (this.d[r - 1] || [])[c - 1]; return v === undefined || v === null ? '' : v; }
  _set(r, c, v) {
    while (this.d.length < r) this.d.push([]);
    const f = this._fmt(r, c);
    if (typeof v === 'string' && f !== '@') {
      if (v.startsWith("'")) v = v.slice(1);
      else if (/^-?\d+([.,]\d+)?$/.test(v)) v = Number(v.replace(',', '.'));          // "054" wordt 54, net als in Sheets
      else if (/^\d{4}-\d{2}-\d{2}$/.test(v)) v = new Date(v + 'T00:00:00');
    }
    if (v === undefined || v === null) v = '';
    this.d[r - 1][c - 1] = v;
  }
  getLastRow() { for (let i = this.d.length; i > 0; i--) if ((this.d[i - 1] || []).some(v => v !== '' && v !== undefined && v !== null)) return i; return 0; }
  getLastColumn() { return this.d.reduce((m, r) => { for (let j = r.length; j > 0; j--) if (r[j - 1] !== '' && r[j - 1] !== undefined && r[j - 1] !== null) return Math.max(m, j); return m; }, 0); }
  getMaxRows() { return this.max; } getMaxColumns() { return 26; }
  insertRowsAfter(r, n) { this.max += n; return this; } insertColumnsAfter() { return this; }
  appendRow(rij) { const r = this.getLastRow() + 1; rij.forEach((v, j) => this._set(r, j + 1, v)); return this; }
  setFrozenRows() { return this; } setFrozenColumns() { return this; } autoResizeColumns() { return this; } setColumnWidth() { return this; } setTabColor() { return this; } hideColumns() { return this; }
  getRange(a, b, c, d) {
    if (typeof a === 'string') {
      const m = /^([A-Z]+)(\d*)(?::([A-Z]+)(\d*))?$/.exec(a); const c1 = kolNr(m[1]), c2 = m[3] ? kolNr(m[3]) : c1;
      if (!m[2]) { const self = this; const R = new Range(this, 1, c1, Math.max(this.getLastRow(), 1), c2 - c1 + 1); R.setNumberFormat = (f) => { for (let k = c1; k <= c2; k++) self.colFmt[k] = f; return R; }; return R; }
      const r1 = +m[2], r2 = m[4] ? +m[4] : r1; return new Range(this, r1, c1, r2 - r1 + 1, c2 - c1 + 1);
    }
    if (a < 1 || b < 1 || (c !== undefined && c < 1) || (d !== undefined && d < 1)) throw new Error('De coördinaten van het bereik liggen buiten het blad (' + [a, b, c, d] + ')');
    return new Range(this, a, b, c === undefined ? 1 : c, d === undefined ? 1 : d);
  }
  getDataRange() { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
  deleteRow(r) { this.d.splice(r - 1, 1); return this; }
  deleteRows(r, n) { this.d.splice(r - 1, n); return this; }
}
class Spreadsheet {
  constructor() { this.sheets = []; }
  getSheetByName(n) { return this.sheets.find(s => s.naam === n) || null; }
  insertSheet(n) { const s = new Sheet(this, n); this.sheets.push(s); return s; }
  getSheets() { return this.sheets; } deleteSheet(s) { this.sheets = this.sheets.filter(x => x !== s); }
  getId() { return 'nep'; } getUrl() { return 'https://docs.google.com/spreadsheets/d/nep'; }
}

function maak(codePad, opties) {
  opties = opties || {};
  const ss = opties.ss || new Spreadsheet();
  const stat = { slaap: 0, bestanden: [], lezen: 0 };
  const cache = {};
  const mappen = {};
  class Map_ { constructor(n) { this.n = n; this.sub = {}; this.f = []; } getFoldersByName(n) { const s = this.sub[n]; let k = 0; return { hasNext: () => !!s && k === 0, next: () => { k = 1; return s; } }; } createFolder(n) { return this.sub[n] = new Map_(n); } createFile(b) { const id = 'foto' + (stat.bestanden.length + 1); stat.bestanden.push({ id, map: this.n, naam: b.naam, grootte: b.data.length, mime: b.mime, data: b.data }); return { getId: () => id, setSharing() { } }; } }
  const wortel = new Map_('wortel');
  const ctx = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getActive: () => ss, flush() { }, newDataValidation: () => { const o = {}; ['requireValueInList', 'setAllowInvalid', 'setHelpText', 'requireValueInRange', 'build'].forEach(k => o[k] = () => o); return o; } },
    Utilities: {
      getUuid: () => require('crypto').randomUUID(),
      sleep: (ms) => { stat.slaap += ms; }, base64Decode: (s) => Buffer.from(s, 'base64'), newBlob: (data, mime, naam) => ({ data, mime, naam }),
      formatDate: (d, tz, f) => { const p = new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).reduce((o, x) => (o[x.type] = x.value, o), {}); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); }
    },
    Session: { getScriptTimeZone: () => 'Europe/Amsterdam' },
    LockService: { getScriptLock: () => ({ waitLock() { if (opties.slotVast) throw new Error('Lock timeout: another process was holding the lock for too long.'); }, releaseLock() { }, tryLock: () => true }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return this; }, getContent() { return t; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; }, removeAll: (ks) => ks.forEach(k => delete cache[k]) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => mappen[k] || null, setProperty: (k, v) => { mappen[k] = v; }, deleteProperty: (k) => { delete mappen[k]; } }) },
    DriveApp: { Access: { ANYONE_WITH_LINK: 1 }, Permission: { VIEW: 1 }, getFoldersByName: (n) => wortel.getFoldersByName(n), createFolder: (n) => wortel.createFolder(n) },
    Logger: { log() { } }
  };
  vm.createContext(ctx);
  // Datums moeten uit dezelfde "wereld" komen als de test, anders werkt instanceof Date niet
  ctx.Date = Date; ctx.Math = Math; ctx.JSON = JSON; ctx.Array = Array; ctx.Object = Object; ctx.String = String; ctx.Number = Number; ctx.RegExp = RegExp; ctx.Error = Error;
  vm.runInContext(fs.readFileSync(codePad, 'utf8'), ctx, { filename: codePad });
  return {
    ctx, ss, stat, opties,
    get: (p) => JSON.parse(ctx.doGet({ parameter: p }).getContent()),
    post: (body) => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).getContent()),
    run: (fn, ...a) => vm.runInContext(fn, ctx)(...a),
    tab: (n) => { const s = ss.getSheetByName(n); return s ? s.getDataRange().getValues() : null; }
  };
}
module.exports = { maak, Spreadsheet, Sheet };
