const TYPES = ["Text", "Voice", "Image", "Video", "Multimodal"];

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
};

const els = {
  lastChecked: document.getElementById("last-checked"),
  demoBanner: document.getElementById("demo-banner"),
  search: document.getElementById("search"),
  typeFilters: document.getElementById("type-filters"),
  makerFilter: document.getElementById("maker-filter"),
  sort: document.getElementById("sort"),
  thisWeek: document.getElementById("this-week"),
  viewCards: document.getElementById("view-cards"),
  viewTable: document.getElementById("view-table"),
  resultCount: document.getElementById("result-count"),
  errorState: document.getElementById("error-state"),
  emptyState: document.getElementById("empty-state"),
  cardView: document.getElementById("card-view"),
  tableView: document.getElementById("table-view"),
  tableBody: document.getElementById("table-body"),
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
  return `Last checked: ${new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date)} UTC`;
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

function sourceLinks(model) {
  const links = [];
  if (model.source_url) {
    links.push(
      `<a href="${escapeHtml(model.source_url)}" rel="noopener noreferrer">Announcement</a>`
    );
  }
  if (model.pricing_source_url) {
    links.push(
      `<a href="${escapeHtml(model.pricing_source_url)}" rel="noopener noreferrer">Pricing</a>`
    );
  }
  return links.length ? `<span class="source-links">${links.join("")}</span>` : "No source link";
}

function renderCards(models) {
  els.cardView.innerHTML = models
    .map((model) => {
      const type = escapeHtml(model.type || "Unknown");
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
            <div>
              <span class="spec-label">Inputs</span>
              <span class="spec-value">${escapeHtml(listOrNone(model.inputs))}</span>
            </div>
            <div>
              <span class="spec-label">Outputs</span>
              <span class="spec-value">${escapeHtml(listOrNone(model.outputs))}</span>
            </div>
            <div>
              <span class="spec-label">Context window</span>
              <span class="spec-value">${escapeHtml(formatTokens(model.context_window_tokens))}</span>
            </div>
            <div>
              <span class="spec-label">Max output</span>
              <span class="spec-value">${escapeHtml(formatTokens(model.max_output_tokens))}</span>
            </div>
            <div>
              <span class="spec-label">Price</span>
              <span class="spec-value">${escapeHtml(formatPrice(model.pricing))}</span>
            </div>
            <div>
              <span class="spec-label">Licence</span>
              <span class="spec-value">${escapeHtml(model.licence || "Not published")}</span>
            </div>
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

function renderTable(models) {
  els.tableBody.innerHTML = models
    .map((model) => {
      const type = escapeHtml(model.type || "Unknown");
      return `
        <tr>
          <th scope="row">${escapeHtml(model.name || "Untitled model")}</th>
          <td><span class="badge" data-type="${type}">${type}</span></td>
          <td>${escapeHtml(model.maker || "Unknown")}</td>
          <td>${escapeHtml(formatDate(model.release_date))}</td>
          <td>${escapeHtml(formatTokens(model.context_window_tokens))}</td>
          <td>${escapeHtml(formatTokens(model.max_output_tokens))}</td>
          <td>${escapeHtml(formatPrice(model.pricing))}</td>
          <td>${escapeHtml(model.openness || "Not published")}</td>
          <td>${sourceLinks(model)}</td>
        </tr>
      `;
    })
    .join("");
}

function render() {
  const models = visibleModels();
  const total = state.models.length;
  els.resultCount.textContent = `${models.length} of ${total} model${total === 1 ? "" : "s"} shown`;
  els.emptyState.hidden = models.length !== 0;
  els.cardView.hidden = state.view !== "cards" || models.length === 0;
  els.tableView.hidden = state.view !== "table" || models.length === 0;
  els.viewCards.setAttribute("aria-pressed", String(state.view === "cards"));
  els.viewTable.setAttribute("aria-pressed", String(state.view === "table"));
  els.thisWeek.setAttribute("aria-pressed", String(state.thisWeek));
  renderCards(models);
  renderTable(models);
}

function setPressedGroup(buttons, attr, value) {
  buttons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.getAttribute(attr) === value));
  });
}

function populateTypeFilters() {
  const buttons = [
    `<button type="button" class="chip" data-type="" aria-pressed="true">All</button>`,
    ...TYPES.map(
      (type) =>
        `<button type="button" class="chip" data-type="${type}" aria-pressed="false">${type}</button>`
    ),
  ];
  els.typeFilters.innerHTML = buttons.join("");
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

async function fetchJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Could not load ${path}`);
  }
  return response.json();
}

function bindEvents() {
  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    render();
  });

  els.typeFilters.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-type]");
    if (!button) return;
    state.type = button.getAttribute("data-type") || "";
    setPressedGroup([...els.typeFilters.querySelectorAll("button")], "data-type", state.type);
    render();
  });

  document.querySelectorAll("[data-openness]").forEach((button) => {
    button.addEventListener("click", () => {
      state.openness = button.getAttribute("data-openness") || "";
      setPressedGroup([...document.querySelectorAll("[data-openness]")], "data-openness", state.openness);
      render();
    });
  });

  els.makerFilter.addEventListener("change", () => {
    state.maker = els.makerFilter.value;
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
}

async function init() {
  populateTypeFilters();
  bindEvents();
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
    }
    els.lastChecked.textContent = formatChecked(status.last_checked);
    populateMakers();
    render();
  } catch (error) {
    els.resultCount.textContent = "Catalogue unavailable";
    els.errorState.hidden = false;
    els.errorState.textContent = error.message || "The catalogue could not be loaded.";
    els.lastChecked.textContent = "Last checked: unavailable";
  }
}

init();
