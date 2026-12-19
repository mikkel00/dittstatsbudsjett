// Each row is one unique chapter/post, subpost, organisation, reporting unit and account.
// The year is the sum of actual signed monthly entries. Amounts are kept in øre.
(function () {
  "use strict";
  const topics = {
    ikt:{name:"IKT", codes:["104","128","474","498","642","643","652","655","671","675"]},
    konsulenter:{name:"Konsulenter",codes:["670","671","672","673"]}
  };
  const names=["Januar","Februar","Mars","April","Mai","Juni","Juli","August","September","Oktober","November","Desember"];
  const meta={
    group:["Hovedgruppe","Hovedgrupper"],sub:["Undergruppe","Undergrupper"],ch:["Kapittel","Kapitler"],post:["Post","Poster"],
    under:["Underpost","Underposter","under"],org:["Virksomhet","Virksomheter","orgs"],unit:["Regnskapsfører","Regnskapsførere","units"],
    art:["Artskonto","Artskontoer","arts"],q:["Kvartal","Kvartaler"],m:["Måned","Måneder"],root:["Samlet","Hovedgrupper"]
  };
  const columns=["group","sub","ch","post"];
  const key="statsatlas:budsjett-2025:v1";
  function init(db,ledger,storage){
    const all=[], bySide={inn:[],ut:[]};
    for(const p of db.posts){
      const id=p.ch+p.post;
      const entries=ledger.posts[id]||[["","","","",...Array(12).fill(null)]];
      for(const line of entries){
        const base=line.slice(4),amount=base.reduce((s,v)=>s+(v||0),0);
        const r={p,id,under:line[0],org:line[1],unit:line[2],art:line[3],base,amount,value:amount,months:[...base]};
        all.push(r);bySide[p.side].push(r);
      }
    }
    const within=(p,scope)=>scope==="all"||p.scope==="ordinary"||(scope==="fund"&&p.scope==="fund");
    const roots=new Map();
    function collect({side,scope,topic}){
      const k=[side,scope,topic].join('/');
      if(!roots.has(k))roots.set(k,bySide[side].filter(r=>within(r.p,scope)&&(!topic||topics[topic].codes.includes(r.art))));
      return roots.get(k);
    }
    function next(nodes,rows){
      const n=nodes.length-1;
      if(n<4)return columns[n];
      if(!rows[0]?.art)return null;
      const has=k=>nodes.some(t=>t.kind===k);
      if(!has("under")&&rows.some(r=>r.under))return "under";
      if(!has("org"))return "org";
      if(!has("unit")&&rows.some(r=>r.org!==r.unit))return "unit";
      if(!has("art"))return "art";
      return null;
    }
    function title(kind,code,p){
      if(kind==="root")return code==="ut"?"Utgifter":"Inntekter";
      if(kind==="ch")return p.chapter;
      if(kind==="post")return p.title;
      if(kind==="q")return code+". kvartal";
      if(kind==="m")return names[+code-1];
      if(meta[kind][2])return ledger[meta[kind][2]][code]||code||"Uspesifisert";
      return code;
    }
    const whole=Array.from({length:12},(_,i)=>i);
    function make(parent,kind,code,rows,months=whole) {
      const p=rows[0]?.p,display=title(kind,code,p);
      const step=columns.includes(kind)?code:kind+":"+code;
      const path=parent?[...parent.path,step]:[];
      const tag=kind==="under"?"Underpost "+code.slice(-2):["ch","post","art"].includes(kind)?meta[kind][0]+" "+code:meta[kind][0];
      const name=kind==='ch'?'Kap. '+code+' · '+display:kind==='post'||kind==='art'||kind==='under'?tag+' · '+display:display;
      const node={parent,kind,code,rows,p,title:display,name,tag,months,path,missing:months.length!==12&&!rows.some(r=>months.some(i=>r.base[i]!=null))};
      node.base=sum(node,false);
      return node;
    }
    function sum(node,edit){
      let value=0;
      if(node.months.length===12){for(const r of node.rows)value+=edit?r.value:r.amount;}
      else for(const r of node.rows){const data=edit?r.months:r.base;for(const i of node.months)value+=data[i]||0}
      return value;
    }
    function split(parent,kind){
      if(!kind)return [];
      if(kind==="q"||kind==="m"){
        const periods=kind==="q"?[1,2,3,4]:parent.months.map(i=>i+1);
        return periods.map(n=>make(parent,kind,String(n),parent.rows,kind==="q"?whole.slice(3*n-3,3*n):[n-1]));
      }
      const map=new Map();
      for(const r of parent.rows){
        const v=columns.includes(kind)?r.p[kind]:r[kind];
        if(!map.has(v))map.set(v,[]);
        map.get(v).push(r);
      }
      const nodes=Array.from(map,([code,rows])=>make(parent,kind,code,rows));
      return nodes.sort((a,b)=>Math.abs(b.base)-Math.abs(a.base)||a.title.localeCompare(b.title,"nb"));
    }
    function walk(state){
      const rows=collect(state),root=make(null,"root",state.side,rows);
      const nodes=[root];
      for(let i=0;i<=state.path.length;i++){
        const node=nodes.at(-1);
        const shortcut=i>=4&&node.months.length===12&&node.rows[0]?.art&&
          (state.path[i]?.startsWith("m:")||i===state.path.length&&state.vis==="mnd");
        // Older saved adjustments can include a quarter. Replay them without offering it as a new level.
        const oldQuarter=node.kind==="art"&&state.path[i]?.startsWith("q:");
        const kind=node.kind==="m"?null:shortcut||node.kind==="q"?"m":oldQuarter?"q":next(nodes,node.rows);
        node.next=kind;
        node.children=split(node,kind);
        const selected=node.children.find(c=>c.path.at(-1)===state.path[i]);
        if(!selected||selected.missing)break;
        nodes.push(selected);
      }
      return nodes;
    }
    // Keep every named budget level. A single technical classification describes
    // the same amount, so attach it to the parent instead of adding another choice.
    // The original path on each child remains intact for accounting and saved plans.
    function visiblePath(state){
      const path=state.path.filter(step=>!step.startsWith("q:"));
      const raw=walk({...state,path}), visible=[];
      const technical=new Set(["org","unit","art"]);
      const isFact=n=>n.children.length===1&&technical.has(n.next);
      let end=raw.at(-1);
      while(isFact(end)){
        end=end.children[0];
        raw.push(end);
        end.next=next(raw,end.rows);
        end.children=split(end,end.next);
      }
      for(const node of raw){
        const parent=visible.at(-1);
        if(parent&&isFact(parent)){
          parent.facts.push(node);
          parent.children=node.children;
          parent.next=node.next;
          for(const child of parent.children)child.parent=parent;
        }else{
          node.facts=[];
          node.parent=parent||null;
          visible.push(node);
        }
      }
      return visible;
    }
    function target(state){
      const rows=collect(state).filter(r=>state.path.every((code,i)=>{
        if(i<4)return r.p[columns[i]]===code;
        const [k,v]=code.split(':');
        return k==="q"||k==="m"||r[k]===v;
      }));
      let months=whole;
      for(const id of state.path.slice(4)){
        const [kind,number]=id.split(':');
        if(kind==='q')months=whole.slice(3*number-3,3*number);
        if(kind==='m')months=[+number-1];
      }
      return {rows,months};
    }
    function annual(side,scope,edit){
      const rows=collect({side,scope,topic:''});
      return sum({rows,months:whole},edit);
    }
    // Replace the percentage for this selection only. Different views always point to the same cells.
    function set(selection,rate){
      const factor=100+rate;
      for(const r of selection.rows){
        for(const i of selection.months){
          const orig=r.base[i];
          if(orig==null)continue;
          // Split kroner and øre to stay exact even on the largest financing transactions.
          const abs=Math.abs(orig);
          const value=rate===0?orig:Math.sign(orig)*(Math.floor(abs/100)*factor+Math.round((abs%100)*factor/100));
          r.value+=value-r.months[i];
          r.months[i]=value;
        }
      }
    }
    let actions=[],cache=null,saved=true,trial=null;
    function snapshot(s,node,rate){
      return {side:s.side,scope:s.scope,topic:s.topic||'',path:[...node.path],name:node.name,rate};
    }
    function cancelPreview(only){
      if(!trial||only&&trial.node!==only)return false;
      const {node,original}=trial;
      node.rows.forEach((r,i)=>{r.months=original[i];r.value=r.months.reduce((t,v)=>t+(v||0),0)});
      trial=null;return true;
    }
    function preview(node,rate){
      if(trial&&trial.node!==node)cancelPreview();
      if(!trial)trial={node,before:sum(node,true),original:node.rows.map(r=>r.months.slice())};
      set(node,rate);
    }
    function save(){
      try{storage.setItem(key,JSON.stringify(actions));saved=true}catch{saved=false}
    }
    function run(){
      trial=null;
      for(const r of all){r.value=r.amount;r.months=r.base.slice()}
      for(const a of actions){
        const part=target(a);
        const before=sum(part,true);
        set(part,a.rate);
        a.delta=sum(part,true)-before;
      }
    }
    function commit(s,node,rate){
      preview(node,rate);
      const delta=sum(node,true)-trial.before;
      const changed=delta!==0||node.rows.some((r,i)=>node.months.some(m=>r.months[m]!==trial.original[i][m]));
      trial=null;
      if(changed){
        const a=snapshot(s,node,rate);
        actions.push({...a,delta});
        cache=null;save();
      }
    }
    function remove(i){
      if(i<0||i>=actions.length)return;
      actions.splice(i,1);cache=null;run();save();
    }
    function reset(){
      if(!actions.length&&cache){actions=cache;cache=null}
      else{cache=actions;actions=[]}
      run();save();
    }
    try{
      const list=JSON.parse(storage.getItem(key)||"[]");
      if(Array.isArray(list))actions=list.filter(a=>["inn","ut"].includes(a?.side)&&["ordinary","fund","all"].includes(a.scope)
        &&["","ikt","konsulenter"].includes(a.topic)&&typeof a.name==="string"&&Array.isArray(a.path)&&a.path.length<=10
        &&a.path.every(c=>typeof c==="string")&&Number.isInteger(a.rate)&&Math.abs(a.rate)<=100&&walk(a).length===a.path.length+1);
      run();
    }catch{saved=false;actions=[];run()}
    return {all,meta,names,topics,whole,within,walk,visiblePath,split,sum,target,collect,annual,cancelPreview,preview,commit,remove,reset,
      get actions(){return actions},get saved(){return saved},get recoverable(){return !!cache?.length&&!actions.length}};
  }
  window.createLedger=init;
})();
