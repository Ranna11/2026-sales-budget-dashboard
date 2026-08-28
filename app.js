const DATA = window.SALES_DATA;

const state = {
  scenario: 0,
  metric: "amount",
  view: "region",
  region: [],
  subregion: [],
  store: [],
  major: [],
  category: [],
  brand: [],
};

const rowIndex = {
  scenario: 0,
  period: 1,
  month: 2,
  region: 3,
  subregion: 4,
  store: 5,
  major: 6,
  category: 7,
  brand: 8,
  qty: 9,
  amount: 10,
};

const targetIndex = {
  month: 0,
  region: 1,
  subregion: 2,
  store: 3,
  major: 4,
  amount: 5,
};

const views = {
  region: { title: "大区到月", dims: ["region"], labels: ["大区"] },
  subregion: { title: "小区到月", dims: ["region", "subregion"], labels: ["大区", "小区"] },
  store: { title: "门店到月", dims: ["region", "subregion", "store"], labels: ["大区", "小区", "门店"] },
  major: { title: "大类到月", dims: ["major"], labels: ["大类"] },
  category: { title: "品类到月", dims: ["category"], labels: ["预算品类"] },
  categoryBrand: { title: "品类品牌到月", dims: ["major", "category", "brand"], labels: ["大类", "预算品类", "预算品牌"] },
};

const dictNames = {
  region: "regions",
  subregion: "subregions",
  store: "stores",
  major: "majors",
  category: "categories",
  brand: "brands",
};

const filters = {
  scenario: document.getElementById("scenarioFilter"),
  region: document.getElementById("regionFilter"),
  subregion: document.getElementById("subregionFilter"),
  store: document.getElementById("storeFilter"),
  major: document.getElementById("majorFilter"),
  category: document.getElementById("categoryFilter"),
  brand: document.getElementById("brandFilter"),
};

const filterMeta = {
  region: { allLabel: "全部大区", reset: ["subregion", "store"] },
  subregion: { allLabel: "全部小区", reset: ["store"] },
  store: { allLabel: "全部门店", reset: [] },
  major: { allLabel: "全部大类", reset: ["category", "brand"] },
  category: { allLabel: "全部品类", reset: ["brand"] },
  brand: { allLabel: "全部品牌", reset: [] },
};

const metricButtons = document.querySelectorAll(".metric-button");
const tabs = document.querySelectorAll(".tab");
const table = document.getElementById("analysisTable");
const chart = document.getElementById("trendChart");
const ctx = chart.getContext("2d");

function option(value, label) {
  const node = document.createElement("option");
  node.value = value;
  node.textContent = label;
  return node;
}

function monthLabel(month) {
  const text = String(month);
  return `${text.slice(0, 4)}-${text.slice(4)}`;
}

function periodLabel(monthIndex) {
  if (monthIndex === 7) return "实际+预算";
  return monthIndex <= 7 ? "实际" : "预算";
}

function formatValue(value, metric = state.metric) {
  if (metric === "amount") {
    if (Math.abs(value) >= 100000000) return `${(value / 100000000).toFixed(2)}亿`;
    if (Math.abs(value) >= 10000) return `${(value / 10000).toFixed(1)}万`;
    return value.toLocaleString("zh-CN", { maximumFractionDigits: 0 });
  }
  return value.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
}

function formatChartValue(value) {
  if (state.metric === "amount") {
    if (Math.abs(value) >= 100000000) return `${(value / 100000000).toFixed(1)}亿`;
    if (Math.abs(value) >= 10000) return `${Math.round(value / 10000)}万`;
  }
  if (Math.abs(value) >= 10000) return `${Math.round(value / 10000)}万`;
  return value.toLocaleString("zh-CN", { maximumFractionDigits: 0 });
}

function formatTableValue(value) {
  return value.toLocaleString("zh-CN", {
    minimumFractionDigits: state.metric === "amount" ? 0 : 2,
    maximumFractionDigits: state.metric === "amount" ? 0 : 2,
  });
}

