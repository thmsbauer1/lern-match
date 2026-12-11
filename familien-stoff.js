/* familien-stoff.js – Lernstoff, den die Familie im Lernweg selbst einpflegt (Tabelle learn_sets im Familienspeicher).
   Lern-Match lädt ihn zusätzlich zu inhalte.js. Damit die App auch ohne Internet startet, liegt der letzte Stand
   im Browserspeicher (lm-stoff); nach der Anmeldung holt STOFF.refresh() den neuesten Stand.
   Der Lernweg nutzt STOFF.merge(), um dieselben Aufgaben mit denselben Kennungen anzuzeigen.

   Aufgaben (data.items) haben feste Kennungen (id). In Lern-Match heißen sie "s-" + id – so bleibt der Lernstand erhalten,
   auch wenn Aufgaben dazukommen oder gelöscht werden.
   Typen: frage (Auswahl), luecke (fehlende Buchstaben), fehlerwort, gross (Deutsch), zahl (Mathe), vokabel (Englisch-Vokabeln),
   geschichte (Lesetext mit mehreren Fragen; jede Frage wird eine eigene Aufgabe mit der Kennung id-Nummer und zeigt den Text).
   Englisch gibt es als Vokabeln (data.art fehlt oder "vokabeln") oder als Aufgaben (data.art "aufgaben": Lesen, Grammatik).
   Englisch-Aufgaben landen in INHALTE.stoffEa und laufen in Lern-Match unter „Grammatik & Lesen“. */
(function(){
  const KEY="lm-stoff";
  const ls={get(){try{return JSON.parse(localStorage.getItem(KEY)||"null");}catch(e){return null;}},
            set(v){try{localStorage.setItem(KEY,JSON.stringify(v));}catch(e){}}};
  const pad=n=>String(n).padStart(2,"0");
  const today=()=>{const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());};
  const items=s=>(s&&s.data&&Array.isArray(s.data.items))?s.data.items:[];
  const isEa=s=>s.fach==="englisch"&&s.data&&s.data.art==="aufgaben";
  /* Geschichten in Einzelfragen auflösen */
  const flat=(s,meta)=>items(s).flatMap(x=>x.typ!=="geschichte"?[Object.assign({},x,meta)]:
    (x.fragen||[]).map((f,j)=>Object.assign({},f,meta,{id:x.id+"-"+(j+1),typ:"frage",bereich:x.bereich||"Lesen",story:{titel:x.frage||"",text:x.text||""}})));

  /* Stoff in ein INHALTE-Objekt einmischen. Mehrfach aufrufbar: Vorher Eingemischtes wird erst entfernt. */
  function merge(I,sets){
    if(!I)return I;sets=(sets||[]).filter(s=>s&&!s.archived&&items(s).length);
    I.englisch=(I.englisch||[]).filter(u=>!u.stoff);
    I.vokabelSaetze=I.vokabelSaetze||{};(I.__stoffSaetze||[]).forEach(k=>delete I.vokabelSaetze[k]);I.__stoffSaetze=[];
    if(!("__vt0" in I))I.__vt0=I.vokabeltest||null;I.vokabeltest=I.__vt0;
    I.stoff=sets;I.stoffDe=[];I.stoffMa=[];I.stoffEa=[];
    const t=today();
    sets.forEach(s=>{
      const meta={set:s.id,titel:s.titel||"",test:s.test_date||null};
      if(isEa(s))flat(s,meta).forEach(x=>I.stoffEa.push(x));
      else if(s.fach==="englisch"){
        const ws=items(s).filter(v=>v.de&&Array.isArray(v.en)&&v.en.length);
        if(!ws.length)return;
        I.englisch.push({unit:s.titel||"Neue Vokabeln",woerter:ws.map(v=>[v.de,v.en,v.notiz||""]),ids:ws.map(v=>v.id),stoff:s.id,test:s.test_date||null});
        ws.forEach(v=>{const k=v.en[0];if(v.satz_de&&v.satz_en&&!I.vokabelSaetze[k]){I.vokabelSaetze[k]=[v.satz_de,v.satz_en,v.merkhilfe||""];I.__stoffSaetze.push(k);}});
      }
      else if(s.fach==="deutsch")flat(s,meta).forEach(x=>I.stoffDe.push(x));
      else if(s.fach==="mathe")items(s).forEach(x=>I.stoffMa.push(Object.assign({},x,meta)));
    });
    /* Vokabeltest: der nächste anstehende Test, egal ob aus inhalte.js oder aus dem Lernweg */
    const en=sets.filter(s=>s.fach==="englisch"&&!isEa(s)&&s.test_date&&s.test_date>=t).sort((a,b)=>a.test_date<b.test_date?-1:1)[0];
    const v0=I.__vt0,v0ok=v0&&v0.datum&&v0.datum>=t;
    if(en&&(!v0ok||en.test_date<v0.datum)){
      const same=sets.filter(s=>s.fach==="englisch"&&!isEa(s)&&s.test_date===en.test_date);
      I.vokabeltest={datum:en.test_date,titel:same.map(s=>s.titel).join(" · "),woerter:same.flatMap(s=>items(s).map(v=>v.en&&v.en[0]).filter(Boolean)),stoff:true};
    }
    return I;
  }

  const cache=ls.get()||{sets:[],sig:""};
  if(window.INHALTE)merge(window.INHALTE,cache.sets);

  window.STOFF={
    merge,isEa,
    sets(){return cache.sets;},
    /* Neuesten Stand holen. Liefert true, wenn sich etwas geändert hat (dann die App neu laden). */
    async refresh(){
      const F=window.FamilieSync;if(!F||!F.session())return false;
      const rows=await F.rest("/rest/v1/learn_sets?select=id,fach,titel,test_date,data,archived,updated_at&archived=is.false&order=created_at.asc");
      if(!Array.isArray(rows))return false;
      const sig=JSON.stringify(rows.map(r=>[r.id,r.updated_at]));
      if(sig===cache.sig)return false;
      const had=cache.sig!==""||cache.sets.length>0||rows.length>0;
      cache.sets=rows;cache.sig=sig;ls.set(cache);
      return had;
    }
  };
})();
