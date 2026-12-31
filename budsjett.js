(function(){
  'use strict';
  const id=n=>document.getElementById(n);
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
  const number=(v,d)=>new Intl.NumberFormat('nb-NO',{minimumFractionDigits:d,maximumFractionDigits:d}).format(v);
  const full=v=>number(v,0)+' kr';
  // Små poster ville blitt 0,0 milliarder, så de vises i millioner.
  const short=v=>!v?'–':Math.abs(v)>=1e9?number(v/1e9,1):number(v/1e6,Math.abs(v)<1e7?1:0)+' mill.';
  const signed=v=>(v>0?'+':'')+(v?short(v):'0');
  const sum=(rows,key)=>rows.reduce((t,r)=>t+r[key],0);
  const sides=id('b-sides'),find=id('b-find'),input=find.querySelector('input'),status=id('b-status'),results=id('b-results'),tree=id('b-tree');
  const hint=status.textContent;
  let side='ut',posts;
  const load=()=>posts||(posts=fetch('/budsjett-2026.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>d.posts.filter(p=>p.scope==='ordinary')).catch(e=>{posts=null;throw e}));
  function line(name,rows,note,cls){
    const n=el('div','b-row'+(cls?' '+cls:'')),label=el('span','b-name',name),now=sum(rows,'budget2026'),then=sum(rows,'budget2025'),book=sum(rows,'account2025');
    if(note)label.append(el('small','',note));
    n.append(label);
    for(const [c,v,f] of [['b-now',now,short],['b-then',then,short],['b-diff',now-then,signed],['b-book',book,short]]){const x=el('span',c,f(v));x.title=full(v);n.append(x)}
    return n;
  }
  const size=r=>Math.max(Math.abs(r.budget2026),Math.abs(r.budget2025));
  function open(box){
    const target=box.querySelector('.b-posts');
    if(target.childElementCount)return;
    target.replaceChildren(el('p','b-note','Henter postene …'));
    load().then(all=>{
      const mine=all.filter(p=>p.side===box.dataset.side&&p.group===box.dataset.group&&p.sub===box.dataset.sub),chapters=Map.groupBy?Map.groupBy(mine,p=>p.ch):mine.reduce((m,p)=>m.set(p.ch,[...(m.get(p.ch)||[]),p]),new Map());
      target.replaceChildren();
      for(const rows of [...chapters.values()].sort((a,b)=>sum(b,'budget2026')-sum(a,'budget2026'))){
        target.append(line(rows[0].chapter,rows,'Kapittel '+Number(rows[0].ch),'b-chapter'));
        for(const r of rows.sort((a,b)=>size(b)-size(a)))target.append(line(r.title.replace(/:$/,''),[r],'Post '+r.post));
      }
    }).catch(()=>target.replaceChildren(el('p','b-note','Fikk ikke hentet postene. Lukk raden og prøv igjen.')));
  }
  tree.addEventListener('toggle',e=>{
    const box=e.target;if(!box.matches('.b-sub'))return;
    if(box.open)open(box);else if(!box.querySelector('.b-row.b-chapter'))box.querySelector('.b-posts').replaceChildren();
  },true);
  function search(){
    const words=input.value.trim().toLocaleLowerCase('nb').split(/\s+/).filter(Boolean),on=words.join('').length>1;
    tree.hidden=on;results.hidden=!on;
    if(!on){status.textContent=hint;return}
    load().then(all=>{
      if(tree.hidden===false)return;
      const hits=all.filter(p=>p.side===side&&words.every(w=>(p.title+' '+p.chapter+' '+p.sub+' '+p.group+' '+Number(p.ch)).toLocaleLowerCase('nb').includes(w))).sort((a,b)=>size(b)-size(a));
      status.textContent=hits.length?(hits.length>60?'Viser de 60 største av '+hits.length+' poster':hits.length+(hits.length===1?' post':' poster'))+' blant '+(side==='ut'?'utgiftene':'inntektene')+'.':'Ingen treff blant '+(side==='ut'?'utgiftene':'inntektene')+'.';
      results.replaceChildren(...(hits.length?[tree.querySelector('.b-head').cloneNode(true)]:[]),...hits.slice(0,60).map(r=>line(r.title.replace(/:$/,''),[r],r.chapter+' · kapittel '+Number(r.ch)+', post '+r.post)));
    }).catch(()=>{status.textContent='Fikk ikke hentet postene. Prøv igjen.'});
  }
  function pick(next){
    side=next;
    for(const b of sides.children)b.setAttribute('aria-pressed',b.dataset.side===side);
    for(const s of tree.children)s.hidden=s.id!==side;
    search();
  }
  sides.hidden=find.hidden=false;
  sides.onclick=e=>{const b=e.target.closest('button');if(b)pick(b.dataset.side)};
  input.oninput=search;
  pick(location.hash==='#inn'?'inn':'ut');
})();
