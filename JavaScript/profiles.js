// « Mon profil » : comparer les groupes d'étudiants (SSMAddiction).
import { COLOR, GENDERS, LEVELS, LOW_N, STATUSES, addiction, button, conflicts, el, f0, f1, f2, frame, mental, mount, students, textOn, usage, wire } from "./ssma.js?v=3";
import { headline } from "./reading.js?v=1";

// Regroupement inspiré des sous-régions de l'ONU. Tout pays non listé est en Europe (vérifié ci-dessous).
const REGIONS = {
    "Amérique du Nord": ["USA", "Canada"],
    "Amérique latine et Caraïbes": ["Argentina", "Bahamas", "Bolivia", "Brazil", "Chile", "Colombia", "Costa Rica", "Ecuador", "Jamaica", "Mexico", "Panama", "Paraguay", "Peru", "Trinidad", "Uruguay", "Venezuela"],
    "Asie du Sud": ["Afghanistan", "Bangladesh", "Bhutan", "India", "Maldives", "Nepal", "Pakistan", "Sri Lanka"],
    "Asie de l’Est et centrale": ["China", "Hong Kong", "Indonesia", "Japan", "Kazakhstan", "Kyrgyzstan", "Malaysia", "Philippines", "Singapore", "South Korea", "Taiwan", "Tajikistan", "Thailand", "Uzbekistan", "Vietnam"],
    "Asie de l’Ouest et Afrique": ["Armenia", "Azerbaijan", "Bahrain", "Cyprus", "Egypt", "Georgia", "Ghana", "Iraq", "Israel", "Jordan", "Kenya", "Kuwait", "Lebanon", "Morocco", "Nigeria", "Oman", "Qatar", "South Africa", "Syria", "Turkey", "UAE", "Yemen"],
    "Océanie": ["Australia", "New Zealand"],
    "Europe": ["Albania", "Andorra", "Austria", "Belarus", "Belgium", "Bosnia", "Bulgaria", "Croatia", "Czech Republic", "Denmark", "Estonia", "Finland", "France", "Germany", "Greece", "Hungary", "Iceland", "Ireland", "Italy", "Kosovo", "Latvia", "Liechtenstein", "Lithuania", "Luxembourg", "Malta", "Moldova", "Monaco", "Montenegro", "Netherlands", "North Macedonia", "Norway", "Poland", "Portugal", "Romania", "Russia", "San Marino", "Serbia", "Slovakia", "Slovenia", "Spain", "Sweden", "Switzerland", "UK", "Ukraine", "Vatican City"]
};
const REGION_OF = new Map(Object.entries(REGIONS).flatMap(([r, list]) => list.map(c => [c, r])));
const region = d => REGION_OF.get(d.Country) || "Région non classée";
const CONFLICT_BINS = [["0 ou 1", 0, 1, "#b0aef3"], ["2", 2, 2, "#8a87e8"], ["3", 3, 3, "#5856d6"], ["4 ou 5", 4, 5, "#2e2b8f"]];
const low = n => n < LOW_N ? ", effectif faible" : "";

