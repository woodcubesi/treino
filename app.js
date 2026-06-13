const STORAGE_KEY = "treino.registros.v1";
const PROFILE_KEY = "treino.perfil.v1";

const TRAINING_CATEGORIES = {
  Esteira: "Academia",
  Bike: "Academia",
  Elíptico: "Academia",
  Escada: "Academia",
  Musculação: "Academia",
  Crossfit: "Academia",
  Pilates: "Academia",
  Natação: "Academia",
  Corrida: "Ao ar livre",
  Caminhada: "Ao ar livre",
};

const DISTANCE_TYPES = new Set([
  "Esteira",
  "Bike",
  "Elíptico",
  "Natação",
  "Corrida",
  "Caminhada",
]);

const HEART_ZONES = [
  ["Leve", 50, 60],
  ["Moderado", 60, 70],
  ["Aeróbico", 70, 80],
  ["Intenso", 80, 90],
  ["Pico", 90, 100],
];

const els = {
  form: document.querySelector("#workout-form"),
  formTitle: document.querySelector("#form-title"),
  recordId: document.querySelector("#record-id"),
  trainingType: document.querySelector("#training-type"),
  workoutDate: document.querySelector("#workout-date"),
  workoutTime: document.querySelector("#workout-time"),
  duration: document.querySelector("#duration"),
  calories: document.querySelector("#calories"),
  heartRate: document.querySelector("#heart-rate"),
  distance: document.querySelector("#distance"),
  distanceNote: document.querySelector("#distance-note"),
  weight: document.querySelector("#weight"),
  bodyFat: document.querySelector("#body-fat"),
  notes: document.querySelector("#notes"),
  cancelEdit: document.querySelector("#cancel-edit"),
  profileForm: document.querySelector("#profile-form"),
  age: document.querySelector("#age"),
  initialWeight: document.querySelector("#initial-weight"),
  maxHeartRate: document.querySelector("#max-heart-rate"),
  zoneList: document.querySelector("#zone-list"),
  filterStart: document.querySelector("#filter-start"),
  filterEnd: document.querySelector("#filter-end"),
  applyFilter: document.querySelector("#apply-filter"),
  clearFilter: document.querySelector("#clear-filter"),
  pdfButton: document.querySelector("#pdf-button"),
  backupButton: document.querySelector("#backup-button"),
  importButton: document.querySelector("#import-button"),
  importInput: document.querySelector("#import-input"),
  fileStatus: document.querySelector("#file-status"),
  totalWorkouts: document.querySelector("#total-workouts"),
  rangeLabel: document.querySelector("#range-label"),
  totalHours: document.querySelector("#total-hours"),
  avgDuration: document.querySelector("#avg-duration"),
  totalCalories: document.querySelector("#total-calories"),
  caloriesPerHour: document.querySelector("#calories-per-hour"),
  totalDistance: document.querySelector("#total-distance"),
  paceLabel: document.querySelector("#pace-label"),
  avgHeartRate: document.querySelector("#avg-heart-rate"),
  heartPercent: document.querySelector("#heart-percent"),
  weightLoss: document.querySelector("#weight-loss"),
  fatChange: document.querySelector("#fat-change"),
  filteredCount: document.querySelector("#filtered-count"),
  typeBreakdown: document.querySelector("#type-breakdown"),
  historyTable: document.querySelector("#history-table"),
  historyWrap: document.querySelector("#history-wrap"),
  emptyState: document.querySelector("#empty-state"),
  clearAll: document.querySelector("#clear-all"),
};

let workouts = loadJson(STORAGE_KEY, []);
let profile = loadJson(PROFILE_KEY, { age: "", initialWeight: "" });
let activeFilter = { start: "", end: "" };
let pendingDeleteId = null;
let pendingClearAll = false;
let clearAllTimer = null;

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function nativeFilePlugin() {
  return globalThis.Capacitor?.Plugins?.TreinoFile ?? null;
}

function setFileStatus(message, tone = "info") {
  if (!els.fileStatus) return;
  els.fileStatus.textContent = message;
  els.fileStatus.className = `file-status show ${tone === "info" ? "" : tone}`.trim();
}

function clearFileStatusSoon() {
  window.setTimeout(() => {
    els.fileStatus?.classList.remove("show", "success", "error");
  }, 5000);
}

