/* Statsregnskapet 2025. The selected path always refers to the current side and scope. */
(function () {
  "use strict";
  const keys = ["group","sub","ch","post"];
  const fields = ["group","sub","chapter","title"];
  const plural = ["hovedgrupper","undergrupper","kapitler","poster"];
  const singular = ["hovedgruppe","undergruppe","kapittel","post"];
  const unitNames = [[1e9,"mrd. kr"],[1e6,"mill. kr"],[1e3,"tusen kr"],[1,"kr"]];
  const formats = new Map();
  const running = new WeakMap();
  const num = (value,digits=1) => {
    if (!formats.has(digits)) formats.set(digits, new Intl.NumberFormat("nb-NO",{minimumFractionDigits:digits,maximumFractionDigits:digits}));
    return formats.get(digits).format(value);
  };
  function parts(n) {
    const [scale,unit]=unitNames.find(([s])=>Math.abs(n)>=s) || unitNames[3];
    const digits = scale===1 ? Number.isInteger(n) ? 0 : 2 : Math.abs(n)<scale*10 && Math.abs(n)>=scale ? 2 : 1;
    return [num(n/scale,digits),unit];
  }
  const exact = (n) => num(n,Number.isInteger(n) ? 0 : 2) + " kr";
  const compact = (n) => parts(n).join(" ");
  const count = (rows,word,single) => num(rows,0) + " " + (rows===1?single:word);
  const el = (tag,cl,txt) => {
    const node=document.createElement(tag);
    if(cl) node.className=cl;
    if(txt!=null) node.textContent=txt;
    return node;
  };
  function action(cl,text,fn) {
    const b=el("button",cl,text);
    b.type="button"; b.addEventListener("click",fn); return b;
  }
  function sum(rows,key) {
    let ores=0, has=false;
    for(const row of rows) if(Number.isFinite(row[key])) {ores+=Math.round(row[key]*100);has=true;}
    return has ? ores/100 : null;
  }
  function labelTitle(row,index) {
    return row[fields[index]] || row[keys[index]];
  }
  const sourceDesc = (row,depth) => {
    if(depth===3) return row.category && row.area && row.category !== row.area ?
      row.area + " · " + row.category : (row.category||row.area||"");
    if(depth===4) return "Kap. " + row.ch + " · " + row.chapter;
    return "";
  };
  function budgetInfo(frame,rows,depth) {
    const box=el("details","xr-disclosure");
    const summary=el("summary","xr-summary");
    summary.append(el("span","","Budsjett og regnskapsgrunnlag"),el("span","xr-plus","+"));
    box.append(summary);
    const content=el("div","xr-budget-body");
    const actual=sum(rows,"amount");
    const table=el("table","xr-budget");
    const cap=el("caption","","Beløp i kroner");table.append(cap);
    const head=el("thead");const headers=el("tr");
    ["Grunnlag","Beløp"].forEach((s)=>headers.append(el("th","",s)));
    head.append(headers);table.append(head);
    const body=el("tbody");
    function entry(label,v) {
      const tr=el("tr");const th=el("th","",label);th.scope="row";tr.append(th,el("td","", v==null?"Ikke oppgitt":exact(v)));body.append(tr);
    }
    entry("Forslag til budsjett",sum(rows,"proposal"));
    const initial=sum(rows,"original"), final=sum(rows,"revised");
    entry("Saldert budsjett",initial); entry("Nysaldert budsjett",final); entry("Regnskap 2025",actual);
    entry("Avvik fra saldert",initial==null?null:(Math.round(actual*100)-Math.round(initial*100))/100);
    entry("Avvik fra nysaldert",final==null?null:(Math.round(actual*100)-Math.round(final*100))/100);
    const inc=sum(rows,"incoming"),out=sum(rows,"outgoing");
    if(inc || out){entry("Overført fra 2024",inc);entry("Overført til 2026",out);}
    table.append(body);content.append(table);
    content.append(el("p","xr-fine","Saldert budsjett er Stortingets opprinnelige vedtak. Nysaldert budsjett inkluderer endringene gjennom året. Avvik er regnskap minus budsjett."));
    if(rows.some(r=>r.rawOnly)) content.append(el("p","xr-fine","Utvalget inkluderer bokføringer som bare finnes i DFØs årsfil. Budsjettsummene omfatter postene med publisert budsjett."));
    const row=rows[0];
    if(depth>=3 && row){
      const dl=el("dl","xr-meta");
      const pair=(k,v)=>{if(v)dl.append(el("dt","",k),el("dd","",v));};
      pair("Departement",row.dept);pair("Programområde",row.area);pair("Programkategori", row.category);if(depth===4)pair("Stikkord",row.note);
      content.append(dl);
    }
    box.append(content);frame.append(box);
  }
  function fullChapter(frame,ctx,all,path,reference) {
    if(path.length<3 || !Array.isArray(ctx.chapterRows) || typeof ctx.goToPost!=="function") return;
    const complete=ctx.chapterRows.filter(row=>row.ch===reference.ch);
    if(!complete.length) return;
    const inBranch=new Set(all.filter(row=>row.group===path[0] && row.sub===path[1] && row.ch===path[2]).map(row=>row.post));
    if(complete.every(row=>inBranch.has(row.post))) return;
    const details=el("details","xr-disclosure xr-chapter-all");
    const summary=el("summary","xr-summary");
    summary.append(el("span","","Hele kapittel "+reference.ch),el("span","xr-plus","+"));
    details.append(summary);
    const coverage=el("p","xr-fine xr-coverage",num(inBranch.size,0)+" av "+num(complete.length,0)+" poster på kapitlet inngår i den valgte undergruppen og avgrensningen.");
    frame.append(coverage);
    const list=el("ul","xr-chapter-posts");
    for(const row of [...complete].sort((a,b)=>a.post.localeCompare(b.post,"nb",{numeric:true}))){
      const line=el("li"), button=action("xr-chapter-link","",()=>ctx.goToPost(row));
      const label=el("span","xr-chapter-name");
      label.append(el("span","xr-code","Post "+row.post),el("span","",row.title));
      const value=el("span","xr-row-amount",compact(row.amount));value.title=exact(row.amount);
      const arrow=el("span","xr-arrow","›");arrow.setAttribute("aria-hidden","true");
      button.append(label,value,arrow);line.className="with-info";line.append(button,atlas.rowDot(row,4));list.append(line);
    }
    const total=el("div","xr-chapter-sum");
    total.append(el("span","","Sum alle poster"),el("strong","",exact(sum(complete,"amount"))));
    details.append(list,total);
    if(complete.some(row=>row.scope==="finance")) details.append(el("p","xr-fine","Kapitlets sum inkluderer finansposter."));
    frame.append(details);
  }
  window.basis={budgetInfo,fullChapter};
})();