export function renderProfiles(data) {
    const root = document.querySelector("#student-card");
    const all = data.students.rows;
    const bar = document.getElementById("profiles-filters");
    if (!all.length) { bar.textContent = "Données indisponibles : " + data.students.error; return; }
    const unknown = [...new Set(all.map(d => d.Country).filter(c => !REGION_OF.has(c)))];
    if (unknown.length) console.warn("Pays sans région :", unknown);

    const state = { group: null, region: null, status: null, metric: "addiction" };
    const title = id => document.getElementById(id + "-title");
    const TESTS = {
        group: d => !state.group || (d.gender === state.group.g && d.Academic_Level === state.group.l),
        region: d => !state.region || region(d) === state.region,
        status: d => !state.status || d.Relationship_Status === state.status
    };
    // Chaque graphique garde toutes ses catégories : il ignore sa propre sélection.
    const rowsFor = omit => all.filter(d => Object.entries(TESTS).every(([k, test]) => k === omit || test(d)));
    const status = el("p", { class: "jp-status", "aria-live": "polite" }), identity = document.getElementById("profiles-identity");
    const clear = button("Tout effacer", () => { Object.assign(state, { group: null, region: null, status: null }); draw(); }, { class: "jp-button" });
    bar.replaceChildren(status, clear);

    // Bascule entre les deux graphiques « statut relationnel ».
    const metrics = { addiction: "Addiction", conflicts: "Conflits" }, toggle = document.getElementById("profiles-metric");
    toggle.replaceChildren(...Object.entries(metrics).map(([k, name]) => button(name, () => { state.metric = k; draw(); }, { "data-metric": k })));

    function heatmap(rows) {
        const M = { t: 30, l: 72 };
        const gs = Object.keys(GENDERS), ls = Object.keys(LEVELS);
        const cells = gs.flatMap((g, i) => ls.map((l, j) => { const v = rows.filter(d => d.gender === g && d.Academic_Level === l); return { g, l, i, j, n: v.length, mean: d3.mean(v, addiction) }; }));
        const top = d3.greatest(cells.filter(d => d.n), d => d.mean), who = d => `${GENDERS[d.g].toLowerCase()} en ${LEVELS[d.l].toLowerCase()}`.replace("en lycée", "au lycée");
        headline(title("profiles-heatmap"), cells.filter(d => d.n).length > 1 ? `Score le plus élevé : ${who(top)}${top.n < LOW_N ? `, mais seulement ${students(top.n)}` : ""}` : null, "Score d’addiction par genre et niveau d’études", [
            "Nombre en grand : score d’addiction moyen du groupe, sur 10. n : nombre d’étudiants.",
            `Cases en pointillés : moins de ${LOW_N} étudiants, à lire avec prudence.`,
            "Clique sur une case pour filtrer toute la carte."]);
        const { svg, W, H } = frame("profiles-heatmap", "Score d’addiction moyen par genre et niveau d’études", { min: 190, insight: "" });
        const ch = (H - M.t) / 2;
        const cw = (W - M.l) / ls.length;
        const color = d3.scaleLinear([5, 8.5], [COLOR.pale, COLOR.deep]).interpolate(d3.interpolateLab).clamp(true);
        const on = d => state.group?.g === d.g && state.group?.l === d.l, name = d => `${GENDERS[d.g]}, ${LEVELS[d.l].toLowerCase()}`;
        ls.forEach((l, j) => svg.append("text").attr("x", M.l + cw * (j + .5)).attr("y", 17).attr("text-anchor", "middle").text(LEVELS[l]));
        gs.forEach((g, i) => svg.append("text").attr("x", 0).attr("y", M.t + ch * (i + .5)).attr("dy", ".35em").text(GENDERS[g]));
        const solid = d => d.n >= LOW_N, fill = d => !d.n ? "#f2f2f7" : solid(d) ? color(d.mean) : "#fff";
        const g = svg.selectAll(".cell").data(cells).join("g").attr("transform", d => `translate(${M.l + cw * d.j},${M.t + ch * d.i})`).attr("opacity", d => state.group && !on(d) ? .4 : 1);
        g.append("rect").attr("x", 3).attr("y", 3).attr("width", cw - 6).attr("height", ch - 6).attr("rx", 12).attr("fill", fill)
            .attr("stroke", d => on(d) ? COLOR.select : d.n && !solid(d) ? color(d.mean) : "none").attr("stroke-width", d => on(d) ? 3.5 : 2).attr("stroke-dasharray", d => on(d) || solid(d) ? null : "5 4");
        g.append("text").attr("class", "jp-huge").attr("x", cw / 2).attr("y", ch / 2 - 2).attr("text-anchor", "middle").style("fill", d => textOn(fill(d))).text(d => d.n ? f1(d.mean) : "—");
        g.append("text").attr("class", "jp-small").attr("x", cw / 2).attr("y", ch / 2 + 24).attr("text-anchor", "middle").style("fill", d => textOn(fill(d))).text(d => `n = ${d.n}`);
        wire(g, d => `${name(d)} : ${d.n ? "score moyen " + f2(d.mean) : "aucun étudiant"} (n = ${d.n}${d.n ? low(d.n) : ""})`,
            { click: d => { if (d.n || on(d)) { state.group = on(d) ? null : { g: d.g, l: d.l }; draw(); } }, pressed: on, key: d => `grp${d.g}${d.l}` });
    }

    function regions(rows) {
        const groups = d3.groups(rows, region).map(([name, v]) => { const s = v.map(addiction).sort(d3.ascending); return { name, n: v.length, mean: d3.mean(s), q1: d3.quantileSorted(s, .25), q3: d3.quantileSorted(s, .75) }; }).sort((a, b) => b.mean - a.mean);
        const M = { t: 26, r: 46, b: 26, l: 4 };
        const solid = groups.filter(d => d.n >= LOW_N);
        headline(title("profiles-regions"), solid.length > 1 ? `${solid[0].name} : le score d’addiction le plus élevé` : null, "Addiction par grande région", [
            `Point : score moyen de la région. Barre claire : la moitié centrale des étudiants. Point vide : moins de ${LOW_N} étudiants.`,
            "Les pays sont regroupés en régions inspirées de celles de l’ONU, car la plupart n’ont qu’un seul étudiant.",
            "Clique sur une région pour filtrer toute la carte."]);
        const { svg, W, H, plot } = frame("profiles-regions", "Score d’addiction par grande région", { min: M.t + M.b + 32 * groups.length, legend: [[COLOR.deep, "Moyenne"], [COLOR.soft, "Moitié centrale"]] });
        const rh = Math.min(64, (H - M.t - M.b) / groups.length);
        const by = Math.min(30, rh - 8); // hauteur du trait dans la ligne
        if (!groups.length) { plot.textContent = "Aucun étudiant pour ce choix."; return; }
        const x = d3.scaleLinear([2, 9], [M.l + 6, W - M.r]), y = i => M.t + rh * i, on = d => state.region === d.name;
        svg.append("g").attr("class", "jp-grid").attr("transform", `translate(0,${H - M.b})`).call(d3.axisBottom(x).tickValues(d3.range(2, 10)).tickFormat(f0).tickSize(-(H - M.t - M.b)));
        const avg = d3.mean(rows, addiction);
        svg.append("line").attr("class", "jp-threshold").attr("x1", x(avg)).attr("x2", x(avg)).attr("y1", M.t - 6).attr("y2", H - M.b);
        svg.append("text").attr("class", "jp-small").attr("x", x(avg)).attr("y", 13).attr("text-anchor", "middle").text(`Moyenne ${f1(avg)}`);
        const g = svg.selectAll(".region").data(groups).join("g").attr("transform", (d, i) => `translate(0,${y(i)})`).attr("opacity", d => state.region && !on(d) ? .35 : 1);
        g.append("rect").attr("class", "jp-hit").attr("width", W).attr("height", rh - 2).attr("rx", 8).attr("fill", "transparent").attr("stroke", d => on(d) ? COLOR.select : "none").attr("stroke-width", 2);
        g.append("text").attr("class", "jp-halo").attr("x", 6).attr("y", Math.min(16, by - 11)).text(d => `${d.name} (n = ${d.n})`);
        g.append("line").attr("x1", d => x(d.q1)).attr("x2", d => x(d.q3)).attr("y1", by).attr("y2", by).attr("stroke", COLOR.soft).attr("stroke-width", 8).attr("stroke-linecap", "round");
        g.append("circle").attr("cx", d => x(d.mean)).attr("cy", by).attr("r", 6.5).attr("fill", d => d.n < LOW_N ? "#fff" : COLOR.deep).attr("stroke", d => d.n < LOW_N ? COLOR.deep : "#fff").attr("stroke-width", 2.5);
        g.append("text").attr("class", "jp-value").attr("x", W - 8).attr("y", by).attr("dy", ".35em").attr("text-anchor", "end").text(d => f1(d.mean));
        wire(g, d => `${d.name} : score moyen ${f2(d.mean)}, moitié centrale de ${f1(d.q1)} à ${f1(d.q3)} (n = ${d.n}${low(d.n)})`,
            { click: d => { state.region = on(d) ? null : d.name; draw(); }, pressed: on, key: d => "reg" + d.name });
    }

    const byStatus = rows => Object.keys(STATUSES).map(k => ({ k, name: STATUSES[k], rows: rows.filter(d => d.Relationship_Status === k) }));
    const onStatus = d => state.status === d.k;
    const pickStatus = prefix => ({ click: d => { if (d.rows.length || onStatus(d)) { state.status = onStatus(d) ? null : d.k; draw(); } }, pressed: onStatus, key: d => prefix + d.k });

    function statusTitle(rows, get, finding, topic, info) {
        const list = byStatus(rows).filter(d => d.rows.length >= LOW_N).map(d => ({ name: d.name, mean: d3.mean(d.rows, get) }));
        const gap = list.length > 1 ? d3.max(list, d => d.mean) - d3.min(list, d => d.mean) : null;
        headline(title("profiles-status"), gap === null ? null : gap < .5 ? "Peu d’écart entre les statuts" : finding(d3.greatest(list, d => d.mean)), topic, [...info, "Clique sur un statut pour filtrer toute la carte."]);
    }
    function conflictBars(rows) {
        statusTitle(rows, conflicts, d => `${d.name} : le plus de conflits (${f1(d.mean)} sur 5)`, "Conflits selon le statut relationnel", ["Chaque barre représente 100 % du groupe, découpée par score de conflits : de 0 (aucun conflit) à 5 (maximum)."]);
        const { svg, W, H } = frame("profiles-status", "Répartition des conflits selon le statut relationnel", { min: 190, legend: CONFLICT_BINS.map(b => [b[3], b[0]]) });
        const rh = H / 3, bh = Math.min(54, rh - 34);
        const x = d3.scaleLinear([0, 1], [0, W]);
        const g = svg.selectAll(".status").data(byStatus(rows)).join("g").attr("transform", (d, i) => `translate(0,${rh * i})`).attr("opacity", d => state.status && !onStatus(d) ? .35 : 1);
        g.append("rect").attr("class", "jp-hit").attr("width", W).attr("height", rh - 2).attr("rx", 8).attr("fill", "transparent");
        g.append("text").attr("x", 0).attr("y", 17).text(d => `${d.name} (n = ${d.rows.length}${low(d.rows.length)})`);
        g.append("text").attr("class", "jp-value").attr("x", W).attr("y", 17).attr("text-anchor", "end").text(d => d.rows.length ? `${f1(d3.mean(d.rows, conflicts))} en moyenne` : "—");
        const parts = d => { let at = 0; return CONFLICT_BINS.map(([label, a, b, fill]) => { const n = d.rows.filter(r => conflicts(r) >= a && conflicts(r) <= b).length, p = d.rows.length ? n / d.rows.length : 0, s = { label, fill, n, p, at, d }; at += p; return s; }).filter(s => s.n); };
        const clip = g.append("clipPath").attr("id", d => "clip-" + d.k.replace(/\W/g, ""));
        clip.append("rect").attr("width", W).attr("y", 26).attr("height", bh).attr("rx", 8);
        const seg = g.append("g").attr("clip-path", d => `url(#clip-${d.k.replace(/\W/g, "")})`).selectAll("g").data(parts).join("g");
        seg.append("rect").attr("x", s => x(s.at) + (s.at ? 1 : 0)).attr("y", 26).attr("width", s => Math.max(1, x(s.p) - 2)).attr("height", bh).attr("fill", s => s.fill);
        seg.filter(s => x(s.p) > 44).append("text").attr("class", "jp-inside").attr("x", s => x(s.at + s.p / 2)).attr("y", 26 + bh / 2).attr("dy", ".35em").attr("text-anchor", "middle").style("fill", s => textOn(s.fill)).text(s => f0(100 * s.p) + " %");
        g.append("rect").attr("class", "jp-ring").attr("x", 1.5).attr("y", 26).attr("width", W - 3).attr("height", bh).attr("rx", 8).attr("fill", "none").attr("pointer-events", "none").attr("stroke", d => onStatus(d) ? COLOR.select : "none").attr("stroke-width", 3);
        wire(g, d => `${d.name} : ${parts(d).map(s => `score ${s.label} ${f0(100 * s.p)} %`).join(" · ") || "aucun étudiant"} (n = ${d.rows.length}${low(d.rows.length)})`, pickStatus("conf"));
    }

    function addictionHistograms(rows) {
        statusTitle(rows, addiction, d => `${d.name} : le score le plus élevé (${f1(d.mean)} sur 10)`, "Addiction selon le statut relationnel", ["Barres : part des étudiants du groupe à chaque score, de 2 à 9. Trait foncé : moyenne du groupe."]);
        const M = { l: 0, r: 0, b: 46 }, scores = d3.range(2, 10);
        const { svg, W, H } = frame("profiles-status", "Répartition des scores d’addiction selon le statut relationnel", { min: 210 });
        const rh = (H - M.b) / 3;
        const list = byStatus(rows).map(d => ({ ...d, bins: scores.map(s => ({ s, p: d.rows.length ? d.rows.filter(r => addiction(r) === s).length / d.rows.length : 0 })) }));
        const x = d3.scaleBand(scores, [M.l, W - M.r]).padding(.12), h = d3.scaleLinear([0, Math.max(.2, d3.max(list, d => d3.max(d.bins, b => b.p)))], [0, rh - 30]);
        const at = v => x(2) + x.bandwidth() / 2 + (v - 2) * x.step();
        svg.append("g").attr("class", "jp-axis").attr("transform", `translate(0,${rh * 3})`).call(d3.axisBottom(x).tickSize(0).tickPadding(6)).select(".domain").remove();
        svg.append("text").attr("x", W / 2).attr("y", H - 4).attr("text-anchor", "middle").text("Score d’addiction");
        const g = svg.selectAll(".status").data(list).join("g").attr("transform", (d, i) => `translate(0,${rh * i})`).attr("opacity", d => state.status && !onStatus(d) ? .35 : 1);
        g.append("rect").attr("class", "jp-hit").attr("x", 1).attr("width", W - 2).attr("y", 2).attr("height", rh - 2).attr("rx", 8).attr("fill", "transparent").attr("stroke", d => onStatus(d) ? COLOR.select : "none").attr("stroke-width", 2);
        g.selectAll(".bin").data(d => d.bins.map(b => ({ ...b, low: d.rows.length < LOW_N })).filter(b => b.p)).join("rect").attr("x", b => x(b.s)).attr("width", x.bandwidth()).attr("y", b => rh - h(b.p)).attr("height", b => h(b.p)).attr("rx", 3).attr("fill", COLOR.soft);
        g.append("line").attr("class", "jp-base").attr("x2", W).attr("y1", rh).attr("y2", rh);
        g.append("text").attr("class", "jp-halo").attr("x", 8).attr("y", 17).text(d => `${d.name} (n = ${d.rows.length}${low(d.rows.length)})`);
        const m = g.filter(d => d.rows.length);
        m.append("line").attr("x1", d => at(d3.mean(d.rows, addiction))).attr("x2", d => at(d3.mean(d.rows, addiction))).attr("y1", 24).attr("y2", rh).attr("stroke", COLOR.deep).attr("stroke-width", 2.5);
        m.append("text").attr("class", "jp-value jp-halo").attr("x", d => at(d3.mean(d.rows, addiction)) + 7).attr("y", 38).text(d => f1(d3.mean(d.rows, addiction)));
        wire(g, d => `${d.name} : ${d.rows.length ? `score moyen ${f2(d3.mean(d.rows, addiction))}, médiane ${f0(d3.median(d.rows, addiction))}` : "aucun étudiant"} (n = ${d.rows.length}${low(d.rows.length)})`, pickStatus("add"));
    }

    const draw = mount(root, () => {
        const rows = rowsFor();
        const who = [
            ["Genre", state.group && GENDERS[state.group.g].replace(/s$/, ""), "Tous", "group"],
            ["Niveau", state.group && LEVELS[state.group.l], "Tous", "group"],
            ["Région", state.region, "Toutes", "region"],
            ["Statut", state.status && STATUSES[state.status], "Tous", "status"]
        ];
        const mean = get => rows.length ? f1(d3.mean(rows, get)) : "—";
        identity.replaceChildren(...[...who, ["Étudiants", `${f0(rows.length)} / ${f0(all.length)}`], ["Addiction", mean(addiction) + " / 10"], ["Santé mentale", mean(mental) + " / 10"], ["Usage", mean(usage) + " h par jour"]].map(([name, value, any, key]) => {
            const box = el("div"), dd = el("dd", {}, value || any);
            if (key && !value) dd.className = "is-any";
            if (key && value) dd.append(button("×", () => { state[key] = null; draw(); }, { class: "id-clear", "aria-label": `Enlever le filtre ${value}` }));
            box.append(el("dt", {}, name), dd);
            return box;
        }));
        const filters = [state.group && `${GENDERS[state.group.g]}, ${LEVELS[state.group.l].toLowerCase()}`, state.region, state.status && STATUSES[state.status]].filter(Boolean);
        status.textContent = filters.length ? `${filters.join(" · ")} : ${students(rows.length)}` : `${students(rows.length)}, tous groupes confondus`;
        clear.hidden = !filters.length;
        heatmap(rowsFor("group"));
        regions(rowsFor("region"));
        for (const b of toggle.children) b.setAttribute("aria-pressed", String(b.dataset.metric === state.metric));
        (state.metric === "addiction" ? addictionHistograms : conflictBars)(rowsFor("status"));
    });
}
