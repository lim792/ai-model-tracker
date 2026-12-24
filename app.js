const state = {
  models: [],
  usingDemo: false,
  type: "",
  maker: "",
  openness: "",
  query: "",
  sort: "date-desc",
  thisWeek: false,
  view: "cards",
  firstRender: true,
};

const els = {
  topbar: document.getElementById("topbar"),
  lastChecked: document.getElementById("last-checked"),
  footerChecked: document.getElementById("footer-checked"),
  itemCount: document.getElementById("item-count"),
  demoBanner: document.getElementById("demo-banner"),
  search: document.getElementById("search"),
  searchClear: document.getElementById("search-clear"),
  typeFilters: document.getElementById("type-filters"),
  makerFilter: document.getElementById("maker-filter"),
  opennessFilter: document.getElementById("openness-filter"),
  sort: document.getElementById("sort"),
  thisWeek: document.getElementById("this-week"),
  viewCards: document.getElementById("view-cards"),
  viewTable: document.getElementById("view-table"),
  resultCount: document.getElementById("result-count"),
  resetFilters: document.getElementById("reset-filters"),
  emptyReset: document.getElementById("empty-reset"),
  loadingState: document.getElementById("loading-state"),
  errorState: document.getElementById("error-state"),
  errorMessage: document.getElementById("error-message"),
  retryLoad: document.getElementById("retry-load"),
  emptyState: document.getElementById("empty-state"),
  cardView: document.getElementById("card-view"),
  tableView: document.getElementById("table-view"),
  tableBody: document.getElementById("table-body"),
  statModels: document.getElementById("stat-models"),
  statMakers: document.getElementById("stat-makers"),
  statWeek: document.getElementById("stat-week"),
  statOpen: document.getElementById("stat-open"),
  projectsBtn: document.getElementById("projects-btn"),
  projectsMenu: document.getElementById("projects-menu"),
  filtersBtn: document.getElementById("filters-btn"),
  filtersClose: document.getElementById("filters-close"),
  filterSheet: document.getElementById("filter-sheet"),
  sheetBackdrop: document.getElementById("sheet-backdrop"),
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatTokens(value) {
  if (value == null || Number.isNaN(Number(value))) return "Not published";
  const n = Number(value);
  if (n >= 1_000_000 && n % 1_000_000 === 0) return `${n / 1_000_000}M`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000 && n % 1_000 === 0) return `${n / 1_000}K`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

function formatUsd(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  const n = Number(value);
  if (n === 0) return "$0";
  const rounded = Math.round(n * 10000) / 10000;
  if (Math.round(rounded * 100) / 100 === rounded) return `$${rounded.toFixed(2)}`;
  if (Math.round(rounded * 1000) / 1000 === rounded) return `$${rounded.toFixed(3)}`;
  return `$${rounded.toFixed(4)}`;
}

function formatPrice(pricing) {
  if (!pricing || typeof pricing !== "object") return "Not published";
  const unit = pricing.unit ? ` ${pricing.unit}` : "";
  const input = formatUsd(pricing.input_usd);
  const output = formatUsd(pricing.output_usd);
  if (input && output) return `${input} in / ${output} out${unit}`;
  if (output) return `${output}${unit}`;
  if (input) return `${input}${unit}`;
  if (pricing.unit) return `Listed ${pricing.unit}; figures not published`;
  return "Not published";
}

function formatPriceHtml(pricing) {
  const text = formatPrice(pricing);
  if (isUnknown(text) || !pricing || typeof pricing !== "object" || !pricing.unit) {
    return escapeHtml(text);
  }
  const suffix = ` ${pricing.unit}`;
  if (!text.endsWith(suffix)) return escapeHtml(text);
  const main = text.slice(0, -suffix.length);
  return `${escapeHtml(main)}<span class="price-unit">${escapeHtml(pricing.unit)}</span>`;
}

function priceSortValue(model) {
  const pricing = model.pricing;
  if (!pricing || typeof pricing !== "object") return null;
  if (pricing.output_usd != null) return Number(pricing.output_usd);
  if (pricing.input_usd != null) return Number(pricing.input_usd);
  return null;
}

function formatDate(iso) {
  if (!iso) return "Not published";
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatChecked(iso) {
  if (!iso) return "Last checked: not yet";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return `Last checked: ${iso}`;
  const formatted = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date);
  return `Last checked ${formatted} UTC`;
}

function isThisWeek(iso) {
  if (!iso) return false;
  const released = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(released.getTime())) return false;
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - 6);
  return released >= start;
}