function selectedIdSet(kind) {
  const values = state[kind] || [];
  if (!values.length) return null;
  const dict = DATA.dicts[dictNames[kind]];
  const ids = new Set(values.map((value) => dict.indexOf(value)).filter((id) => id >= 0));
  return ids.size ? ids : null;
}

function rowMatches(row) {
  if (row[rowIndex.scenario] !== -1 && row[rowIndex.scenario] !== state.scenario) return false;

  for (const kind of ["region", "subregion", "store", "major", "category", "brand"]) {
    const selected = selectedIdSet(kind);
    if (selected && !selected.has(row[rowIndex[kind]])) return false;
  }
  return true;
}

function targetMatches(row) {
  for (const kind of ["region", "subregion", "store", "major"]) {
    const selected = selectedIdSet(kind);
    if (selected && !selected.has(row[targetIndex[kind]])) return false;
  }
  return true;
}

function rowMatchesForOptions(row, targetKind) {
  if (row[rowIndex.scenario] !== -1 && row[rowIndex.scenario] !== state.scenario) return false;

  for (const kind of ["region", "subregion", "store", "major", "category", "brand"]) {
    if (kind === targetKind) continue;
    const selected = selectedIdSet(kind);
    if (selected && !selected.has(row[rowIndex[kind]])) return false;
  }
  return true;
}

function closeOtherMenus(current) {
  document.querySelectorAll(".multi-select.open").forEach((node) => {
    if (node !== current) node.classList.remove("open");
  });
}

function selectedSummary(values, optionMap, allLabel) {
  if (!values.length) return allLabel;
  const labels = values.map((value) => optionMap.get(String(value))).filter(Boolean);
  if (labels.length <= 2) return labels.join("、");
  return `已选 ${labels.length} 项`;
}

function fillMultiSelect(container, values, selected, kind) {
  const valid = new Set(values.map((item) => item.value));
  const retained = selected.filter((value) => valid.has(String(value))).map(String);
  const selectedSet = new Set(retained);
  const optionMap = new Map(values.map((item) => [String(item.value), item.label]));
  const allLabel = filterMeta[kind].allLabel;
  const menuItems = values
    .map(
      (item) => `
        <label class="multi-option" title="${item.label}">
          <input type="checkbox" value="${item.value}" ${selectedSet.has(String(item.value)) ? "checked" : ""} />
          <span>${item.label}</span>
        </label>
      `,
    )
    .join("");

  container.innerHTML = `
    <button class="multi-button" type="button" aria-haspopup="listbox" aria-expanded="false">
      <span class="multi-label">${selectedSummary(retained, optionMap, allLabel)}</span>
    </button>
    <div class="multi-menu">
      <div class="multi-actions">
        <button class="mini-button" type="button" data-action="clear">清空</button>
        <button class="mini-button" type="button" data-action="all">全选</button>
      </div>
      <div class="multi-options">${menuItems}</div>
    </div>
  `;

  const button = container.querySelector(".multi-button");
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    closeOtherMenus(container);
    container.classList.toggle("open");
    button.setAttribute("aria-expanded", container.classList.contains("open") ? "true" : "false");
  });

  container.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      state[kind] = [...container.querySelectorAll('input[type="checkbox"]:checked')].map((item) => item.value);
      filterMeta[kind].reset.forEach((item) => {
        state[item] = [];
      });
      refreshAll();
    });
  });

  container.querySelector('[data-action="clear"]').addEventListener("click", (event) => {
    event.stopPropagation();
    state[kind] = [];
    filterMeta[kind].reset.forEach((item) => {
      state[item] = [];
    });
    refreshAll();
  });

  container.querySelector('[data-action="all"]').addEventListener("click", (event) => {
    event.stopPropagation();
    state[kind] = values.map((item) => String(item.value));
    filterMeta[kind].reset.forEach((item) => {
      state[item] = [];
    });
    refreshAll();
  });

  return retained;
}

