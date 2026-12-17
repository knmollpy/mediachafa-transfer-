(function () {
  "use strict";

  const DASHBOARD_URL = "https://kxntu.com/dashboard";

  function init() {
    const nav = document.querySelector(".topnav");
    const tvTab = document.getElementById("tv-tab");
    const notesPanel = document.getElementById("notes-panel");
    if (!nav || !tvTab || !notesPanel || document.getElementById("kantflix-tab")) return;

    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "navitem";
    tab.id = "kantflix-tab";
    tab.textContent = "Kantflix";
    tvTab.insertAdjacentElement("afterend", tab);

    const panel = document.createElement("section");
    panel.className = "content hidden";
    panel.id = "kantflix-panel";
    panel.setAttribute("aria-labelledby", "kantflix-title");
    panel.innerHTML =
      '<div class="kantflix-entry">' +
        '<h2 id="kantflix-title">Kantflix</h2>' +
        '<a class="kantflix-enter" href="' + DASHBOARD_URL + '">Entrar</a>' +
      '</div>';

    notesPanel.insertAdjacentElement("afterend", panel);

    tab.addEventListener("click", function () {
      if (typeof window.switchView === "function") window.switchView("kantflix");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();