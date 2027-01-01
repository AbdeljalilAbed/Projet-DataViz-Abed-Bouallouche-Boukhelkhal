// Le tableau en liège : un rectangle fixe, des feuilles punaisées qu'on déplace, décroche, remet ou agrandit.
const W = 1100, H = 620, STORE = "chambre-tableau-v2";
const still = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 760px), (max-aspect-ratio: 4/5)");

function el(tag, attrs = {}, text) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text !== undefined) n.textContent = text;
    return n;
}
const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
const write = v => { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch { /* navigation privée */ } };

export function setupBoard({ root, header, toolbar, papers, redraw }) {
    const view = el("div", { class: "board-view" }), sizer = el("div", { class: "board-sizer" }), surface = el("div", { class: "board-surface" });
    const strip = el("div", { class: "board-strip" }), ledge = el("div", { class: "board-ledge" }), desk = el("div", { class: "board-desk", hidden: "" });
    // Les filtres vivent sur un pense-bête : fermé, il résume ; ouvert, il s'affiche en grand.
    const note = el("button", { type: "button", class: "board-note" }), sheet = el("section", { class: "paper filter-sheet", "aria-label": "Filtres", hidden: "" });
    const sheetClose = el("button", { type: "button", class: "paper-open is-close", "aria-label": "Fermer les filtres" });
    sheet.append(sheetClose, el("h3", {}, "Filtres"), toolbar);
    const chips = toolbar.querySelector(".ov-chips"), status = toolbar.querySelector(".ov-status"), summary = el("p", { class: "board-summary" });
    const summarize = () => {
        const list = [...chips.children].map(c => c.textContent.replace(" ×", ""));
        note.replaceChildren(el("b", {}, "Filtres"), el("span", {}, list.length ? list.join(", ") : "Aucun filtre actif"));
        summary.textContent = status.textContent;
    };
    new MutationObserver(summarize).observe(toolbar, { childList: true, subtree: true, characterData: true });
    strip.append(header, summary, note); surface.append(strip); sizer.append(surface); view.append(sizer);
    root.replaceChildren(view, ledge, desk);
    const saved = read();
    let scale = 1, top = 10, big = null, filtering = false;
    summarize();

    const store = () => write(Object.fromEntries(papers.map(p => [p.id, { x: p.x, y: p.y, out: p.out }])));
    const place = p => {
        p.x = Math.max(0, Math.min(W - p.box[2], p.x)); p.y = Math.max(12, Math.min(H - p.box[3], p.y));
        p.node.style.left = p.x + "px"; p.node.style.top = p.y + "px";
    };
    const raise = p => { p.node.style.zIndex = ++top; };

    function renderLedge() {
        const out = papers.filter(p => p.out), moved = papers.some(p => p.x !== p.box[0] || p.y !== p.box[1] || p.out !== p.start);
        ledge.replaceChildren(el("span", { class: "ledge-hint" }, out.length ? "Feuilles à punaiser :" : "Retire une punaise pour décrocher une feuille."));
        for (const p of out) {
            const b = el("button", { type: "button", class: "ledge-slip", "aria-label": `Remettre ${p.title} sur le tableau` }, p.title);
            b.addEventListener("click", () => pin(p));
            ledge.append(b);
        }
        if (moved) {
            const b = el("button", { type: "button", class: "ledge-reset" }, "Tout remettre en place");
            b.addEventListener("click", () => { for (const p of papers) { p.out = p.node.hidden = p.start; [p.x, p.y] = p.box; place(p); } redraw(); store(); renderLedge(); });
            ledge.append(b);
        }
    }
    async function unpin(p) {
        if (!still.matches) await p.node.animate([{}, { transform: `translateY(${H - p.y}px) rotate(14deg)`, opacity: 0 }], { duration: 420, easing: "cubic-bezier(.5, 0, 1, .7)" }).finished.catch(() => {});
        p.out = true; p.node.hidden = true; [p.x, p.y] = p.box; place(p); store(); renderLedge();
        ledge.querySelector(".ledge-slip:last-of-type")?.focus({ preventScroll: true });
    }
    function pin(p) {
        p.out = false; p.node.hidden = false; raise(p); place(p); redraw(); store(); renderLedge();
        if (!still.matches) p.node.animate([{ transform: "scale(1.15)", opacity: 0 }, {}], { duration: 320, easing: "cubic-bezier(.32, .72, 0, 1)" });
        p.node.querySelector(".paper-pin").focus({ preventScroll: true });
    }
    function open(p) {
        big = p;
        p.node.classList.add("is-big"); desk.hidden = false; desk.replaceChildren(p.node); view.inert = ledge.inert = true;
        redraw();
        if (!still.matches) p.node.animate([{ transform: "scale(.7)", opacity: 0 }, {}], { duration: 360, easing: "cubic-bezier(.32, .72, 0, 1)" });
        p.node.querySelector(".paper-open").setAttribute("aria-label", "Remettre la feuille au tableau");
        p.node.querySelector(".paper-open").focus({ preventScroll: true });
    }
    function close() {
        if (!big) return;
        const p = big; big = null;
        p.node.classList.remove("is-big"); p.node.scrollTop = 0; view.inert = ledge.inert = false; surface.append(p.node); raise(p); desk.hidden = true;
        redraw();
        p.node.querySelector(".paper-open").setAttribute("aria-label", `Agrandir ${p.title}`);
        p.node.querySelector(".paper-open").focus({ preventScroll: true });
    }

    function filters(show) {
        if (show === filtering) return;
        filtering = show; sheet.hidden = !show; desk.hidden = !show; view.inert = ledge.inert = show;
        if (show) { desk.replaceChildren(sheet); sheetClose.focus({ preventScroll: true }); } else { redraw(); note.focus({ preventScroll: true }); }
    }
    desk.append(sheet);
    note.addEventListener("click", () => filters(true)); sheetClose.addEventListener("click", () => filters(false));

    for (const p of papers) {
        const [x, y, w, h, tilt] = p.box;
        p.start = !!p.out;
        Object.assign(p, { x: saved[p.id]?.x ?? x, y: saved[p.id]?.y ?? y, out: saved[p.id]?.out ?? p.start });
        p.node.classList.add("paper");
        p.node.style.cssText += `;width:${w}px;height:${h}px;--tilt:${tilt}deg`;
        p.node.hidden = p.out;
        const pinButton = el("button", { type: "button", class: "paper-pin", "aria-label": `Décrocher ${p.title}. Flèches du clavier pour déplacer.`, title: "Retirer la punaise" });
        const openButton = el("button", { type: "button", class: "paper-open", "aria-label": `Agrandir ${p.title}`, title: "Regarder de près" });
        pinButton.addEventListener("click", () => unpin(p));
        pinButton.addEventListener("keydown", e => {
            const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
            if (!d) return;
            e.preventDefault(); p.x += d[0]; p.y += d[1]; raise(p); place(p); store(); renderLedge(); pinButton.focus({ preventScroll: true });
        });
        openButton.addEventListener("click", () => big ? close() : open(p));
        p.node.prepend(pinButton, openButton);
        surface.append(p.node);
        place(p);
    }

    // Glisser une feuille ; la lâcher sur la tablette la décroche.
    surface.addEventListener("pointerdown", e => {
        const node = e.target.closest(".paper"), p = papers.find(q => q.node === node);
        if (!p || e.button || e.target.closest("button, select, input, a, [role=button], .ov-map-svg")) return;
        if (e.pointerType === "touch" && !e.target.closest("h3, .ov-source")) return;
        e.preventDefault();
        const from = { x: p.x, y: p.y, cx: e.clientX, cy: e.clientY };
        let moving = false, over = false;
        raise(p); node.setPointerCapture(e.pointerId);
        const move = ev => {
            const dx = ev.clientX - from.cx, dy = ev.clientY - from.cy;
            if (!moving && Math.hypot(dx, dy) < 4) return;
            moving = true; node.classList.add("is-held");
            p.x = from.x + dx / scale; p.y = from.y + dy / scale; place(p);
            over = ev.clientY > ledge.getBoundingClientRect().top; ledge.classList.toggle("is-target", over);
        };
        const end = () => {
            node.removeEventListener("pointermove", move); node.classList.remove("is-held"); ledge.classList.remove("is-target");
            if (moving && over) unpin(p); else if (moving) { store(); renderLedge(); }
        };
        node.addEventListener("pointermove", move);
        node.addEventListener("lostpointercapture", end, { once: true });
    });
    surface.addEventListener("dblclick", e => {
        const p = papers.find(q => q.node === e.target.closest(".paper"));
        if (p && !e.target.closest("button, select, [role=button], .ov-map-svg")) open(p);
    });
    desk.addEventListener("click", e => { if (e.target === desk) { close(); filters(false); } });
    // Échap referme la feuille agrandie avant de ramener à la chambre (room.js).
    window.addEventListener("keydown", e => { if (e.key === "Escape" && (big || filtering) && root.clientWidth) { e.stopImmediatePropagation(); close(); filters(false); } }, true);
    document.addEventListener("room:viewchange", e => { if (e.detail.view !== "overview") { close(); filters(false); } });

    const fit = () => {
        if (!view.clientWidth) return;
        scale = narrow.matches ? view.clientHeight / H : view.clientWidth / W;
        surface.style.transform = `scale(${scale})`;
        sizer.style.width = W * scale + "px"; sizer.style.height = H * scale + "px";
    };
    new ResizeObserver(fit).observe(view);
    fit(); renderLedge();
}
