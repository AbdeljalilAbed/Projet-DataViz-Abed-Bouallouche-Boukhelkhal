// « Mon journal » : addiction, santé mentale et conflits (SSMAddiction).
import { BANDS, COLOR, GENDERS, LEVELS, LOW_N, addiction, button, canvas, conflicts, el, f0, f1, f2, legend, mental, mount, note, select, sleep, students, textOn, usage, wire } from "./ssma.js?v=1";

const VARS = [["Usage quotidien", "Usage", usage], ["Sommeil", "Sommeil", sleep], ["Santé mentale", "Santé", mental],
    ["Conflits", "Conflits", conflicts], ["Score d’addiction", "Addiction", addiction]];
const inBand = (d, [, lo, hi]) => usage(d) > lo && usage(d) <= hi;

function pearson(rows, a, b) {
    if (rows.length < 3) return null;
    const ma = d3.mean(rows, a), mb = d3.mean(rows, b);
    let ab = 0, aa = 0, bb = 0;
    for (const d of rows) { const x = a(d) - ma, y = b(d) - mb; ab += x * y; aa += x * x; bb += y * y; }
    return aa && bb ? ab / Math.sqrt(aa * bb) : null;
}
function strength(r) {
    const s = Math.abs(r);
    return (s >= .7 ? "forte" : s >= .4 ? "modérée" : s >= .1 ? "faible" : "quasi nulle") + (s < .1 ? "" : r > 0 ? ", positive" : ", négative");
}