function listOrNone(values) {
  if (!Array.isArray(values) || values.length === 0) return "Not published";
  return values.join(", ");
}

function isUnknown(value) {
  return !value || value === "Not published";
}

function valueHtml(value, extraClass) {
  const unknown = isUnknown(value);
  const classes = [extraClass, unknown ? "is-unknown" : ""].filter(Boolean).join(" ");
  return `<span class="${classes}">${escapeHtml(value)}</span>`;
}

function matchesQuery(model, query) {
  if (!query) return true;
  const haystack = [
    model.name,
    model.maker,
    model.type,
    model.summary,
    model.licence,
    model.parameters,
    model.openness,
    ...(model.availability || []),
    ...(model.inputs || []),
    ...(model.outputs || []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

function visibleModels() {
  const query = state.query.trim().toLowerCase();
  const filtered = state.models.filter((model) => {
    if (state.type && model.type !== state.type) return false;
    if (state.maker && model.maker !== state.maker) return false;
    if (state.openness && model.openness !== state.openness) return false;
    if (state.thisWeek && !isThisWeek(model.release_date)) return false;
    return matchesQuery(model, query);
  });

  return filtered.sort((a, b) => {
    if (state.sort === "date-asc") {
      return String(a.release_date || "").localeCompare(String(b.release_date || ""));
    }
    if (state.sort === "price-asc" || state.sort === "price-desc") {
      const av = priceSortValue(a);
      const bv = priceSortValue(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return state.sort === "price-asc" ? av - bv : bv - av;
    }
    return String(b.release_date || "").localeCompare(String(a.release_date || ""));
  });
}

function filtersActive() {
  return Boolean(
    state.type || state.maker || state.openness || state.query.trim() || state.thisWeek || state.sort !== "date-desc"
  );
}

function sourceLinks(model) {
  const links = [];
  if (model.source_url) {
    links.push(
      `<a href="${escapeHtml(model.source_url)}" rel="noopener noreferrer">Announcement ↗</a>`
    );
  }
  if (model.pricing_source_url) {
    links.push(
      `<a href="${escapeHtml(model.pricing_source_url)}" rel="noopener noreferrer">Pricing ↗</a>`
    );
  }
  return links.length ? `<span class="source-links">${links.join("")}</span>` : `<span class="muted">No source link</span>`;
}

function specCell(label, value, extraClass) {
  return `
    <div>
      <span class="spec-label">${escapeHtml(label)}</span>
      ${valueHtml(value, `spec-value${extraClass ? ` ${extraClass}` : ""}`)}
    </div>
  `;
}

function renderCards(models) {
  els.cardView.innerHTML = models
    .map((model) => {
      const type = escapeHtml(model.type || "Unknown");
      const price = formatPrice(model.pricing);
      return `
        <article class="model-card" data-type="${type}">
          <div class="card-top">
            <span class="badge" data-type="${type}">${type}</span>
            <time class="card-date" datetime="${escapeHtml(model.release_date || "")}">${escapeHtml(
              formatDate(model.release_date)
            )}</time>
          </div>
          <div>
            <h2>${escapeHtml(model.name || "Untitled model")}</h2>
            <p class="maker">${escapeHtml(model.maker || "Unknown maker")}</p>
          </div>
          <p class="summary">${escapeHtml(model.summary || "No summary published.")}</p>
          <div class="spec-grid">
            ${specCell("Inputs", listOrNone(model.inputs))}
            ${specCell("Outputs", listOrNone(model.outputs))}
            ${specCell("Context", formatTokens(model.context_window_tokens))}
            ${specCell("Max output", formatTokens(model.max_output_tokens))}
            ${specCell("Price", price, isUnknown(price) ? "" : "price")}
            ${specCell("Licence", model.licence || "Not published")}
          </div>
          <p class="meta-line">${escapeHtml(model.openness || "Openness not published")}${
            model.parameters ? ` · ${escapeHtml(model.parameters)} parameters` : ""
          }</p>
          <div class="pill-row">${(model.availability || [])
            .map((item) => `<span class="pill">${escapeHtml(item)}</span>`)
            .join("")}</div>
          <div class="card-links">${sourceLinks(model)}</div>
        </article>
      `;
    })
    .join("");
}

function numericCell(value, label) {
  const unknown = isUnknown(value);
  return `<td class="num${unknown ? " muted" : ""}" data-label="${escapeHtml(label)}">${escapeHtml(value)}</td>`;
}

function renderTable(models) {
  els.tableBody.innerHTML = models
    .map((model) => {
      const type = escapeHtml(model.type || "Unknown");
      const price = formatPrice(model.pricing);
      const priceUnknown = isUnknown(price);
      return `
        <tr>
          <th scope="row" data-label="Model">${escapeHtml(model.name || "Untitled model")}</th>
          <td data-label="Type"><span class="badge" data-type="${type}">${type}</span></td>
          <td data-label="Maker">${escapeHtml(model.maker || "Unknown")}</td>
          <td data-label="Released">${escapeHtml(formatDate(model.release_date))}</td>
          ${numericCell(formatTokens(model.context_window_tokens), "Context")}
          ${numericCell(formatTokens(model.max_output_tokens), "Max output")}
          <td class="num${priceUnknown ? " muted" : ""}" data-label="Price">${
            priceUnknown ? escapeHtml(price) : `<span class="price">${formatPriceHtml(model.pricing)}</span>`
          }</td>
          <td data-label="Openness">${escapeHtml(model.openness || "Not published")}</td>
          <td data-label="Source">${sourceLinks(model)}</td>
        </tr>
      `;
    })
    .join("");
}

function renderStats() {
  const makers = new Set(state.models.map((model) => model.maker).filter(Boolean));
  els.statModels.textContent = String(state.models.length);
  els.statMakers.textContent = String(makers.size);
  els.statWeek.textContent = String(state.models.filter((model) => isThisWeek(model.release_date)).length);
  els.statOpen.textContent = String(state.models.filter((model) => model.openness === "Open weights").length);
  els.itemCount.textContent = `${state.models.length} model${state.models.length === 1 ? "" : "s"}`;
}

function setRadioGroup(container, attr, value) {
  container.querySelectorAll(`[${attr}]`).forEach((button) => {
    const buttonValue = button.getAttribute(attr) || "";
    button.setAttribute("aria-checked", String(buttonValue === value));
  });
}

function render() {
  const models = visibleModels();
  const total = state.models.length;
  els.resultCount.textContent = `${models.length} of ${total} model${total === 1 ? "" : "s"} shown`;
  els.emptyState.hidden = models.length !== 0;
  els.cardView.hidden = state.view !== "cards" || models.length === 0;
  els.tableView.hidden = state.view !== "table" || models.length === 0;
  els.viewCards.setAttribute("aria-checked", String(state.view === "cards"));
  els.viewTable.setAttribute("aria-checked", String(state.view === "table"));
  els.thisWeek.setAttribute("aria-pressed", String(state.thisWeek));
  els.resetFilters.hidden = !filtersActive();
  els.searchClear.hidden = !els.search.value;
  els.cardView.classList.toggle("is-entering", state.firstRender && state.view === "cards");
  renderCards(models);
  renderTable(models);
  if (state.firstRender) state.firstRender = false;
}

function populateMakers() {
  const makers = [...new Set(state.models.map((model) => model.maker).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
  els.makerFilter.innerHTML = [
    `<option value="">All makers</option>`,
    ...makers.map((maker) => `<option value="${escapeHtml(maker)}">${escapeHtml(maker)}</option>`),
  ].join("");
}

function resetFilters() {
  state.type = "";
  state.maker = "";
  state.openness = "";
  state.query = "";
  state.sort = "date-desc";
  state.thisWeek = false;
  els.search.value = "";
  els.makerFilter.value = "";
  els.opennessFilter.value = "";
  els.sort.value = "date-desc";
  setRadioGroup(els.typeFilters, "data-type", "");
  render();
}

async function fetchJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Could not load ${path}`);
  }
  return response.json();
}

function closeProjectsMenu() {
  els.projectsMenu.hidden = true;
  els.projectsBtn.setAttribute("aria-expanded", "false");
}

function closeFilterSheet() {
  els.filterSheet.classList.remove("is-open");
  els.filtersBtn.setAttribute("aria-expanded", "false");
  els.sheetBackdrop.hidden = true;
  document.body.style.overflow = "";
}

function openFilterSheet() {
  els.filterSheet.classList.add("is-open");
  els.filtersBtn.setAttribute("aria-expanded", "true");
  els.sheetBackdrop.hidden = false;
  document.body.style.overflow = "hidden";
}

function bindSegmentedKeyboard(container, onSelect) {
  container.addEventListener("keydown", (event) => {
    const buttons = [...container.querySelectorAll('[role="radio"]')];
    const index = buttons.indexOf(document.activeElement);
    if (index < 0) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "Home" && event.key !== "End") {
      return;
    }
    event.preventDefault();
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % buttons.length;
    if (event.key === "ArrowLeft") next = (index - 1 + buttons.length) % buttons.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = buttons.length - 1;
    buttons[next].focus();
    onSelect(buttons[next]);
  });
}

function bindEvents() {
  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    render();
  });

  els.searchClear.addEventListener("click", () => {
    els.search.value = "";
    state.query = "";
    els.search.focus();
    render();
  });

  els.typeFilters.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-type]");
    if (!button) return;
    state.type = button.getAttribute("data-type") || "";
    setRadioGroup(els.typeFilters, "data-type", state.type);
    render();
  });

  bindSegmentedKeyboard(els.typeFilters, (button) => {
    state.type = button.getAttribute("data-type") || "";
    setRadioGroup(els.typeFilters, "data-type", state.type);
    render();
  });

  els.makerFilter.addEventListener("change", () => {
    state.maker = els.makerFilter.value;
    render();
  });

  els.opennessFilter.addEventListener("change", () => {
    state.openness = els.opennessFilter.value;
    render();
  });

  els.sort.addEventListener("change", () => {
    state.sort = els.sort.value;
    render();
  });

  els.thisWeek.addEventListener("click", () => {
    state.thisWeek = !state.thisWeek;
    render();
  });

  els.viewCards.addEventListener("click", () => {
    state.view = "cards";
    render();
  });

  els.viewTable.addEventListener("click", () => {
    state.view = "table";
    render();
  });

  bindSegmentedKeyboard(els.viewCards.parentElement, (button) => {
    state.view = button.id === "view-table" ? "table" : "cards";
    render();
  });

  els.resetFilters.addEventListener("click", resetFilters);
  els.emptyReset.addEventListener("click", resetFilters);
  els.retryLoad.addEventListener("click", () => {
    window.location.reload();
  });

  els.projectsBtn.addEventListener("click", () => {
    const open = els.projectsMenu.hidden;
    els.projectsMenu.hidden = !open;
    els.projectsBtn.setAttribute("aria-expanded", String(open));
  });

  els.filtersBtn.addEventListener("click", openFilterSheet);
  els.filtersClose.addEventListener("click", closeFilterSheet);
  els.sheetBackdrop.addEventListener("click", closeFilterSheet);

  document.addEventListener("click", (event) => {
    if (!els.projectsMenu.hidden && !event.target.closest(".topbar-actions") && !event.target.closest("#projects-menu")) {
      closeProjectsMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeProjectsMenu();
      closeFilterSheet();
    }
  });

  window.addEventListener("scroll", () => {
    els.topbar.classList.toggle("is-scrolled", window.scrollY > 4);
  }, { passive: true });
}

async function loadCatalogue() {
  els.loadingState.hidden = false;
  els.errorState.hidden = true;
  els.emptyState.hidden = true;
  els.cardView.hidden = true;
  els.tableView.hidden = true;
  try {
    const [models, status] = await Promise.all([
      fetchJson("data/models.json"),
      fetchJson("data/status.json"),
    ]);
    if (!Array.isArray(models)) {
      throw new Error("data/models.json must be an array");
    }
    if (models.length === 0) {
      state.models = await fetchJson("data/demo-models.json");
      state.usingDemo = true;
      els.demoBanner.hidden = false;
    } else {
      state.models = models;
      state.usingDemo = false;
      els.demoBanner.hidden = true;
    }
    const checked = formatChecked(status.last_checked);
    els.lastChecked.textContent = checked;
    els.footerChecked.textContent = checked;
    populateMakers();
    renderStats();
    els.loadingState.hidden = true;
    render();
  } catch (error) {
    els.loadingState.hidden = true;
    els.resultCount.textContent = "Catalogue unavailable";
    els.itemCount.textContent = "Catalogue unavailable";
    els.errorState.hidden = false;
    els.errorMessage.textContent = error.message || "The catalogue could not be loaded.";
    els.lastChecked.textContent = "Last checked: unavailable";
    els.footerChecked.textContent = "Last checked: unavailable";
  }
}

function init() {
  bindEvents();
  loadCatalogue();
}

init();
