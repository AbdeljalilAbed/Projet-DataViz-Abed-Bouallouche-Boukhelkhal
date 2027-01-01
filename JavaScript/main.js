import { loadData } from "./data.js?v=5";
import { renderOverview } from "./overview.js?v=9";
import { renderAcademic } from "./academic.js?v=5";
import { renderSleep } from "./sleep.js?v=3";
import { renderJournal } from "./journal.js?v=3";
import { renderProfiles } from "./profiles.js?v=3";
import { initBook, initCard, initClock } from "./objects.js?v=2";

// Les objets réagissent même avant l'arrivée des données.
initBook(document.getElementById("journal-book"));
initCard(document.getElementById("student-card"));
initClock(document.getElementById("sleep-clock"));

async function init() {
  try {
    if (!window.d3)
      throw new Error(
        "D3.js introuvable : vérifie JavaScript/vendor/d3.v7.min.js.",
      );
    const data = await loadData();
    // Une seule lecture des CSV, chaque objet exploite sa propre source.
    for (const [id, render] of [
      ["overview", renderOverview],
      ["academic", renderAcademic],
      ["sleep", renderSleep],
      ["wellbeing", renderJournal],
      ["profiles", renderProfiles],
    ]) {
      try {
        render(data);
      } catch (error) {
        console.error("Erreur dans " + id, error);
        const root = document.querySelector(
          {
            overview: "#overview .board-paper",
            academic: "#academic .laptop-screen",
            sleep: "#sleep .content-grid",
            wellbeing: "#journal-filters",
            profiles: "#profiles-filters",
          }[id],
        );
        if (root) root.textContent = "Erreur de chargement : " + error.message;
      }
    }
  } catch (error) {
    console.error(error);
    for (const id of ["#overview .board-paper", "#academic .laptop-screen"]) {
      const node = document.querySelector(id);
      if (node) node.textContent = "Erreur de chargement : " + error.message;
    }
  }
}
init();
