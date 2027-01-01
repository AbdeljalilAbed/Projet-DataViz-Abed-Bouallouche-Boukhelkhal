// Lisibilité : un titre qui dit ce que montrent les données, et la méthode derrière un bouton ⓘ.
// `finding` est calculé à chaque dessin : s'il n'est plus vrai après un filtre, passer null
// et le titre redevient neutre (`topic`).
let panel = null, owner = null;
function close() {
    if (!owner) return;
    panel.hidden = true; owner.setAttribute("aria-expanded", "false"); owner = null;
}
function open(button) {
    if (!panel) {
        panel = document.createElement("div");
        panel.className = "rd-panel"; panel.id = "rd-panel"; panel.setAttribute("role", "note"); panel.tabIndex = -1;
        document.body.append(panel);
        document.addEventListener("pointerdown", e => { if (owner && !panel.contains(e.target) && !owner.contains(e.target)) close(); });
        document.addEventListener("scroll", e => { if (e.target !== panel) close(); }, true);
        document.addEventListener("room:viewchange", close);
        window.addEventListener("resize", close);
        // Échap ferme d'abord la note, sans ramener à la chambre.
        window.addEventListener("keydown", e => { if (e.key === "Escape" && owner) { const b = owner; e.stopImmediatePropagation(); close(); b.focus(); } }, true);
    }
    panel.replaceChildren(...button.info.map(text => Object.assign(document.createElement("p"), { textContent: text })));
    panel.hidden = false; owner = button; button.setAttribute("aria-expanded", "true");
    const b = button.getBoundingClientRect(), w = panel.offsetWidth, h = panel.offsetHeight;
    panel.style.left = Math.max(10, Math.min(b.right - w, innerWidth - w - 10)) + "px";
    panel.style.top = (b.bottom + 8 + h > innerHeight ? Math.max(10, b.top - h - 8) : b.bottom + 8) + "px";
    panel.focus({ preventScroll: true });
}

export function headline(h3, finding, topic, info = []) {
    if (!h3) return;
    let box = h3.closest(".rd-head");
    if (!box) {
        box = document.createElement("div"); box.className = "rd-head";
        h3.replaceWith(box);
        const texts = document.createElement("div"), sub = document.createElement("p");
        sub.className = "rd-topic"; texts.append(h3, sub);
        const button = document.createElement("button");
        button.type = "button"; button.className = "rd-info"; button.textContent = "i";
        button.setAttribute("aria-label", "Comment lire : " + topic); button.setAttribute("aria-expanded", "false"); button.setAttribute("aria-controls", "rd-panel");
        button.addEventListener("click", () => owner === button ? close() : open(button));
        box.append(texts, button);
    }
    const button = box.querySelector(".rd-info"), sub = box.querySelector(".rd-topic");
    h3.textContent = (finding || topic).replaceAll(" :", "\u00a0:").replaceAll(" ?", "\u00a0?"); // ponctuation insécable
    sub.textContent = finding ? topic : ""; sub.hidden = !finding;
    button.info = info.filter(Boolean); button.hidden = !button.info.length;
}
