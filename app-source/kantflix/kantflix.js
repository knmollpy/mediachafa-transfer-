
(function () {
  "use strict";

  const supabaseClient = window.mediaChafaSupabaseClient;
  const DASHBOARD_URL = "https://kxntu.com/dashboard";
  const PLAY_STORE_URL = "https://play.google.com/store/apps/details?hl=es&id=com.hackstorex.kantflix";
  const TABLE = "kantflix_subscriptions";
  const $ = (id) => document.getElementById(id);
  let records = [];
  let editingId = null;
  let loading = false;
  let realtimeChannel = null;
  let realtimeUserId = null;

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
  }

  function insertInterface() {
    const nav = document.querySelector(".topnav");
    const tvTab = $("tv-tab");
    const notesPanel = $("notes-panel");
    if (!nav || !tvTab || !notesPanel || $("kantflix-tab")) return;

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
    panel.innerHTML = [
      '<div class="kantflix-shell">',
      '  <header class="kantflix-header">',
      '    <div><span class="kantflix-kicker">HERRAMIENTAS Y SEGUIMIENTO</span><h2 id="kantflix-title">Kantflix</h2><p>Acceso al panel oficial y control personal de tus suscripciones.</p></div>',
      '    <div class="kantflix-official-actions"><a class="kantflix-official-link" href="' + DASHBOARD_URL + '" target="_blank" rel="noopener noreferrer">Abrir panel oficial ↗</a><a class="kantflix-official-link secondary" href="' + PLAY_STORE_URL + '" target="_blank" rel="noopener noreferrer">Ver app en Play Store ↗</a></div>',
      '  </header>',
      '  <div class="kantflix-safety"><strong>Privacidad:</strong> MediaChafa no pide, guarda ni procesa contraseñas, cookies o tokens de sesión. El estado de cada registro es manual; la verificación real de sesiones y los enlaces de acceso pertenecen al servicio oficial.</div>',
      '  <div class="kantflix-feature-grid">',
      '    <article class="kantflix-feature"><strong>Verificación de sesiones</strong><p>La consulta real de estado, plan y región se realiza desde Kantflix oficial.</p></article>',
      '    <article class="kantflix-feature"><strong>Enlaces de acceso</strong><p>Los enlaces temporales o de acceso rápido se administran en el panel oficial.</p></article>',
      '    <article class="kantflix-feature"><strong>Pool e historial</strong><p>La gestión de sesiones compartidas y el historial no se duplican en MediaChafa.</p></article>',
      '    <article class="kantflix-feature"><strong>Control personal</strong><p>Guardá tus servicios, planes y vencimientos para consultarlos desde tus dispositivos.</p></article>',
      '  </div>',
      '  <div class="kantflix-tracker-head"><div><h3>Mis suscripciones</h3><p>Información descriptiva, sin datos de acceso.</p></div><button class="add-btn" id="kantflix-new" type="button">＋ Nuevo registro</button></div>',
      '  <div class="kantflix-stats"><div class="kantflix-stat"><strong id="kantflix-active-count">0</strong><span>Activas</span></div><div class="kantflix-stat"><strong id="kantflix-paused-count">0</strong><span>Pausadas</span></div><div class="kantflix-stat"><strong id="kantflix-expired-count">0</strong><span>Vencidas</span></div></div>',
      '  <div class="kantflix-toolbar"><input id="kantflix-search" type="search" placeholder="Buscar servicio, plan o etiqueta…" aria-label="Buscar registros"><select id="kantflix-filter" aria-label="Filtrar estado"><option value="all">Todos los estados</option><option value="active">Activas</option><option value="paused">Pausadas</option><option value="expired">Vencidas</option></select><button class="secondary" id="kantflix-refresh" type="button">↻ Actualizar</button></div>',
      '  <p class="kantflix-status" id="kantflix-status" role="status" aria-live="polite">Preparando el panel…</p>',
      '  <div class="kantflix-list" id="kantflix-list"><div class="kantflix-empty">Todavía no hay registros.</div></div>',
      '  <section class="kantflix-form hidden" id="kantflix-form-wrap">',
      '    <h4 id="kantflix-form-title">Nuevo registro</h4>',
      '    <form id="kantflix-form">',
      '      <div class="kantflix-form-grid">',
      '        <label>Servicio<select id="kantflix-service" required><option value="">Elegí un servicio</option><option>Netflix</option><option>Disney+</option><option>Max</option><option>Prime Video</option><option>Crunchyroll</option><option>Paramount+</option><option>Otro</option></select></label>',
      '        <label>Etiqueta personal<input id="kantflix-label" maxlength="80" placeholder="Ej. Mi cuenta principal"></label>',
      '        <label>Plan<input id="kantflix-plan" maxlength="80" placeholder="Ej. Estándar"></label>',
      '        <label>País o región<input id="kantflix-region" maxlength="80" placeholder="Ej. Argentina"></label>',
      '        <label>Estado manual<select id="kantflix-state"><option value="active">Activa</option><option value="paused">Pausada</option><option value="expired">Vencida</option></select></label>',
      '        <label>Vencimiento<input id="kantflix-renewal" type="date"></label>',
      '      </div>',
      '      <div class="kantflix-form-actions"><button class="secondary" id="kantflix-cancel" type="button">Cancelar</button><button class="add-btn" id="kantflix-save" type="submit">Guardar registro</button></div>',
      '    </form>',
      '  </section>',
      '  <p class="kantflix-footnote">No escribas contraseñas, códigos de un solo uso, cookies ni tokens en la etiqueta, el plan o la región. Este registro no comprueba si una suscripción está realmente activa.</p>',
      '</div>'
    ].join("");
    notesPanel.insertAdjacentElement("afterend", panel);

    tab.addEventListener("click", function () {
      if (typeof window.switchView === "function") window.switchView("kantflix");
      void loadRecords();
    });
    $("kantflix-new").addEventListener("click", function () { openForm(null); });
    $("kantflix-cancel").addEventListener("click", closeForm);
    $("kantflix-refresh").addEventListener("click", function () { void loadRecords(); });
    $("kantflix-search").addEventListener("input", renderRecords);
    $("kantflix-filter").addEventListener("change", renderRecords);
    $("kantflix-form").addEventListener("submit", saveRecord);
    $("kantflix-list").addEventListener("click", handleRecordAction);
  }

  function setStatus(message, tone) {
    const node = $("kantflix-status");
    if (!node) return;
    node.textContent = message;
    node.dataset.tone = tone || "info";
  }

  function statusLabel(status) {
    if (status === "paused") return "Pausada";
    if (status === "expired") return "Vencida";
    return "Activa";
  }

  function formatDate(value) {
    if (!value) return "Sin fecha";
    const date = new Date(value + "T00:00:00");
    if (Number.isNaN(date.getTime())) return "Sin fecha";
    return date.toLocaleDateString("es-AR");
  }

  function renderRecords() {
    const list = $("kantflix-list");
    if (!list) return;
    const query = ($("kantflix-search").value || "").trim().toLocaleLowerCase("es");
    const filter = $("kantflix-filter").value;
    const visible = records.filter(function (record) {
      const text = [record.service_name, record.display_name, record.plan, record.region].join(" ").toLocaleLowerCase("es");
      return (!query || text.includes(query)) && (filter === "all" || record.status === filter);
    });

    $("kantflix-active-count").textContent = records.filter((r) => r.status === "active").length;
    $("kantflix-paused-count").textContent = records.filter((r) => r.status === "paused").length;
    $("kantflix-expired-count").textContent = records.filter((r) => r.status === "expired").length;
    list.replaceChildren();

    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "kantflix-empty";
      empty.textContent = records.length
        ? "No hay registros que coincidan con la búsqueda o el filtro."
        : "Todavía no agregaste registros. Tocá “Nuevo registro” para empezar.";
      list.appendChild(empty);
      return;
    }

    visible.forEach(function (record) {
      const article = document.createElement("article");
      article.className = "kantflix-record";
      const state = record.status || "active";
      article.innerHTML =
        '<div class="kantflix-record-top"><div><h4>' + escapeHtml(record.service_name) + '</h4><small>' + escapeHtml(record.display_name || "Sin etiqueta") + '</small></div>' +
        '<span class="kantflix-state ' + escapeHtml(state) + '">' + statusLabel(state) + '</span></div>' +
        '<div class="kantflix-record-meta">' +
        '<span>Plan: ' + escapeHtml(record.plan || "No indicado") + '</span>' +
        '<span>Región: ' + escapeHtml(record.region || "No indicada") + '</span>' +
        '<span>Vencimiento: ' + escapeHtml(formatDate(record.renewal_date)) + '</span>' +
        '</div><div class="kantflix-record-actions">' +
        '<button type="button" data-action="edit" data-id="' + escapeHtml(record.id) + '">Editar</button>' +
        '<button type="button" data-action="delete" data-id="' + escapeHtml(record.id) + '">Eliminar</button></div>';
      list.appendChild(article);
    });
  }

  async function currentSession() {
    if (!supabaseClient) throw new Error("No se pudo conectar con la sesión de MediaChafa.");
    const result = await supabaseClient.auth.getSession();
    if (result.error) throw result.error;
    const session = result.data && result.data.session;
    if (!session || !session.user || session.user.is_anonymous) {
      throw new Error("Iniciá sesión con una cuenta registrada de MediaChafa.");
    }
    return session;
  }

  function ensureRealtime(session) {
    const userId = session && session.user && session.user.id;
    if (!userId || !supabaseClient || typeof supabaseClient.channel !== "function" || realtimeUserId === userId) return;
    if (realtimeChannel) void supabaseClient.removeChannel(realtimeChannel);
    realtimeUserId = userId;
    realtimeChannel = supabaseClient.channel("kantflix-subscriptions-" + userId)
      .on("postgres_changes", { event: "*", schema: "public", table: TABLE, filter: "user_id=eq." + userId }, function () {
        const panel = $("kantflix-panel");
        if (panel && !panel.classList.contains("hidden") && !loading) void loadRecords();
      })
      .subscribe();
  }

  async function loadRecords() {
    if (loading) return;
    loading = true;
    setStatus("Cargando tus registros…");
    try {
      const session = await currentSession();
      ensureRealtime(session);
      const result = await supabaseClient.from(TABLE)
        .select("id,service_name,display_name,plan,region,status,renewal_date,updated_at")
        .order("updated_at", { ascending: false });
      if (result.error) throw result.error;
      records = Array.isArray(result.data) ? result.data : [];
      renderRecords();
      setStatus(records.length + (records.length === 1 ? " registro cargado." : " registros cargados."), "success");
    } catch (error) {
      records = [];
      renderRecords();
      setStatus(error && error.message ? error.message : "No se pudieron cargar los registros.", "error");
    } finally {
      loading = false;
    }
  }

  function openForm(record) {
    editingId = record ? record.id : null;
    $("kantflix-form-title").textContent = record ? "Editar registro" : "Nuevo registro";
    $("kantflix-save").textContent = record ? "Guardar cambios" : "Guardar registro";
    $("kantflix-service").value = record ? record.service_name : "";
    $("kantflix-label").value = record ? record.display_name : "";
    $("kantflix-plan").value = record ? record.plan : "";
    $("kantflix-region").value = record ? record.region : "";
    $("kantflix-state").value = record ? record.status : "active";
    $("kantflix-renewal").value = record && record.renewal_date ? record.renewal_date : "";
    $("kantflix-form-wrap").classList.remove("hidden");
    $("kantflix-form-wrap").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function closeForm() {
    editingId = null;
    $("kantflix-form").reset();
    $("kantflix-form-wrap").classList.add("hidden");
  }

  async function saveRecord(event) {
    event.preventDefault();
    const button = $("kantflix-save");
    button.disabled = true;
    setStatus("Guardando…");
    try {
      const session = await currentSession();
      const payload = {
        service_name: $("kantflix-service").value,
        display_name: $("kantflix-label").value.trim(),
        plan: $("kantflix-plan").value.trim(),
        region: $("kantflix-region").value.trim(),
        status: $("kantflix-state").value,
        renewal_date: $("kantflix-renewal").value || null,
        updated_at: new Date().toISOString()
      };
      if (!payload.service_name) throw new Error("Elegí el servicio que querés registrar.");
      let result;
      if (editingId) {
        result = await supabaseClient.from(TABLE).update(payload).eq("id", editingId).select("id").single();
      } else {
        payload.user_id = session.user.id;
        result = await supabaseClient.from(TABLE).insert(payload).select("id").single();
      }
      if (result.error) throw result.error;
      const wasEditing = Boolean(editingId);
      closeForm();
      await loadRecords();
      setStatus(wasEditing ? "Registro actualizado." : "Registro guardado.", "success");
    } catch (error) {
      setStatus(error && error.message ? error.message : "No se pudo guardar el registro.", "error");
    } finally {
      button.disabled = false;
    }
  }

  async function handleRecordAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const record = records.find((item) => item.id === button.dataset.id);
    if (!record) return;
    if (button.dataset.action === "edit") {
      openForm(record);
      return;
    }
    if (button.dataset.action === "delete") {
      if (!window.confirm("¿Eliminar este registro de tu lista personal?")) return;
      button.disabled = true;
      setStatus("Eliminando registro…");
      try {
        const result = await supabaseClient.from(TABLE).delete().eq("id", record.id);
        if (result.error) throw result.error;
        records = records.filter((item) => item.id !== record.id);
        renderRecords();
        setStatus("Registro eliminado.", "success");
      } catch (error) {
        setStatus(error && error.message ? error.message : "No se pudo eliminar el registro.", "error");
        button.disabled = false;
      }
    }
  }

  function init() {
    insertInterface();
    if (!$("kantflix-panel")) return;
    renderRecords();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
