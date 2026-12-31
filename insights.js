// Explanations are keyed by the full branch, chapter/post, or chart of accounts code.
(function () {
  'use strict';
  const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
  const fields=['group','sub','ch','post'], names=['group','sub','chapter','title'];
  const number = new Intl.NumberFormat('nb-NO',{maximumFractionDigits:2});
  const exact = n=>number.format(n)+' kr';
  function short(v) {
    const [div,u]=Math.abs(v)>=1e9?[1e9,'mrd. kr']:Math.abs(v)>=1e6?[1e6,'mill. kr']:Math.abs(v)>=1e3?[1e3,'tusen kr']:[1,'kr'];
    return number.format(v/div)+' '+u;
  }
  function total(rows,key='amount'){
    const valid=rows.filter(x=>Number.isFinite(x[key]));
    return valid.length ? valid.reduce((s,x)=>s+Math.round(x[key]*100),0)/100 : null;
  }
  function top(rows,key,label,value) {
    const m=new Map();
    for(const r of rows) {
      const id=key(r);if(!m.has(id))m.set(id,[label(r),0]);
      m.get(id)[1]+=Math.round(value(r)*100);
    }
    return Array.from(m.values()).filter(([,v])=>v).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,3).map(([n,v])=>[n,v/100]);
  }
  let data,gloss,details;
  function detail(){
    if(window.DFO_DETAIL)return Promise.resolve(window.DFO_DETAIL);
    if(!details)details=fetch('detail.json',{priority:'low'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>window.DFO_DETAIL=d).catch(e=>{details=null;throw e});
    return details;
  }
  function match(row,depth){
    return data.posts.filter(p=>p.side===row.side && p.scope===row.scope && fields.slice(0,depth).every(k=>p[k]===row[k]));
  }
  function lookup(r,d){
    const prefix=[r.side,r.group,r.sub].join('|');
    if(d===1)return gloss.groups[r.side+'|'+r.group];
    if(d===2)return gloss.subs[prefix];
    if(d===3)return gloss.branchChapters?.[prefix+'|'+r.ch]||gloss.chapters[r.ch];
    if(d===4)return gloss.posts[r.ch+r.post];
  }
  const src=(i)=>gloss.sources[i];
  function account(r,d,rows) {
    rows=rows||match(r,d);
    const caption=['Regnskapsoversikt','Hovedgruppe','Undergruppe','Kapittel '+r.ch,'Kap. '+r.ch+' · Post '+r.post][d];
    const title=d?r[names[d-1]]:(r.side==='inn'?'Inntekter':'Utgifter');
    const [copy,source]=lookup(r,d)||[d===0?(r.side==='inn'?'Alle statens bokførte inntekter innenfor avgrensningen du har valgt. Velg en hovedgruppe for å se hvor pengene kom fra.':'Alle statens bokførte utgifter innenfor avgrensningen du har valgt. Velg en hovedgruppe for å følge pengene videre.'):(data.notes[title]||r.category)];
    const obj={title,caption,copy,context:d===4?r.chapter:d===3?r.sub:'',amount:total(rows),original:total(rows,'original'),sources:[src(source),[d?'Bevilgningsregnskapet 2025':'Statsrekneskapen 2025',d?data.sources.fin:data.sources.report]]};
    if(d<4){
      obj.examples=top(rows,p=>p[fields[d]],p=>(d===2?'Kap. '+p.ch+' · ':d===3?'Post '+p.post+' · ':'')+p[names[d]],p=>p.amount);
      obj.exampleTitle=['Hovedgrupper','Undergrupper','Kapitler','Poster'][d]+' i utvalget';
      if(d===3&&data.posts.some(p=>p.ch===r.ch&&!rows.includes(p)))obj.note='Her vises bare den delen av kapittel '+r.ch+' som hører til «'+r.sub+'». Du kan se alle postene under «Hele kapittel '+r.ch+'».';
    }else{
      obj.more=async()=>{
        const db=await detail(),lines=db.posts[r.ch+r.post];
        if(!lines)return null;
        const list=top(lines,p=>p[3],p=>db.arts[p[3]]||p[3],p=>p.slice(4).reduce((a,v)=>a+(v||0),0)/100);
        return [list.length>1?'Største artskontoer i 2025':'Bokført på artskonto',list,['DFØ · Statsregnskapet',data.sources.dfo]];
      };
    }
    return obj;
  }
  function book(level,code,title,amount,parent,post){
    const art=level==='art',under=level==='under',org=level==='org';
    const caption=art?'Artskonto '+code:under?'Underpost '+code.slice(-2):org?'Virksomhet':'Regnskapsfører';
    const byLevel=art?gloss.arts[code]:under?gloss.under[code]:org?
      'Dette er virksomheten som rapporterte beløpet på posten. Mottakeren av en utbetaling kan være en annen, for eksempel en person, en kommune eller en leverandør.':
      'Denne enheten har ført beløpet i regnskapet for virksomheten. En virksomhet kan ha flere regnskapsførere.';
    return {title,caption,copy:byLevel,amount,context:parent, note:art?'En artskonto forteller hva slags inntekt eller utgift som er ført. Beløpet gjelder bare det valgte utsnittet av posten.':org||level==='unit'?(code==='50'?'Samlet føring i statsregnskapet.':'Organisasjonsnummer '+code):'Denne underposten inngår i beregningen av driftsresultatet. Inntekter og utgifter har motsatt fortegn.',sources:[art?src(+code<300||[504,508,518,541,600,601,604,605,607,780,784].includes(+code)?'srs':(+code>=1975&&+code<=1977)||[807,817,818,885,886].includes(+code)?'forvalt':'chart'):under?src(gloss.posts[post]?.[1]):null,['DFØ · Statsregnskapet',data.sources.dfo]]};
  }
  function dot(title,get){
    const b=el("button","info-dot");b.type="button";b.setAttribute("aria-label","Forklaring av "+title);b.setAttribute("aria-haspopup","dialog");b.title="Hva er "+title+"?";
    b.innerHTML='<svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7.8" stroke="currentColor" stroke-width="1.45"/><path d="M10 9v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="6.1" r="1.13" fill="currentColor"/></svg>';
    b.onclick=e=>{e.stopPropagation();e.preventDefault();if(!window.atlas.inline?.(get,b))dialog(get(),b)};
    return b;
  }
  function dialog(o,button){
    const box=el('dialog','info-box');
    box.setAttribute('aria-labelledby','info-title');
    const head=el('div','info-head'),x=el('button','info-close','×');x.type='button';x.setAttribute('aria-label','Lukk forklaring');
    const h=el('h2','',o.title);h.id='info-title';
    x.onclick=()=>box.close();
    head.append(el('span','',o.caption),x);box.append(head,h);fill(box,o);
    box.addEventListener('click',e=>{if(e.target!==box)return;const pos=box.getBoundingClientRect();if(e.clientX<pos.left||e.clientX>pos.right||e.clientY<pos.top||e.clientY>pos.bottom)box.close()});
    const close=()=>box.close();
    window.addEventListener('hashchange',close);
    box.onclose=()=>{window.removeEventListener('hashchange',close);box.remove();if(button.isConnected)button.focus({preventScroll:true})};
    document.body.append(box);box.showModal();
  }
  // Everything below the title. Also used by the permanent explanation beside the accounts.
  function fill(box,o){
    if(o.context)box.append(el('p','info-context',o.context));
    box.append(el('p','info-copy',o.copy));
    if(o.amount!=null){
      const nums=el('dl','info-amounts');
      const add=(key,v)=>{const col=el('div');col.append(el('dt','',key),el('dd','',short(v)));col.lastChild.title=exact(v);nums.append(col)};
      add(o.amountLabel||'Regnskap 2025',o.amount);
      if(o.original!=null)add('Saldert budsjett',o.original);
      box.append(nums);
    }
    const part=el('div','info-breakdown');
    function examples(heading,lines){
      if(!lines?.length)return;
      part.append(el('h3','',heading));
      for(const [label,amount] of lines){const line=el('div','info-line');const num=el('b','',short(amount));num.title=exact(amount);line.append(el('span','',label),num);part.append(line)}
    }
    examples(o.exampleTitle,o.examples);box.append(part);
    if(o.note)box.append(el('p','info-note',o.note));
    const foot=el('div','info-sources');foot.append(el('span','','Kilder'));
    const links=new Set();
    function source(item){
      if(!item||!item[1]||links.has(item[1]))return;
      links.add(item[1]);const a=el('a','',item[0]);a.href=item[1];a.target='_blank';a.rel='noopener noreferrer';foot.append(a);
    }
    (o.sources||[]).forEach(source);box.append(foot);
    if(o.more)o.more().then(result=>{if(result&&box.isConnected&&part.isConnected){examples(...result);if(result[1]?.length)source(result[2])}}).catch(()=>{});
  }
  function geo(series,place,amount) {
    const nav=series.org==='nav',id=series.ch.padStart(4,'0'),entry=series.post?gloss.posts[id+series.post]:gloss.chapters[id];
    const txt=series.id==='nav634'?'Støtte til personer som deltar i arbeidsmarkedstiltak, blant annet til livsopphold eller ekstrautgifter.':entry?.[0]||series.note||'Utbetalinger i den valgte ordningen i 2025.';
    return dot(series.title+' i '+place,()=>({title:series.title,context:place,amount,amountLabel:'Utbetalt i 2025',caption:nav?'Nav · Bosted':'Rammetilskudd',copy:txt,note:(amount==null?'Det er ikke oppgitt et beløp her. ':'')+(nav?'Nav fordeler utbetalinger etter mottakernes bosted. Statistikken kan avvike fra beløpet i statsregnskapet.':'Dette er utbetalinger gjennom inntektssystemet. Avregninger og tidspunkt kan gi avvik fra statsregnskapet.'),sources:[[nav?'Nav · Utbetalinger':'Kommunal- og distriktsdepartementet',series.url],src(entry?.[1])]}));
  }
  window.atlas={init(d,g){data=d;gloss=g},dot,fill,account,book,geo,short,detail,lookup,
    rowDot(r,d,rows){return dot(d?r[names[d-1]]:r.side==='inn'?'Inntekter':'Utgifter',()=>account(r,d,rows))},
    dfoSource(){return ['DFØ · Statsregnskapet',data.sources.dfo]},
    report(){return ['Statsrekneskapen 2025',data.sources.report]}
  };
})();
