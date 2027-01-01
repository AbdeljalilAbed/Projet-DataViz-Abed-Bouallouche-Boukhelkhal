// Comportement physique des objets : tourner les pages, retourner la carte, changer d'écran.
// Aucun calcul de données ici.
const still = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 760px), (max-aspect-ratio: 4/5)");

function turn(node, from, to, origin, easing) {
    if (still.matches) return Promise.resolve();
    node.style.transformOrigin = origin;
    return node.animate([{ transform: `rotateY(${from}deg)`, filter: `brightness(${from ? .8 : 1})` }, { transform: `rotateY(${to}deg)`, filter: `brightness(${to ? .8 : 1})` }],
        { duration: 340, easing }).finished.catch(() => {});
}
const LIFT = "cubic-bezier(.5, 0, .9, .6)", LAND = "cubic-bezier(.1, .5, .3, 1)";

export function initBook(book) {
    if (!book) return;
    const pages = [...book.querySelectorAll(".book-page")];
    const step = () => narrow.matches ? 1 : 2;
    let at = 0, busy = false;
    const set = (page, open) => { page.classList.toggle("is-open", open); page.inert = !open; };
    function apply() {
        at -= at % step();
        pages.forEach((p, i) => set(p, i >= at && i < at + step()));
        book.querySelector("[data-turn=prev].book-arrow").disabled = at === 0;
        book.querySelector("[data-turn=next].book-arrow").disabled = at + step() >= pages.length;
    }
    async function go(target, focus) {
        target -= target % step();
        if (busy || target === at || target < 0 || target >= pages.length) return;
        busy = true;
        const forward = target > at, old = at;
        const top = p => { set(p, true); p.classList.add("is-turning"); };
        const done = p => p.classList.remove("is-turning");
        if (step() === 1) {
            const leaf = pages[forward ? old : target];
            set(pages[target], true); top(leaf);
            await turn(leaf, forward ? 0 : -90, forward ? -90 : 0, "left center", forward ? LIFT : LAND);
            done(leaf);
        } else {
            // La feuille a deux faces : la première se lève jusqu'à la tranche, la seconde retombe de l'autre côté.
            const [front, back] = forward ? [pages[old + 1], pages[target]] : [pages[old], pages[target + 1]];
            const under = forward ? pages[target + 1] : pages[target];
            if (under) set(under, true);
            top(front);
            await turn(front, 0, forward ? -90 : 90, forward ? "left center" : "right center", LIFT);
            set(front, false); done(front);
            top(back);
            await turn(back, forward ? 90 : -90, 0, forward ? "right center" : "left center", LAND);
            done(back);
        }
        at = target; busy = false; apply();
        if (focus) { const h = pages[focus].querySelector("h2, h3"); h.tabIndex = -1; h.focus({ preventScroll: true }); }
    }
    const move = dir => go(at + (dir === "next" ? step() : -step()));
    book.addEventListener("click", e => {
        const t = e.target.closest("[data-turn], [data-page]");
        if (!t) return;
        if (t.dataset.turn) move(t.dataset.turn);
        else if (pages[+t.dataset.page].classList.contains("is-open")) { const h = pages[+t.dataset.page].querySelector("h3"); h.tabIndex = -1; h.focus(); }
        else go(+t.dataset.page, +t.dataset.page);
    });
    document.addEventListener("keydown", e => {
        if (!book.clientWidth || e.target.closest("input, select, [role=button]") || e.metaKey || e.altKey || e.ctrlKey) return;
        if (e.key === "ArrowRight") move("next"); else if (e.key === "ArrowLeft") move("prev");
    });
    let start = null;
    book.addEventListener("touchstart", e => { start = e.target.closest("input") ? null : e.touches[0]; }, { passive: true });
    book.addEventListener("touchend", e => {
        if (!start) return;
        const dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
        if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) move(dx < 0 ? "next" : "prev");
    }, { passive: true });
    narrow.addEventListener("change", apply);
    apply();
}

export function initCard(card) {
    if (!card) return;
    const faces = [...card.querySelectorAll(".id-face")];
    let side = 0, busy = false;
    const apply = () => faces.forEach((f, i) => { f.classList.toggle("is-up", i === side); f.inert = i !== side; });
    card.addEventListener("click", async e => {
        if (!e.target.closest("[data-flip]") || busy) return;
        busy = true;
        await turn(card, 0, 90, "center", LIFT);
        side = 1 - side; apply();
        await turn(card, -90, 0, "center", LAND);
        busy = false;
        faces[side].querySelector("[data-flip]").focus({ preventScroll: true });
    });
    apply();
}

export function initClock(clock) {
    if (!clock) return;
    const grid = clock.querySelector(".content-grid"), label = clock.querySelector(".clock-screens"), time = clock.querySelector(".clock-time");
    const count = () => grid.children.length;
    let at = 0;
    function apply() {
        at = (at + count()) % count();
        [...grid.children].forEach((c, i) => c.classList.toggle("is-shown", i === at));
        label.textContent = `Écran ${at + 1} sur ${count()}`;
    }
    clock.querySelectorAll("[data-screen]").forEach(b => b.addEventListener("click", () => { at += b.dataset.screen === "next" ? 1 : -1; apply(); }));
    const tick = () => { time.textContent = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); };
    tick(); setInterval(tick, 10000);
    apply();
}
