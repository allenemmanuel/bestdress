import {
  formatPercent,
  getTop3ByGender,
  onParticipantsChange,
  onSettingsChange
} from "./app.js";

const phaseBadge = document.getElementById("phaseBadge");
const previewSection = document.getElementById("previewSection");
const resultsSection = document.getElementById("resultsSection");
const femalePreviewGrid = document.getElementById("femalePreviewGrid");
const malePreviewGrid = document.getElementById("malePreviewGrid");
const femaleResults = document.getElementById("femaleResults");
const maleResults = document.getElementById("maleResults");

onSettingsChange(async (settings) => {
  const phase = settings?.phase || "preview";
  phaseBadge.textContent = `Phase: ${phase}`;
  if (phase === "results") {
    previewSection.classList.add("hidden");
    resultsSection.classList.remove("hidden");
    await renderResults();
  } else {
    resultsSection.classList.add("hidden");
    previewSection.classList.remove("hidden");
  }
});

onParticipantsChange((participants) => {
  const female = participants.filter((p) => p.gender === "female");
  const male = participants.filter((p) => p.gender === "male");
  renderPreviewGrid(femalePreviewGrid, female);
  renderPreviewGrid(malePreviewGrid, male);
});

async function renderResults() {
  const femaleData = await getTop3ByGender("female");
  const maleData = await getTop3ByGender("male");

  femaleResults.innerHTML = renderResultsHtml(femaleData.top3);
  maleResults.innerHTML = renderResultsHtml(maleData.top3);
}

function renderPreviewGrid(target, participants) {
  target.innerHTML = "";
  participants.forEach((p) => {
    const col = document.createElement("div");
    col.className = "col-6 col-md-4";
    col.innerHTML = `
      <article class="participant-card p-2 bg-white text-dark">
        <img src="${p.imageUrl}" alt="${escapeHtml(p.name)}" />
        <div class="pt-2 fw-semibold">#${p.number} ${escapeHtml(p.name)}</div>
      </article>
    `;
    target.appendChild(col);
  });
}

function renderResultsHtml(items) {
  if (!items.length) {
    return `<div class="text-light-emphasis">No votes yet.</div>`;
  }
  return items
    .map(
      (item, idx) => `
        <div class="card bg-secondary-subtle text-dark mb-3 border-0">
          <div class="card-body d-flex justify-content-between align-items-center">
            <div>
              <div class="fw-bold">#${idx + 1} - ${escapeHtml(item.name)}</div>
              <div class="small text-muted">Participant #${item.number}</div>
            </div>
            <div class="text-end">
              <div class="badge text-bg-primary result-badge">${item.votes} votes</div>
              <div class="fw-semibold">${formatPercent(item.percentage)}</div>
            </div>
          </div>
        </div>
      `
    )
    .join("");
}

function escapeHtml(input) {
  return String(input)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
