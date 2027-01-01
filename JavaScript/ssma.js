// Outils partagés par « Mon journal » et « Mon profil » (source : SSMAddiction).
export const LOW_N = 30; // en dessous : « effectif faible »
export const COLOR = { main: "#5856d6", soft: "#8a87e8", pale: "#eeedfd", deep: "#2e2b8f", select: "#0071e3", ink: "#1d1d1f", muted: "#636368", grid: "#e5e5ea" };
export const GENDERS = { Female: "Femmes", Male: "Hommes" };
export const LEVELS = { "High School": "Lycée", Undergraduate: "Licence", Graduate: "Master" };
export const STATUSES = { Single: "Célibataire", "In Relationship": "En couple", Complicated: "Compliqué" };
// Mêmes tranches que le panneau Sommeil.
export const BANDS = [["≤ 3 h", 0, 3], ["3–4 h", 3, 4], ["4–5 h", 4, 5], ["> 5 h", 5, Infinity]];
export const addiction = d => +d.Addicted_Score, mental = d => +d.Mental_Health_Score, conflicts = d => +d.Conflicts_Over_Social_Media;
export const usage = d => d.social_media_hours, sleep = d => d.sleep_hours;

const nf = digits => { const f = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits }); return { format: v => f.format(v).replace("-", "−") }; };
export const f0 = nf(0).format, f1 = nf(1).format;
export const f2 = v => nf(2).format(Math.abs(v) < .005 ? 0 : v);
export const students = n => `${f0(n)} étudiant${n > 1 ? "s" : ""}`;

export function el(tag, attrs = {}, text) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    return node;
}
export function button(label, action, attrs = {}) {
    const b = el("button", { type: "button", ...attrs }, label);
    b.addEventListener("click", action);
    return b;
}
export function select(parent, title, names, value, change) {
    const wrap = el("label", { class: "jp-field" }), s = el("select");
    wrap.append(el("span", {}, title), s);
    for (const [v, l] of [["", "Tous"], ...Object.entries(names)]) s.append(el("option", { value: v }, l));
    s.value = value || "";
    s.addEventListener("change", () => change(s.value));
    parent.append(wrap);
    return s;
}

const tip = el("div", { class: "jp-tip", role: "tooltip", hidden: "" });
document.body.append(tip);
const hideTip = () => { tip.hidden = true; };
document.addEventListener("scroll", hideTip, true);
document.addEventListener("room:viewchange", hideTip);

// Infobulle au survol et au clavier ; clic ou Entrée si la marque filtre les autres graphiques.
export function wire(sel, text, { click, pressed, key } = {}) {
    const show = (e, d) => {
        const box = e.currentTarget.getBoundingClientRect();
        const x = e.clientX ?? box.x + box.width / 2, y = e.clientY ?? box.y;
        tip.textContent = text(d);
        tip.hidden = false;
        tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - tip.offsetWidth - 8)) + "px";
        tip.style.top = (y + 18 + tip.offsetHeight > innerHeight ? y - tip.offsetHeight - 10 : y + 16) + "px";
    };
    sel.classed("jp-mark", true).attr("tabindex", 0).attr("role", click ? "button" : "img").attr("aria-label", text)
        .on("pointerenter pointermove focus", show).on("pointerleave blur", hideTip);
    if (key) sel.attr("data-jp", key);
    if (!click) return;
    const run = (e, d) => { hideTip(); click(d); };
    sel.classed("jp-click", true).attr("aria-pressed", d => String(!!pressed(d))).on("click", run)
        .on("keydown", (e, d) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); run(e, d); } });
}

const clean = text => text.replaceAll("n = ", "n\u00a0=\u00a0").replaceAll("r = ", "r\u00a0=\u00a0");
// Prépare légende, dessin et phrase clé, puis mesure : le graphique occupe la place restante
// dans l'objet (page, carte…), sans jamais l'agrandir. `min` : hauteur minimale lisible.
export function frame(id, label, { legend = [], insight, min = 120, max = Infinity } = {}) {
    const node = document.getElementById(id), plot = el("div", { class: "jp-plot" });
    plot.style.minHeight = min + "px";
    node.replaceChildren();
    if (legend.length) {
        const box = el("div", { class: "jp-legend" });
        for (const [color, name, hollow] of legend) {
            const item = el("span"), dot = el("i");
            if (hollow) dot.style.boxShadow = `inset 0 0 0 2px ${color}`; else dot.style.background = color;
            item.append(dot, name);
            box.append(item);
        }
        node.append(box);
    }
    node.append(plot);
    if (insight) node.append(el("p", { class: "jp-insight" }, clean(insight)));
    const W = Math.max(200, Math.floor(plot.clientWidth)), H = Math.min(max, Math.max(min, Math.floor(plot.clientHeight)));
    const svg = d3.select(plot).append("svg").attr("class", "jp-svg").attr("viewBox", `0 0 ${W} ${H}`)
        .attr("width", W).attr("height", H).attr("role", "group").attr("aria-label", label);
    return { svg, W, H, plot };
}
export const textOn = fill => d3.lab(fill).l > 52 ? COLOR.ink : "#fff";

// Redessine quand la vue devient visible ou change de taille, et garde le focus clavier.
export function mount(root, draw) {
    let last = "";
    const render = () => {
        if (!root.clientWidth) return;
        const key = document.activeElement?.getAttribute?.("data-jp");
        hideTip();
        draw();
        if (key) [...root.querySelectorAll("[data-jp]")].find(n => n.getAttribute("data-jp") === key)?.focus({ preventScroll: true });
        hideTip();
    };
    new ResizeObserver(() => { const size = root.clientWidth + "x" + root.clientHeight; if (root.clientWidth && size !== last) { last = size; render(); } }).observe(root);
    return render;
}