function collectAvailable(kind) {
  const idx = rowIndex[kind];
  const names = DATA.dicts[dictNames[kind]];
  const seen = new Set();
  for (const row of DATA.rows) {
    if (!rowMatchesForOptions(row, kind)) continue;
    seen.add(row[idx]);
  }
  if (["region", "subregion", "store", "major"].includes(kind)) {
    for (const row of DATA.targetRows || []) {
      if (!targetMatchesForOptions(row, kind)) continue;
      seen.add(row[targetIndex[kind]]);
    }
  }
  return [...seen]
    .sort((a, b) => names[a].localeCompare(names[b], "zh-CN"))
    .map((id) => ({ value: names[id], label: names[id] }));
}

function targetMatchesForOptions(row, targetKind) {
  for (const kind of ["region", "subregion", "store", "major"]) {
    if (kind === targetKind) continue;
    const selected = selectedIdSet(kind);
    if (selected && !selected.has(row[targetIndex[kind]])) return false;
  }
  return true;
}

function populateFilters() {
  filters.scenario.textContent = "";
  DATA.scenarios.forEach((label, idx) => filters.scenario.append(option(idx, label)));
  filters.scenario.value = String(state.scenario);

  state.region = fillMultiSelect(filters.region, collectAvailable("region"), state.region, "region");
  state.subregion = fillMultiSelect(filters.subregion, collectAvailable("subregion"), state.subregion, "subregion");
  state.store = fillMultiSelect(filters.store, collectAvailable("store"), state.store, "store");
  state.major = fillMultiSelect(filters.major, collectAvailable("major"), state.major, "major");
  state.category = fillMultiSelect(filters.category, collectAvailable("category"), state.category, "category");
  state.brand = fillMultiSelect(filters.brand, collectAvailable("brand"), state.brand, "brand");
}

function getFilteredRows() {
  return DATA.rows.filter(rowMatches);
}

function getFilteredTargetRows() {
  return (DATA.targetRows || []).filter(targetMatches);
}

function emptyBucket(label, parts = [label]) {
  return {
    label,
    parts,
    months: Array(12).fill(0),
    actualMonths: Array(12).fill(0),
    budgetMonths: Array(12).fill(0),
    targetMonths: Array(12).fill(0),
    actual: 0,
    budget: 0,
    target: 0,
    total: 0,
  };
}

function addValue(bucket, monthIndex, period, value) {
  bucket.months[monthIndex] += value;
  if (period === 0) {
    bucket.actualMonths[monthIndex] += value;
    bucket.actual += value;
  } else {
    bucket.budgetMonths[monthIndex] += value;
    bucket.budget += value;
  }
  bucket.total += value;
}

function addTargetValue(bucket, monthIndex, value) {
  bucket.targetMonths[monthIndex] += value;
  bucket.target += value;
}

function aggregateRows(rows) {
  const metricIndex = state.metric === "amount" ? rowIndex.amount : rowIndex.qty;
  const result = new Map();
  const currentView = views[state.view];
  const summary = emptyBucket("汇总");

  for (const row of rows) {
    const month = row[rowIndex.month];
    const period = row[rowIndex.period];
    const value = row[metricIndex];
    const labelParts = currentView.dims.map((dim) => DATA.dicts[dictNames[dim]][row[rowIndex[dim]]]);
    const key = labelParts.join(" / ");
    if (!result.has(key)) result.set(key, emptyBucket(key, labelParts));
    addValue(result.get(key), month, period, value);
    addValue(summary, month, period, value);
  }

  const rowsOut = [...result.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, "zh-CN"));
  return [summary, ...rowsOut];
}

function aggregateTargetRows(rows) {
  const summary = emptyBucket("预算目标");
  for (const row of rows) addTargetValue(summary, row[targetIndex.month], row[targetIndex.amount]);
  return summary;
}

function renderKpis(summary, targetSummary) {
  document.getElementById("actualKpi").textContent = formatValue(summary.actual);
  document.getElementById("budgetKpi").textContent = formatValue(summary.budget);
  document.getElementById("totalKpi").textContent = formatValue(summary.total);
  document.getElementById("targetKpi").textContent = state.metric === "amount" ? formatValue(targetSummary.target, "amount") : "-";
}

