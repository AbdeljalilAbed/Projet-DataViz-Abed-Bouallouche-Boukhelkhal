// Panneau « Lit et réveil » : grille 2 × 2, survol et sélection liée (SSMAddiction).
const F = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
import { headline } from "./reading.js?v=1";
// Dimensions mesurées à chaque dessin : le texte garde sa taille réelle à l'écran.
let W = 600, H = 380;
const M = { t: 34, r: 18, b: 56, l: 52 };
const BANDS = [["≤ 3 h", 0, 3], ["3–4 h", 3, 4], ["4–5 h", 4, 5], ["> 5 h", 5, Infinity]];
const sleep = d => d.sleep_hours, usage = d => d.social_media_hours;
const lin = (domain, range) => d3.scaleLinear(domain, range);
const xl = domain => lin(domain, [M.l, W - M.r]), yl = domain => lin(domain, [H - M.b, M.t]);

export function renderSleep(data) {
    const grid = d3.select("#sleep .content-grid");
    const all = data.students.rows;
    if (!all.length) { grid.text("Données indisponibles : " + data.students.error); return; }

    const host = d3.select(grid.node().parentNode);
    host.selectAll(".sl-toolbar").remove();
    d3.selectAll(".sl-tip").remove();
    const tip = d3.select("body").append("div").attr("class", "sl-tip").property("hidden", true);
    document.addEventListener("room:viewchange", () => tip.property("hidden", true));

    const state = {};
    let picked = null; // { key, label, test }
    const bar = host.insert("div", () => grid.node()).attr("class", "sl-toolbar");
    const filters = [["gender", "Genre", { Female: "Femmes", Male: "Hommes" }],
        ["Academic_Level", "Niveau", { "High School": "Lycée", Undergraduate: "Licence", Graduate: "Master" }]];
    for (const [key, title, names] of filters) {
        const select = bar.append("label").text(title).append("select").on("change", e => { state[key] = e.target.value; draw(); });
        select.selectAll("option").data(["", ...Object.keys(names)]).join("option").attr("value", v => v).text(v => names[v] || "Tous");
    }
    const summary = bar.append("p").attr("aria-live", "polite");
    const clear = bar.append("button").attr("type", "button").text("Effacer la sélection").on("click", () => { picked = null; draw(); });

    // Survol : infobulle qui suit le curseur. Clic ou Entrée : sélection.
    function wire(marks, text, pick) {
        const move = (e, d) => {
            const box = e.currentTarget.getBoundingClientRect();
            const x = e.clientX ?? box.x, y = e.clientY ?? box.y;
            tip.property("hidden", false).text(text(d))
                .style("left", Math.min(x + 14, innerWidth - 250) + "px").style("top", y + 14 + "px");
        };
        const hide = () => tip.property("hidden", true);
        const choose = (e, d) => {
            const next = pick(d);
            picked = picked?.key === next.key ? null : next;
            hide(); draw();
        };
        marks.classed("sl-mark", true).attr("tabindex", 0).attr("role", "button").attr("aria-label", text)
            .on("pointermove focus", move).on("pointerleave blur", hide).on("click", choose)
            .on("keydown", (e, d) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(e, d); } });
    }

    function chart(id, x, y, xTitle, yTitle) {
        const svg = d3.select(id).classed("sl-chart", true).html("").append("svg")
            .attr("viewBox", `0 0 ${W} ${H}`).attr("role", "group").attr("aria-label", `${yTitle} selon ${xTitle}`);
        svg.append("g").attr("class", "sl-gridline").attr("transform", `translate(${M.l},0)`)
            .call(d3.axisLeft(y).ticks(6).tickSize(-(W - M.l - M.r)));
        svg.append("g").attr("transform", `translate(0,${H - M.b})`).call(d3.axisBottom(x).ticks(8));
        svg.append("text").attr("x", (M.l + W - M.r) / 2).attr("y", H - 10).attr("text-anchor", "middle").text(xTitle);
        svg.append("text").attr("x", 8).attr("y", 14).text(yTitle);
        return svg;
    }

    const h3 = id => document.querySelector(id).closest(".card").querySelector("h3");
    const q = (rows, p) => F.format(d3.quantile(rows, p, sleep));
    const link = (rows, a, b) => { // corrélation de Pearson
        if (rows.length < 3) return 0;
        const ma = d3.mean(rows, a), mb = d3.mean(rows, b);
        return d3.sum(rows, d => (a(d) - ma) * (b(d) - mb)) / Math.sqrt(d3.sum(rows, d => (a(d) - ma) ** 2) * d3.sum(rows, d => (b(d) - mb) ** 2)) || 0;
    };
    const PICK = "Clique sur une forme pour retrouver ces étudiants, en jaune, sur les autres écrans.";

    function histogram(rows, sel) {
        headline(h3("#sleep-distribution"), rows.length > 3 ? `La moitié des étudiants dort entre ${q(rows, .25)} et ${q(rows, .75)} h` : null, "Distribution des heures de sommeil",
            ["Hauteur des barres : nombre d’étudiants par tranche d’une demi-heure.", PICK]);
        const x = xl([3.5, 10]);
        const bins = d3.bin().value(sleep).domain(x.domain()).thresholds(d3.range(4, 10, .5))(rows);
        const y = yl([0, d3.max(bins, b => b.length)]).nice();
        const svg = chart("#sleep-distribution", x, y, "Sommeil (h par nuit)", "Étudiants");
        const g = svg.selectAll(".bin").data(bins).join("g");
        const rect = (cls, count) => g.append("rect").attr("class", cls).attr("rx", 4)
            .attr("x", b => x(b.x0) + 2).attr("width", b => Math.max(0, x(b.x1) - x(b.x0) - 4))
            .attr("y", b => y(count(b))).attr("height", b => y(0) - y(count(b)));
        rect(sel ? "sl-base sl-dim" : "sl-base", b => b.length);
        if (sel) rect("sl-hot", b => b.filter(d => sel.has(d)).length);
        wire(g, b => `${F.format(b.x0)} à ${F.format(b.x1)} h de sommeil : ${b.length} étudiants`,
            b => ({ key: "bin" + b.x0, label: `sommeil de ${F.format(b.x0)} à ${F.format(b.x1)} h`,
                test: d => sleep(d) >= b.x0 && (sleep(d) < b.x1 || (b.x1 === 10 && sleep(d) <= 10)) }));
    }

    function scatter(rows, sel) {
        headline(h3("#sleep-usage"), link(rows, usage, sleep) < -.3 ? "Plus le temps de réseaux augmente, plus le sommeil diminue" : null, "Usage des réseaux et sommeil",
            ["Chaque point regroupe les étudiants qui ont le même usage et le même sommeil : plus il est gros, plus ils sont nombreux.", "Une association ne prouve pas un lien de cause à effet.", PICK]);
        const x = xl([1, 9]), y = yl([3, 10]);
        const svg = chart("#sleep-usage", x, y, "Réseaux sociaux (h par jour)", "Sommeil (h)");
        const points = d3.groups(rows, d => usage(d) + "|" + sleep(d)).map(([key, list]) => ({ key, list }));
        const hot = p => sel && p.list.some(d => sel.has(d));
        const dots = svg.selectAll(".pt").data(points).join("circle")
            .attr("cx", p => x(usage(p.list[0]))).attr("cy", p => y(sleep(p.list[0])))
            .attr("r", p => 3 + 2 * Math.sqrt(p.list.length))
            .attr("class", p => !sel ? "sl-base" : hot(p) ? "sl-hot" : "sl-base sl-dim").attr("fill-opacity", .7);
        wire(dots, p => `${F.format(usage(p.list[0]))} h d’usage, ${F.format(sleep(p.list[0]))} h de sommeil : ${p.list.length} étudiant(s)`,
            p => ({ key: "pt" + p.key, label: `${F.format(usage(p.list[0]))} h d’usage et ${F.format(sleep(p.list[0]))} h de sommeil`,
                test: d => usage(d) + "|" + sleep(d) === p.key }));
    }

    function boxplots(rows, sel) {
        const med = ([, lo, hi]) => { const v = rows.filter(d => usage(d) > lo && usage(d) <= hi); return v.length >= 30 ? d3.median(v, sleep) : null; };
        const first = med(BANDS[0]), last = med(BANDS.at(-1));
        headline(h3("#sleep-boxplot"), first !== null && last !== null && first - last >= .5 ? `Au-delà de 5 h d’usage, le sommeil médian tombe à ${F.format(last)} h` : null, "Sommeil par tranche d’usage",
            ["Boîte : la moitié centrale des étudiants. Trait dans la boîte : médiane. Points : valeurs éloignées des autres.", "n : nombre d’étudiants dans la tranche.", PICK]);
        const x = d3.scaleBand(BANDS.map(b => b[0]), [M.l, W - M.r]).padding(.35), y = yl([3, 10]);
        const svg = chart("#sleep-boxplot", x, y, "Usage quotidien", "Sommeil (h)");
        for (const [label, lo, hi] of BANDS) {
            const test = d => usage(d) > lo && usage(d) <= hi;
            const list = rows.filter(test), v = list.map(sleep).sort(d3.ascending);
            if (!v.length) continue;
            const [q1, med, q3] = [.25, .5, .75].map(p => d3.quantileSorted(v, p)), iqr = q3 - q1;
            const inside = v.filter(s => s >= q1 - 1.5 * iqr && s <= q3 + 1.5 * iqr);
            const left = x(label), width = x.bandwidth(), cx = left + width / 2;
            const g = svg.append("g").datum(label);
            const dim = sel && !list.some(d => sel.has(d)) ? " sl-dim" : "";
            g.append("line").attr("class", "sl-rule").attr("x1", cx).attr("x2", cx).attr("y1", y(inside[0])).attr("y2", y(inside.at(-1)));
            g.append("rect").attr("class", "sl-base" + dim).attr("rx", 6).attr("x", left).attr("width", width).attr("y", y(q3)).attr("height", Math.max(2, y(q1) - y(q3)));
            g.append("line").attr("class", "sl-median").attr("x1", left).attr("x2", left + width).attr("y1", y(med)).attr("y2", y(med));
            g.selectAll("circle").data(v.filter(s => s < inside[0] || s > inside.at(-1))).join("circle").attr("class", "sl-base").attr("cx", cx).attr("cy", y).attr("r", 3);
            const chosen = sel ? list.filter(d => sel.has(d)) : [];
            if (chosen.length) g.append("circle").attr("class", "sl-hot").attr("cx", cx).attr("cy", y(d3.median(chosen, sleep))).attr("r", 8);
            g.append("text").attr("x", cx).attr("y", M.t).attr("text-anchor", "middle").text(`n = ${v.length}`);
            wire(g, () => `${label} d’usage : médiane ${F.format(med)} h, moitié centrale de ${F.format(q1)} à ${F.format(q3)} h (n = ${v.length})`,
                () => ({ key: "band" + label, label: `usage ${label}`, test }));
        }
    }

    function addiction(rows, sel) {
        headline(h3("#sleep-addiction"), link(rows, d => +d.Addicted_Score, sleep) < -.3 ? "Plus l’addiction est forte, plus le sommeil est court" : null, "Addiction et sommeil",
            ["Chaque point : sommeil moyen des étudiants qui ont ce score d’addiction.", "Point vide : moins de 30 étudiants, à lire avec prudence.", PICK]);
        const means = list => d3.rollups(list, v => ({ n: v.length, mean: d3.mean(v, sleep) }), d => +d.Addicted_Score)
            .map(([score, s]) => ({ score, ...s })).sort((a, b) => a.score - b.score);
        const x = xl([1.5, 9.5]), y = yl([3, 10]);
        const svg = chart("#sleep-addiction", x, y, "Score d’addiction", "Sommeil moyen (h)");
        const line = d3.line().x(d => x(d.score)).y(d => y(d.mean));
        const base = means(rows);
        svg.append("path").attr("class", sel ? "sl-line sl-dim" : "sl-line").attr("d", line(base));
        const dots = svg.selectAll(".pt").data(base).join("circle").attr("cx", d => x(d.score)).attr("cy", d => y(d.mean))
            .attr("r", 8).attr("class", d => d.n < 30 ? "sl-hollow" : "sl-base");
        wire(dots, d => `Score ${d.score} : ${F.format(d.mean)} h en moyenne (n = ${d.n}${d.n < 30 ? ", effectif faible" : ""})`,
            d => ({ key: "score" + d.score, label: `score d’addiction ${d.score}`, test: r => +r.Addicted_Score === d.score }));
        if (sel) svg.selectAll(".sel").data(means(rows.filter(d => sel.has(d)))).join("circle").attr("class", "sl-hot")
            .attr("pointer-events", "none").attr("cx", d => x(d.score)).attr("cy", d => y(d.mean)).attr("r", 5);
    }

    function draw() {
        const focus = document.activeElement?.getAttribute?.("aria-label");
        const rows = all.filter(d => filters.every(([k]) => !state[k] || d[k] === state[k]));
        const chosen = picked ? rows.filter(picked.test) : null;
        const sel = chosen && new Set(chosen);
        const shown = chosen || rows;
        clear.property("hidden", !picked);
        summary.text(shown.length
            ? `${picked ? "Sélection (" + picked.label + ") : " : ""}${shown.length} étudiants, ${F.format(d3.mean(shown, sleep))} h de sommeil et ${F.format(d3.mean(shown, usage))} h de réseaux en moyenne`
            : "Aucun étudiant pour ce choix.");
        const slot = [...grid.node().querySelectorAll(".visual-slot")].find(n => n.clientWidth);
        if (slot) { W = Math.max(280, slot.clientWidth); H = Math.max(200, slot.clientHeight); }
        [histogram, scatter, boxplots, addiction].forEach(f => f(rows, sel));
        if (focus) [...document.querySelectorAll("#sleep .sl-mark")].find(n => n.getAttribute("aria-label") === focus)?.focus({ preventScroll: true });
    }
    let size = "";
    new ResizeObserver(() => {
        const n = grid.node(), now = n.clientWidth + "x" + n.clientHeight;
        if (n.clientWidth && now !== size) { size = now; draw(); }
    }).observe(grid.node());
    draw();
}
