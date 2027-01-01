/* Espace PC — exclusivement Productivity, D3 v7. Aucun chiffre codé en dur. */
import { headline } from "./reading.js?v=1";
const N = new Intl.NumberFormat("fr-FR");
const F = new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
const fmt = v => Number.isFinite(v) ? F.format(Math.abs(v)<.005?0:v).replace("-","−") : "—";
const colors = {data:"#e8710a",context:"#8e8e93",select:"#0071e3",ink:"#1d1d1f",muted:"#6e6e73",line:"#e5e5ea",paper:"#ffffff"};
const durations = [
    ["study_hours_per_day","Études",colors.context],
    ["phone_usage_hours","Téléphone",colors.data],
    ["social_media_hours","Réseaux sociaux",colors.data],
    ["youtube_hours","YouTube",colors.data],
    ["gaming_hours","Jeux vidéo",colors.data],
    ["sleep_hours","Sommeil",colors.context]
];
const inputs = [
    ["phone_usage_hours","Téléphone",12], ["social_media_hours","Réseaux sociaux",8],
    ["study_hours_per_day","Études",10], ["youtube_hours","YouTube",6], ["gaming_hours","Jeux vidéo",6]
];
const digitalInputs = inputs.filter(([k])=>k!=="study_hours_per_day");
const outcomes = [
    ["productivity_score","Score de productivité",100],
    ["focus_score","Score de concentration",100],
    ["final_grade","Note finale",100],
    ["attendance_percentage","Présence en cours (%)",100]
];
const factors = [...inputs.map(([k,l])=>[k,l]),["sleep_hours","Sommeil"],["attendance_percentage","Présence"],["focus_score","Concentration"],["stress_level","Stress"],["assignments_completed","Travaux terminés"]];
const required = [...new Set(["age",...durations.map(x=>x[0]),...outcomes.map(x=>x[0]),...factors.map(x=>x[0])])];
let cleanup = null;
export function pearson(rows,x,y){
    if(rows.length<3)return null;
    const ax=d3.mean(rows,r=>r[x]),ay=d3.mean(rows,r=>r[y]);
    let cov=0,xx=0,yy=0;
    for(const r of rows){const a=r[x]-ax,b=r[y]-ay;cov+=a*b;xx+=a*a;yy+=b*b;}
    return xx&&yy?cov/Math.sqrt(xx*yy):null;
}
function el(tag,attrs={},text){
    const n=document.createElement(tag);
    Object.entries(attrs).forEach(([k,v])=>k==="class"?n.className=v:n.setAttribute(k,String(v)));
    if(text!==undefined)n.textContent=text;
    return n;
}
function button(label,fn,attrs={}){const b=el("button",{type:"button",...attrs},label);b.onclick=fn;return b;}
function card(title,desc,wide=false){
    const a=el("article",{class:"ac-card"+(wide?" ac-wide":"")});
    const h=el("h3",{},title),body=el("div",{class:"ac-chart"});
    a.append(h,body);headline(h,null,title,[desc]);return {a,body,h,title,desc,finding:null};
}
function svgChart(node,w,h,label){
    return d3.select(node).append("svg").attr("class","ac-svg").attr("viewBox",`0 0 ${w} ${h}`).attr("role","group").attr("aria-label",label);
}
function axis(g){g.attr("class","ac-axis");return g;}
function axisLabel(svg,x,y,label,rotate=false){
    const n=svg.append("text").attr("class","ac-axis-label").attr("text-anchor","middle").attr("x",x).attr("y",y).text(label);
    if(rotate)n.attr("transform",`rotate(-90,${x},${y})`);return n;
}
function range(v,max){return `[${fmt(v[0])} ; ${fmt(v[1])}${v[1]===max?"]":"["} h`;}
function inputLabel(key){return inputs.find(d=>d[0]===key)?.[1]||key;}
function inputMax(key){return inputs.find(d=>d[0]===key)?.[2]||12;}
function outcomeLabel(key){return outcomes.find(d=>d[0]===key)?.[1]||key;}
export function boxSummary(values){
    const sorted=values.filter(Number.isFinite).sort(d3.ascending);
    if(!sorted.length)return null;
    const q1=d3.quantileSorted(sorted,.25),med=d3.quantileSorted(sorted,.5),q3=d3.quantileSorted(sorted,.75);
    const iqr=q3-q1,lowFence=q1-1.5*iqr,highFence=q3+1.5*iqr;
    const inside=sorted.filter(v=>v>=lowFence&&v<=highFence);
    return {n:sorted.length,q1,med,q3,low:inside[0],high:inside[inside.length-1],outliers:sorted.filter(v=>v<lowFence||v>highFence)};
}
function contrastText(fill){
    const c=d3.rgb(fill),f=v=>{const x=v/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
    const lum=.2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);
    return lum>.179?"#080f0a":"#fff";
}
function interval(v,max,step){const lo=Math.min(Math.floor(v/step)*step,max-step);return [lo,lo+step];}
function inside(value,lo,hi,max){return value>=lo&&(value<hi||(hi===max&&value<=hi));}
function correlationText(r){return r===null?"non calculable":`r = ${fmt(r)}`;}
export function renderAcademic(data){
    cleanup?.();
    const screen=document.querySelector("#academic .laptop-screen");
    if(!screen)return;
    const header=screen.querySelector(".laptop-browser");
    const raw=data?.productivity?.rows||[];
    const rows=raw.map(r=>({...r,...Object.fromEntries(required.map(k=>[k,r[k]===undefined||r[k]===null||r[k]===""?NaN:Number(r[k])]))})).filter(r=>required.every(k=>Number.isFinite(r[k])));
    const root=el("div",{class:"ac-root"});
    screen.replaceChildren(...(header?[header]:[]),root);
    root.append(el("h2",{class:"ac-title"},"Une journée d’études"),el("p",{class:"ac-desc"},"Productivity · Habitudes numériques, concentration et vie académique."));
    if(!rows.length){root.append(el("p",{class:"ac-empty"},"Données Productivity indisponibles. Vérifie Data/clean/productivity_clean.csv."));return;}
    const ageMin=d3.min(rows,r=>r.age),ageMax=d3.max(rows,r=>r.age),genders=[...new Set(rows.map(r=>r.gender))];
    const labelGender=g=>({Female:"Femmes",Male:"Hommes",Other:"Autre"}[g]||g);
    const initial=()=>({gender:"",minAge:ageMin,maxAge:ageMax,x:"social_media_hours",y:"final_grade",heatX:"social_media_hours",boxX:"social_media_hours",boxY:"attendance_percentage",corrY:"productivity_score",selected:null,boxSelected:null});
    let state=initial();
    const toolbar=el("div",{class:"ac-toolbar"}),controls=el("div",{class:"ac-controls"}),status=el("p",{class:"ac-status","aria-live":"polite"}),chips=el("div",{class:"ac-chips"});
    const reset=button("Réinitialiser",()=>{state=initial();update();},{class:"ac-reset","data-ac-focus":"reset"});
    toolbar.append(controls,reset,status,chips);
    const kpis=el("div",{class:"ac-kpis"});
    const grid=el("div",{class:"ac-grid"});
    const time=card("À quoi ressemble une journée ?","Moyenne, médiane et intervalle interquartile des durées déclarées.",true);
    const density=card("Temps numérique et résultats","Chaque case représente le nombre d’étudiants dans une plage de valeurs.",true);
    const box=card("Présence en cours selon l’usage numérique","Distribution de l’indicateur choisi par tranches de deux heures.",true);
    const heat=card("Études × usage numérique","Score de productivité moyen selon le temps d’études et une activité numérique.",true);
    const corr=card("Quels facteurs sont associés aux résultats ?","Corrélations de Pearson avec un indicateur de résultat, sur une échelle de −1 à +1.",true);
    grid.append(time.a,box.a,density.a,heat.a,corr.a);
    root.append(toolbar,kpis,grid);
    const discarded=raw.length-rows.length;
    if(discarded)root.append(el("p",{class:"ac-note"},N.format(discarded)+" lignes exclues car elles contiennent des valeurs numériques invalides."));
    root.append(el("p",{class:"ac-note"},"Source : Productivity. Les scores et durées sont ceux du fichier. Les associations ne démontrent pas de causalité ; la construction du score de productivité n’est pas documentée ici."));
    const tip=el("div",{class:"ac-tooltip",role:"tooltip",hidden:""});
    document.body.append(tip);
    const hide=()=>{tip.hidden=true;};
    function show(info,event,n){
        tip.textContent=info;tip.hidden=false;
        const box=n.getBoundingClientRect(),x=event?.clientX??box.left+box.width/2,y=event?.clientY??box.top;
        tip.style.left=Math.max(8,Math.min(window.innerWidth-tip.offsetWidth-8,x+13))+"px";
        tip.style.top=Math.max(8,Math.min(window.innerHeight-tip.offsetHeight-8,y+13))+"px";
    }
    function wire(n,info,callback,key,pressed=false){
        n.setAttribute("aria-label",info);n.setAttribute("tabindex","0");n.setAttribute("role",callback?"button":"img");
        if(key)n.setAttribute("data-ac-focus",key);
        if(callback){n.setAttribute("aria-pressed",String(pressed));n.addEventListener("click",callback);n.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();callback();}});}
        n.addEventListener("pointerenter",e=>show(info,e,n));n.addEventListener("pointermove",e=>show(info,e,n));n.addEventListener("pointerleave",hide);
        n.addEventListener("focus",()=>show(info,null,n));n.addEventListener("blur",hide);
    }
    const base=()=>rows.filter(r=>(!state.gender||r.gender===state.gender)&&r.age>=state.minAge&&r.age<=state.maxAge);
    const subset=(omit=null)=>base().filter(r=>{
        const h=state.selected,b=state.boxSelected;
        if(omit!=="heat"&&h&&!(inside(r.study_hours_per_day,...h.study,10)&&inside(r[h.key],...h.usage,inputMax(h.key))))return false;
        if(omit!=="box"&&b&&!inside(r[b.key],...b.range,inputMax(b.key)))return false;
        return true;
    });
    const empty=n=>n.append(el("p",{class:"ac-empty"},"Aucun étudiant dans cette sélection."));
    function field(parent,label,options,val,fn,key){
        const wrap=el("label",{class:"ac-field"});wrap.append(el("span",{},label));
        const s=el("select",{"aria-label":label,"data-ac-focus":key});
        options.forEach(([v,l])=>s.append(el("option",{value:v},l)));s.value=String(val);
        s.onchange=()=>{fn(s.value);update();};wrap.append(s);parent.append(wrap);
    }
    function renderControls(r){
        controls.replaceChildren();chips.replaceChildren();
        const ages=d3.range(ageMin,ageMax+1).map(a=>[a,a+" ans"]);
        field(controls,"Genre",[["","Tous"],...genders.map(g=>[g,labelGender(g)])],state.gender,v=>state.gender=v,"gender");
        field(controls,"Âge minimum",ages,state.minAge,v=>{state.minAge=+v;state.maxAge=Math.max(state.maxAge,+v);},"min");
        field(controls,"Âge maximum",ages,state.maxAge,v=>{state.maxAge=+v;state.minAge=Math.min(state.minAge,+v);},"max");
        status.textContent=N.format(r.length)+" / "+N.format(rows.length)+" étudiants sélectionnés";
        if(state.selected)chips.append(button("Études "+range(state.selected.study,10)+" · "+inputLabel(state.selected.key)+" "+range(state.selected.usage,inputMax(state.selected.key))+"  ×",()=>{state.selected=null;update();},{class:"ac-chip","data-ac-focus":"heat-chip"}));
        if(state.boxSelected)chips.append(button(inputLabel(state.boxSelected.key)+" "+range(state.boxSelected.range,inputMax(state.boxSelected.key))+"  ×",()=>{state.boxSelected=null;update();},{class:"ac-chip","data-ac-focus":"box-chip"}));
    }
    function renderKpis(r){
        kpis.replaceChildren();
        for(const [label,key,suffix] of [["Études","study_hours_per_day"," h/j"],["Réseaux sociaux","social_media_hours"," h/j"],["Présence","attendance_percentage"," %"],["Productivité","productivity_score"," / 100"]]){
            const a=el("div",{class:"ac-kpi"});a.append(el("span",{},label),el("strong",{},r.length?fmt(d3.mean(r,d=>d[key]))+suffix:"—"),el("small",{},"Moyenne"));kpis.append(a);
        }
    }
    function renderTime(r){
        const n=time.body;n.replaceChildren();if(!r.length){empty(n);return;}
        const data=durations.map(([key,label,color])=>{const values=r.map(d=>d[key]).sort(d3.ascending);return {key,label,color,mean:d3.mean(values),med:d3.quantileSorted(values,.5),q1:d3.quantileSorted(values,.25),q3:d3.quantileSorted(values,.75)};});
        time.finding=r.length?`${d3.greatest(data,d=>d.mean).label} et ${low([...data].sort((a,b)=>b.mean-a.mean)[1].label)} occupent le plus d’heures`:null;
        const W=690,H=320,L=132,R=74,T=22,B=50, svg=svgChart(n,W,H,"Durée quotidienne par activité, moyenne et intervalle interquartile");
        const x=d3.scaleLinear().domain([0,12]).range([L,W-R]),y=d3.scalePoint().domain(data.map(d=>d.label)).range([T+12,H-B-10]);
        axis(svg.append("g").attr("transform",`translate(0,${H-B})`).call(d3.axisBottom(x).ticks(6).tickFormat(d=>d+" h")));
        axis(svg.append("g").attr("transform",`translate(${L},0)`).call(d3.axisLeft(y).tickSize(0)));
        const g=svg.selectAll(".ac-range").data(data).join("g").attr("class","ac-range").attr("transform",d=>`translate(0,${y(d.label)})`);
        g.append("line").attr("x1",x(0)).attr("x2",x(12)).attr("stroke",colors.line);
        g.append("line").attr("x1",d=>x(d.q1)).attr("x2",d=>x(d.q3)).attr("stroke",d=>d.color).attr("stroke-width",10).attr("stroke-linecap","round").attr("opacity",.48);
        g.append("line").attr("x1",d=>x(d.med)).attr("x2",d=>x(d.med)).attr("y1",-9).attr("y2",9).attr("stroke",colors.ink).attr("stroke-width",2);
        g.append("circle").attr("cx",d=>x(d.mean)).attr("r",5.5).attr("fill",d=>d.color).attr("stroke","#fff").attr("stroke-width",1.3);
        g.append("text").attr("x",W-R+9).attr("y",4).attr("class","ac-value").text(d=>fmt(d.mean)+" h");
        g.append("rect").attr("x",L).attr("y",-14).attr("width",W-L-8).attr("height",28).attr("fill","transparent").each(function(d){wire(this,d.label+" · moyenne "+fmt(d.mean)+" h · médiane "+fmt(d.med)+" h · 50 % centraux : "+fmt(d.q1)+"–"+fmt(d.q3)+" h · n = "+N.format(r.length),null,"time-"+d.key);});
        n.append(el("p",{class:"ac-legend"},"● Moyenne   |   Trait vertical : médiane   |   Segment : 50 % centraux   |   Orange : usages numériques"));
        const inconsistent=r.filter(d=>d.social_media_hours>d.phone_usage_hours).length;
        n.append(el("p",{class:"ac-note"},N.format(inconsistent)+" / "+N.format(r.length)+" déclarent davantage d’heures sur les réseaux que sur leur téléphone. Les durées peuvent se chevaucher ; elles ne sont ni additionnées ni exprimées comme des parts du téléphone."));
    }
    function renderBox(r){
        const n=box.body;n.replaceChildren();
        const settings=el("div",{class:"ac-controls ac-chart-controls"});n.append(settings);
        field(settings,"Activité (boxplots)",digitalInputs.map(([k,l])=>[k,l]),state.boxX,v=>{state.boxX=v;state.boxSelected=null;},"box-x");
        field(settings,"Indicateur (boxplots)",outcomes.map(([k,l])=>[k,l]),state.boxY,v=>state.boxY=v,"box-y");
        box.title=outcomeLabel(state.boxY).replace(" (%)","")+" selon l’usage numérique";box.finding=null;
        if(!r.length){empty(n);return;}
        const key=state.boxX, max=inputMax(key), label=inputLabel(key), yLabel=outcomeLabel(state.boxY);
        const groups=d3.range(0,max,2).map(lo=>({lo,hi:lo+2,values:[]}));
        for(const row of r){const [lo]=interval(row[key],max,2);groups[lo/2].values.push(row[state.boxY]);}
        for(const g of groups){g.stats=boxSummary(g.values);g.label=range([g.lo,g.hi],max);}
        const W=690,H=380,L=68,R=20,T=18,B=80, svg=svgChart(n,W,H,yLabel+" par tranche de "+label.toLowerCase());
        const x=d3.scaleBand().domain(groups.map(g=>g.label)).range([L,W-R]).padding(.24);
        const y=d3.scaleLinear().domain([0,100]).range([H-B,T]);
        svg.append("g").attr("class","ac-gridlines").attr("transform",`translate(${L},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W-L-R)).tickFormat(""));
        axis(svg.append("g").attr("transform",`translate(${L},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(v=>state.boxY==="attendance_percentage"?v+" %":v)));
        axis(svg.append("g").attr("transform",`translate(0,${H-B})`).call(d3.axisBottom(x).tickSizeOuter(0)));
        const active=g=>state.boxSelected?.key===key&&state.boxSelected.range[0]===g.lo;
        const unit=state.boxY==="attendance_percentage"?" %":" / 100";
        const bw=Math.min(68,x.bandwidth()*.8), center=g=>x(g.label)+x.bandwidth()/2;
        const good=groups.filter(g=>g.stats?.n>=30);
        const vis=svg.selectAll("g.ac-box-group").data(good).join("g").attr("class","ac-box-group").attr("opacity",g=>state.boxSelected&&!active(g)?.45:1);
        vis.append("line").attr("x1",center).attr("x2",center).attr("y1",g=>y(g.stats.low)).attr("y2",g=>y(g.stats.high)).attr("stroke",colors.ink).attr("stroke-width",1.3);
        for(const k of ["low","high"])vis.append("line").attr("x1",g=>center(g)-bw*.25).attr("x2",g=>center(g)+bw*.25).attr("y1",g=>y(g.stats[k])).attr("y2",g=>y(g.stats[k])).attr("stroke",colors.ink).attr("stroke-width",1.3);
        vis.append("rect").attr("x",g=>center(g)-bw/2).attr("y",g=>y(g.stats.q3)).attr("width",bw).attr("height",g=>Math.max(1,y(g.stats.q1)-y(g.stats.q3))).attr("fill","#ffe3c7").attr("stroke",g=>active(g)?colors.select:colors.data).attr("stroke-width",g=>active(g)?2.5:1.5).attr("rx",2);
        vis.append("line").attr("x1",g=>center(g)-bw/2).attr("x2",g=>center(g)+bw/2).attr("y1",g=>y(g.stats.med)).attr("y2",g=>y(g.stats.med)).attr("stroke",colors.ink).attr("stroke-width",2.5);
        vis.each(function(g){d3.select(this).selectAll("circle.ac-outlier").data([...new Set(g.stats.outliers)]).join("circle").attr("class","ac-outlier").attr("cx",center(g)).attr("cy",d=>y(d)).attr("r",2).attr("fill",colors.data).attr("opacity",.55);});
        svg.selectAll(".ac-box-count").data(groups).join("text").attr("class","ac-box-count").attr("x",center).attr("y",H-B+42).attr("text-anchor","middle").text(g=>"n = "+N.format(g.values.length)+(g.values.length&&g.values.length<30?" *":""));
        svg.selectAll("rect.ac-box-target").data(groups).join("rect").attr("class","ac-box-target").attr("x",g=>x(g.label)).attr("y",T).attr("width",x.bandwidth()).attr("height",H-B-T).attr("fill","transparent")
          .each(function(g){const a=g.stats,info=label+" "+g.label+" · n = "+N.format(g.values.length)+(a&&a.n>=30?" · médiane "+fmt(a.med)+unit+" · Q1 "+fmt(a.q1)+unit+" · Q3 "+fmt(a.q3)+unit+" · moustaches "+fmt(a.low)+"–"+fmt(a.high)+unit+" · "+N.format(a.outliers.length)+" observations hors moustaches":" · effectif insuffisant (< 30)");wire(this,info,g.values.length?()=>{state.boxSelected=active(g)?null:{key,range:[g.lo,g.hi]};update();}:null,"box-"+g.lo,!!active(g));});
        axisLabel(svg,(W+L-R)/2,H-7,label+" (h/j)");axisLabel(svg,14,(T+H-B)/2,yLabel,true);
        n.append(el("p",{class:"ac-legend"},"Boîte : Q1–Q3 (50 % centraux) · Trait : médiane · Moustaches : valeurs dans 1,5 × IQR · Points : observations hors moustaches."));
        if(good.length>1){const medians=good.map(g=>g.stats.med),gap=d3.max(medians)-d3.min(medians);box.finding=gap<3?`${({attendance_percentage:"La présence",final_grade:"La note finale",focus_score:"La concentration",productivity_score:"La productivité"})[state.boxY]} change à peine selon ${({phone_usage_hours:"le temps de téléphone",social_media_hours:"le temps de réseaux",youtube_hours:"le temps de YouTube",gaming_hours:"le temps de jeu"})[key]}`:`${({attendance_percentage:"Présence",final_grade:"Note finale",focus_score:"Concentration",productivity_score:"Productivité"})[state.boxY]} : jusqu’à ${Math.round(gap)} points d’écart selon ${({phone_usage_hours:"le temps de téléphone",social_media_hours:"le temps de réseaux",youtube_hours:"le temps de YouTube",gaming_hours:"le temps de jeu"})[key]}`;n.append(el("p",{class:"ac-insight"},"Médianes observées : "+fmt(d3.min(medians))+" à "+fmt(d3.max(medians))+unit+" sur les tranches ayant au moins 30 étudiants. Écart entre médianes : "+fmt(d3.max(medians)-d3.min(medians))+(state.boxY==="attendance_percentage"?" points de pourcentage.":" points.")));}
        n.append(el("p",{class:"ac-note"},"Clique sur une tranche pour filtrer les autres graphiques. Les boîtes conservent le contexte des autres filtres (n = "+N.format(r.length)+"). Les groupes de moins de 30 étudiants (*) ne sont pas résumés."));
    }
    function renderDensity(r){
        const n=density.body;n.replaceChildren();
        const settings=el("div",{class:"ac-controls ac-chart-controls"});n.append(settings);
        field(settings,"Activité (axe X)",inputs.map(([k,l])=>[k,l]),state.x,v=>state.x=v,"x");
        field(settings,"Indicateur (axe Y)",outcomes.map(([k,l])=>[k,l]),state.y,v=>state.y=v,"y");
        if(!r.length){empty(n);return;}
        const [,,maxX]=inputs.find(a=>a[0]===state.x);
        const xStep=1,yStep=10,maxY=100, map=new Map();
        for(const row of r){const [x0]=interval(row[state.x],maxX,xStep),[y0]=interval(row[state.y],maxY,yStep);const k=x0+"-"+y0;map.set(k,(map.get(k)||0)+1);}
        const cells=d3.range(0,maxX,xStep).flatMap(x0=>d3.range(0,maxY,yStep).map(y0=>({x0,y0,n:map.get(x0+"-"+y0)||0})));
        const mx=d3.max(cells,d=>d.n)||1;
        const W=690,H=360,L=68,R=20,T=14,B=62,svg=svgChart(n,W,H,"Densité des étudiants par durée et résultat");
        const x=d3.scaleLinear().domain([0,maxX]).range([L,W-R]),y=d3.scaleLinear().domain([0,100]).range([H-B,T]);
        const color=d3.scaleSequential().domain([1,Math.max(2,mx)]).interpolator(d3.interpolateRgb("#fff0e0","#b34700"));
        const xLabel=inputs.find(d=>d[0]===state.x)[1],yLabel=outcomes.find(d=>d[0]===state.y)[1];
        svg.selectAll("rect").data(cells).join("rect").attr("x",d=>x(d.x0)+.7).attr("y",d=>y(d.y0+10)+.7).attr("width",x(1)-x(0)-1.4).attr("height",y(0)-y(10)-1.4).attr("rx",2).attr("fill",d=>d.n?color(d.n):"#f2f2f7")
          .each(function(d){if(d.n)wire(this,`${xLabel} : ${d.x0}–${d.x0+1} h · ${yLabel} : ${d.y0}–${d.y0+10} · ${N.format(d.n)} étudiants (${fmt(100*d.n/r.length)} %)`,null,"density-"+d.x0+"-"+d.y0);});
        axis(svg.append("g").attr("transform",`translate(0,${H-B})`).call(d3.axisBottom(x).ticks(maxX)));
        axis(svg.append("g").attr("transform",`translate(${L},0)`).call(d3.axisLeft(y).ticks(5)));
        axisLabel(svg,(W+L-R)/2,H-12,xLabel+" (h/j)");axisLabel(svg,15,(T+H-B)/2,yLabel,true);
        ramp(n,"#fff0e0","#b34700","1",N.format(mx),"Nombre d’étudiants", "0 : gris");
        const corr=pearson(r,state.x,state.y);density.title=`${xLabel} et ${low(yLabel).replace(" (%)","")}`;density.finding=corr===null?null:Math.abs(corr)<.1?`Aucun lien visible entre ${low(xLabel).replace("youTube","YouTube")} et ${low(yLabel).replace(" (%)","")}`:Math.abs(corr)>=.3?`${xLabel} et ${low(yLabel).replace(" (%)","")} ${corr>0?"augmentent ensemble":"évoluent en sens inverse"}`:null;
        n.append(el("p",{class:"ac-insight"},`${xLabel} et ${yLabel.toLowerCase()} : ${correlationText(corr)} · n = ${N.format(r.length)}.`+(corr!==null&&Math.abs(corr)<.1?" Association linéaire très faible dans cette sélection.":"")));
    }
    function ramp(node,c1,c2,min,max,label,extra){
        const l=el("div",{class:"ac-ramp"}),bar=el("span");bar.style.background=`linear-gradient(90deg,${c1},${c2})`;
        l.append(el("span",{},label),el("span",{},min),bar,el("span",{},max));if(extra)l.append(el("span",{},extra));node.append(l);
    }
    function renderHeat(r){
        const n=heat.body;n.replaceChildren();
        const settings=el("div",{class:"ac-controls ac-chart-controls"});n.append(settings);
        field(settings,"Activité numérique (heatmap)",digitalInputs.map(([k,l])=>[k,l]),state.heatX,v=>{state.heatX=v;state.selected=null;},"heat-x");
        if(!r.length){empty(n);return;}
        const key=state.heatX,max=inputMax(key),label=inputLabel(key),nc=max/2;
        const cells=d3.range(0,10,2).flatMap(s=>d3.range(0,max,2).map(p=>({study:[s,s+2],usage:[p,p+2],rows:[]})));
        for(const row of r){const si=interval(row.study_hours_per_day,10,2)[0]/2,pi=interval(row[key],max,2)[0]/2;cells[si*nc+pi].rows.push(row);}
        const W=690,H=360,L=68,R=20,T=14,B=62,svg=svgChart(n,W,H,"Productivité moyenne selon heures d’études et "+label.toLowerCase());
        const x=d3.scaleLinear().domain([0,10]).range([L,W-R]),y=d3.scaleLinear().domain([0,max]).range([H-B,T]);
        const color=d3.scaleSequential().domain([0,100]).interpolator(d3.interpolateRgb("#fff0e0","#b34700"));
        const rs=pearson(r,"study_hours_per_day","productivity_score"),rk=pearson(r,key,"productivity_score");
        heat.title=`Productivité selon les études et ${low(label).replace("youTube","YouTube")}`;
        heat.finding=rs!==null&&rs>=.3?(Math.abs(rk)<.1?`La productivité suit les heures d’études, pas ${({phone_usage_hours:"le téléphone",social_media_hours:"les réseaux sociaux",youtube_hours:"YouTube",gaming_hours:"les jeux vidéo"})[key]}`:"La productivité augmente avec les heures d’études"):null;
        const active=d=>state.selected?.key===key&&state.selected.study[0]===d.study[0]&&state.selected.usage[0]===d.usage[0];
        const fill=d=>d.rows.length>=30?color(d3.mean(d.rows,a=>a.productivity_score)):"#e5e5ea";
        const g=svg.selectAll("g.ac-cell").data(cells).join("g").attr("class","ac-cell");
        g.append("rect").attr("x",d=>x(d.study[0])+1).attr("y",d=>y(d.usage[1])+1).attr("width",x(2)-x(0)-2).attr("height",y(0)-y(2)-2).attr("rx",3)
          .attr("fill",fill).attr("stroke",d=>active(d)?colors.select:"transparent").attr("stroke-width",3)
          .attr("opacity",d=>state.selected&&!active(d)?.62:1)
          .each(function(d){const avg=d3.mean(d.rows,a=>a.productivity_score),info="Études "+range(d.study,10)+" · "+label+" "+range(d.usage,max)+" · "+N.format(d.rows.length)+" étudiants · "+(d.rows.length>=30?"score moyen "+fmt(avg)+"/100":"effectif insuffisant (< 30)");wire(this,info,d.rows.length?()=>{state.selected=active(d)?null:{key,study:d.study,usage:d.usage};update();}:null,"heat-"+d.study[0]+"-"+d.usage[0],!!active(d));});
        g.append("text").attr("pointer-events","none").attr("x",d=>x(d.study[0]+1)).attr("y",d=>y(d.usage[0]+1)+4).attr("text-anchor","middle").attr("class","ac-cell-label").attr("fill",d=>contrastText(fill(d))).text(d=>d.rows.length>=30?fmt(d3.mean(d.rows,a=>a.productivity_score)):"—");
        axis(svg.append("g").attr("transform",`translate(0,${H-B})`).call(d3.axisBottom(x).ticks(5)));
        axis(svg.append("g").attr("transform",`translate(${L},0)`).call(d3.axisLeft(y).ticks(nc)));
        axisLabel(svg,(W+L-R)/2,H-12,"Études (h/j)");axisLabel(svg,16,(T+H-B)/2,label+" (h/j)",true);
        ramp(n,"#fff0e0","#b34700","0","100","Score moyen","Gris : n < 30");
        n.append(el("p",{class:"ac-note"},"Clique sur une cellule pour filtrer les autres graphiques. Cette carte conserve le contexte des autres filtres (n = "+N.format(r.length)+"). Les scores sont masqués pour les groupes de moins de 30 étudiants."));
    }
    function renderCorr(r){
        const n=corr.body;n.replaceChildren();
        const settings=el("div",{class:"ac-controls ac-chart-controls"});n.append(settings);
        field(settings,"Indicateur (corrélations)",outcomes.map(([k,l])=>[k,l]),state.corrY,v=>state.corrY=v,"corr-y");
        if(r.length<3){n.append(el("p",{class:"ac-empty"},"Au moins trois observations sont nécessaires."));return;}
        const label=outcomes.find(a=>a[0]===state.corrY)[1];
        const data=factors.filter(d=>d[0]!==state.corrY).map(([k,l])=>({k,l,r:pearson(r,k,state.corrY)})).filter(d=>d.r!==null).sort((a,b)=>Math.abs(b.r)-Math.abs(a.r));
        if(!data.length){empty(n);return;}
        corr.title=`Facteurs liés à : ${low(label).replace(" (%)","")}`;corr.finding=Math.abs(data[0].r)>=.1?`${data[0].l} : le facteur le plus lié ${({productivity_score:"à la productivité",focus_score:"à la concentration",final_grade:"à la note finale",attendance_percentage:"à la présence"})[state.corrY]}`:"Aucun facteur n’est vraiment lié à cet indicateur";
        const W=690,H=44+data.length*32,L=142,R=48,T=12,B=38,svg=svgChart(n,W,H,"Corrélations avec "+label);
        const x=d3.scaleLinear().domain([-1,1]).range([L,W-R]),y=d3.scaleBand().domain(data.map(d=>d.l)).range([T,H-B]).padding(.24);
        svg.append("line").attr("x1",x(0)).attr("x2",x(0)).attr("y1",T).attr("y2",H-B).attr("stroke",colors.ink).attr("stroke-width",1);
        axis(svg.append("g").attr("transform",`translate(0,${H-B})`).call(d3.axisBottom(x).ticks(4).tickFormat(d3.format(".1f"))));
        axis(svg.append("g").attr("transform",`translate(${L},0)`).call(d3.axisLeft(y).tickSize(0)));
        const g=svg.selectAll(".ac-corr").data(data).join("g").attr("class","ac-corr");
        g.append("rect").attr("x",d=>Math.min(x(0),x(d.r))).attr("y",d=>y(d.l)).attr("width",d=>Math.abs(x(d.r)-x(0))).attr("height",y.bandwidth()).attr("rx",2).attr("fill",d=>colors.data);
        g.append("circle").attr("cx",d=>x(d.r)).attr("cy",d=>y(d.l)+y.bandwidth()/2).attr("r",3).attr("fill",d=>colors.data);
        g.append("text").attr("x",d=>x(d.r)+(d.r<0?-7:7)).attr("y",d=>y(d.l)+y.bandwidth()/2+4).attr("text-anchor",d=>d.r<0?"end":"start").attr("class","ac-value").text(d=>fmt(d.r));
        g.append("rect").attr("x",L).attr("y",d=>y(d.l)).attr("width",W-L-R).attr("height",y.bandwidth()).attr("fill","transparent").each(function(d){wire(this,d.l+" / "+label+" : "+correlationText(d.r)+" · n = "+N.format(r.length),null,"corr-"+d.k);});
        n.append(el("p",{class:"ac-legend"},"À droite de zéro : association positive · À gauche : association négative."));
        n.append(el("p",{class:"ac-insight"},label+" : "+data[0].l+" présente la corrélation absolue la plus élevée parmi les variables affichées ("+correlationText(data[0].r)+")."));
    }
    // Titre calculé + notes de méthode rangées derrière ⓘ.
    function present(c){
        const notes=[...c.body.querySelectorAll(".ac-note")];notes.forEach(n=>n.remove());
        headline(c.h,c.finding,c.title,[c.desc,...notes.map(n=>n.textContent)]);
    }
    const low=s=>s.charAt(0).toLowerCase()+s.slice(1);
    function update(){
        const focus=document.activeElement?.getAttribute("data-ac-focus");hide();
        const r=subset();renderControls(r);renderKpis(r);renderTime(r);renderBox(subset("box"));renderDensity(r);renderHeat(subset("heat"));renderCorr(r);[time,box,density,heat,corr].forEach(present);
        if(focus)[...root.querySelectorAll("[data-ac-focus]")].find(n=>n.getAttribute("data-ac-focus")===focus)?.focus({preventScroll:true});
    }
    document.addEventListener("scroll",hide,true);
    cleanup=()=>{document.removeEventListener("scroll",hide,true);tip.remove();};
    update();
}