function renderMonthCell(bucket, monthIdx) {
  const actual = bucket.actualMonths[monthIdx];
  const budget = bucket.budgetMonths[monthIdx];
  const total = actual + budget;
  if (actual && budget) {
    return `<td class="mixed-cell"><strong>${formatTableValue(total)}</strong><small><span>实 ${formatTableValue(actual)}</span><span>预 ${formatTableValue(
      budget,
    )}</span></small></td>`;
  }
  if (budget) return `<td class="budget-cell">${formatTableValue(budget)}</td>`;
  return `<td class="actual-cell">${formatTableValue(actual)}</td>`;
}

function renderTable(aggregated) {
  const currentView = views[state.view];
  const head = [
    `<tr>`,
    `<th>序号</th>`,
    ...currentView.labels.map((label) => `<th>${label}</th>`),
    ...DATA.months.map((month, idx) => `<th>${monthLabel(month)}<br>${periodLabel(idx)}</th>`),
    `<th class="total-head actual-total-head">实际合计</th><th class="total-head budget-total-head">预算合计</th><th class="total-head all-total-head">总计</th>`,
    `</tr>`,
  ].join("");

  const body = aggregated
    .map((bucket, idx) => {
      const dimCells =
        idx === 0
          ? `<td class="dim-cell" colspan="${currentView.labels.length}">汇总</td>`
          : currentView.labels.map((_, i) => `<td class="dim-cell">${bucket.parts[i] || ""}</td>`).join("");
      const monthCells = bucket.months.map((_, monthIdx) => renderMonthCell(bucket, monthIdx)).join("");
      return `<tr class="${idx === 0 ? "summary-row" : ""}"><td class="rank-cell">${idx === 0 ? "-" : idx}</td>${dimCells}${monthCells}<td class="total-actual">${formatTableValue(
        bucket.actual,
      )}</td><td class="total-budget">${formatTableValue(bucket.budget)}</td><td class="total-all">${formatTableValue(bucket.total)}</td></tr>`;
    })
    .join("");

  table.innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
}

