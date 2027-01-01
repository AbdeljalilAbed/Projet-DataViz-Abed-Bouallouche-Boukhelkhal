/* Navigation commune : aucun calcul de données ni dépendance à D3. */
(() => {
  "use strict";

  const panels = new Map(
    Array.from(document.querySelectorAll(".panel"), panel => [panel.id, panel])
  );
  const media = document.getElementById("room-media");
  const image = media.querySelector("img");
  const header = document.querySelector(".room-topbar");
  const context = document.getElementById("object-context");
  const title = document.getElementById("object-title");
  const scene = document.getElementById("room-scene");
  const intro = document.getElementById("analysis-intro");
  const notice = document.getElementById("analysis-notice");
  const subnav = document.getElementById("wellbeing-subnav");
  const wellbeingViews = new Set(["sleep", "wellbeing", "academic"]);
  const motionDisabled = matchMedia("(prefers-reduced-motion: reduce)");
  let currentView = "room";
  let timer = null;
  let transition = null;
  let navigationVersion = 0;
  const labels = {
    overview: ["Tableau en liège", "Vue générale"],
    usage: ["Smartphone", "Usage des réseaux"],
    sleep: ["Lit et réveil", "Sommeil"],
    wellbeing: ["Mon journal", "Santé mentale et vie sociale"],
    academic: ["Ordinateur", "Vie académique"],
    profiles: ["Carte étudiante", "Profils étudiants"]
  };

  function sizeRoom() {
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    if (!width || !height) return;
    const ratio = image.naturalWidth && image.naturalHeight
      ? image.naturalWidth / image.naturalHeight : 16 / 9;
    // Toujours remplir la scène : aucun espace vide aux bords.
    // Image et hotspots conservent le même repère pendant le recadrage.
    const mediaWidth = Math.max(width, height * ratio);
    media.style.setProperty("--media-width", mediaWidth + "px");
    media.style.setProperty("--media-height", mediaWidth / ratio + "px");
  }
  function sizeHeader() {
    const height = header.getBoundingClientRect().height;
    if (height) document.documentElement.style.setProperty("--nav-height", height + "px");
    sizeRoom();
  }
  const resizeObserver = new ResizeObserver(sizeHeader);
  resizeObserver.observe(header);
  resizeObserver.observe(scene);
  image.addEventListener("load", sizeRoom);

  // Sur petit écran, garder l'onglet actif visible dans sa barre défilante.
  function centerInBar(button) {
    const bar = button.parentElement, b = button.getBoundingClientRect(), r = bar.getBoundingClientRect();
    bar.scrollLeft += b.left + b.width / 2 - r.left - r.width / 2;
  }

  function normalize(id) {
    return panels.has(id) ? id : "room";
  }

  function cancelTransition() {
    clearTimeout(timer);
    timer = null;
    scene.classList.remove("zooming");
    scene.inert = false;
  }

  function showView(id, { push = false, focus = false } = {}) {
    cancelTransition();
    id = normalize(id);
    currentView = id;

    panels.forEach((panel, name) => {
      const active = name === id;
      panel.classList.toggle("active", active);
      panel.hidden = !active;
      panel.classList.remove("room-enter");
    });

    const activePanel = panels.get(id);
    if (!transition) activePanel.classList.add("room-enter");
    document.body.dataset.view = id;

    intro.hidden = id === "room";
    notice.hidden = id === "room";
    subnav.hidden = !wellbeingViews.has(id);
    if (labels[id]) {
      context.textContent = labels[id][0];
      title.textContent = labels[id][1];
    }
    if (id === "room") sizeRoom();

    document.querySelectorAll(".tab[data-target]").forEach(button => {
      const active = button.dataset.target === id ||
        (button.dataset.target === "wellbeing" && wellbeingViews.has(id));
      button.classList.toggle("active", active);
      if (active) {
        button.setAttribute("aria-current", "page");
        centerInBar(button);
      } else button.removeAttribute("aria-current");
    });

    subnav.querySelectorAll("button[data-target]").forEach(button => {
      if (button.dataset.target === id) {
        button.setAttribute("aria-current", "page");
        centerInBar(button);
      } else button.removeAttribute("aria-current");
    });

    if (push && location.hash !== "#" + id) {
      history.pushState(null, "", "#" + id);
    }
    if (focus) {
      const heading = activePanel.querySelector("h1, h2");
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    // Les modules de visualisation peuvent écouter cet événement pour dessiner
    // ou recalculer la taille de leurs graphiques une fois leur vue visible.
    document.dispatchEvent(new CustomEvent("room:viewchange", {
      detail: { view: id, panel: activePanel }
    }));
  }

  function transitionTo(id, options = {}) {
    const version = ++navigationVersion;
    if (transition) transition.skipTransition();
    if (!motionDisabled.matches && typeof document.startViewTransition === "function") {
      const t = document.startViewTransition(() => {
        if (version === navigationVersion) showView(id, options);
      });
      transition = t;
      t.finished.catch(() => {}).finally(() => {
        if (transition === t) transition = null;
      });
    } else {
      transition = null;
      showView(id, options);
    }
  }

  function openView(id, hotspot) {
    id = normalize(id);
    if (timer !== null) cancelTransition();
    if (id === currentView) return;

    if (hotspot && currentView === "room" && !motionDisabled.matches) {
      scene.style.setProperty("--zoom-x", hotspot.style.getPropertyValue("--x"));
      scene.style.setProperty("--zoom-y", hotspot.style.getPropertyValue("--y"));
      scene.classList.add("zooming");
      scene.inert = true;
      timer = setTimeout(() => { timer = null; transitionTo(id, { push: true, focus: true }); }, 610);
    } else {
      transitionTo(id, { push: true, focus: true });
    }
  }

  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-target]");
    if (!trigger || !panels.has(trigger.dataset.target)) return;
    event.preventDefault();
    openView(trigger.dataset.target,
      trigger.classList.contains("room-hotspot") ? trigger : null);
  });

  function syncHistory() {
    ++navigationVersion;
    if (transition) transition.skipTransition();
    transition = null;
    showView(location.hash.slice(1));
  }
  window.addEventListener("popstate", syncHistory);
  window.addEventListener("hashchange", syncHistory);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && (currentView !== "room" || timer !== null)) {
      cancelTransition();
      transitionTo("room", { push: true, focus: true });
    }
  });

  // Démarrage sans hash : Ma chambre. Les liens #usage, #sleep, etc. fonctionnent aussi.
  showView(location.hash.slice(1));
  sizeHeader();
})();
