(function(){
  'use strict';
  const id = n => document.getElementById(n);
  const money = new Intl.NumberFormat('nb-NO',{minimumFractionDigits:1,maximumFractionDigits:1});
  const exact = new Intl.NumberFormat('nb-NO',{minimumFractionDigits:2,maximumFractionDigits:2});
  const labelForSide = s => s==='inn'?'Inntekter':'Utgifter';
  const byOres = (rows,field='amount') => rows.reduce((total,r)=>total+Math.round((r[field]||0)*100),0)/100;
  const sig = x=>Math.abs(x)<0.0005&&x!==0?(x<0?'−':'')+'< 0,001 %':new Intl.NumberFormat('nb-NO',{minimumFractionDigits:1,maximumFractionDigits:Math.abs(x)<.1?3:1}).format(x)+' %';
  const fmt = (v)=>money.format(v/1e9);
  // The six main groups keep the same colour here and on the front page.
  const inks = {
    'Folketrygden':1,'Forsvar, justis og utenriks':2,'Kommuner og distrikter':3,'Helse og omsorg':4,'Utdanning, kultur og samferdsel':5,'Andre statsutgifter':6,
    'Olje og gass':1,'Skatt på inntekt og formue':2,'Trygde- og arbeidsgiveravgift':3,'Andre skatter og avgifter':4,'Merverdiavgift':5,'Andre inntekter':6,
    'Overføringer til og fra Oljefondet':7,'Lån og andre finanstransaksjoner':10
  };
  const scopes = {ordinary:'Før overføringer til og fra Oljefondet og før lån',fund:'Med overføringer til og fra Oljefondet, før lån',all:'Med Oljefondet og alle finanstransaksjoner'};
  const fields = ['group','sub','ch','post'];
  const icons = {
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    in:'<path d="M12 3v11m-4-4 4 4 4-4M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/>',
    out:'<path d="M12 15V4m-4 4 4-4 4 4M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/>',
    balance:'<path d="M12 4v16m-6 0h12M4 8l15-3M5 8l-3 6h6L5 8Zm13-3-3 7h6l-3-7Z"/>',
    chart:'<path d="M3 3v17h18M7 15v-4m5 4V6m5 9v-6"/>',
    donut:'<path d="M12 2v6a4 4 0 1 0 4 4h6A10 10 0 1 1 9 2.45"/><path d="M15 2.5A10 10 0 0 1 21.5 9H15Z"/>',
    table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18m-11-5v11"/>',
    filter:'<path d="M3 7h18M3 17h18"/><rect x="6" y="4.5" width="4" height="5" rx="1" fill="white"/><rect x="14" y="14.5" width="4" height="5" rx="1" fill="white"/>',
    chevronDown:'<path d="m6 9 6 6 6-6"/>',download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>'
  };
  function paintIcons(root=document){root.querySelectorAll('[data-icon]').forEach(n=>{n.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">'+(icons[n.dataset.icon]||'')+'</svg>';});}
  function el(tag,cl,txt){const n=document.createElement(tag);if(cl)n.className=cl;if(txt!=null)n.textContent=txt;return n;}
  const navGeo=new Set([634,660,667,844,845,2530,2541,2620,2650,2651,2655,2661,2670,2680,2686]);
  function hasGeo(ch,post){const k=Number(ch);return navGeo.has(k)||k===571&&(!post||[60,61,62,64,66,67].includes(+post))||k===572&&(!post||[60,62].includes(+post));}
  function arc(start,end,R,r){const xy=(rad,a)=>[150+rad*Math.cos(a),150+rad*Math.sin(a)].map(v=>v.toFixed(3)).join(' ');const big=(end-start)>Math.PI?1:0;
    return 'M '+xy(R,start)+' A '+R+' '+R+' 0 '+big+' 1 '+xy(R,end)+' L '+xy(r,end)+' A '+r+' '+r+' 0 '+big+' 0 '+xy(r,start)+' Z';
  }
  const $=s=>document.querySelector(s);
  function button(txt,fn,cls='chip',label){
    const b=el('button',cls,txt);b.type='button';b.onclick=fn;
    if(label){b.setAttribute('aria-label',label);b.title=label}return b;
  }
  const row=(cls,...items)=>{const d=el('div',cls);d.append(...items);return d};
  const link=(txt,url,cls)=>{const a=el('a',cls,txt);a.href=url;return a};
  const icon=k=>{const i=el('span');i.dataset.icon=k;return i};
  const unique=n=>[...new Set(n.rows.map(r=>r.p))];
  const cash=c=>Math.abs(c)<1000&&c?full(c):atlas.short(c/100);
  const full=c=>exact.format(c/100)+' kr';
  const signed=c=>(c>0?'+':'')+cash(c);
  const palette=[1,2,3,4,5,7,8,9,10,6];
  const color=(n,i)=>`var(--s${inks[n.title]||palette[i%palette.length]})`;
  let ready=false,awaiting=false,detailed;
  let L,db,detail,sources,active,edit=false,chain,current,related,reading,lastReg,lastBudget,asTable=false;
  let perHead=false,sorting='size',explain=null;
  // Statistisk sentralbyrå, folketallet ved utgangen av 3. kvartal 2025.
  const people=5618354;
  let watchers=[],totals={},totalsBase={},scrollOnNavigate=false;
  const observe=f=>{watchers.push(f);f()};
  const val=n=>edit?L.sum(n,true):n.base;
  const dynamic=(cls,get,tag='span')=>{const t=el(tag,cls);observe(()=>{t.textContent=get()});return t};
  const each=c=>{const v=c/100/people;return new Intl.NumberFormat('nb-NO',{maximumFractionDigits:Math.abs(v)<10?2:0}).format(v)+' kr'};
  const shown=c=>perHead&&!edit?each(c):cash(c);
  const amount=(n,cls='')=>{const t=dynamic(cls,()=>shown(val(n)));observe(()=>t.title=full(val(n)));return t};
  const percent=(child,parent)=>val(parent)?sig(100*val(child)/val(parent)):'–';
  function calculate(){
    for(const side of ['inn','ut'])totals[side]=L.annual(side,active.scope,edit);
    totals.balance=totals.inn-totals.ut;
  }
  function refresh(){calculate();for(const update of watchers)update()}
  // Give each main view an address that works without a fragment, including on GitHub Pages.
  const entries={
    '/lag-ditt-eget-statsbudsjett.html':'budsjett', '/kommune.html':'kommune',
    '/kilder.html':'kilder', '/folketrygden.html':'regnskap?side=ut&n=Folketrygden',
    '/oljeinntekter.html':'regnskap?side=inn&n=Olje+og+gass'
  };
  const entry=entries[location.pathname]||'regnskap', entryTitle=document.title;
  const destinations={regnskap:'/regnskap.html',budsjett:'/lag-ditt-eget-statsbudsjett.html',kommune:'/kommune.html',kilder:'/kilder.html'};
  const menuUrl=(page,previous)=>destinations[page]+(previous||'');
  function read(){
    const [key,q]=(/^#(?:regnskap|budsjett|kilder|kommune)(?:\?|$)/.test(location.hash)?location.hash.slice(1):entry).split('?'),p=new URLSearchParams(q);
    const page=['kommune','kilder','budsjett'].includes(key)?key:'regnskap';
    const side=['ut','inn'].includes(p.get('side'))?p.get('side'):page==='budsjett'?'ut':'inn';
    const scope=['all','fund'].includes(p.get('omfang'))?p.get('omfang'):'ordinary';
    const topic=side==='ut'&&Object.hasOwn(L.topics,p.get('tema'))?p.get('tema'):'';
    const path=p.has('n')?[...p.getAll('n').filter(Boolean),...p.getAll('d')]:page==='budsjett'||topic?[]:[side==='ut'?'Folketrygden':'Olje og gass'];
    return {page,side,scope,topic,path,vis:p.get('vis'),ch:p.get('kap'),post:p.get('post'),series:p.get('serie'),level:p.get('nivaa'),code:p.get('sted')};
  }
  function hashFor(side,scope,path,topic='',page='regnskap'){
    const q=new URLSearchParams({side});if(scope!=='ordinary')q.set('omfang',scope);
    if(topic)q.set('tema',topic);
    if(!path.length)q.set('n','');
    path.forEach((x,i)=>q.append(i<4?'n':'d',x));return '#'+page+'?'+q;
  }
  function route(opts={}){
    const s={...active,...opts};
    return hashFor(s.side,s.scope,s.path,s.topic,s.page)+(['mnd','avtaler'].includes(s.vis)?'&vis='+s.vis:'');
  }
  function changeHash(h){if(h===location.hash)render();else location.hash=h}
  function move(path,opts={}){scrollOnNavigate=true;changeHash(route({path,vis:'',...opts}))}
  function goGeo(ch=null,post=null){
    const q=new URLSearchParams();if(ch)q.set('kap',ch);if(post)q.set('post',post);changeHash('#kommune'+(q.size?'?'+q.toString():''));
  }
  function chooseResult(p,d=4){
    const scope=L.within(p,active.scope)?active.scope:p.scope==='finance'?'all':'fund';
    move(fields.slice(0,d).map(f=>p[f]),{page:edit?'budsjett':'regnskap',side:p.side,scope,topic:''});
  }
  function goSearch(){
    if(db)window.openAccountsSearch({posts:db.posts,select:chooseResult,goGeo:()=>goGeo(),goMethod:()=>changeHash('#kilder'),
      quick:[['Mitt statsbudsjett','Juster inntekter og utgifter','eget statsbudsjett simulator',()=>changeHash(lastBudget||'#budsjett')],
        ['Avtaler og prosjekter','Søk i spesifikasjoner og årsrapporter','leverandører konsulenthus',()=>library()]],
      additional:sources.map(s=>[s.title,s.type,s.body+' '+s.items.flat().join(' '),()=>library([s])])});
  }
  function pickSide(side){
    if(active.side!==side||active.topic||active.path.length)move([],{side,topic:''});
  }
  function kpis(){
    const box=id('kpis');box.replaceChildren();
    const balance=active.scope==='ordinary'?'Balanse før fondsoverføring':active.scope==='fund'?'Balanse før lån':'Balanse etter finansiering';
    for(const [k,tag,title,description] of [
      ['inn','in','Inntekter','Innbetalinger til staten, blant annet skatt, merverdiavgift og inntekter fra olje og gass.'],
      ['ut','out','Utgifter','Statens utbetalinger, blant annet pensjoner, sykepenger og overføringer til kommuner og helseforetak.'],
      ['balance','balance',balance,'Inntekter minus utgifter. Et positivt tall er et overskudd. Et negativt tall er et underskudd. '+(active.scope==='ordinary'?'Petroleumsinntektene er inkludert før nettoinntektene overføres til Oljefondet.':'')]
    ]){
      const b=k==='balance'?el('div','kpi-inner'):button('',()=>pickSide(k),'kpi-inner','Vis alle '+title.toLowerCase());
      const num=dynamic('kpi-value',()=>fmt(totals[k]/100));
      const value=el('span','k-number');value.append(num,el('span','k-unit','mrd. kr'));
      const i=icon(tag);i.className='kpi-icon';
      b.append(el('span','kpi-label',title),i,value);
      if(edit)b.append(dynamic('k-change',()=>totals[k]===totalsBase[k]?'Uendret':signed(totals[k]-totalsBase[k])));
      observe(()=>{b.title=full(totals[k])});
      const dot=atlas.dot(title,()=>({title,caption:edit?'Mitt statsbudsjett':'Hovedtall',amount:totals[k]/100,amountLabel:edit?'Mitt budsjett':'Regnskap 2025',copy:description,note:scopes[active.scope]+'.',examples:k==='balance'?[['Inntekter',totals.inn/100],['Utgifter',totals.ut/100]]:null,exampleTitle:'Grunnlag',sources:[atlas.report()]}));
      const c=row('kpi',b,dot);
      if(k!=='balance'){b.setAttribute('aria-pressed',k===active.side);c.classList.toggle('is-active',k===active.side)}
      box.append(c);
    }
  }
  function describe(n){
    let obj;
    const d=n.path.length;
    if(d<=4){
      obj=atlas.account(n.p,d,unique(n));
      if(active.topic){
        delete obj.original;delete obj.more;
        obj.examples=n.children.slice(0,4).map(k=>[k.name,k.base/100]);obj.exampleTitle='I utvalget';
        obj.note='Viser bare '+L.topics[active.topic].name+' innenfor dette nivået. Teksten forklarer hele '+['utgiftssiden','hovedgruppen','undergruppen','kapitlet','posten'][d]+'.';
      }
    }else if(['q','m'].includes(n.kind)){
      obj={caption:n.tag+' · 2025',title:n.title+' 2025',context:chain.find(c=>c.kind==='art')?.name,copy:n.missing?'DFØ har ingen bokførte beløp for denne perioden.':'Summen av posteringer i perioden. Tidspunktet for bokføring kan avvike fra når en tjeneste ble utført. Negative beløp kan blant annet skyldes korrigeringer.',examples:n.children?.filter(x=>!x.missing).map(x=>[x.title,x.base/100]),exampleTitle:'Bokført per måned',sources:[atlas.dfoSource()]};
    }else obj=atlas.book(n.kind,n.code,n.title,n.base/100,n.parent.name,n.p.ch+n.p.post);
    obj.amount=n.missing?null:n.base/100;
    if(edit&&n.base!==val(n))obj.note='I ditt budsjett er beløpet '+full(val(n))+'. '+(obj.note||'');
    return obj;
  }
  const info=n=>atlas.dot(n.name,()=>describe(n));
  // On wide screens the explanation has a fixed place beside the numbers instead of covering them.
  const wide=matchMedia('(min-width:1181px)');
  function explanation(){
    const box=el('aside','ark forklaring');box.setAttribute('aria-label','Forklaring');box.setAttribute('aria-live','polite');
    let origin=null;
    explain=(get,from)=>{
      origin?.setAttribute('aria-pressed','false');
      if(from&&from===origin){from=null;get=null}
      origin=from;origin?.setAttribute('aria-pressed','true');
      const o=get?get():describe(current);
      if(!get){delete o.examples;delete o.more}
      box.replaceChildren(el('span','forklaring-type',o.caption),el('h3','',get?o.title:current.path.length>4?'Hva er dette?':active.side==='ut'?'Hva går pengene til?':'Hvor kommer pengene fra?'));
      atlas.fill(box,o);
      if(!get&&!current.missing)box.querySelector('.info-amounts')?.after(el('p','info-each','Det blir '+each(current.base)+' per innbygger.'));
      if(get)box.append(button('← Tilbake til '+current.title,()=>{const b=origin;explain();b?.focus({preventScroll:true})}));
      box.scrollTop=0;
    };
    explain();return box;
  }
  atlas.inline=(get,b)=>{
    if(!wide.matches||!explain||!b.closest('#flow'))return false;
    explain(get,b);return true;
  };
  function dialog(title,intro){
    const box=el('dialog','drawer');box.setAttribute('aria-label',title);
    const close=()=>box.close();
    box.append(row('drawer-head',el('h2','',title),button('×',close,'chip close','Lukk')),el('p','lead',intro));
    window.addEventListener('hashchange',close);
    box.addEventListener('click',e=>{if(e.target===box){const r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
    box.onclose=()=>{window.removeEventListener('hashchange',close);box.remove()};
    document.body.append(box);box.showModal();return box;
  }
  const filters=[['chapters',r=>r.p.ch],['posts',r=>r.id],['arts',r=>r.art],['orgs',r=>r.org]];
  const matches=(s,r)=>r.p.side==='ut'&&filters.every(([key,get])=>!s[key]?.length||s[key].includes(get(r)));
  const disclosure='DFØ viser hva som er bokført per konto. Avtaler og prosjektregnskap har egne avgrensninger og kan dekke flere år. De holdes utenfor summene og budsjettjusteringene.';
  function sourceCard(s,withLink){
    const card=el('details','evidence');
    const head=el('summary');head.append(el('span','kicker',s.type),el('strong','',s.title));card.append(head,el('p','',s.body));
    for(const [label,x] of s.items)card.append(row('fact',el('span','',label),el('b','',x)));
    const a=link(s.source+' ↗',s.url);a.target='_blank';a.rel='noopener noreferrer';
    card.append(el('p','note',s.scope),a);
    const addLink=()=>{
      const r=L.all.find(r=>matches(s,r));
      if(r){
        const p=r.p,path=[p.group,p.sub,p.ch];if(s.posts?.length===1)path.push(p.post);
        const sc=L.within(p,active.scope)?active.scope:p.scope==='finance'?'all':'fund';
        const dest=hashFor('ut',sc,path,'',edit?'budsjett':'regnskap');
        const l=link('Se kap. '+p.ch+' · '+p.chapter+(path.length===4?' · post '+p.post:'')+' →',dest,'go-to');
        l.onclick=()=>{scrollOnNavigate=true;card.closest('dialog')?.close();if(dest===location.hash)render()};
        card.append(l);
      }
    };
    // Some sources are tied to accounts or agencies, which only the detailed ledger knows.
    if(withLink){if(ready)addLink();else detailed.then(addLink,()=>{})}
    return card;
  }
  function library(list=sources){
    const box=dialog('Avtaler og prosjekter',disclosure);
    const search=el('input','find');search.type='search';search.placeholder='Søk etter etat, prosjekt eller leverandør';search.setAttribute('aria-label',search.placeholder);
    const cards=el('div'),notice=el('p','note');
    const paint=()=>{
      const q=search.value.trim().toLocaleLowerCase('nb');
      const found=list.filter(s=>JSON.stringify(s).toLocaleLowerCase('nb').includes(q));
      notice.textContent=found.length+' av '+sources.length+' spesifikasjoner fra offentlige kilder';
      cards.replaceChildren(...found.map(s=>sourceCard(s,true)));
      if(found.length===1||q&&found.length<=4)for(const card of cards.children)card.open=true;
    };
    box.append(search,notice,cards);
    if(list!==sources)box.append(button('Vis hele samlingen',()=>{box.close();library()}));
    search.oninput=paint;paint();if(innerWidth>=760)search.focus();
  }
  function ledgerExport(n){
    const nok=c=>(c/100).toFixed(2).replace('.',',');
    const rows=[['År','Måned','Side','Hovedgruppe','Undergruppe','Kapittel','Kapittelnavn','Post','Postnavn','Statskonto','Underpostnavn','Virksomhet org.nr.','Virksomhet','Regnskapsfører org.nr.','Regnskapsfører','Artskonto','Artskontonavn','Regnskap (kr)','DFØ-fortegn (kr)',...(edit?['Mitt budsjett (kr)','Endring (kr)']:[])]];
    for(const r of n.rows)for(const i of n.months){
      if(r.base[i]===null)continue;
      const p=r.p;
      rows.push([2025,i+1,labelForSide(p.side),p.group,p.sub,p.ch,p.chapter,p.post,p.title,r.under||r.id,detail.under[r.under],r.org,detail.orgs[r.org],r.unit,detail.units[r.unit],r.art,detail.arts[r.art],nok(r.base[i]),nok(r.base[i]*(p.side==='inn'?-1:1)),...(edit?[nok(r.months[i]),nok(r.months[i]-r.base[i])]:[])]);
    }
    saveFile(rows,'Detaljer_'+(n.p.ch+n.p.post),'detaljer_lastet_ned');
  }
  function overviewExport(){
    const nok=v=>v==null?'':v.toFixed(2).replace('.',',');
    const rows=[['Side','Hovedgruppe','Undergruppe','Kapittel','Kapittelnavn','Post','Postnavn','Departement','Programområde','Programkategori','Regnskap 2025 (kr)','Saldert (kr)','Nysaldert (kr)',...(edit?['Mitt budsjett (kr)','Endring (kr)']:[])]];
    const grouped=new Map();
    for(const r of L.all){
      if(!L.within(r.p,active.scope)||!edit&&r.p.side!==active.side)continue;
      grouped.set(r.p,(grouped.get(r.p)||0)+r.value);
    }
    for(const [p,c] of grouped)rows.push([labelForSide(p.side),p.group,p.sub,p.ch,p.chapter,p.post,p.title,p.dept,p.area,p.category,nok(p.amount),nok(p.original),nok(p.revised),...(edit?[nok(c/100),nok((c-Math.round(p.amount*100))/100)]:[])]);
    saveFile(rows,edit?'Mitt_statsbudsjett':labelForSide(active.side),
      edit?'budsjett_lastet_ned':'regnskap_lastet_ned');
  }
  function saveFile(rows,name,eventName){
    const text=rows.map(line=>line.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(';')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));
    const a=link('',url);a.download=name+'_2025_'+active.scope+'.csv';document.body.append(a);a.click();a.remove();
    window.StatsatlasAnalyse?.hendelse(eventName);
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function changes(){
    const box=dialog('Mine endringer','Listen viser det siste grepet øverst. Kronebeløpet viser effekten da du gjorde endringen. Når du fjerner et valg, regnes de øvrige valgene gjennom på nytt.');
    const list=el('div');box.append(list);
    function redraw(){
      list.replaceChildren();
      if(!L.actions.length)list.append(el('p','note','Du har ingen aktive endringer.'));
      L.actions.forEach((a,i)=>{
        const n=L.walk(a).at(-1);
        const x=link(a.name,route({...a,vis:'',page:'budsjett'}),'jump');
        x.onclick=()=>{box.close();scrollOnNavigate=true;if(x.hash===location.hash)render()};
        const section=row('action-text',x,el('small','',[labelForSide(a.side),L.topics[a.topic]?.name,n.p.ch&&a.path.length>=4?'Kap. '+n.p.ch+' · post '+n.p.post:'',n.parent?.name,scopes[a.scope]].filter(Boolean).join(' · ')));
        const rate=el('strong','',(a.rate>0?'+':'')+a.rate+' %');
        const impact=el('small','',signed(a.delta));impact.title=full(a.delta);
        const undo=button('Fjern',()=>{L.remove(i);refresh();redraw()},'chip','Fjern endring på '+a.name);
        list.prepend(row('action-line',section,row('action-amt',rate,impact),undo));
      });
      list.append(button('Last ned budsjett som CSV',overviewExport));
    }
    redraw();
  }
  function controls(){
    const host=id('controls');host.replaceChildren();host.hidden=!edit;
    if(!edit)return;
    const undo=button('↶ Angre',()=>{L.remove(L.actions.length-1);refresh()});
    const clear=button('',()=>{L.reset();refresh()});
    const review=button('',changes);
    const total=dynamic('',()=>cash(totals.balance),'strong');
    const comparison=dynamic('balance-diff',()=>signed(totals.balance-totalsBase.balance));
    observe(()=>{
      total.title=full(totals.balance);comparison.title='Endring fra regnskapet '+full(totals.balance-totalsBase.balance);
      comparison.classList.toggle('negative',totals.balance<totalsBase.balance);
      const count=L.actions.length;undo.disabled=!count;clear.disabled=!count&&!L.recoverable;clear.textContent=L.recoverable?'Gjenopprett':'Nullstill';review.textContent='Endringer ('+count+')';
    });
    const balance=row('live-balance',el('span','','Balanse'),total,comparison);
    balance.setAttribute('role','status');balance.setAttribute('aria-atomic','true');
    host.append(balance,row('action-set',review,undo,clear));
  }
  function slider(n,main=false){
    if(!n.base||n.missing)return el('span','zero',n.missing?'':'Ingen netto å justere');
    const input=el('input');input.type='range';input.min=-100;input.max=100;input.step=1;
    input.setAttribute('aria-label','Juster '+n.name);
    const result=el('output'),delta=el('span','s-diff');
    const revert=button('↺',()=>{L.commit(active,n,0);refresh()},'revert','Tilbakestill '+n.name+' til regnskapet');
    const area=row('slider'+(main?' whole':''),input,result,delta,revert);
    input.oninput=()=>{L.preview(n,Number(input.value));refresh()};
    input.onchange=()=>{L.commit(active,n,Number(input.value));refresh();
      window.StatsatlasAnalyse?.hendelse('budsjett_endret')};
    input.onpointercancel=()=>{L.cancelPreview();refresh()};
    input.onpointerup=()=>setTimeout(()=>{if(L.cancelPreview(n))refresh()},0);
    observe(()=>{
      const diff=val(n)-n.base,raw=100*diff/n.base;
      const percent=Math.min(100,Math.max(-100,Math.round(raw)));
      if(Number(input.value)!==percent)input.value=percent;
      const text=diff===0?'0 %':Math.abs(raw)<.05?(raw<0?'−':'+')+'<0,1 %':(raw>0?'+':'')+Number(raw.toFixed(1)).toLocaleString('nb-NO')+' %';
      const stop=50+percent/2;input.style.setProperty('--l',Math.min(50,stop)+'%');input.style.setProperty('--h',Math.max(50,stop)+'%');
      result.textContent=text;delta.textContent=diff?signed(diff):'Uendret';delta.title=full(diff);
      area.classList.toggle('changed',diff!==0);
      input.setAttribute('aria-valuetext',text+', '+full(val(n)));input.title='Regnskap 2025 · '+full(n.base);
    });
    if(main){
      const label=row('slider-label',el('strong','','Juster hele utvalget'),el('span','','2025 · '+cash(n.base)));
      return row('adjust',label,area);
    }
    return area;
  }
  function ring(n,selected,compact=false){
    const host=el('div','wheel'+(compact?' mini':'')),ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 300 300');
    if(compact)svg.setAttribute('aria-hidden','true');
    else{svg.setAttribute('role','group');svg.setAttribute('aria-label','Fordeling av '+n.name)}
    host.append(svg);
    if(!compact)host.append(row('wheel-text',el('small','','Totalt'),amount(n)));
    observe(()=>{
      const values=n.children.map(k=>val(k)),total=values.reduce((s,x)=>s+Math.abs(x),0);
      let pos=-Math.PI/2;svg.replaceChildren();
      const sector=(d,fill)=>{const path=document.createElementNS(ns,'path');path.setAttribute('d',d);path.style.fill=fill;svg.append(path);return path};
      if(!total)sector(arc(pos,pos+Math.PI*2-.002,140,101),n.children.length?'var(--rule)':'var(--s1)');
      values.forEach((v,i)=>{
        if(!v)return;
        const k=n.children[i],step=Math.abs(v)/total*2*Math.PI,gap=Math.min((Math.abs(v)===total ? .0001 : .012),step*.12),next=pos+step,chosen=k===selected;
        const path=sector(arc(pos+gap,next-gap,chosen?147:140,compact?86:100),color(k,i));pos=next;
        if(selected&&!chosen)path.setAttribute('opacity',compact?'.42':'.66');
        if(!compact){
          const t=document.createElementNS(ns,'title');t.textContent=k.name+' · '+shown(v);path.append(t);
          path.setAttribute('role','button');path.setAttribute('aria-label',t.textContent);path.setAttribute('tabindex','0');
          path.setAttribute('aria-pressed',chosen);path.onclick=()=>move(k.path);
          path.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();move(k.path)}};
        }
      });
    });
    return host;
  }
  function pathList(){
    const box=dialog('Hele stien','Velg et nivå for å gå tilbake dit.');
    chain.forEach((n,i)=>{
      const b=button('',()=>{box.close();move(n.path)},'path-link');
      b.append(ring(n,chain[i+1],true),row('',el('small','',n.tag),el('strong','',n.title)),amount(n));box.append(row('path-detail',b,info(n)));
    });
  }
  function routeBar(){
    const box=id('route');box.replaceChildren();
    const steps=el('div','steps');
    chain.forEach((n,i)=>{
      const ago=chain.length-1-i;
      const b=button('',()=>n===current.parent&&current.kind==='m'&&!reading?up():move(n.path),'step',n.name);
      b.style.setProperty('--size',Math.max(23,49-ago*5)+'px');
      const name=n.kind==='root'&&active.topic?'Utg. · '+L.topics[active.topic].name:n.title;
      const short={'Forsvar, justis og utenriks':'Forsvar m.m.','Utdanning, kultur og samferdsel':'Utdanning m.m.','Trygde- og arbeidsgiveravgift':'Trygdeavgift m.m.','Kommuner og distrikter':'Kommuner m.m.','Skatt på inntekt og formue':'Skatt på inntekt m.m.','Departementenes digitaliseringsorganisasjon (DIO)':'DIO'};
      if(n.kind==='root'&&active.topic)b.title=n.title+' · '+L.topics[active.topic].name;
      const caption=row('step-name',el('strong','',chain.length>=6&&short[name]||name),amount(n));
      const code=n.kind==='ch'?'Kap. '+n.code:n.kind==='post'||n.kind==='under'?n.tag:n.kind==='art'?'Konto '+n.code:'';
      if(code)caption.prepend(el('small','step-code',code));
      b.dataset.kind=n.kind;
      b.append(ring(n,chain[i+1],true),caption);if(!ago&&!reading)b.setAttribute('aria-current','step');
      if(i)steps.append(el('span','chev','›'));
      steps.append(b);
    });
    if(reading){
      const last=button('Avtaler og prosjekter',()=>move(current.path),'step source-step');
      last.setAttribute('aria-current','step');steps.append(el('span','chev','›'),last);
    }
    // Group earlier breadcrumbs so mobile navigation never covers a level name.
    if(steps.children.length>=5){
      const older=el('div','older-steps');
      while(steps.children.length>4)older.append(steps.firstElementChild);
      steps.prepend(older);
    }
    steps.classList.toggle('dense',chain.length+Number(reading)>=5);
    box.classList.toggle('long-route',chain.length+Number(reading)>=3);
    if(current.parent)box.append(button('←',up,'chip back','Ett nivå opp'));
    box.append(steps);
    if(current.parent)box.append(button('Hele stien',pathList,'chip trail-all'));
    if(!current.parent)box.append(el('span','route-help','Velg en sektor eller en rad for å gå videre →'));
    requestAnimationFrame(()=>steps.scrollLeft=steps.scrollWidth);
  }
  function up(){
    if(reading||active.vis==='mnd')move(current.path);
    else if(current.kind==='m')move(current.parent.path,{vis:'mnd'});
    else move(current.parent.path);
  }
  function sourcePanel(){
    const box=el('section','panel branch focus references');
    const back=button('← '+current.name,up,'inline-link');
    const note='Avtalene og prosjektene gir bakgrunn for '+(current.kind==='art'?'konto '+current.code:current.title)+'. DFØ oppgir ingen fordeling per leverandør. Beløpene under har egne avgrensninger og legges ikke til i regnskapet.';
    box.append(back,el('h3','','Avtaler og prosjekter'),el('p','note',note));
    const cards=el('div');
    for(const s of related){
      const card=sourceCard(s,false);
      card.open=related.length<=2;
      cards.append(card);
    }
    if(related.length>4){
      const filter=el('input','find');filter.type='search';filter.placeholder='Filtrer avtaler og prosjekter';filter.setAttribute('aria-label',filter.placeholder);
      const empty=el('p','note','Ingen treff i dette utvalget.');empty.hidden=true;
      filter.oninput=()=>{
        const q=filter.value.trim().toLowerCase();let count=0;
        related.forEach((s,i)=>{const hit=JSON.stringify(s).toLowerCase().includes(q);cards.children[i].hidden=!hit;if(hit)count++});
        empty.hidden=count>0;
      };
      box.append(filter,empty);
    }
    box.append(cards,button('Søk i alle avtaler og prosjekter',()=>library(),'inline-link'));return box;
  }
  function sourceLink(n){
    if(active.side!=='ut'||n.path.length<2)return null;
    const matchesHere=related;
    if(matchesHere.length){
      const b=button('',()=>move(n.path,{vis:'avtaler'}),'source-link');
      const more=matchesHere.length>1?' + '+(matchesHere.length-1)+' til':'';
      b.append(row('',el('strong','','Avtaler og prosjekter ('+matchesHere.length+')'),el('span','',matchesHere[0].title+more)),el('b','','→'));
      return b;
    }
    if(n.kind==='art'&&['671','675','670','672','673'].includes(n.code))return el('p','note','DFØs årsfil viser ikke leverandører. Det finnes ingen tilknyttet avtale i denne oversikten.');
    return null;
  }
  function item(n,k,i,selected,focus){
    const line=el('div','item'+(k===selected?' chosen':''));line.style.setProperty('--hue',color(k,i));
    const b=button('',()=>move(k.path),'pick');
    const swatch=el('i','mark'),title=el('span','item-name',k.name),more=el('span','chev','›');
    b.append(swatch,title);
    if(k.missing){b.disabled=true;b.append(el('span','missing','Ingen føring'))}
    else{
      const share=dynamic('share',()=>percent(k,n));
      const num=row('pick-value',amount(k),share);
      b.append(num,more);
      observe(()=>{line.style.setProperty('--fraction',Math.min(100,Math.abs(val(k)/(val(n)||1))*100)+'%');b.title=k.name+' · '+full(val(k))});
    }
    if(k===selected)b.setAttribute('aria-current','true');
    line.append(b,info(k));
    if(edit&&focus&&!k.missing)line.append(slider(k));
    if(!focus&&edit)line.append(dynamic('small-diff',()=>val(k)!==k.base?signed(val(k)-k.base):''));
    return line;
  }
  const orders={size:['Størst først',null],code:['Etter nummer',(a,b)=>a.code.localeCompare(b.code,'nb',{numeric:true})],name:['Alfabetisk',(a,b)=>a.name.localeCompare(b.name,'nb')]};
  function listing(n,selected,focus){
    const list=el('div','entries'),wrap=el('div','listing');
    const lines=n.children.map((k,i)=>item(n,k,i,selected,focus));
    const coded=['ch','post','under','art'].includes(n.next);
    const arrange=()=>{
      const compare=focus&&(sorting!=='code'||coded)&&orders[sorting][1];
      const order=n.children.map((k,i)=>[k,lines[i]]);
      if(compare)order.sort((a,b)=>compare(a[0],b[0]));
      list.replaceChildren(...order.map(x=>x[1]));
    };
    const caption=edit&&focus?'Beløp og endring':perHead&&!edit?'Per innbygger og andel':'Beløp og andel';
    const top=row('list-head',el('strong','',L.meta[n.next][1]+' ('+n.children.length+')'),el('span','',caption));
    const timed=['q','m'].includes(n.next);
    if(focus&&!timed&&n.children.length>4){
      const tools=el('div','list-tools');
      const filter=el('input','find');filter.type='search';filter.placeholder='Filtrer '+L.meta[n.next][1].toLowerCase()+' …';filter.setAttribute('aria-label',filter.placeholder);
      const blank=el('p','note','Ingen treff på dette nivået.');blank.hidden=true;
      filter.oninput=()=>{
        let hits=0;const q=filter.value.toLowerCase().trim();
        n.children.forEach((k,i)=>{const ok=(k.name+' '+k.code).toLowerCase().includes(q);lines[i].hidden=!ok;if(ok)hits++});
        blank.hidden=!!hits;
      };
      const choice=el('select','felt');choice.setAttribute('aria-label','Rekkefølge');
      for(const [key,[label]] of Object.entries(orders)){
        if(key==='code'&&!coded)continue;
        const o=el('option','',label);o.value=key;choice.append(o);
      }
      choice.value=sorting==='code'&&!coded?'size':sorting;
      choice.onchange=()=>{sorting=choice.value;arrange()};
      tools.append(filter,choice);wrap.append(tools,blank);
    }
    if(timed||n.children.length<=4){list.append(...lines)}else arrange();
    if(selected)requestAnimationFrame(()=>{
      const pick=list.querySelector('.chosen');
      if(pick&&pick.offsetTop+pick.offsetHeight>list.clientHeight)list.scrollTop=pick.offsetTop-list.clientHeight/2;
    });
    wrap.append(top,list);
    if(n.children.some(k=>k.base<0))wrap.append(el('p','note','Sirkelen viser størrelsen uten fortegn. Andelene regnes av nettobeløpet.'));
    return wrap;
  }
  function accountingFacts(n){
    const facts=el('div','accounting-facts');
    const labels={org:'Rapportert av',unit:'Regnskapsfører',art:'Ført som'};
    for(const fact of n.facts){
      const label=el('span','fact-label',labels[fact.kind]);
      const title=el('strong','',fact.title);
      const value=row('fact-value',title,info(fact));
      const field=row('fact-field',label,value);
      if(fact.kind==='art'){
        const copy=atlas.book(fact.kind,fact.code,fact.title,fact.base/100,n.name,fact.p.ch+fact.p.post).copy;
        if(copy)field.append(el('p','note',copy));
      }
      facts.append(field);
    }
    return facts;
  }
  // Posts that can be followed over time on historikk.html. Shown only when that page is in the menu.
  const trends={
    'ut':['alt','alle utgifter'],'inn':['inntekter','alle inntekter'],
    'Alderspensjon':['alderspensjon','alderspensjon'],'Foreldrepenger og bidragsforskott':['foreldrepenger','foreldrepenger'],'Arbeidsledighet og lønnsgaranti':['dagpenger','dagpenger'],
    'Spesialisthelsetjenester':['sykehus','sykehus'],'Kommunesektoren mv.':['kommuner','rammetilskudd til kommuner og fylker'],'Kunnskapsformål':['utdanning','universiteter og høyskoler'],
    'Militært forsvar':['forsvar','forsvar'],'Internasjonal bistand':['bistand','bistand'],'Kulturformål':['kultur','kultur og medier'],
    'Landbruk og mat':['landbruk','landbruk og mat'],'Klima og miljø':['klima','klima og miljø'],
    'Olje og gass':['olje','olje og gass'],'Skatt på inntekt og formue':['skatt','skatt på inntekt og formue'],'Merverdiavgift':['mva','moms'],
    'Arbeidsgiveravgift':['arbeidsgiveravgift','arbeidsgiveravgift'],'Trygdeavgift':['trygdeavgift','trygdeavgift'],'Kjøretøy, drivstoff og fly':['bil','bil og drivstoff'],
    '2650':['sykepenger','sykepenger'],'2651':['ufore','uføretrygd og AAP'],'2655':['ufore','uføretrygd og AAP'],'0440':['politi','politi'],'0845':['barnetrygd','barnetrygd']
  };
  function trend(n){
    if(!document.querySelector('.main-nav a[href$="historikk.html"]')||active.scope!=='ordinary')return null;
    return n.path.length?n.path.length<4&&trends[n.path.at(-1)]||null:trends[active.side];
  }
  function panel(n,role,selected){
    const focus=role==='focus',corner=role==='corner',start=!n.parent;
    const card=el('section','panel branch '+role);
    const title=start&&active.topic?'Utgifter · '+L.topics[active.topic].name:n.title;
    const heading=focus?el('h3','',title):button(title,()=>move(n.path),'up-title','Gå til '+n.name);
    const labels=row('titles',el('span','kicker',start?scopes[active.scope].replace('Før overføringer til og fra Oljefondet og før lån','Hovedtall 2025'):n.tag),row('inline',heading,info(n)),amount(n,'branch-value'));
    if(n.parent&&!corner)labels.append(dynamic('share-note',()=>{
      const parentLabel=n.parent.kind==='root'&&active.topic?'utvalget for '+L.topics[active.topic].name:n.parent.title;
      const share=percent(n,n.parent)+' av '+parentLabel;
      if(!focus||n.path.length===1&&!active.topic||!totals[active.side])return share;
      return share+(active.topic&&n.parent.kind!=='root'?' ('+L.topics[active.topic].name+')':'')+' · '+sig(100*val(n)/totals[active.side])+' av alle '+labelForSide(active.side).toLowerCase();
    }));
    const head=row('branch-head',labels);
    if(n.children.length&&!asTable)head.append(ring(n,selected));
    card.append(head);
    if(focus&&n.kind==='post'){
      const copy=atlas.lookup(n.p,4)?.[0];
      if(copy)card.append(el('p','post-summary',copy));
    }
    if(focus&&!edit&&!active.topic){const t=trend(n);if(t)card.append(link('Se '+t[1]+' over tid →','/historikk.html#'+t[0],'inline-link trend'))}
    if(focus&&edit)card.append(slider(n,true));
    if(focus){
      if(n.facts.length)card.append(accountingFacts(n));
      if(n.kind==='art'){
        const summary=atlas.book('art',n.code,n.title,n.base/100,n.parent.name,n.p.ch+n.p.post);
        card.append(el('p','explain',summary.copy));
      }
      if(n.kind==='m'){
        card.append(row('end-info',el('strong','','Bokført i '+n.title.toLowerCase()+' 2025'),el('span','',full(n.base))));
      }else if(!n.children.length&&!n.rows[0]?.art){
        card.append(el('p','note','Denne posten mangler spesifikasjon i DFØs årsfil.'));
      }
      if(n.months.length===12){
        const more=sourceLink(n);if(more)card.append(more);
        if(n.path.length>=4&&n.rows[0].art){
          const nav=button(active.vis==='mnd'?'← Tilbake til årsbeløpet':'Vis månedsbeløp',()=>move(n.path,{vis:active.vis==='mnd'?'':'mnd'}),'inline-link months');
          card.append(nav);
        }
      }
    }
    if(n.children.length&&role!=='summary')card.append(listing(n,selected,focus));
    if(role==='summary')card.append(el('p','note',active.topic?'Temaet viser et utvalg av artskontoer på tvers av alle hovedgruppene.':'Velg en farge i sirkelen for å se hva beløpet består av.'));
    return card;
  }
  function toolsBar(){
    const host=id('tools');host.replaceChildren();
    const view=button('',()=>{asTable=!asTable;render()},'chip toggle',asTable?'Vis sirkler':'Vis som tabell');
    view.append(icon(asTable?'donut':'table'),el('span','',asTable?'Sirkler':'Tabell'));
    const unit=el('div','knapperad unit');unit.setAttribute('role','group');unit.setAttribute('aria-label','Vis beløp');
    for(const [label,on] of [['Totalt',false],['Per innbygger',true]]){
      const b=button(label,()=>{perHead=on;render()},'');b.setAttribute('aria-pressed',perHead===on);unit.append(b);
    }
    const switcher=link(edit?'Se regnskap →':'Endre i mitt budsjett →',route({page:edit?'regnskap':'budsjett'}),'chip switch-app');
    switcher.href=menuUrl(edit?'regnskap':'budsjett',switcher.hash);
    switcher.onclick=()=>{scrollOnNavigate=true};
    id('view-tools').replaceChildren(...(edit?[]:[unit]),view,switcher);
    if(perHead&&!edit)host.append(el('p','note','Beløpene er delt på '+people.toLocaleString('nb-NO')+' innbyggere, folketallet i 3. kvartal 2025 (SSB).'));
    // Preserve bookmarked filtered views and their totals without promoting them on the front page.
    if(active.topic){
      const t=L.topics[active.topic];
      host.append(row('topic-note',el('span','','Viser bare '+t.name+' · konto '+t.codes.join(', ')),button('Fjern filter ×',()=>move(active.path,{topic:''}),'inline-link')));
    }
    if(edit){
      const text=dynamic('note',()=> 'Dra fra −100 % til +100 % av regnskapet. En endring på et høyere nivå erstatter prosentene under. '+(L.saved?'Lagres i denne nettleseren.':'Nettleseren blokkerer lagring. Last ned budsjettet før du lukker siden.'),'p');
      host.append(text);
    }
  }
  function supporting(n){
    const host=id('ground');host.replaceChildren();
    const actions=row('extras',el('span','',scopes[active.scope]+'.'),button(edit?'Last ned hele budsjettet (CSV)':'Last ned alle '+labelForSide(active.side).toLowerCase()+' (CSV)',overviewExport,'inline-link'));
    if(n.path.length>=4&&n.rows.some(r=>r.art))actions.append(button('Månedsdata for utvalget (CSV)',()=>ledgerExport(n),'inline-link'));
    const f=row('panel xr-frame',actions);
    if(!active.topic&&n.path.length<=4)basis.budgetInfo(f,unique(n),n.path.length);
    if(n.path.length>=3){
      const p=n.p,post=n.path[3];
      if(hasGeo(p.ch,post))f.append(button('Se geografisk fordeling for 2025 →',()=>goGeo(p.ch,post),'chip'));
      if(!active.topic)basis.fullChapter(f,{chapterRows:db.posts.filter(r=>r.ch===p.ch),goToPost:chooseResult},unique(chain[0]),active.path,p);
      if(active.topic||n.path.length>4)f.append(link('Se hele '+(post?'post '+p.post:'kapittel '+p.ch)+' i regnskapet →',route({path:n.path.slice(0,4),vis:'',topic:'',page:'regnskap'}),'inline-link'));
    }
    host.append(f);
  }
  function workspace(){
    const flow=id('flow');flow.replaceChildren();explain=null;
    const depth=chain.length-1+Number(reading);
    flow.className=depth>1?'many':depth?'pair':'root'+(asTable?' only':'');
    flow.style.setProperty('--corner',Math.max(18,24-1.2*depth)+'%');
    flow.style.setProperty('--prior',Math.max(27,34-depth)+'%');
    flow.style.setProperty('--size',Math.max(76,194-19*depth)+'px');
    if(depth>1)flow.append(panel(chain[depth-2],'corner',chain[depth-1]));
    if(reading){
      flow.append(panel(current,'previous'),sourcePanel(),explanation());supporting(current);return;
    }
    if(depth)flow.append(panel(current.parent,'previous',current));
    else if(!asTable)flow.append(panel(current,'summary'));
    const focus=panel(current,'focus');flow.append(focus);
    if(!depth&&!asTable)focus.classList.add('no-repeat');
    flow.append(explanation());
    supporting(current);
  }
  // The top levels only need yearly totals. Everything below, filters and the simulator need the monthly ledger.
  const needsDetail=s=>s.page==='budsjett'||s.page==='regnskap'&&(!!s.topic||s.path.length>1);
  function failed(err){
    console.error(err);const m=id('app-status');m.textContent='Regnskapet kunne ikke vises. ';m.append(button('Prøv på nytt',()=>location.reload()));m.hidden=false;
  }
  function render(){
    if(!ready&&needsDetail(read())){
      const m=id('app-status');m.textContent='Henter detaljene …';m.hidden=false;
      if(!awaiting){awaiting=true;detailed.then(()=>{awaiting=false;if(needsDetail(read()))render()}).catch(failed)}
      return;
    }
    id('app-status').hidden=true;
    L.cancelPreview();
    const prior=active,st=read(),away=['kilder','kommune'].includes(st.page);
    active=st;edit=st.page==='budsjett';watchers=[];
    const alt=id('alt-page'),acc=id('accounts-page');acc.hidden=away;alt.hidden=!away;
    document.body.classList.toggle('planning',edit);
    document.querySelectorAll('.main-nav a').forEach(a=>{const on=a.dataset.page===st.page;a.classList.toggle('active',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
    const initialSection=entry.split('?')[0]===st.page;
    const note=id('reading-guide');
    const entryGroup=new URLSearchParams(entry.split('?')[1]).get('n');
    if(note)note.hidden=!initialSection||!!entryGroup&&(st.scope!=='ordinary'||st.topic||st.path[0]!==entryGroup);
    const budgetNav=$('[data-page=budsjett]');budgetNav.href=menuUrl('budsjett',lastBudget);
    const firstNav=document.querySelector('[data-page=regnskap]');
    if(away){
      if(st.page==='kommune'){
        alt.replaceChildren();
        if(st.ch){
          const chapterRows=db.posts.filter(r=>Number(r.ch)===Number(st.ch)&&r.scope==='ordinary');
          if(chapterRows.length){
            const row=chapterRows.find(r=>st.post&&r.post===st.post)||chapterRows[0];
            const link=el('a','geo-origin');
            const path=[row.group,row.sub,row.ch];if(st.post)path.push(row.post);
            link.href=hashFor(row.side,'ordinary',path);
            const selected=st.post&&row.post===st.post?row.amount:byOres(chapterRows);
            const subject=st.post&&row.post===st.post?'Post '+row.post+' · '+row.title:'Kap. '+row.ch+' · '+row.chapter;
            const total=byOres(db.posts.filter(r=>r.side===row.side&&r.scope==='ordinary'));
            link.append(el('span','','Tilbake til regnskapet'),el('strong','',subject),el('span','geo-origin-value',fmt(selected)+' mrd. kr · '+sig(selected/total*100)+' av alle utgifter'));
            alt.append(link);
          }
        }
        const geo=el('div');alt.append(geo);window.renderGeo(geo,{ch:st.ch,post:st.post,series:st.series,level:st.level,code:st.code,onSelection:choice=>{
          if(active!==st||!geo.isConnected)return;
          const q=new URLSearchParams();if(st.ch)q.set('kap',st.ch);if(st.post)q.set('post',st.post);
          if(choice.series)q.set('serie',choice.series);if(choice.level&&choice.level!=='land'){q.set('nivaa',choice.level);q.set('sted',choice.code);}
          const hash='#kommune'+(q.size?'?'+q.toString():'');
          if(hash!==location.hash)history.replaceState(null,'',hash);
        }});
      }else window.renderMethod(alt);
      document.title=initialSection?entryTitle:(st.page==='kommune'?'Kommuneoppslag':'Kilder og metode')+' · Statsatlas 2025';if(prior?.page!==st.page)window.scrollTo(0,0);firstNav.href=menuUrl('regnskap',lastReg);return;
    }
    alt.replaceChildren();chain=L.visiblePath(st);current=chain.at(-1);st.path=current.path;
    related=st.side==='ut'&&st.path.length>=2?sources.filter(s=>current.rows.some(r=>matches(s,r))):[];
    reading=st.vis==='avtaler'&&related.length>0;
    if(edit)lastBudget=route();else lastReg=route();
    budgetNav.href=menuUrl('budsjett',lastBudget);firstNav.href=menuUrl('regnskap',lastReg);
    id('heading').innerHTML=edit?'Lag ditt eget statsbudsjett':'Statsregnskapet <span>2025</span>';
    const topicTitle=!edit&&!st.topic&&st.scope==='ordinary'&&st.path.length===1&&st.path[0]===entryGroup;
    if(topicTitle)id('heading').textContent=st.side==='ut'?'Folketrygden i 2025':'Hvor mye tjener staten på olje og gass?';
    document.title=initialSection&&(!entryGroup||topicTitle)
      ?entryTitle:id('heading').textContent+' · Statsatlas';
    $('.hero-badge').innerHTML='<span></span> '+(edit?'Simulator · Regnskap 2025':'Endelig regnskap');
    $('.hero p').textContent=edit?'Start med det staten faktisk brukte og fikk inn i 2025. Se hvordan valgene dine påvirker balansen.':'Hvor kommer statens penger fra, og hva går de til?';
    if(topicTitle) $('.hero p').textContent=st.side==='ut'?'Se hvordan 703,4 milliarder kroner ble fordelt på ytelser.':'Staten satt igjen med 664,0 milliarder kroner fra olje og gass i 2025. Se hva som kom fra skatt, statens egne felt og Equinor.';
    id('launch').innerHTML=edit?'Tilbake til regnskapet <span>→</span>':'Lag ditt eget statsbudsjett <span>→</span>';
    id('launch').href=edit?menuUrl('regnskap',route({page:'regnskap'})):destinations.budsjett;
    id('explore-title').textContent=edit?'Fordel pengene':'Utforsk regnskapet';
    id('scope').value=st.scope;
    document.querySelectorAll('[data-side]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.side===st.side));
    totalsBase={inn:L.annual('inn',st.scope,false),ut:L.annual('ut',st.scope,false)};totalsBase.balance=totalsBase.inn-totalsBase.ut;
    calculate();kpis();toolsBar();controls();routeBar();workspace();paintIcons(acc);
    const drill=scrollOnNavigate||(!prior&&st.path.length>1)||prior&&prior.page===st.page&&st.path.join('/')!==prior.path.join('/');
    scrollOnNavigate=false;
    if(drill||prior&&prior.vis!==st.vis&&prior.page===st.page){
      const where=innerWidth<740?id('pinned'):$('.workspace-tools');
      if(where.getBoundingClientRect().top<0||id('flow').getBoundingClientRect().top>innerHeight*.34)where.scrollIntoView({block:'start'});
      id('flow').focus({preventScroll:true});
    }else if(!prior||prior.page!==st.page)window.scrollTo(0,0);
  }
  $('.skip').onclick=e=>{e.preventDefault();id('main-content').focus();id('main-content').scrollIntoView()};
  paintIcons();id('global-search').onclick=goSearch;
  id('scope').onchange=e=>move(active.path,{scope:e.target.value});
  document.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>pickSide(b.dataset.side));
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||$('dialog[open]')||e.target.closest?.('input, textarea, select, [contenteditable=true]'))return;
    if(e.key==='/'||((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')){e.preventDefault();goSearch()}
    else if(e.key==='ArrowLeft'&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!id('accounts-page').hidden&&current?.parent){e.preventDefault();up()}
  });
  const monthly=atlas.detail();monthly.catch(()=>{});
  Promise.all(['accounts.json','explanations.json','sources.json'].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error(url);return r.json()}))).then(([data,gloss,extra])=>{
    db=data;sources=extra;atlas.init(data,gloss);
    // Show the yearly totals at once. The monthly file is much larger and takes over when it arrives.
    const yearly=Object.fromEntries(db.posts.map(p=>[p.ch+p.post,[['','','','',Math.round((p.amount||0)*100),...Array(11).fill(null)]]]));
    L=createLedger(db,{posts:yearly},{getItem:()=>null,setItem(){}});
    detailed=monthly.then(raw=>{
      detail=raw;L=createLedger(db,raw,{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)});ready=true;
    });
    detailed.catch(()=>{});
    window.addEventListener('hashchange',render);render();
  }).catch(failed);
})();