function renderChart(summary, targetSummary) {
  const dpr = window.devicePixelRatio || 1;
  const rect = chart.getBoundingClientRect();
  const chartHeight = parseFloat(getComputedStyle(chart).height) || 340;
  const compact = rect.width < 640;
  chart.width = Math.floor(rect.width * dpr);
  chart.height = Math.floor(chartHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, chartHeight);

  const values = summary.months;
  const targetValues = state.metric === "amount" ? targetSummary.targetMonths : Array(12).fill(0);
  const max = Math.max(...values, ...targetValues, 1);
  const left = compact ? 48 : 70;
  const right = compact ? 8 : 18;
  const top = compact ? 54 : 44;
  const bottom = compact ? 44 : 52;
  const width = rect.width - left - right;
  const height = chartHeight - top - bottom;
  const barGap = compact ? 4 : 8;
  const slotW = width / 12;
  const barW = Math.max(compact ? 10 : 18, slotW - barGap);

  ctx.strokeStyle = "#d9e2ef";
  ctx.fillStyle = "#667085";
  ctx.font = `${compact ? 10 : 12}px Microsoft YaHei, Arial`;
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i += 1) {
    const y = top + height * (i / 4);
    const val = max * (1 - i / 4);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(rect.width - right, y);
    ctx.stroke();
    ctx.fillText(formatChartValue(val), left - 6, y + 4);
  }

  values.forEach((value, idx) => {
    const x = left + idx * slotW + barGap / 2;
    const actual = summary.actualMonths[idx];
    const budget = summary.budgetMonths[idx];
    const actualH = (actual / max) * height;
    const budgetH = (budget / max) * height;
    const actualY = top + height - actualH;
    const budgetY = actualY - budgetH;
    if (actualH > 0) {
      ctx.fillStyle = "#d97706";
      ctx.fillRect(x, actualY, barW, actualH);
    }
    if (budgetH > 0) {
      ctx.fillStyle = "#2563eb";
      ctx.fillRect(x, budgetY, barW, budgetH);
    }
    ctx.fillStyle = "#344054";
    ctx.textAlign = "center";
    ctx.font = `${compact ? 9 : 11}px Microsoft YaHei, Arial`;
    const labelY = Math.max(compact ? 30 : 32, budgetY - 7 - (compact && idx % 2 ? 10 : 0));
    ctx.fillText(formatChartValue(value), x + barW / 2, labelY);
    ctx.font = `${compact ? 10 : 12}px Microsoft YaHei, Arial`;
    ctx.fillText(monthLabel(DATA.months[idx]).slice(5), x + barW / 2, chartHeight - 18);
  });

  if (state.metric === "amount" && targetValues.some((value) => value > 0)) {
    ctx.strokeStyle = "#7c3aed";
    ctx.lineWidth = 2;
    ctx.beginPath();
    targetValues.forEach((value, idx) => {
      const x = left + idx * slotW + slotW / 2;
      const y = top + height - (value / max) * height;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    targetValues.forEach((value, idx) => {
      if (!value) return;
      const x = left + idx * slotW + slotW / 2;
      const y = top + height - (value / max) * height;
      ctx.fillStyle = "#7c3aed";
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `${compact ? 9 : 11}px Microsoft YaHei, Arial`;
      ctx.textAlign = "center";
      if (!compact || idx % 2 === 0) ctx.fillText(formatChartValue(value), x, Math.max(32, y - 10));
    });
  }

  ctx.font = `${compact ? 10 : 12}px Microsoft YaHei, Arial`;
  ctx.fillStyle = "#d97706";
  ctx.fillRect(left, 10, 12, 8);
  ctx.fillStyle = "#344054";
  ctx.textAlign = "left";
  ctx.fillText("实际", left + 18, 18);
  ctx.fillStyle = "#2563eb";
  ctx.fillRect(left + 62, 10, 12, 8);
  ctx.fillStyle = "#344054";
  ctx.fillText("预算", left + 80, 18);
  ctx.strokeStyle = "#7c3aed";
  ctx.lineWidth = 2;
  ctx.beginPath();
  const targetLegendX = compact ? left : left + 132;
  const targetLegendY = compact ? 34 : 14;
  ctx.moveTo(targetLegendX, targetLegendY);
  ctx.lineTo(targetLegendX + 22, targetLegendY);
  ctx.stroke();
  ctx.fillStyle = "#344054";
  ctx.fillText("年初预算目标", targetLegendX + 30, targetLegendY + 4);
}

function render() {
  const rows = getFilteredRows();
  const targetRows = getFilteredTargetRows();
  const aggregated = aggregateRows(rows);
  const summary = aggregated[0] || emptyBucket("汇总");
  const targetSummary = aggregateTargetRows(targetRows);
  renderKpis(summary, targetSummary);
  renderChart(summary, targetSummary);
  renderTable(aggregated);
  document.getElementById("trendCaption").textContent = `当前指标：${state.metric === "amount" ? "采购金额，含年初预算目标对比" : "采购数量"}`;
  document.getElementById("tableCaption").textContent = `当前展示：${views[state.view].title}，按总计降序`;
}

function refreshAll() {
  populateFilters();
  render();
}

function init() {
  populateFilters();
  filters.scenario.addEventListener("change", (event) => {
    state.scenario = Number(event.target.value);
    refreshAll();
  });
  document.addEventListener("click", () => closeOtherMenus(null));
  document.getElementById("resetFilters").addEventListener("click", () => {
    Object.assign(state, {
      scenario: 0,
      metric: state.metric,
      view: state.view,
      region: [],
      subregion: [],
      store: [],
      major: [],
      category: [],
      brand: [],
    });
    refreshAll();
  });
  metricButtons.forEach((button) => {
    button.addEventListener("click", () => {
      metricButtons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      state.metric = button.dataset.metric;
      render();
    });
  });
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((item) => item.classList.remove("active"));
      tab.classList.add("active");
      state.view = tab.dataset.view;
      render();
    });
  });
  window.addEventListener("resize", () => render());
  render();
}

init();
