// Test het script voor de Google Sheet in een nagebootste omgeving. Gebruik: node tests/test_script.js
const path=require('path'), {maak}=require('./gas.js'), R=path.join(__dirname,'..')+'/';
const NIEUW=R+'apps-script/Code-versie-6.gs', OUD=R+'apps-script/Code.gs';
let goed=0,fout=0; const ok=(n,c,x)=>{ c?goed++:fout++; console.log((c?'OK   ':'FOUT ')+n+(x!==undefined&&!c?'  '+JSON.stringify(x).slice(0,300):'')); };
// 1. beginsituatie = de sheet zoals hij nu is (versie 4), met de nummers als tekst
const oud=maak(OUD); oud.run('installeer'); oud.ss.getSheetByName('Instellingen').d.forEach(r=>{const c={instructeurscode:'test-1',kadercode:'test-2',kluscode:'test-3',beheercode:'test-4'}[r[0]]; if(c) r[1]=c;});
const src=require('fs').readFileSync(OUD,'utf8'), seed=JSON.parse(src.match(/const SEED = (\{.*\});/)[1]);
oud.ss.getSheetByName('Boten').d=[['id','type','nummer','locatie','sectie','status']].concat(seed.boten.map(r=>r.slice()));
oud.ss.getSheetByName('Locaties').d.push(['WINTER','Winterstalling']);
oud.post({actie:'meldingen',code:'test-3',meldingen:[{id:'x1',bootId:'HIEM-VALK-054',type:'schade',naam:'Tim',rol:'HI',soort:'kapot',onderdeel:'Romp',beschrijving:'gat',inzetbaar:'nee',refs:[],datum:'2026-12-01T10:00:00Z'},{id:'x2',bootId:'HIEM-VALK-055',type:'verplaatsing',soort:'HIEM',actie:'STEVEN',naam:'Tim',rol:'HI',refs:[],datum:'2026-12-02T10:00:00Z'}]});
const voor=JSON.stringify(oud.ss.sheets.map(s=>[s.naam,s.d]));
// 2. versie 6 op dezelfde sheet
const g=maak(NIEUW,{ss:oud.ss});
console.log(g.run('bijwerken'));
const kop=(t)=>g.tab(t)[0].join(','); ok('Boten heeft nieuwe kolommen achteraan',kop('Boten').startsWith('id,type,nummer,locatie,sectie,status,categorie,bouwjaar'),kop('Boten')); ok('Meldingen heeft kolom kosten',kop('Meldingen').endsWith('verborgen,kosten'));
ok('Boten onveranderd',g.tab('Boten').length===169&&g.tab('Boten')[1][2]==='001',g.tab('Boten')[1]); const lt=()=>g.tab('Locaties').slice(1).map(r=>r.join('/')).join(' | '); ok('Twee zeilmakers toegevoegd, regio ingevuld, locaties blijven staan',lt()==='HIEM/Us Hiem//Friesland | STEVEN/De Steven//Friesland | VIKING/De Viking//Zeeland | WINTER/Winterstalling// | ZM-FRIESLAND/Zeilmaker Friesland/extern/Friesland | ZM-ZEELAND/Zeilmaker Zeeland/extern/Zeeland',lt());
ok('Types gevuld',g.tab('Types').length===55,g.tab('Types').length); const n1=g.tab('Onderdelen').length; g.run('bijwerken'); ok('Nog een keer bijwerken verandert niets',g.tab('Onderdelen').length===n1&&g.tab('Types').length===55&&g.tab('Locaties').length===7);
// 3. toegang
ok('Zonder code niets',g.post({actie:'alles'}).code==='toegang'); ok('Codes blijven werken',['test-1','test-2','test-3','test-4'].map(c=>g.post({actie:'check',code:c}).niveau).join()==='1,2,3,4');
const C=[,'test-1','test-2','test-3','test-4'], alles=(n)=>g.post({actie:'alles',code:C[n]});
let d=alles(4); ok('Alles: versie 6, 168 boten, nummers als tekst',d.versie===6&&d.boten.length===168&&d.boten[0].nummer==='001',d.boten[0]); ok('Oude meldingen er nog',d.meldingen.length===2);
// 4. toevoegen
const z=(id,nr,loc)=>({id,categorie:'zeil',type:'Laser Vago',soort:'Fok',nummer:nr,locatie:loc||'HIEM'}), log=(id)=>[{id:'b-'+id,bootId:id,type:'beheer',soort:'toegevoegd',naam:'Tobias',rol:'Beheerder',inzetbaar:'ja',datum:new Date().toISOString()}];
ok('Toevoegen mag alleen de beheerder',/beheercode/.test(g.post({actie:'toevoegen',code:C[3],items:[z('Z1','1')]}).fout));
ok('Zeil toevoegen',g.post({actie:'toevoegen',code:C[4],items:[z('Z1','1'),z('Z2','007')],log:log('Z1').concat(log('Z2'))}).opgeslagen===2); ok('Twee keer versturen geeft geen dubbele',g.post({actie:'toevoegen',code:C[4],items:[z('Z1','1')],log:log('Z1')}).opgeslagen===0&&g.tab('Zeilen').length===3&&g.tab('Meldingen').length===5,g.tab('Meldingen').length);
ok('Boot met nieuw type',g.post({actie:'toevoegen',code:C[4],items:[{id:'HC16-1',categorie:'boot',type:'Hobie Cat 16',nummer:'054',locatie:'VIKING',bouwjaar:2015,aanschafprijs:4500,opmerking:'=2+2'}],log:[]}).ok&&g.tab('Types').some(r=>r[0]==='Hobie Cat 16'));
d=alles(4); const hc=d.boten.find(b=>b.id==='HC16-1'); ok('054 blijft 054, formule blijft tekst',hc.nummer==='054'&&hc.opmerking==='=2+2'&&hc.bouwjaar===2015&&hc.aanschafprijs===4500,hc); ok('Zeil 007 blijft 007',d.boten.find(b=>b.id==='Z2').nummer==='007');
ok('Onbekende locatie wordt geweigerd',!g.post({actie:'toevoegen',code:C[4],items:[z('Z9','9','MARS')]}).ok);
// 5. wijzigen
ok('Wijzigen: velden en geschiedenis',g.post({actie:'wijzigen',code:C[4],ids:['HIEM-VALK-054'],velden:{bouwjaar:'1998',aanschafprijs:'7500',nummer:'054A'},log:[{id:'w1',bootId:'HIEM-VALK-054',type:'beheer',soort:'gewijzigd',beschrijving:'Bouwjaar naar 1998',naam:'T',rol:'B',datum:new Date().toISOString()}]}).ok); d=alles(4);
ok('Wijziging staat erin en de rest is gelijk gebleven',d.boten.find(b=>b.id==='HIEM-VALK-054').nummer==='054A'&&d.boten.find(b=>b.id==='HIEM-VALK-054').bouwjaar===1998&&d.boten.filter((b,i)=>i<168&&b.id!=='HIEM-VALK-054').every(b=>seed.boten.find(s=>s[0]===b.id)[2]===b.nummer));
ok('Locatie en id zijn niet via wijzigen te veranderen',g.post({actie:'wijzigen',code:C[4],ids:['HIEM-VALK-055'],velden:{id:'x',locatie:'VIKING',opmerking:'ok'}}).ok&&alles(4).boten.find(b=>b.id==='HIEM-VALK-055').locatie==='HIEM');
// 6. rechten per soort melding
const m=(o)=>Object.assign({id:'t'+Math.random(),bootId:'HIEM-VALK-056',naam:'A',rol:'R',refs:[],datum:new Date().toISOString()},o), stuur=(n,o)=>g.post({actie:'meldingen',code:C[n],meldingen:[m(o)]});
ok('Instructeur: schade mag',stuur(1,{type:'schade',onderdeel:'Mast',inzetbaar:'nee',kosten:50}).ok); ok('Kosten van een instructeur worden niet opgeslagen',g.tab('Meldingen').slice(-1)[0][16]===''); ok('Kosten van de kluscommissie wel',stuur(3,{type:'reparatie',oplossing:'definitief',inzetbaar:'ja',kosten:50}).ok&&g.tab('Meldingen').slice(-1)[0][16]===50);
ok('Instructeur mag geen zeil verplaatsen',/kadercode/.test(stuur(1,{bootId:'Z1',type:'verplaatsing',actie:'STEVEN'}).fout)); ok('Kader mag een zeil verplaatsen',stuur(2,{bootId:'Z1',type:'verplaatsing',soort:'HIEM',actie:'ZM-FRIESLAND',inzetbaar:'nee'}).ok); ok('Kader mag geen boot verplaatsen',/kluscode/.test(stuur(2,{type:'verplaatsing',actie:'STEVEN'}).fout)); ok('Boot kan niet naar de zeilmaker',/Alleen zeilen/.test(stuur(3,{type:'verplaatsing',actie:'ZM-ZEELAND'}).fout));
ok('Boot toevoegen bij de zeilmaker kan niet, een zeil wel',/Alleen zeilen/.test(g.post({actie:'toevoegen',code:C[4],items:[{id:'B9',categorie:'boot',type:'Valk',nummer:'9',locatie:'ZM-ZEELAND'}]}).fout)&&g.post({actie:'toevoegen',code:C[4],items:[z('Z3','3','ZM-ZEELAND')]}).ok);
ok('Wetsuits kunnen niet naar de zeilmaker',!g.post({actie:'materiaal',code:C[2],regels:[{id:'mm1',soort:'verplaatst',locatie:'HIEM',naar:'ZM-ZEELAND',artikel:'WS-M',aantal:1}]}).ok&&g.post({actie:'materiaal',code:C[2],regels:[{id:'mm2',soort:'verplaatst',locatie:'HIEM',naar:'VIKING',artikel:'WS-M',aantal:1}]}).ok);
g.ss.getSheetByName('Locaties').d.push(['ZM-ZH','Zeilmaker Zuid-Holland','extern','Zuid-Holland']); ok('Derde zeilmaker: rij in Locaties is genoeg',stuur(2,{bootId:'Z1',type:'verplaatsing',soort:'HIEM',actie:'ZM-ZH',inzetbaar:'nee'}).ok&&alles(1).locaties.filter(l=>l.soort==='extern').length===3); g.run('bijwerken'); ok('Bijwerken voegt daarna geen zeilmaker dubbel toe',g.tab('Locaties').length===8,g.tab('Locaties').length);
ok('Beheermelding kan niet los',!stuur(4,{type:'beheer',soort:'uit'}).ok); ok('Bij één fout wordt er niets opgeslagen',(()=>{const n=g.tab('Meldingen').length; const r=g.post({actie:'meldingen',code:C[1],meldingen:[m({type:'schade',onderdeel:'Romp'}),m({type:'klus',actie:'besteld'})]}); return !r.ok&&g.tab('Meldingen').length===n;})());
// 7. bedragen alleen vanaf niveau 3
ok('Kader ziet geen bedragen',(()=>{const x=alles(2); return x.boten.every(b=>!('aanschafprijs' in b))&&x.meldingen.every(q=>!('kosten' in q))&&x.types.every(t=>!t.nieuwprijs);})()); ok('Kluscommissie wel',alles(3).boten.some(b=>b.aanschafprijs===7500));
// 8. foto
const f=g.post({actie:'meldingen',code:C[1],meldingen:[m({id:'foto1',type:'schade',onderdeel:'Windvaan',beschrijving:'2 stuks weg',inzetbaar:'ja',foto:'data:image/jpeg;base64,/9j/4AAQ'})]}); ok('Foto: adres komt terug',/drive.google.com/.test(f.fotos.foto1)&&g.stat.bestanden.length===1); ok('Nieuw onderdeel in de lijst',g.tab('Onderdelen').some(r=>r[0]==='Valk'&&r[1]==='Windvaan'));
ok('Tekst die met een cijfer begint blijft tekst',alles(1).meldingen.find(x=>x.id==='foto1').beschrijving==='2 stuks weg');
// 9. slot vast
g.opties.slotVast=true; const s=stuur(1,{type:'schade',onderdeel:'Romp'}); ok('Sheet bezet: tijdelijke fout, site probeert opnieuw',s.ok===false&&s.tijdelijk===true,s); g.opties.slotVast=false;
// 10. proefgegevens vullen, instructeur krijgt een kortere lijst met dezelfde status, daarna weer weghalen
require(R+'docs/test/js/demo-lijsten.js'); const maakD=require(R+'docs/test/js/demo-data.js'), L=require(R+'docs/test/js/logica.js'); const P=maakD(new Date()); const heb=new Set(alles(4).boten.map(b=>b.id));
const per=(l,n)=>{const u=[];for(let i=0;i<l.length;i+=n)u.push(l.slice(i,i+n));return u;}; const rijenVoor=g.tab('Meldingen').length;
ok('Proefgegevens vullen',per(P.boten.filter(b=>!heb.has(b.id)),150).every(x=>g.post({actie:'toevoegen',code:C[4],items:x}).ok)&&g.post({actie:'paspoorten',code:C[4],items:P.boten.filter(b=>heb.has(b.id)&&b.bouwjaar&&b.id!=='HIEM-VALK-054').map(b=>({id:b.id,bouwjaar:b.bouwjaar,aanschafjaar:b.aanschafjaar,aanschafprijs:b.aanschafprijs,opmerking:'Proefgegevens'}))}).ok&&per(P.meldingen,250).every(x=>{const r=g.post({actie:'meldingen',code:C[4],meldingen:x}); if(!r.ok)console.log(r); return r.ok;})&&per(P.materiaal.log,200).every(x=>g.post({actie:'materiaal',code:C[4],regels:x}).ok));
const A=L.indexeer(alles(4)),B=L.indexeer(alles(1)); let af=[]; A.per.forEach((p,id)=>{const q=B.per.get(id); if(q.status!==p.status||q.b.locatie!==p.b.locatie||q.open.length!==p.open.length||q.dezeWeek!==p.dezeWeek) af.push([id,p.status,q.status,p.open.length,q.open.length]);});
ok('Instructeur ziet dezelfde status, plek en open meldingen',!af.length,af.slice(0,5)); console.log('     beheerder: '+A.meldingen.length+' meldingen, '+Math.round(JSON.stringify(alles(4)).length/1024)+' kB · instructeur: '+B.meldingen.length+' meldingen, '+Math.round(JSON.stringify(alles(1)).length/1024)+' kB');
const w=g.post({actie:'proefwissen',code:C[4]}); ok('Proefgegevens weer weghalen',w.ok&&g.tab('Meldingen').length===rijenVoor&&g.tab('Zeilen').length===4&&!g.tab('Boten').some(r=>/^DEMO/.test(r[0]))&&g.tab('Materiaallog').length===2&&g.tab('Boten')[1][7]==='',[w,g.tab('Meldingen').length,rijenVoor,g.tab('Zeilen').length]);
ok('Nummers nog steeds goed na alles',alles(4).boten[0].nummer==='001'&&alles(4).boten.find(b=>b.id==='HIEM-VALK-054').bouwjaar===1998,alles(4).boten[0]);
// 11. oude site op nieuw script
const o=g.get({actie:'alles',code:C[1]}); ok('Oude site krijgt geen zeilen en geen zeilmaker',o.boten.every(b=>b.categorie!=='zeil')&&o.locaties.length===4);
// 12. nieuwe, lege sheet: willekeurige codes
const n6=maak(NIEUW); n6.run('bijwerken'); const cs=n6.tab('Instellingen').slice(1).map(r=>r[1]); ok('Lege sheet: vier willekeurige codes',cs.length===4&&new Set(cs).size===4&&cs.every(c=>/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/.test(c)),cs); ok('En die werken',n6.post({actie:'check',code:cs[3]}).niveau>0);
ok('Geen codes in het script zelf',!/push\(\['[a-z]+code', '/.test(require('fs').readFileSync(NIEUW,'utf8')));
ok('Tekst die op een datum lijkt blijft tekst',(()=>{const r=g.post({actie:'wijzigen',code:C[4],ids:['HIEM-VALK-056'],velden:{opmerking:'mei 2027 laten nakijken'}}); return r.ok&&g.tab('Boten').find(x=>x[0]==='HIEM-VALK-056').some(x=>/mei 2027/.test(x))&&alles(4).boten.find(b=>b.id==='HIEM-VALK-056').opmerking==='mei 2027 laten nakijken';})());
console.log('\n'+goed+' goed, '+fout+' fout');