export function renderJournal(data) {
    const root = document.querySelector("#wellbeing .journal-spread");
    const all = data.students.rows;
    const bar = document.getElementById("journal-filters");
    if (!all.length) { bar.textContent = "Données indisponibles : " + data.students.error; return; }

    const state = { Gender: "", Academic_Level: "", band: null, threshold: 7, pair: [4, 2] };
    const fields = el("div", { class: "jp-fields" }), status = el("p", { class: "jp-status", "aria-live": "polite" });
    bar.replaceChildren(fields, status);
    const gender = select(fields, "Genre", GENDERS, "", v => { state.Gender = v; draw(); });
    const level = select(fields, "Niveau", LEVELS, "", v => { state.Academic_Level = v; draw(); });
    const reset = button("Réinitialiser", () => {
        Object.assign(state, { Gender: "", Academic_Level: "", band: null }); gender.value = level.value = ""; draw();
    }, { class: "jp-button" });
    fields.append(reset);

    // Le curseur vit hors du graphique pour ne pas être recréé pendant le glissement.
    const range = el("input", { type: "range", min: 3, max: 9, step: 1, value: state.threshold, id: "journal-threshold" });
    const rangeLabel = el("label", { for: "journal-threshold" });
    document.getElementById("journal-threshold-slot").replaceChildren(rangeLabel, range);
    range.addEventListener("input", () => { state.threshold = +range.value; draw(); });

    function bubbles(rows) {
        rangeLabel.textContent = `Seuil d’addiction : ${state.threshold}`;
        const { node, svg, W, H } = canvas("journal-relation", 340, "Santé mentale selon le score d’addiction");
        if (!rows.length) { node.textContent = "Aucun étudiant pour ce choix."; return; }
        const M = { t: 26, r: 10, b: 46, l: 30 };
        const x = d3.scaleLinear([1.5, 9.5], [M.l, W - M.r]), y = d3.scaleLinear([3.4, 9.6], [H - M.b, M.t]);
        svg.append("g").attr("class", "jp-grid").attr("transform", `translate(${M.l},0)`).call(d3.axisLeft(y).tickValues(d3.range(4, 10)).tickFormat(f0).tickSize(-(W - M.l - M.r)));
        svg.append("g").attr("class", "jp-axis").attr("transform", `translate(0,${H - M.b})`).call(d3.axisBottom(x).tickValues(d3.range(2, 10)).tickFormat(f0).tickSizeOuter(0));
        svg.append("text").attr("x", 0).attr("y", 12).text("Santé mentale (score déclaré)");
        svg.append("text").attr("x", (M.l + W - M.r) / 2).attr("y", H - 8).attr("text-anchor", "middle").text("Score d’addiction");
        const cut = x(state.threshold - .5);
        svg.append("line").attr("class", "jp-threshold").attr("x1", cut).attr("x2", cut).attr("y1", M.t).attr("y2", H - M.b);
        const points = d3.rollups(rows, v => v.length, addiction, mental).flatMap(([a, list]) => list.map(([m, n]) => ({ a, m, n }))).sort((p, q) => q.n - p.n);
        // Échelle fixe sur l'ensemble des données : les bulles restent comparables d'un filtre à l'autre.
        const top = d3.max(d3.rollups(all, v => v.length, d => addiction(d) + "|" + mental(d)), d => d[1]);
        const r = d3.scaleSqrt([0, top], [0, .5 * Math.min(x(3) - x(2), y(4) - y(5))]);
        const fill = p => p.a >= state.threshold ? COLOR.main : COLOR.soft;
        const g = svg.selectAll(".pt").data(points).join("g").attr("transform", p => `translate(${x(p.a)},${y(p.m)})`);
        g.append("circle").attr("r", p => Math.max(3.5, r(p.n))).attr("fill", fill);
        g.filter(p => r(p.n) > 12).append("text").attr("class", "jp-inside").attr("dy", ".35em").attr("text-anchor", "middle").style("fill", p => textOn(fill(p))).text(p => p.n);
        wire(g, p => `Addiction ${p.a}, santé mentale ${p.m} : ${students(p.n)} (${f1(100 * p.n / rows.length)} %)`);
        legend(node, [[COLOR.soft, `Sous le seuil (< ${state.threshold})`], [COLOR.main, `À partir du seuil (≥ ${state.threshold})`]]);
        const low = rows.filter(d => addiction(d) < state.threshold), high = rows.filter(d => addiction(d) >= state.threshold);
        const side = (list, name) => list.length ? `${name} : ${f1(d3.mean(list, mental))} de santé mentale en moyenne (n = ${f0(list.length)})` : `${name} : aucun étudiant`;
        note(node, `${side(low, "Sous le seuil")}. ${side(high, "À partir du seuil")}.`, "jp-insight");
        note(node, "La surface d’une bulle représente le nombre d’étudiants qui partagent ces deux scores.");
    }

    function bands(id, rows, get, max, label) {
        const { svg, W, H } = canvas(id, innerWidth > 760 ? 276 : 190, `${label} : moyenne par tranche d’usage quotidien`);
        const M = { t: 22, r: 4, b: 40, l: 4 };
        const list = BANDS.map(b => { const v = rows.filter(d => inBand(d, b)); return { b, name: b[0], n: v.length, mean: d3.mean(v, get) }; });
        const x = d3.scaleBand(list.map(d => d.name), [M.l, W - M.r]).padding(.28), y = d3.scaleLinear([0, max], [H - M.b, M.t]);
        const on = d => state.band?.[0] === d.name;
        svg.append("line").attr("class", "jp-base").attr("x1", M.l).attr("x2", W - M.r).attr("y1", y(0)).attr("y2", y(0));
        const g = svg.selectAll(".band").data(list).join("g").attr("opacity", d => state.band && !on(d) ? .35 : 1);
        g.append("rect").attr("x", d => x(d.name) - 6).attr("width", x.bandwidth() + 12).attr("y", 0).attr("height", H).attr("fill", "transparent");
        g.filter(d => d.n).append("path").attr("fill", d => d.n < LOW_N ? "#fff" : COLOR.main)
            .attr("stroke", d => on(d) ? COLOR.select : d.n < LOW_N ? COLOR.main : "none").attr("stroke-width", d => on(d) ? 3 : 2)
            .attr("d", d => { const a = x(d.name), w = x.bandwidth(), t = y(d.mean), k = Math.min(6, y(0) - t); return `M${a},${y(0)}V${t + k}q0,${-k} ${k},${-k}h${w - 2 * k}q${k},0 ${k},${k}V${y(0)}Z`; });
        const mid = d => x(d.name) + x.bandwidth() / 2;
        g.append("text").attr("class", "jp-value").attr("x", mid).attr("y", d => d.n ? y(d.mean) - 7 : y(0) - 7).attr("text-anchor", "middle").text(d => d.n ? f1(d.mean) : "—");
        g.append("text").attr("x", mid).attr("y", H - 22).attr("text-anchor", "middle").text(d => d.name);
        g.append("text").attr("class", "jp-small").attr("x", mid).attr("y", H - 6).attr("text-anchor", "middle").text(d => `n = ${d.n}`);
        wire(g, d => `${label}, usage ${d.name} par jour : ${d.n ? f2(d.mean) + " en moyenne" : "aucun étudiant"} (n = ${d.n}${d.n && d.n < LOW_N ? ", effectif faible" : ""})`,
            { click: d => { state.band = on(d) ? null : d.b; draw(); }, pressed: on, key: d => id + d.name });
    }

    function matrix(rows) {
        const size = 5, M = { t: 4, l: 104, b: 26 };
        const wide = document.getElementById("journal-correlations").clientWidth;
        const cw = (Math.max(260, wide) - M.l) / (size - 1), ch = 46;
        const { node, svg, H } = canvas("journal-correlations", M.t + ch * (size - 1) + M.b, "Matrice de corrélations de Pearson");
        const color = d3.scaleLinear([-1, 0, 1], ["#a67c00", "#f2f2f7", COLOR.main]).interpolate(d3.interpolateLab).clamp(true);
        const cells = [];
        for (let i = 1; i < size; i++) for (let j = 0; j < i; j++) cells.push({ i, j, r: pearson(rows, VARS[i][2], VARS[j][2]) });
        const on = d => d.i === state.pair[0] && d.j === state.pair[1];
        for (let i = 1; i < size; i++) svg.append("text").attr("x", 0).attr("y", M.t + ch * (i - .5)).attr("dy", ".35em").text(VARS[i][0].replace("Score d’a", "A"));
        for (let j = 0; j < size - 1; j++) svg.append("text").attr("x", M.l + cw * (j + .5)).attr("y", H - 6).attr("text-anchor", "middle").text(VARS[j][1]);
        const g = svg.selectAll(".cell").data(cells).join("g").attr("transform", d => `translate(${M.l + cw * d.j},${M.t + ch * (d.i - 1)})`);
        const fill = d => d.r === null ? "#f2f2f7" : color(d.r);
        g.append("rect").attr("x", 1.5).attr("y", 1.5).attr("width", cw - 3).attr("height", ch - 3).attr("rx", 8).attr("fill", fill)
            .attr("stroke", d => on(d) ? COLOR.select : "none").attr("stroke-width", 3);
        g.append("text").attr("class", "jp-inside").attr("x", cw / 2).attr("y", ch / 2).attr("dy", ".35em").attr("text-anchor", "middle").style("fill", d => textOn(fill(d))).text(d => d.r === null ? "—" : f2(d.r));
        wire(g, d => `${VARS[d.i][0]} et ${VARS[d.j][0].toLowerCase()} : ${d.r === null ? "non calculable" : "r = " + f2(d.r)}`,
            { click: d => { state.pair = [d.i, d.j]; draw(); }, pressed: on, key: d => `cell${d.i}${d.j}` });
        legend(node, [["#a67c00", "Évoluent en sens inverse (−1)"], [COLOR.main, "Augmentent ensemble (+1)"]]);
        const d = cells.find(on);
        if (d.r !== null) {
            const [a, b] = [VARS[d.i][0], VARS[d.j][0].toLowerCase()];
            note(node, `${a} et ${b} : association ${strength(d.r)} (r = ${f2(d.r)}, n = ${f0(rows.length)}).`, "jp-insight");
        }
        note(node, "Clique sur une case pour lire la relation. Une corrélation ne prouve pas un lien de cause à effet.");
    }

    const draw = mount(root, () => {
        const base = all.filter(d => (!state.Gender || d.gender === state.Gender) && (!state.Academic_Level || d.Academic_Level === state.Academic_Level));
        const rows = state.band ? base.filter(d => inBand(d, state.band)) : base;
        reset.disabled = !(state.Gender || state.Academic_Level || state.band);
        status.textContent = `${students(rows.length)} sur ${f0(all.length)}${state.band ? ` · usage ${state.band[0]} par jour` : ""}`;
        bubbles(rows);
        bands("journal-conflicts", base, conflicts, 5, "Conflits");
        bands("journal-mental", base, mental, 10, "Santé mentale");
        bands("journal-addiction", base, addiction, 10, "Score d’addiction");
        matrix(rows);
    });
}