function toNumber(value) {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function todayParts() {
  const now = new Date();
  const date = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  const time = now.toTimeString().slice(0, 5);
  return { date, time };
}

function formatNumber(value, digits = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function formatDate(value) {
  if (!value) return "--";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function formatHours(minutes) {
  if (!minutes) return "0h";
  const hours = minutes / 60;
  return `${formatNumber(hours, hours >= 10 ? 1 : 2)}h`;
}

function workoutTimestamp(workout) {
  return `${workout.date || ""}T${workout.time || "00:00"}`;
}

function maxHeartRate() {
  const age = toNumber(profile.age);
  return age ? 220 - age : null;
}

function canUseDistance(type) {
  return DISTANCE_TYPES.has(type);
}

function normalizeWorkout(raw) {
  return {
    id: raw.id || createId(),
    type: raw.type,
    category: TRAINING_CATEGORIES[raw.type] || raw.category || "Outros",
    calories: Number(raw.calories) || 0,
    heartRate: Number(raw.heartRate) || 0,
    durationMinutes: Number(raw.durationMinutes) || 0,
    date: raw.date,
    time: raw.time,
    distanceKm:
      raw.distanceKm === null || raw.distanceKm === undefined || raw.distanceKm === ""
        ? null
        : Number(raw.distanceKm),
    weightKg:
      raw.weightKg === null || raw.weightKg === undefined || raw.weightKg === ""
        ? null
        : Number(raw.weightKg),
    bodyFat:
      raw.bodyFat === null || raw.bodyFat === undefined || raw.bodyFat === ""
        ? null
        : Number(raw.bodyFat),
    notes: raw.notes || "",
  };
}

function resetForm() {
  const { date, time } = todayParts();
  els.form.reset();
  els.recordId.value = "";
  els.workoutDate.value = date;
  els.workoutTime.value = time;
  els.formTitle.textContent = "Novo treino";
  els.cancelEdit.classList.add("hidden");
  updateDistanceField();
}

function updateDistanceField() {
  const type = els.trainingType.value;
  const applies = canUseDistance(type);
  els.distance.disabled = Boolean(type) && !applies;
  els.distance.required = false;

  if (!type) {
    els.distanceNote.textContent = "Selecione um treino para ver se distância se aplica.";
    return;
  }

  if (applies) {
    els.distanceNote.textContent = "Distância é opcional, mas ajuda a medir ritmo e eficiência.";
    return;
  }

  els.distance.value = "";
  els.distanceNote.textContent = "Distância não se aplica a este tipo de treino.";
}

function getFilteredWorkouts() {
  return workouts
    .filter((workout) => {
      if (activeFilter.start && workout.date < activeFilter.start) return false;
      if (activeFilter.end && workout.date > activeFilter.end) return false;
      return true;
    })
    .sort((a, b) => workoutTimestamp(b).localeCompare(workoutTimestamp(a)));
}

function summarize(list) {
  const totals = list.reduce(
    (acc, workout) => {
      acc.count += 1;
      acc.minutes += workout.durationMinutes;
      acc.calories += workout.calories;
      acc.distance += workout.distanceKm || 0;
      acc.heartRate += workout.heartRate;
      acc.maxHeartRate = Math.max(acc.maxHeartRate, workout.heartRate || 0);
      return acc;
    },
    { count: 0, minutes: 0, calories: 0, distance: 0, heartRate: 0, maxHeartRate: 0 },
  );

  const byType = new Map();
  list.forEach((workout) => {
    const current = byType.get(workout.type) || {
      type: workout.type,
      count: 0,
      minutes: 0,
      calories: 0,
      distance: 0,
    };
    current.count += 1;
    current.minutes += workout.durationMinutes;
    current.calories += workout.calories;
    current.distance += workout.distanceKm || 0;
    byType.set(workout.type, current);
  });

  const withWeight = list
    .filter((workout) => workout.weightKg !== null)
    .sort((a, b) => workoutTimestamp(a).localeCompare(workoutTimestamp(b)));
  const withFat = list
    .filter((workout) => workout.bodyFat !== null)
    .sort((a, b) => workoutTimestamp(a).localeCompare(workoutTimestamp(b)));
  const initialWeight = toNumber(profile.initialWeight);
  const useProfileWeight = !activeFilter.start && !activeFilter.end;
  const firstWeight =
    useProfileWeight && initialWeight !== null
      ? initialWeight
      : withWeight[0]?.weightKg ?? null;
  const lastWeight = withWeight.at(-1)?.weightKg ?? null;
  const firstFat = withFat[0]?.bodyFat ?? null;
  const lastFat = withFat.at(-1)?.bodyFat ?? null;

  return {
    ...totals,
    avgMinutes: totals.count ? totals.minutes / totals.count : 0,
    avgHeartRate: totals.count ? totals.heartRate / totals.count : null,
    caloriesPerHour: totals.minutes ? totals.calories / (totals.minutes / 60) : 0,
    kmPerHour: totals.minutes && totals.distance ? totals.distance / (totals.minutes / 60) : 0,
    byType: Array.from(byType.values()).sort((a, b) => b.minutes - a.minutes),
    firstWeight,
    lastWeight,
    weightLoss:
      firstWeight !== null && lastWeight !== null ? Number(firstWeight) - Number(lastWeight) : null,
    fatChange:
      firstFat !== null && lastFat !== null ? Number(firstFat) - Number(lastFat) : null,
  };
}

function render() {
  workouts = workouts.map(normalizeWorkout);
  saveJson(STORAGE_KEY, workouts);

  const filtered = getFilteredWorkouts();
  const summary = summarize(filtered);
  renderProfile();
  renderMetrics(summary, filtered.length);
  renderTypeBreakdown(summary);
  renderHistory(filtered);
  renderDangerControls();
}

function renderProfile() {
  els.age.value = profile.age ?? "";
  els.initialWeight.value = profile.initialWeight ?? "";

  const maxRate = maxHeartRate();
  els.maxHeartRate.textContent = maxRate ? `${maxRate} bpm` : "--";

  if (!maxRate) {
    els.zoneList.innerHTML = `<p class="field-note">Informe sua idade para calcular zonas de treino por frequência cardíaca.</p>`;
    return;
  }

  els.zoneList.innerHTML = HEART_ZONES.map(([label, start, end], index) => {
    const startRate = Math.round((maxRate * start) / 100);
    const endRate = Math.round((maxRate * end) / 100);
    return `
      <div class="zone-row">
        <strong>${label}</strong>
        <div class="zone-track"><span class="zone-fill" style="width: ${55 + index * 10}%"></span></div>
        <span>${startRate}-${endRate} bpm</span>
      </div>
    `;
  }).join("");
}

function renderMetrics(summary, filteredCount) {
  const maxRate = maxHeartRate();
  const activeRange =
    activeFilter.start || activeFilter.end
      ? `${activeFilter.start ? formatDate(activeFilter.start) : "início"} até ${
          activeFilter.end ? formatDate(activeFilter.end) : "hoje"
        }`
      : "Todos os registros";

  els.totalWorkouts.textContent = String(summary.count);
  els.rangeLabel.textContent = activeRange;
  els.totalHours.textContent = formatHours(summary.minutes);
  els.avgDuration.textContent = `Média: ${formatNumber(summary.avgMinutes, 0)} min`;
  els.totalCalories.textContent = formatNumber(summary.calories, 0);
  els.caloriesPerHour.textContent = `${formatNumber(summary.caloriesPerHour, 0)} cal/h`;
  els.totalDistance.textContent = `${formatNumber(summary.distance, 2)} km`;
  els.paceLabel.textContent = summary.kmPerHour
    ? `${formatNumber(summary.kmPerHour, 2)} km/h médio`
    : "Sem distância";
  els.avgHeartRate.textContent = summary.avgHeartRate
    ? `${formatNumber(summary.avgHeartRate, 0)} bpm`
    : "--";
  els.heartPercent.textContent =
    summary.avgHeartRate && maxRate
      ? `${formatNumber((summary.avgHeartRate / maxRate) * 100, 1)}% da FC máxima`
      : "Defina sua idade";
  els.weightLoss.textContent =
    summary.weightLoss === null ? "--" : `${formatNumber(summary.weightLoss, 1)} kg`;
  els.fatChange.textContent =
    summary.fatChange === null
      ? "Gordura: --"
      : `Gordura: ${formatNumber(summary.fatChange, 1)} p.p.`;
  els.filteredCount.textContent = `${filteredCount} ${
    filteredCount === 1 ? "registro" : "registros"
  }`;
}

function renderTypeBreakdown(summary) {
  if (!summary.byType.length) {
    els.typeBreakdown.innerHTML = `<tr><td class="no-data" colspan="7">Nenhuma modalidade no período selecionado.</td></tr>`;
    return;
  }

  els.typeBreakdown.innerHTML = summary.byType
    .map((item) => {
      const timePercent = summary.minutes ? (item.minutes / summary.minutes) * 100 : 0;
      const caloriePercent = summary.calories ? (item.calories / summary.calories) * 100 : 0;
      const caloriesPerHour = item.minutes ? item.calories / (item.minutes / 60) : 0;
      return `
        <tr>
          <td data-label="Tipo"><strong>${item.type}</strong></td>
          <td data-label="Treinos">${item.count}</td>
          <td data-label="Horas">${formatHours(item.minutes)}</td>
          <td data-label="% tempo">
            <div class="bar-cell">
              <div class="bar-track"><span class="bar-fill" style="width: ${timePercent}%"></span></div>
              <span>${formatNumber(timePercent, 1)}%</span>
            </div>
          </td>
          <td data-label="Calorias">${formatNumber(item.calories, 0)}</td>
          <td data-label="% calorias">
            <div class="bar-cell">
              <div class="bar-track"><span class="bar-fill calories" style="width: ${caloriePercent}%"></span></div>
              <span>${formatNumber(caloriePercent, 1)}%</span>
            </div>
          </td>
          <td data-label="Cal/h">${formatNumber(caloriesPerHour, 0)}</td>
        </tr>
      `;
    })
    .join("");
}

function formatMonthLabel(key) {
  if (key === "sem-data") return "Sem data";
  const [year, month] = key.split("-").map(Number);
  const label = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function workoutCountLabel(count) {
  return `${count} ${count === 1 ? "treino" : "treinos"}`;
}

function groupHistoryByMonth(list) {
  const groups = new Map();

  list.forEach((workout) => {
    const key = workout.date ? workout.date.slice(0, 7) : "sem-data";
    const group = groups.get(key) || {
      key,
      label: formatMonthLabel(key),
      items: [],
      minutes: 0,
      calories: 0,
      distance: 0,
    };

    group.items.push(workout);
    group.minutes += workout.durationMinutes;
    group.calories += workout.calories;
    group.distance += workout.distanceKm || 0;
    groups.set(key, group);
  });

  return Array.from(groups.values());
}

function renderHistoryActions(workout) {
  const isPendingDelete = pendingDeleteId === workout.id;

  if (isPendingDelete) {
    return `
      <button class="action-button danger" type="button" data-action="confirm-delete" data-id="${workout.id}">Confirmar</button>
      <button class="action-button" type="button" data-action="cancel-delete" data-id="${workout.id}">Cancelar</button>
    `;
  }

  return `
    <button class="action-button" type="button" data-action="edit" data-id="${workout.id}">Editar</button>
    <button class="action-button danger" type="button" data-action="delete" data-id="${workout.id}">Excluir</button>
  `;
}

function renderHistoryItem(workout) {
  const distance = workout.distanceKm === null ? "--" : `${formatNumber(workout.distanceKm, 2)} km`;
  const weight = workout.weightKg === null ? "--" : `${formatNumber(workout.weightKg, 1)} kg`;
  const fat = workout.bodyFat === null ? "--" : `${formatNumber(workout.bodyFat, 1)}%`;

  return `
    <article class="history-item">
      <div class="history-item-main">
        <div>
          <strong>${workout.type}</strong>
          <small>${formatDate(workout.date)} às ${workout.time} · ${workout.category}</small>
        </div>
        <span class="pill">${workout.durationMinutes} min</span>
      </div>
      <dl class="history-details">
        <div>
          <dt>Calorias</dt>
          <dd>${formatNumber(workout.calories, 0)}</dd>
        </div>
        <div>
          <dt>FC</dt>
          <dd>${workout.heartRate} bpm</dd>
        </div>
        <div>
          <dt>Distância</dt>
          <dd>${distance}</dd>
        </div>
        <div>
          <dt>Peso</dt>
          <dd>${weight}</dd>
        </div>
        <div>
          <dt>Gordura</dt>
          <dd>${fat}</dd>
        </div>
      </dl>
      <div class="actions history-actions">
        ${renderHistoryActions(workout)}
      </div>
    </article>
  `;
}

function renderHistory(list) {
  const hasRows = list.length > 0;
  els.emptyState.classList.toggle("hidden", hasRows);
  els.historyWrap.classList.toggle("hidden", !hasRows);

  els.historyTable.innerHTML = groupHistoryByMonth(list)
    .map((group) => {
      const shouldOpen = group.items.some((workout) => workout.id === pendingDeleteId);
      const distanceLabel = group.distance ? `${formatNumber(group.distance, 2)} km` : "sem distância";
      return `
        <details class="history-group" ${shouldOpen ? "open" : ""}>
          <summary>
            <span>
              <strong>${group.label}</strong>
              <small>${workoutCountLabel(group.items.length)}</small>
            </span>
            <span class="group-summary">
              ${formatHours(group.minutes)} · ${formatNumber(group.calories, 0)} cal · ${distanceLabel}
            </span>
          </summary>
          <div class="history-list">
            ${group.items.map(renderHistoryItem).join("")}
          </div>
        </details>
      `;
    })
    .join("");
}

function renderDangerControls() {
  els.clearAll.textContent = pendingClearAll ? "Confirmar apagar" : "Apagar tudo";
}

function handleWorkoutSubmit(event) {
  event.preventDefault();
  const type = els.trainingType.value;
  const distanceKm = canUseDistance(type) ? toNumber(els.distance.value) : null;
  const existingId = els.recordId.value;
  const workout = normalizeWorkout({
    id: existingId || createId(),
    type,
    category: TRAINING_CATEGORIES[type],
    calories: toNumber(els.calories.value),
    heartRate: toNumber(els.heartRate.value),
    durationMinutes: toNumber(els.duration.value),
    date: els.workoutDate.value,
    time: els.workoutTime.value,
    distanceKm,
    weightKg: toNumber(els.weight.value),
    bodyFat: toNumber(els.bodyFat.value),
    notes: els.notes.value.trim(),
  });

  if (existingId) {
    workouts = workouts.map((item) => (item.id === existingId ? workout : item));
  } else {
    workouts.push(workout);
  }

  saveJson(STORAGE_KEY, workouts);
  resetForm();
  render();
}

function editWorkout(id) {
  const workout = workouts.find((item) => item.id === id);
  if (!workout) return;

  pendingDeleteId = null;
  els.recordId.value = workout.id;
  els.trainingType.value = workout.type;
  els.workoutDate.value = workout.date;
  els.workoutTime.value = workout.time;
  els.duration.value = workout.durationMinutes;
  els.calories.value = workout.calories;
  els.heartRate.value = workout.heartRate;
  els.distance.value = workout.distanceKm ?? "";
  els.weight.value = workout.weightKg ?? "";
  els.bodyFat.value = workout.bodyFat ?? "";
  els.notes.value = workout.notes ?? "";
  els.formTitle.textContent = "Editar treino";
  els.cancelEdit.classList.remove("hidden");
  updateDistanceField();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteWorkout(id) {
  const workout = workouts.find((item) => item.id === id);
  if (!workout) return;
  workouts = workouts.filter((item) => item.id !== id);
  pendingDeleteId = null;
  if (els.recordId.value === id) resetForm();
  saveJson(STORAGE_KEY, workouts);
  render();
}

function applyFilter() {
  activeFilter = {
    start: els.filterStart.value,
    end: els.filterEnd.value,
  };
  render();
}

function clearFilter() {
  els.filterStart.value = "";
  els.filterEnd.value = "";
  activeFilter = { start: "", end: "" };
  render();
}

async function exportBackup() {
  const payload = {
    exportedAt: new Date().toISOString(),
    profile,
    workouts,
  };
  await downloadBlob(
    JSON.stringify(payload, null, 2),
    `backup-treinos-${todayParts().date}.json`,
    "application/json",
  );
}

function importBackupContent(content) {
  const payload = JSON.parse(String(content));
  if (!Array.isArray(payload.workouts)) {
    throw new Error("Arquivo sem lista de treinos.");
  }
  workouts = payload.workouts.map(normalizeWorkout);
  profile = {
    age: payload.profile?.age ?? "",
    initialWeight: payload.profile?.initialWeight ?? "",
  };
  saveJson(STORAGE_KEY, workouts);
  saveJson(PROFILE_KEY, profile);
  render();
}

function importBackup(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      importBackupContent(reader.result);
      setFileStatus("Dados importados com sucesso.", "success");
      clearFileStatusSoon();
    } catch (error) {
      setFileStatus(`Não foi possível importar o arquivo: ${error.message}`, "error");
    } finally {
      els.importInput.value = "";
    }
  };
  reader.readAsText(file);
}

async function handleImportClick() {
  const plugin = nativeFilePlugin();
  if (!plugin) {
    els.importInput.click();
    return;
  }

  try {
    setFileStatus("Escolha o arquivo de backup JSON.", "info");
    const result = await plugin.pickJson();
    importBackupContent(result.content);
    setFileStatus("Dados importados com sucesso.", "success");
    clearFileStatusSoon();
  } catch (error) {
    const message = error?.message || String(error);
    if (message.toLowerCase().includes("cancel")) {
      setFileStatus("Importação cancelada.", "info");
      clearFileStatusSoon();
      return;
    }
    setFileStatus(`Não foi possível importar o arquivo: ${message}`, "error");
  }
}

async function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.includes(",") ? result.split(",").pop() : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function downloadBlob(content, filename, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const plugin = nativeFilePlugin();

  if (plugin) {
    try {
      setFileStatus(`Preparando ${filename}...`, "info");
      const base64 = await blobToBase64(blob);
      await plugin.saveFile({ filename, mimeType: type, base64 });
      setFileStatus(`Arquivo salvo: ${filename}`, "success");
      clearFileStatusSoon();
      return;
    } catch (error) {
      const message = error?.message || String(error);
      if (message.toLowerCase().includes("cancel")) {
        setFileStatus("Salvamento cancelado.", "info");
        clearFileStatusSoon();
        return;
      }
      setFileStatus(`Não foi possível salvar o arquivo: ${message}`, "error");
      return;
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  setFileStatus(`Download iniciado: ${filename}`, "success");
  clearFileStatusSoon();
}

async function generatePdf() {
  const filtered = getFilteredWorkouts();
  const summary = summarize(filtered);
  const pdf = buildWorkoutPdf(filtered, summary);
  await downloadBlob(pdf, `relatorio-treinos-${todayParts().date}.pdf`, "application/pdf");
}

function buildWorkoutPdf(list, summary) {
  const maxRate = maxHeartRate();
  const period =
    activeFilter.start || activeFilter.end
      ? `${activeFilter.start ? formatDate(activeFilter.start) : "início"} até ${
          activeFilter.end ? formatDate(activeFilter.end) : "hoje"
        }`
      : "Todos os registros";
  const generatedAt = new Date().toLocaleString("pt-BR");
  const avgHeartPercent =
    summary.avgHeartRate && maxRate
      ? `${formatNumber((summary.avgHeartRate / maxRate) * 100, 1)}% da FC máxima`
      : "Idade não informada";

  const doc = createPdfDocument();

  doc.addHeader("Treino", "Relatório de treinos", period, generatedAt);
  doc.addSectionTitle("Resumo geral");
  doc.addCards([
    ["Treinos", String(summary.count), "registros no período"],
    ["Horas", formatHours(summary.minutes), `média ${formatNumber(summary.avgMinutes, 0)} min`],
    ["Calorias", formatNumber(summary.calories, 0), `${formatNumber(summary.caloriesPerHour, 0)} cal/h`],
    ["Distância", `${formatNumber(summary.distance, 2)} km`, summary.kmPerHour ? `${formatNumber(summary.kmPerHour, 2)} km/h` : "sem distância"],
    ["FC média", summary.avgHeartRate ? `${formatNumber(summary.avgHeartRate, 0)} bpm` : "--", avgHeartPercent],
    [
      "Peso",
      summary.weightLoss === null ? "--" : `${formatNumber(summary.weightLoss, 1)} kg`,
      summary.fatChange === null ? "gordura --" : `gordura ${formatNumber(summary.fatChange, 1)} p.p.`,
    ],
  ]);

  doc.addSectionTitle("Informações cardíacas");
  doc.addInfoBox([
    ["FC máxima", maxRate ? `${maxRate} bpm` : "--"],
    ["Fórmula", "220 - idade"],
    ["FC média", summary.avgHeartRate ? `${formatNumber(summary.avgHeartRate, 0)} bpm` : "--"],
    ["Maior FC", summary.maxHeartRate ? `${summary.maxHeartRate} bpm` : "--"],
  ]);

  doc.addSectionTitle("Eficiência por modalidade");
  const typeRows = summary.byType.length
    ? summary.byType.map((item) => {
        const timePercent = summary.minutes ? (item.minutes / summary.minutes) * 100 : 0;
        const caloriePercent = summary.calories ? (item.calories / summary.calories) * 100 : 0;
        const caloriesPerHour = item.minutes ? item.calories / (item.minutes / 60) : 0;
        return [
          item.type,
          String(item.count),
          formatHours(item.minutes),
          `${formatNumber(timePercent, 1)}%`,
          formatNumber(item.calories, 0),
          `${formatNumber(caloriePercent, 1)}%`,
          formatNumber(caloriesPerHour, 0),
        ];
      })
    : [["Nenhuma modalidade no período selecionado.", "", "", "", "", "", ""]];

  doc.addTable(
    ["Tipo", "Treinos", "Horas", "% tempo", "Calorias", "% cal", "Cal/h"],
    typeRows,
    [128, 54, 60, 68, 76, 66, 52],
  );

  doc.addSectionTitle("Treinos do período");
  const workoutRows = list.length
    ? list
        .slice()
        .sort((a, b) => workoutTimestamp(a).localeCompare(workoutTimestamp(b)))
        .map((workout) => [
          `${formatDate(workout.date)} ${workout.time}`,
          workout.type,
          `${workout.durationMinutes} min`,
          formatNumber(workout.calories, 0),
          `${workout.heartRate} bpm`,
          workout.distanceKm === null ? "--" : `${formatNumber(workout.distanceKm, 2)} km`,
          workout.weightKg === null ? "--" : `${formatNumber(workout.weightKg, 1)} kg`,
          workout.bodyFat === null ? "--" : `${formatNumber(workout.bodyFat, 1)}%`,
        ])
    : [["Nenhum treino encontrado.", "", "", "", "", "", "", ""]];

  doc.addTable(
    ["Data", "Tipo", "Tempo", "Cal", "FC", "Dist.", "Peso", "Gord."],
    workoutRows,
    [96, 80, 54, 50, 58, 62, 54, 54],
  );

  return doc.toBlob();
}

function createPdfDocument() {
  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 38;
  const contentWidth = pageWidth - margin * 2;
  const colors = {
    ink: [30, 37, 40],
    muted: [98, 112, 107],
    line: [217, 225, 221],
    primary: [15, 118, 110],
    primaryDark: [17, 94, 89],
    soft: [238, 246, 243],
    panel: [255, 255, 255],
    amber: [180, 83, 9],
  };

  const pages = [];
  let commands = [];
  let y = 0;

  function rgb([r, g, b]) {
    return `${(r / 255).toFixed(4)} ${(g / 255).toFixed(4)} ${(b / 255).toFixed(4)}`;
  }

  function pageY(topY, height = 0) {
    return pageHeight - topY - height;
  }

  function newPage() {
    if (commands.length) addFooter();
    commands = [];
    pages.push(commands);
    y = margin;
  }

  function ensureSpace(height) {
    if (y + height <= pageHeight - margin - 20) return;
    newPage();
  }

  function rect(x, topY, width, height, fill = colors.panel, stroke = null) {
    if (fill) commands.push(`${rgb(fill)} rg ${x} ${pageY(topY, height)} ${width} ${height} re f`);
    if (stroke) {
      commands.push(`${rgb(stroke)} RG 0.8 w ${x} ${pageY(topY, height)} ${width} ${height} re S`);
    }
  }

  function line(x1, topY1, x2, topY2, color = colors.line, width = 0.8) {
    commands.push(`${rgb(color)} RG ${width} w ${x1} ${pageY(topY1)} m ${x2} ${pageY(topY2)} l S`);
  }

  function text(value, x, topY, options = {}) {
    const size = options.size || 10;
    const font = options.bold ? "F2" : "F1";
    const color = options.color || colors.ink;
    commands.push(`BT /${font} ${size} Tf ${rgb(color)} rg ${x} ${pageY(topY)} Td ${toPdfHex(String(value || ""))} Tj ET`);
  }

  function truncate(value, maxChars) {
    const stringValue = String(value || "");
    if (stringValue.length <= maxChars) return stringValue;
    return `${stringValue.slice(0, Math.max(0, maxChars - 3))}...`;
  }

  function addFooter() {
    const pageNumber = pages.length;
    line(margin, pageHeight - 30, pageWidth - margin, pageHeight - 30, colors.line, 0.6);
    text(`Página ${pageNumber}`, margin, pageHeight - 18, { size: 9, color: colors.muted });
    text("Treino", pageWidth - margin - 30, pageHeight - 18, { size: 9, bold: true, color: colors.primaryDark });
  }

  function addHeader(appName, title, period, generatedAt) {
    newPage();
    rect(0, 0, pageWidth, 96, colors.primaryDark);
    rect(margin, 66, contentWidth, 74, colors.panel, colors.line);
    text(appName, margin, 32, { size: 24, bold: true, color: [255, 255, 255] });
    text(title, margin, 58, { size: 12, color: [229, 246, 242] });
    text(`Período: ${period}`, margin + 18, 91, { size: 12, bold: true });
    text(`Gerado em ${generatedAt}`, margin + 18, 112, { size: 9, color: colors.muted });
    y = 165;
  }

  function addSectionTitle(title) {
    ensureSpace(38);
    text(title, margin, y, { size: 14, bold: true, color: colors.primaryDark });
    line(margin, y + 10, pageWidth - margin, y + 10, colors.line, 0.7);
    y += 26;
  }

  function addCards(cards) {
    const gap = 10;
    const cardWidth = (contentWidth - gap * 2) / 3;
    const cardHeight = 68;
    cards.forEach(([label, value, detail], index) => {
      const row = Math.floor(index / 3);
      const col = index % 3;
      const x = margin + col * (cardWidth + gap);
      const top = y + row * (cardHeight + gap);
      rect(x, top, cardWidth, cardHeight, colors.soft, colors.line);
      text(label.toUpperCase(), x + 12, top + 20, { size: 8, bold: true, color: colors.muted });
      text(value, x + 12, top + 42, { size: 16, bold: true });
      text(detail, x + 12, top + 59, { size: 8.5, color: colors.muted });
    });
    y += cardHeight * 2 + gap + 24;
  }

  function addInfoBox(items) {
    const boxHeight = 56;
    ensureSpace(boxHeight + 18);
    rect(margin, y, contentWidth, boxHeight, colors.soft, colors.line);
    const colWidth = contentWidth / items.length;
    items.forEach(([label, value], index) => {
      const x = margin + index * colWidth + 12;
      if (index > 0) line(margin + index * colWidth, y + 10, margin + index * colWidth, y + boxHeight - 10, colors.line);
      text(label.toUpperCase(), x, y + 21, { size: 8, bold: true, color: colors.muted });
      text(value, x, y + 42, { size: 13, bold: true });
    });
    y += boxHeight + 24;
  }

  function addTable(headers, rows, widths) {
    const rowHeight = 25;
    const headerHeight = 25;
    const tableWidth = widths.reduce((total, width) => total + width, 0);

    function drawHeader() {
      ensureSpace(headerHeight + rowHeight + 8);
      rect(margin, y, tableWidth, headerHeight, colors.primary, colors.primary);
      let x = margin;
      headers.forEach((header, index) => {
        text(header, x + 6, y + 17, { size: 8.5, bold: true, color: [255, 255, 255] });
        x += widths[index];
      });
      y += headerHeight;
    }

    drawHeader();

    rows.forEach((row, rowIndex) => {
      if (y + rowHeight > pageHeight - margin - 22) {
        newPage();
        drawHeader();
      }

      const fill = rowIndex % 2 === 0 ? colors.panel : [249, 251, 250];
      rect(margin, y, tableWidth, rowHeight, fill, colors.line);
      let x = margin;
      row.forEach((cell, index) => {
        const chars = Math.max(5, Math.floor(widths[index] / 5.4));
        const value = truncate(cell, chars);
        text(value, x + 6, y + 16.5, { size: 8.5, color: index === 0 ? colors.ink : colors.muted, bold: index === 0 });
        if (index > 0) line(x, y, x, y + rowHeight, colors.line, 0.45);
        x += widths[index];
      });
      y += rowHeight;
    });

    y += 24;
  }

  function toBlob() {
    addFooter();
    return buildStructuredPdf(pages);
  }

  return { addHeader, addSectionTitle, addCards, addInfoBox, addTable, toBlob };
}

function buildStructuredPdf(pages) {
  const objects = [];
  const pageIds = pages.map((_, index) => 3 + index * 2);
  const contentIds = pages.map((_, index) => 4 + index * 2);
  const fontId = 3 + pages.length * 2;
  const boldFontId = fontId + 1;

  objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  pages.forEach((pageCommands, index) => {
    const pageId = pageIds[index];
    const contentId = contentIds[index];
    const content = pageCommands.join("\n");
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${byteLength(content)} >>\nstream\n${content}\nendstream`;
  });

  objects[fontId] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`;
  objects[boldFontId] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let id = 1; id < objects.length; id += 1) {
    if (!objects[id]) continue;
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) {
    pdf += `${String(offsets[id] || 0).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

function byteLength(value) {
  if (globalThis.TextEncoder) return new TextEncoder().encode(value).length;
  return value.length;
}

function buildReportLines(list, summary) {
  const maxRate = maxHeartRate();
  const period =
    activeFilter.start || activeFilter.end
      ? `${activeFilter.start ? formatDate(activeFilter.start) : "início"} até ${
          activeFilter.end ? formatDate(activeFilter.end) : "hoje"
        }`
      : "Todos os registros";
  const avgPercent =
    summary.avgHeartRate && maxRate
      ? `${formatNumber((summary.avgHeartRate / maxRate) * 100, 1)}% da FC máxima`
      : "idade não informada";

  const lines = [
    "Relatório de treinos",
    `Período: ${period}`,
    `Gerado em: ${new Date().toLocaleString("pt-BR")}`,
    "",
    "Resumo geral",
    `Treinos: ${summary.count}`,
    `Horas de treino: ${formatHours(summary.minutes)}`,
    `Calorias queimadas: ${formatNumber(summary.calories, 0)}`,
    `Eficiência: ${formatNumber(summary.caloriesPerHour, 0)} cal/h`,
    `Distância acumulada: ${formatNumber(summary.distance, 2)} km`,
    `Velocidade média: ${summary.kmPerHour ? `${formatNumber(summary.kmPerHour, 2)} km/h` : "sem distância"}`,
    `Perda de peso: ${
      summary.weightLoss === null ? "--" : `${formatNumber(summary.weightLoss, 1)} kg`
    }`,
    `Mudança de gordura corporal: ${
      summary.fatChange === null ? "--" : `${formatNumber(summary.fatChange, 1)} p.p.`
    }`,
    "",
    "Cardíaco",
    `FC máxima calculada: ${maxRate ? `${maxRate} bpm` : "--"} (220 - idade)`,
    `FC média dos treinos: ${
      summary.avgHeartRate ? `${formatNumber(summary.avgHeartRate, 0)} bpm` : "--"
    }`,
    `Percentual médio: ${avgPercent}`,
    `Maior FC registrada: ${summary.maxHeartRate ? `${summary.maxHeartRate} bpm` : "--"}`,
    "",
    "Distribuição por tipo",
  ];

  if (summary.byType.length) {
    summary.byType.forEach((item) => {
      const timePercent = summary.minutes ? (item.minutes / summary.minutes) * 100 : 0;
      const caloriePercent = summary.calories ? (item.calories / summary.calories) * 100 : 0;
      const caloriesPerHour = item.minutes ? item.calories / (item.minutes / 60) : 0;
      lines.push(
        `${item.type}: ${item.count} treino(s), ${formatHours(item.minutes)}, ${formatNumber(
          timePercent,
          1,
        )}% do tempo, ${formatNumber(item.calories, 0)} cal, ${formatNumber(
          caloriePercent,
          1,
        )}% das calorias, ${formatNumber(caloriesPerHour, 0)} cal/h`,
      );
    });
  } else {
    lines.push("Nenhum registro no período selecionado.");
  }

  lines.push("", "Treinos do período");
  if (list.length) {
    list
      .slice()
      .sort((a, b) => workoutTimestamp(a).localeCompare(workoutTimestamp(b)))
      .forEach((workout) => {
        const distance = workout.distanceKm === null ? "sem distância" : `${formatNumber(workout.distanceKm, 2)} km`;
        const weight = workout.weightKg === null ? "--" : `${formatNumber(workout.weightKg, 1)} kg`;
        const fat = workout.bodyFat === null ? "--" : `${formatNumber(workout.bodyFat, 1)}%`;
        lines.push(
          `${formatDate(workout.date)} ${workout.time} - ${workout.type}: ${workout.durationMinutes} min, ${formatNumber(workout.calories, 0)} cal, FC ${workout.heartRate} bpm, ${distance}, peso ${weight}, gordura ${fat}`,
        );
      });
  } else {
    lines.push("Nenhum treino encontrado.");
  }

  return lines.flatMap((line) => wrapLine(line, 94));
}

function wrapLine(line, maxLength) {
  if (line.length <= maxLength) return [line];
  const parts = [];
  let remaining = line;
  while (remaining.length > maxLength) {
    const breakpoint = remaining.lastIndexOf(" ", maxLength);
    const sliceAt = breakpoint > 20 ? breakpoint : maxLength;
    parts.push(remaining.slice(0, sliceAt));
    remaining = remaining.slice(sliceAt).trim();
  }
  parts.push(remaining);
  return parts;
}

function buildPdf(lines) {
  const pageLines = [];
  for (let index = 0; index < lines.length; index += 44) {
    pageLines.push(lines.slice(index, index + 44));
  }

  const objects = [];
  const fontId = 3 + pageLines.length * 2;
  const pageIds = pageLines.map((_, index) => 3 + index * 2);
  const contentIds = pageLines.map((_, index) => 4 + index * 2);

  objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  pageLines.forEach((page, index) => {
    const pageId = pageIds[index];
    const contentId = contentIds[index];
    const content = buildPdfPageContent(page, index + 1, pageLines.length);
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });

  objects[fontId] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let id = 1; id < objects.length; id += 1) {
    if (!objects[id]) continue;
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) {
    pdf += `${String(offsets[id] || 0).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

function buildPdfPageContent(lines, pageNumber, totalPages) {
  const commands = ["BT", "/F1 11 Tf", "50 792 Td", "14 TL"];
  lines.forEach((line, index) => {
    if (index > 0) commands.push("T*");
    commands.push(`${toPdfHex(line || " ")} Tj`);
  });
  commands.push("ET");
  commands.push("BT /F1 9 Tf 50 30 Td");
  commands.push(`${toPdfHex(`Página ${pageNumber} de ${totalPages}`)} Tj`);
  commands.push("ET");
  return commands.join("\n");
}

function toPdfHex(text) {
  const bytes = [];
  for (const char of text) {
    const code = char.codePointAt(0);
    bytes.push(toWinAnsiByte(code));
  }
  return `<${bytes.map((byte) => byte.toString(16).padStart(2, "0")).join("")}>`;
}

function toWinAnsiByte(code) {
  if (code >= 0x20 && code <= 0x7e) return code;
  if (code >= 0xa0 && code <= 0xff) return code;

  const map = {
    0x2013: 0x96,
    0x2014: 0x97,
    0x2018: 0x91,
    0x2019: 0x92,
    0x201c: 0x93,
    0x201d: 0x94,
    0x2022: 0x95,
    0x2026: 0x85,
  };

  return map[code] || 0x3f;
}

els.form.addEventListener("submit", handleWorkoutSubmit);
els.trainingType.addEventListener("change", updateDistanceField);
els.cancelEdit.addEventListener("click", resetForm);
els.profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  profile = {
    age: els.age.value,
    initialWeight: els.initialWeight.value,
  };
  saveJson(PROFILE_KEY, profile);
  render();
});
els.applyFilter.addEventListener("click", applyFilter);
els.clearFilter.addEventListener("click", clearFilter);
els.pdfButton.addEventListener("click", () => generatePdf());
els.backupButton.addEventListener("click", () => exportBackup());
els.importButton.addEventListener("click", handleImportClick);
els.importInput.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (file) importBackup(file);
});
els.historyTable.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === "edit") editWorkout(id);
  if (action === "delete") {
    pendingDeleteId = id;
    render();
  }
  if (action === "confirm-delete") deleteWorkout(id);
  if (action === "cancel-delete") {
    pendingDeleteId = null;
    render();
  }
});
els.clearAll.addEventListener("click", () => {
  if (!workouts.length) return;
  if (!pendingClearAll) {
    pendingClearAll = true;
    renderDangerControls();
    clearTimeout(clearAllTimer);
    clearAllTimer = setTimeout(() => {
      pendingClearAll = false;
      renderDangerControls();
    }, 3500);
    return;
  }
  clearTimeout(clearAllTimer);
  pendingClearAll = false;
  pendingDeleteId = null;
  workouts = [];
  saveJson(STORAGE_KEY, workouts);
  resetForm();
  render();
});

resetForm();
render();
