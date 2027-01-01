import { setupBoard } from "./board.js?v=2";
import { headline } from "./reading.js?v=1";
/**
 * Vue générale — description et exploration indépendante des deux populations.
 * Compatible avec loadData() de JavaScript/data.js et les événements de room.js.
 * D3 v7 (déjà chargé dans index.html). Aucun chiffre statistique codé en dur.
 */
const SOURCES = [
    { key: "students", name: "SSMAddiction", title: "Réseaux sociaux et addiction", color: "#5856d6",
      columns: ["Student_ID","Age","Gender","Academic_Level","Country","Avg_Daily_Usage_Hours","Most_Used_Platform","Affects_Academic_Performance","Sleep_Hours_Per_Night","Mental_Health_Score","Relationship_Status","Conflicts_Over_Social_Media","Addicted_Score"] },
    { key: "productivity", name: "Productivity", title: "Habitudes et productivité", color: "#e8710a",
      columns: ["student_id","age","gender","study_hours_per_day","sleep_hours","phone_usage_hours","social_media_hours","youtube_hours","gaming_hours","breaks_per_day","coffee_intake_mg","exercise_minutes","assignments_completed","attendance_percentage","stress_level","focus_score","final_grade","productivity_score"] }
];
// Une couleur = un sens : indigo → SSMAddiction, orange → Productivity, bleu → interactif (voir css/design.css).
const GENDER = { Female: {label:"Femmes",color:"#008ea0"}, Male:{label:"Hommes",color:"#d6336c"}, Other:{label:"Autre",color:"#b08a00"} };
const LEVEL = {"High School":"Secondaire (High School)","Undergraduate":"Undergraduate","Graduate":"Graduate"};
// Données SSMAddiction : trois nuances de l'indigo de la source.
const REL = {Single:{label:"Célibataire",color:"#3634a3"},"In Relationship":{label:"En couple",color:"#6c69e0"},Complicated:{label:"Compliqué",color:"#9a97ee"}};
const EMPTY = "Aucun étudiant dans cette sélection.";
const fmt = new Intl.NumberFormat("fr-FR");
const pctFmt = new Intl.NumberFormat("fr-FR",{minimumFractionDigits:1,maximumFractionDigits:1});
const fmtPct = v => pctFmt.format(v) + " %";
const pct = (n,total) => total ? 100*n/total : 0;
const canonical = s => String(s??"").trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const aliases = {
    uae:"unitedarabemirates",trinidad:"trinidadandtobago",vaticancity:"vatican",bosnia:"bosniaandherz",
    usa:"unitedstatesofamerica",us:"unitedstatesofamerica",unitedstates:"unitedstatesofamerica",
    uk:"unitedkingdom",greatbritain:"unitedkingdom",england:"unitedkingdom",
    southkorea:"southkorea",republicofkorea:"southkorea",korearepublicof:"southkorea",
    northkorea:"northkorea",democraticpeoplesrepublicofkorea:"northkorea",russianfederation:"russia",
    czechrepublic:"czechia",ivorycoast:"cotedivoire",cotedivoire:"cotedivoire",
    vietnam:"vietnam",vietnamsocialistrepublicof:"vietnam",laopeoplesdemocraticrepublic:"laos",
    myanmarburma:"myanmar",burma:"myanmar",turkiye:"turkey",tanzaniaunitedrepublicof:"tanzania",
    unitedrepublicoftanzania:"tanzania",iranislamicrepublicof:"iran",syrianarabrepublic:"syria",
    boliviaplurinationalstateof:"bolivia",venezuelabolivarianrepublicof:"venezuela",
    republicofmoldova:"moldova",macedonia:"northmacedonia",swaziland:"eswatini",
    capeverde:"capeverde",democraticrepublicofthecongo:"demrepcongo",drcongo:"demrepcongo",
    democraticrepublicofcongo:"demrepcongo",congokinshasa:"demrepcongo",congodr:"demrepcongo",
    republicofthecongo:"congo",republicofcongo:"congo",congobrazzaville:"congo",
    bosniaandherzegovina:"bosniaandherz",bosniaandherz:"bosniaandherz",
    centralafricanrepublic:"centralafricanrep",dominicanrepublic:"dominicanrep",
    southsudan:"ssudan",equatorialguinea:"eqguinea",solomonislands:"solomonis",
    falklandislands:"falklandis",westernsahara:"wsahara",timorleste:"timorleste",
    palestine:"palestine",stateofpalestine:"palestine",westbankandgaza:"palestine",
    unitedarabemirates:"unitedarabemirates",brunei:"brunei",bruneidarussalam:"brunei",
    thebahamas:"bahamas",thegambia:"gambia"
};
export function countryKey(s) {
    let v=String(s??"").trim();
    if (/^[A-Z]{2}$/.test(v) && typeof Intl.DisplayNames==="function") {
        try {v=new Intl.DisplayNames(["en"],{type:"region"}).of(v)||v;} catch {}
    }
    const k=canonical(v);
    return aliases[k] || k;
}
const genderKey = r => Object.keys(GENDER).find(k=>canonical(k)===canonical(r.gender)) || r.gender;
const ageOf = r => Number(r.age ?? r.Age);
const labelGender = k => GENDER[k]?.label || k;
const labelLevel = k => LEVEL[k] || k;
const labelRel = k => REL[k]?.label || k;
const countBy = (rows, key) => {
    const m=new Map();
    for(const row of rows){const k=key(row);if(k!==null&&k!==undefined&&k!=="")m.set(k,(m.get(k)||0)+1);}
    return m;
};
/** Filtrage à facettes : les filtres locaux à SSM ne s'appliquent jamais à Productivity. */
export function filterOverviewRows(rows,key,state,omit=null) {
    return rows.filter(r=>{
        if(omit!=="gender" && state.gender && genderKey(r)!==state.gender) return false;
        if(omit!=="age" && (ageOf(r)<state.minAge || ageOf(r)>state.maxAge)) return false;
        if(key==="students"){
            if(omit!=="level" && state.level && r.Academic_Level!==state.level)return false;
            if(omit!=="country" && state.country && countryKey(r.Country)!==state.country)return false;
            if(omit!=="relationship" && state.relationship && r.Relationship_Status!==state.relationship)return false;
        }
        return true;
    });
}
function el(tag, attrs={}, text=null){
    const node=document.createElement(tag);
    for(const [k,v] of Object.entries(attrs)){
        if(k==="class")node.className=v;
        else if(v!==null&&v!==undefined)node.setAttribute(k,String(v));
    }
    if(text!==null)node.textContent=text;
    return node;
}
function bodyCard(title,description,id,wide=false){
    const card=el("article",{class:"card ov-paper"+(wide?" ov-wide":""),"aria-labelledby":id+"-heading"});
    const head=el("div",{class:"ov-card-head"});
    head.append(el("h3",{id:id+"-heading"},title),el("p",{class:"ov-description"},description));
    card.append(head,el("div",{id,class:"overview-chart"}));return card;
}
function chartEmpty(node,message=EMPTY){node.replaceChildren(el("p",{class:"ov-empty",role:"status"},message));}
function makeButton(text,action,attrs={}){const b=el("button",{type:"button",...attrs},text);b.addEventListener("click",action);return b;}
function keyForFocus(node,key){node.setAttribute("data-ov-focus",key);return node;}
function svgTitle(sel,text){sel.append("title").text(text);}
export function worldFeatures(topo){
    // Décode le TopoJSON world-atlas, sans dépendance JS supplémentaire.
    const t=topo.transform;
    const cache=topo.arcs.map(arc=>{
        let x=0,y=0;
        return arc.map(p=>{
            if(!t)return p.slice();
            x+=p[0];y+=p[1];return [x*t.scale[0]+t.translate[0],y*t.scale[1]+t.translate[1]];
        });
    });
    function ring(indices){
        const points=[];
        for(const i of indices){
            const a=i<0?cache[~i].slice().reverse():cache[i];
            points.push(...(points.length?a.slice(1):a));
        }
        if(points.length && (points[0][0]!==points[points.length-1][0]||points[0][1]!==points[points.length-1][1]))points.push(points[0]);
        return points;
    }
    return topo.objects.countries.geometries.map(g=>({
        type:"Feature",id:g.id,properties:g.properties||{},
        geometry:g.type==="Polygon"?{type:"Polygon",coordinates:g.arcs.map(ring)}:
          g.type==="MultiPolygon"?{type:"MultiPolygon",coordinates:g.arcs.map(p=>p.map(ring))}:null
    })).filter(f=>f.geometry && f.properties.name!=="Antarctica");
}
let activeController=null;
export function renderOverview(data){
    activeController?.destroy();
    const section=document.getElementById("overview");
    if(!section)throw new Error("Section #overview introuvable.");
    const root=section.querySelector(".board-paper")||section;
    section.dataset.overviewVersion="3";
    console.info("[Vue générale v3] Graphiques et filtres actifs.");
    const sourceRows=Object.fromEntries(SOURCES.map(s=>[s.key,data[s.key]?.rows||[]]));
    const all=[...sourceRows.students,...sourceRows.productivity];
    const validAges=all.map(ageOf).filter(Number.isFinite);
    const ageMin=validAges.length?Math.min(...validAges):0;
    const ageMax=validAges.length?Math.max(...validAges):0;
    const countryNames=new Map();
    for(const r of sourceRows.students){const key=countryKey(r.Country);if(key&&!countryNames.has(key))countryNames.set(key,r.Country);}
    const genders=[...new Set(all.map(genderKey).filter(Boolean))].sort((a,b)=>Object.keys(GENDER).indexOf(a)-Object.keys(GENDER).indexOf(b));
    const levels=[...new Set(sourceRows.students.map(r=>r.Academic_Level).filter(Boolean))];
    const relations=[...new Set(sourceRows.students.map(r=>r.Relationship_Status).filter(Boolean))];
    const initial=()=>({gender:null,minAge:ageMin,maxAge:ageMax,level:null,country:null,relationship:null,visible:new Set(SOURCES.map(s=>s.key))});
    let state=initial(), features=null, mapError=false, terminated=false;
    const getRows=(key,omit)=>filterOverviewRows(sourceRows[key],key,state,omit);
    root.replaceChildren();
    root.classList.add("ov-root");
    const header=el("div",{class:"ov-heading"});
    header.append(el("h2",{},"Vue générale"),el("p",{},"Découvrir les populations étudiées."));
    const datasets=Object.fromEntries(SOURCES.map(s=>[s.key,el("article",{class:"card ov-dataset","data-source":s.key})]));
    const toolbar=el("div",{class:"ov-toolbar"});
    const filters=el("div",{class:"ov-filters"});
    const status=el("div",{class:"ov-status",role:"status","aria-live":"polite"});
    const chips=el("div",{class:"ov-chips"});
    const reset=makeButton("Réinitialiser les filtres",()=>{state=initial();update();},{class:"ov-reset"});
    const controlsWrap=el("div",{class:"ov-controls"});
    controlsWrap.append(filters,reset);
    toolbar.append(controlsWrap,status,chips);
    const sheets=[
      bodyCard("Répartition par genre","Part de chaque genre dans chaque population.","ov-gender",true),
      bodyCard("Distribution des âges","Part des étudiants à chaque âge, par population.","ov-age",true),
      bodyCard("Répartition géographique","Effectifs par pays déclaré · SSMAddiction.","ov-country",true),
      bodyCard("Niveau d’études","Répartition des niveaux déclarés · SSMAddiction.","ov-level"),
      bodyCard("Statut relationnel","Répartition des statuts déclarés · SSMAddiction.","ov-relationship")
    ];
    // Chaque graphique est une feuille punaisée : x, y, largeur, hauteur (tableau de 1100 × 620), inclinaison. out : rangée sur la tablette au départ.
    setupBoard({root,header,toolbar,redraw:()=>{renderAge();renderCountry();},papers:[
      {id:"students",title:"SSMAddiction",node:datasets.students,box:[20,86,262,250,-.6]},
      {id:"productivity",title:"Productivity",node:datasets.productivity,box:[20,356,262,250,.5]},
      {id:"gender",title:"Répartition par genre",node:sheets[0],box:[314,98,778,250,.3],out:true},
      {id:"age",title:"Distribution des âges",node:sheets[1],box:[302,86,778,250,-.2]},
      {id:"country",title:"Répartition géographique",node:sheets[2],box:[302,356,778,250,.2]},
      {id:"level",title:"Niveau d’études",node:sheets[3],box:[290,368,444,250,-.4],out:true},
      {id:"relationship",title:"Statut relationnel",node:sheets[4],box:[750,366,340,250,.5],out:true}
    ]});
    const find=id=>root.querySelector("#"+id);
    const tip=el("div",{class:"ov-tooltip",role:"tooltip",hidden:""});
    document.body.append(tip);
    const hideTip=()=>{tip.hidden=true;};
    function showTip(text,ev,node){
        tip.textContent=text;tip.hidden=false;
        const rect=node.getBoundingClientRect();
        const x=ev?.clientX??(rect.left+rect.width/2);
        const y=ev?.clientY??rect.top;
        const tw=tip.offsetWidth,th=tip.offsetHeight;
        tip.style.left=Math.max(8,Math.min(window.innerWidth-tw-8,x+13))+"px";
        const top=y+16+th>window.innerHeight?y-th-10:y+16;
        tip.style.top=Math.max(8,top)+"px";
    }
    const onScroll=()=>hideTip();
    window.addEventListener("scroll",onScroll,true);
    function wire(node,label,action,key,pressed=false){
        node.setAttribute("aria-label",label);
        if(action){
            if(node.tagName.toLowerCase()!=="button"){node.setAttribute("role","button");node.setAttribute("tabindex","0");}
            node.setAttribute("aria-pressed",String(pressed));
            keyForFocus(node,key);
            node.addEventListener("click",action);
            if(node.tagName.toLowerCase()!=="button")node.addEventListener("keydown",ev=>{
                if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();action();}
            });
        }
        node.addEventListener("pointerenter",ev=>showTip(label,ev,node));
        node.addEventListener("pointermove",ev=>showTip(label,ev,node));
        node.addEventListener("pointerleave",hideTip);
        node.addEventListener("focus",()=>showTip(label,null,node));
        node.addEventListener("blur",hideTip);
    }
    function toggle(field,value){state[field]=state[field]===value?null:value;update();}
    function pickAge(v){if(state.minAge===v&&state.maxAge===v){state.minAge=ageMin;state.maxAge=ageMax;}else{state.minAge=v;state.maxAge=v;}update();}
    function selectControl(label,opts,value,onChange,key) {
        const wrap=el("label",{class:"ov-field"});
        wrap.append(el("span",{},label));
        const select=el("select",{"aria-label":label});
        for(const [v,l] of opts)select.append(el("option",{value:v},l));
        select.value=String(value??"");keyForFocus(select,key);
        select.addEventListener("change",()=>onChange(select.value));wrap.append(select);return wrap;
    }
    function renderControls(){
        filters.replaceChildren();
        const ages=Array.from({length:Math.max(1,ageMax-ageMin+1)},(_,i)=>[ageMin+i,String(ageMin+i)]);
        filters.append(selectControl("Genre",[["","Tous"],...genders.map(v=>[v,labelGender(v)])],state.gender,v=>{state.gender=v||null;update();},"filter-gender"));
        filters.append(selectControl("Âge minimum",ages,state.minAge,v=>{state.minAge=+v;if(state.minAge>state.maxAge)state.maxAge=state.minAge;update();},"filter-age-min"));
        filters.append(selectControl("Âge maximum",ages,state.maxAge,v=>{state.maxAge=+v;if(state.maxAge<state.minAge)state.minAge=state.maxAge;update();},"filter-age-max"));
        if(ageMin<=18&&ageMax>=24)filters.append(makeButton("18–24 ans",()=>{state.minAge=18;state.maxAge=24;update();},{class:"ov-quick","aria-pressed":String(state.minAge===18&&state.maxAge===24),"data-ov-focus":"quick-age"}));
        if(sourceRows.students.length){
            filters.append(selectControl("Niveau (SSM)",[["","Tous"],...levels.map(v=>[v,labelLevel(v)])],state.level,v=>{state.level=v||null;update();},"filter-level"));
            filters.append(selectControl("Pays (SSM)",[["","Tous"],...[...countryNames].sort((a,b)=>a[1].localeCompare(b[1])).map(([k,v])=>[k,v])],state.country,v=>{state.country=v||null;update();},"filter-country"));
            filters.append(selectControl("Statut (SSM)",[["","Tous"],...relations.map(v=>[v,labelRel(v)])],state.relationship,v=>{state.relationship=v||null;update();},"filter-rel"));
        }
        status.textContent=SOURCES.map(s=>s.name+" : "+fmt.format(getRows(s.key).length)+" / "+fmt.format(sourceRows[s.key].length)+" étudiants").join("  ·  ");
        chips.replaceChildren();
        const list=[
          ["gender",state.gender&&labelGender(state.gender),()=>state.gender=null],
          ["age",state.minAge!==ageMin||state.maxAge!==ageMax?state.minAge+"–"+state.maxAge+" ans":null,()=>{state.minAge=ageMin;state.maxAge=ageMax;}],
          ["level",state.level&&"SSM · "+labelLevel(state.level),()=>state.level=null],
          ["country",state.country&&"SSM · "+countryNames.get(state.country),()=>state.country=null],
          ["relationship",state.relationship&&"SSM · "+labelRel(state.relationship),()=>state.relationship=null]
        ];
        for(const [k,label,clear] of list)if(label)chips.append(makeButton(label+" ×",()=>{clear();update();},{class:"ov-chip","aria-label":"Enlever le filtre "+label,"data-ov-focus":"chip-"+k}));
    }
    function renderCards(){
        for(const s of SOURCES){
            const base=sourceRows[s.key],rows=getRows(s.key),node=datasets[s.key],body=el("div",{class:"ov-dataset-body"});
            node.querySelector(".ov-dataset-body")?.remove();node.append(body);
            node.style.setProperty("--dataset-color",s.color);
            body.append(el("span",{class:"ov-source"},s.name),el("h3",{},s.title));
            if(!base.length){body.append(el("p",{class:"ov-empty"},data[s.key]?.error?"Fichier indisponible : vérifie "+(s.key==="students"?"Data/clean/students_clean.csv":"Data/clean/productivity_clean.csv"):"Source indisponible."));continue;}
            body.append(el("strong",{class:"ov-count"},fmt.format(rows.length)),el("p",{class:"ov-description"},"Étudiants sélectionnés sur "+fmt.format(base.length)));
            const ages=rows.map(ageOf).filter(Number.isFinite);
            const range=ages.length?Math.min(...ages)+"–"+Math.max(...ages)+" ans":"—";
            const fields=s.columns.filter(k=>Object.hasOwn(base[0],k)).length;
            const dl=el("dl",{class:"ov-stats"});
            const specs=[["Variables source",fmt.format(fields)],["Âges",range]];
            if(s.key==="students")specs.push(["Pays",fmt.format(new Set(rows.map(r=>countryKey(r.Country)).filter(Boolean)).size)],["Plateformes",fmt.format(new Set(rows.map(r=>r.Most_Used_Platform).filter(Boolean)).size)]);
            else specs.push(["Pays","Non renseignés"],["Plateformes","Non renseignées"]);
            for(const [k,v] of specs)dl.append(el("dt",{},k),el("dd",{},v));
            body.append(dl);
        }
    }
    function legend(node,items,field=null){
        const container=el("div",{class:"ov-legend"});
        for(const it of items){
            const label=it.label;
            const entry=field?makeButton("",()=>toggle(field,it.key),{"aria-pressed":String(state[field]===it.key),"data-ov-focus":"legend-"+field+"-"+it.key}):el("span");
            const swatch=el("i");swatch.style.background=it.color;
            entry.append(swatch,document.createTextNode(label));container.append(entry);
        }
        node.append(container);
    }
    function sourceLegend(node){
        const l=el("div",{class:"ov-legend ov-source-legend"});
        for(const s of SOURCES){
            const b=makeButton("",()=>{if(state.visible.has(s.key))state.visible.delete(s.key);else state.visible.add(s.key);update();},{"aria-pressed":String(state.visible.has(s.key)),"data-ov-focus":"source-"+s.key+"-"+node.id});
            const i=el("i");i.style.background=s.color;b.append(i,document.createTextNode(s.name));l.append(b);
        }node.append(l);
    }
    function stacked(node,series,keys,items,field,labeler){
        node.replaceChildren();
        legend(node,items,field);
        for(const {name,rows,key} of series){
            const group=el("div",{class:"ov-stacked-group"});
            group.append(el("p",{class:"ov-row-title"},name+" · n = "+fmt.format(rows.length)));
            if(!rows.length){group.append(el("p",{class:"ov-empty"},EMPTY));node.append(group);continue;}
            const sums=countBy(rows,key);
            const bar=el("div",{class:"ov-stack",role:"group","aria-label":name});
            const details=el("div",{class:"ov-stack-values"});
            for(const it of items){
                const n=sums.get(it.key)||0,v=pct(n,rows.length),label=labeler(it.key);
                const info=name+" · "+label+" : "+fmt.format(n)+" / "+fmt.format(rows.length)+" ("+fmtPct(v)+")";
                if(n){
                    const b=el("button",{class:"ov-segment",type:"button"});
                    b.style.width=v+"%";b.style.background=it.color;b.style.color=d3.lab(it.color).l>60?"#1d1d1f":"#fff";
                    if(v>=11)b.textContent=fmtPct(v);
                    if(state[field] && state[field]!==it.key)b.classList.add("ov-dim");
                    wire(b,info,()=>toggle(field,it.key),node.id+"-"+name+"-"+it.key,state[field]===it.key);
                    bar.append(b);
                }
                const value=el("button",{type:"button",class:"ov-value"},label+" "+fmtPct(v)+" ("+fmt.format(n)+")");
                wire(value,info,()=>toggle(field,it.key),node.id+"-value-"+name+"-"+it.key,state[field]===it.key);
                details.append(value);
            }
            group.append(bar,details);node.append(group);
        }
    }
    function renderGender(){
        const node=find("ov-gender"),series=SOURCES.filter(s=>sourceRows[s.key].length).map(s=>({name:s.name,rows:getRows(s.key,"gender"),key:genderKey}));
        if(!series.length){chartEmpty(node,"Aucune source disponible.");return;}
        stacked(node,series,genders,genders.map(k=>({key:k,label:labelGender(k),color:GENDER[k]?.color||"#8e8e93"})),"gender",labelGender);
    }
    function renderAge(){
        const node=find("ov-age");
        node.replaceChildren();sourceLegend(node);
        const selectedSources=SOURCES.filter(s=>state.visible.has(s.key)&&sourceRows[s.key].length).map(s=>({...s,rows:getRows(s.key,"age")}));
        if(!selectedSources.length||!selectedSources.some(s=>s.rows.length)){node.append(el("p",{class:"ov-empty"},!selectedSources.length?"Sélectionne une source disponible dans la légende.":EMPTY));return;}
        const series=selectedSources.filter(s=>s.rows.length);
        const denominators=selectedSources.map(s=>s.name+" : n = "+fmt.format(s.rows.length)).join(" · ");
        node.append(el("p",{class:"ov-description"},denominators));
        const ages=Array.from({length:ageMax-ageMin+1},(_,i)=>ageMin+i);
        const W=Math.max(280,Math.floor(node.clientWidth||850)),H=node.closest(".board-surface")?166:W<500?310:340;
        const pinned=!!node.closest(".board-surface"),m=pinned?{left:54,right:10,top:12,bottom:30}:{left:49,right:13,top:15,bottom:56};
        const x=d3.scaleBand().domain(ages).range([m.left,W-m.right]).padding(0.19);
        const sub=d3.scaleBand().domain(series.map(s=>s.key)).range([0,x.bandwidth()]).padding(.10);
        const values=series.flatMap(s=>{const counts=countBy(s.rows,ageOf);return ages.map(a=>({a,s,n:counts.get(a)||0,total:s.rows.length,v:pct(counts.get(a)||0,s.rows.length)}));});
        const upper=Math.max(5,d3.max(values,d=>d.v)||0);
        const y=d3.scaleLinear().domain([0,upper]).nice(5).range([H-m.bottom,m.top]);
        const svg=d3.select(node).append("svg").attr("viewBox",`0 0 ${W} ${H}`).attr("class","ov-svg").attr("role","group").attr("aria-label","Distribution des âges en pourcentage");
        svg.append("g").attr("class","ov-gridlines").attr("transform",`translate(${m.left},0)`).call(d3.axisLeft(y).ticks(pinned?3:5).tickFormat(d=>d+" %").tickSize(-(W-m.left-m.right)));
        const step=Math.max(1,Math.ceil(ages.length/Math.max(4,Math.floor((W-m.left-m.right)/38))));
        const ticks=ages.filter((a,i)=>i%step===0||i===ages.length-1);
        svg.append("g").attr("class","ov-axis").attr("transform",`translate(0,${H-m.bottom})`).call(d3.axisBottom(x).tickValues(ticks).tickSizeOuter(0));
        if(!pinned)svg.append("text").attr("class","ov-axis-title").attr("x",(W+m.left-m.right)/2).attr("y",H-11).attr("text-anchor","middle").text("Âge (années)");
        svg.selectAll("rect.ov-age-mark").data(values.filter(d=>d.n>0)).join("rect")
          .attr("class","ov-age-mark").attr("x",d=>x(d.a)+sub(d.s.key)).attr("y",d=>y(d.v))
          .attr("width",sub.bandwidth()).attr("height",d=>y(0)-y(d.v)).attr("rx",4).attr("fill",d=>d.s.color)
          .attr("opacity",d=>d.a>=state.minAge&&d.a<=state.maxAge?1:.22)
          .each(function(d){
            const info=d.s.name+" · "+d.a+" ans : "+fmt.format(d.n)+" / "+fmt.format(d.total)+" ("+fmtPct(d.v)+")";
            wire(this,info,()=>pickAge(d.a),"age-"+d.s.key+"-"+d.a,state.minAge===d.a&&state.maxAge===d.a);
          });
        node.append(el("p",{class:"ov-chart-help"},"Clique sur une barre pour sélectionner cet âge. Une catégorie absente a un effectif nul dans la source affichée."));
    }
    function renderLevel(){
        const node=find("ov-level"),rows=getRows("students","level");
        if(!sourceRows.students.length){chartEmpty(node,"SSMAddiction indisponible.");return;}
        if(!rows.length){chartEmpty(node);return;}
        node.replaceChildren();
        const counts=countBy(rows,r=>r.Academic_Level);
        for(const k of [...levels].sort((a,b)=>(counts.get(b)||0)-(counts.get(a)||0))){
            const n=counts.get(k)||0,v=pct(n,rows.length),b=el("button",{type:"button",class:"ov-hbar"});
            const label=labelLevel(k),info=label+" : "+fmt.format(n)+" / "+fmt.format(rows.length)+" ("+fmtPct(v)+")";
            const row=el("div",{class:"ov-hbar-label"});row.append(el("span",{},label),el("strong",{},fmtPct(v)));
            const track=el("div",{class:"ov-track"}),fill=el("span",{class:"ov-fill"});fill.style.width=v+"%";
            if(state.level&&state.level!==k)fill.classList.add("ov-dim");
            track.append(fill);b.append(row,track,el("small",{},fmt.format(n)+" étudiants"));
            wire(b,info,()=>toggle("level",k),"level-"+k,state.level===k);node.append(b);
        }
    }
    function renderRelationship(){
        const node=find("ov-relationship");
        if(!sourceRows.students.length){chartEmpty(node,"SSMAddiction indisponible.");return;}
        stacked(node,[{name:"SSMAddiction",rows:getRows("students","relationship"),key:r=>r.Relationship_Status}],relations,
            relations.map(k=>({key:k,label:labelRel(k),color:REL[k]?.color||"#8e8e93"})),"relationship",labelRel);
    }
    // Titres calculés sur les données affichées ; neutres si le constat n'est plus vrai.
    function renderTitles(){
        const set=(id,finding,topic,info)=>headline(find(id+"-heading"),finding,topic,info);
        const ssm=getRows("students"),prod=getRows("productivity");
        const women=rows=>{const c=countBy(rows,genderKey);return rows.length?pct((c.get("Female")||0)-(c.get("Male")||0),rows.length):99;};
        set("ov-gender",!state.gender&&Math.abs(women(ssm))<5&&Math.abs(women(prod))<5?"Autant de femmes que d’hommes dans les deux jeux de données":null,"Répartition par genre",["Chaque barre représente 100 % des étudiants d’une source.","Clique sur une couleur pour filtrer tout le tableau."]);
        const a=d3.median(getRows("students","age"),ageOf),b=d3.median(getRows("productivity","age"),ageOf);
        set("ov-age",a!==undefined&&b!==undefined&&a<b?`SSMAddiction est plus jeune : ${fmt.format(a)} ans contre ${fmt.format(b)}`:null,"Distribution des âges",["Le titre compare les âges médians des deux sources.","Hauteur des barres : part des étudiants de chaque source à cet âge (en années).","Clique sur une barre pour sélectionner cet âge. Une barre absente correspond à un effectif nul."]);
        const top=[...countBy(getRows("students","country"),r=>r.Country)].sort((x,y)=>y[1]-x[1]);
        set("ov-country",top.length>2&&top[0][1]>top[2][1]?`${top[0][0]} et ${top[1][0]} sont les pays les plus représentés`:null,"Répartition géographique",["Source : SSMAddiction. Plus un pays est foncé, plus il compte d’étudiants dans cet échantillon.","Agrandis la feuille pour zoomer sur la carte et voir dix pays."]);
        const lv=[...countBy(getRows("students","level"),r=>r.Academic_Level)].sort((x,y)=>y[1]-x[1]),nl=d3.sum(lv,d=>d[1]);
        set("ov-level",lv.length>2&&(lv[0][1]+lv[1][1])/nl>=.9?`${Math.round(pct(lv[0][1]+lv[1][1],nl))} % sont en ${labelLevel(lv[0][0])} ou ${labelLevel(lv[1][0])}`:null,"Niveau d’études",["Source : SSMAddiction. Clique sur un niveau pour filtrer le tableau."]);
        const st=[...countBy(getRows("students","relationship"),r=>r.Relationship_Status)].sort((x,y)=>y[1]-x[1]),ns=d3.sum(st,d=>d[1]);
        set("ov-relationship",st.length&&st[0][1]/ns>.5?`Plus de la moitié : ${labelRel(st[0][0]).toLowerCase()}`:null,"Statut relationnel",["Source : SSMAddiction. Clique sur une couleur pour filtrer le tableau."]);
    }
    function renderCountry(){
        const node=find("ov-country");
        if(!sourceRows.students.length){chartEmpty(node,"SSMAddiction indisponible.");return;}
        const rows=getRows("students","country"),counts=countBy(rows,r=>countryKey(r.Country));
        node.replaceChildren();
        if(!rows.length){chartEmpty(node);return;}
        const layout=el("div",{class:"ov-geography"});const map=el("div",{class:"ov-map"});const list=el("div",{class:"ov-country-list"});
        layout.append(map,list);node.append(layout);
        list.append(el("h4",{},"Pays les plus représentés"),el("p",{class:"ov-description"},"Classement · "+fmt.format(rows.length)+" étudiants"));
        const sorted=[...counts].sort((a,b)=>b[1]-a[1]||String(countryNames.get(a[0])).localeCompare(String(countryNames.get(b[0]))));
        const ranked=sorted.slice(0,10);
        if(state.country&&counts.has(state.country)&&!ranked.some(([k])=>k===state.country))ranked.push([state.country,counts.get(state.country)]);
        for(const [k,n] of ranked){
            const name=countryNames.get(k)||k,info=name+" : "+fmt.format(n)+" / "+fmt.format(rows.length)+" ("+fmtPct(pct(n,rows.length))+")";
            const b=el("button",{type:"button",class:"ov-country-row"});
            b.append(el("span",{},name),el("strong",{},fmt.format(n)));
            const track=el("div",{class:"ov-track"}),fill=el("span",{class:"ov-fill"});fill.style.width=pct(n,ranked[0][1])+"%";track.append(fill);b.append(track);
            if(state.country&&state.country!==k)b.classList.add("ov-dim");
            wire(b,info,()=>toggle("country",k),"country-list-"+k,state.country===k);list.append(b);
        }
        list.append(el("p",{class:"ov-chart-help"},"Tous les pays sont accessibles via le filtre Pays (SSM)."));
        if(!features){map.append(el("p",{class:"ov-empty"},mapError?"Fond de carte indisponible. Le classement et le filtre pays restent utilisables.":"Chargement du fond de carte…"));return;}
        const W=Math.max(270,Math.floor(map.clientWidth||680)),H=map.closest(".board-surface")?190:Math.max(190,Math.round(W*.55));
        const fc={type:"FeatureCollection",features};
        const projection=d3.geoNaturalEarth1().fitExtent([[6,7],[W-6,H-7]],fc);
        const path=d3.geoPath(projection);
        const max=d3.max([...counts.values()])||1;
        const color=d3.scaleSequential().domain([1,Math.max(2,max)]).interpolator(d3.interpolateRgb("#dddcfa","#3634a3"));
        const svg=d3.select(map).append("svg").attr("class","ov-svg ov-map-svg").attr("viewBox",`0 0 ${W} ${H}`).attr("role","group").attr("aria-label","Carte des pays déclarés, en effectifs");
        const group=svg.append("g");
        const mapped=new Set();
        for(const f of features)if(counts.has(countryKey(f.properties.name)))mapped.add(countryKey(f.properties.name));
        group.selectAll("path").data(features).join("path").attr("d",path)
          .attr("fill",f=>{const n=counts.get(countryKey(f.properties.name))||0;return n?color(n):"#e5e5ea";})
          .attr("stroke",f=>state.country===countryKey(f.properties.name)?"#0071e3":"#ffffff")
          .attr("stroke-width",f=>state.country===countryKey(f.properties.name)?2:0.6)
          .attr("opacity",f=>state.country&&state.country!==countryKey(f.properties.name) ? .55 : 1)
          .each(function(f){
            const k=countryKey(f.properties.name),n=counts.get(k)||0,name=countryNames.get(k)||f.properties.name;
            const label=name+" : "+fmt.format(n)+" étudiant(s) ("+fmtPct(pct(n,rows.length))+")";
            wire(this,label,n?()=>toggle("country",k):null,"map-"+k,state.country===k);
          });
        const zoom=d3.zoom().scaleExtent([1,6]).translateExtent([[0,0],[W,H]]).on("zoom",e=>group.attr("transform",e.transform));
        svg.call(zoom).on("dblclick.zoom",null);
        const mapControls=el("div",{class:"ov-map-controls"});
        mapControls.append(makeButton("+",()=>svg.call(zoom.scaleBy,1.4),{"aria-label":"Agrandir la carte"}),makeButton("−",()=>svg.call(zoom.scaleBy,1/1.4),{"aria-label":"Réduire la carte"}),makeButton("Réinitialiser la carte",()=>svg.call(zoom.transform,d3.zoomIdentity)));
        map.append(mapControls);
        const key=el("div",{class:"ov-map-key"});
        const no=el("i");no.style.background="#e5e5ea";key.append(no,el("span",{},"0 étudiant"));
        if(max>1)key.append(el("span",{},"1"));
        const ramp=el("span",{class:"ov-map-ramp"});ramp.style.background="linear-gradient(90deg, #dddcfa,#3634a3)";if(max>1)key.append(ramp,el("span",{},fmt.format(max)+" étudiants"));
        else {const swatch=el("i");swatch.style.background="#dddcfa";key.append(swatch,el("span",{},"1 étudiant"));}
        map.append(key);
        const unmatched=sorted.filter(([k])=>!mapped.has(k));
        if(unmatched.length){
            const unknown=unmatched.reduce((s,[,n])=>s+n,0);
            map.append(el("p",{class:"ov-chart-help"},fmt.format(unknown)+" étudiant(s) dans "+unmatched.length+" libellé(s) ou territoire(s) non apparié(s) au fond de carte. Ils restent inclus dans le classement et le filtre."));
        }
        map.append(el("p",{class:"ov-chart-help"},"Fond : Natural Earth / world-atlas (1:50 millions). Les couleurs indiquent les effectifs de cet échantillon, pas une population nationale."));
    }
    function update(){
        if(terminated)return;
        const focus=document.activeElement?.getAttribute("data-ov-focus");
        hideTip();renderControls();renderCards();renderGender();renderAge();renderLevel();renderRelationship();renderCountry();renderTitles();
        if(focus){const matching=[...root.querySelectorAll("[data-ov-focus]")].find(n=>n.getAttribute("data-ov-focus")===focus);matching?.focus({preventScroll:true});}
    }
    let resizeFrame=0,lastWidth=-1;
    const resize=()=>{
        cancelAnimationFrame(resizeFrame);
        resizeFrame=requestAnimationFrame(()=>{
            if(terminated||!section.getClientRects().length)return;
            const width=root.clientWidth;
            if(width===lastWidth)return;
            lastWidth=width;hideTip();renderAge();renderCountry();
        });
    };
    const observer=new ResizeObserver(resize);observer.observe(root);
    const onView=e=>{if(e.detail?.view==="overview")resize();};
    document.addEventListener("room:viewchange",onView);
    activeController={destroy(){terminated=true;observer.disconnect();cancelAnimationFrame(resizeFrame);document.removeEventListener("room:viewchange",onView);window.removeEventListener("scroll",onScroll,true);tip.remove();}};
    update();
    if(sourceRows.students.length){
        d3.json(new URL("../assets/maps/countries-50m.json", import.meta.url).href)
            .then(t=>{if(terminated)return;features=worldFeatures(t);renderCountry();})
            .catch(error=>{if(terminated)return;console.warn("Fond de carte indisponible :",error);mapError=true;renderCountry();});
    }
}
