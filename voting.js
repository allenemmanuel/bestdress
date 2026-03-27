import {
  ensureEventSettings,
  getParticipantsByGender,
  submitSessionVote
} from "./app.js";

const alertBox = document.getElementById("alertBox");
const femaleSection = document.getElementById("femaleSection");
const maleSection = document.getElementById("maleSection");
const doneSection = document.getElementById("doneSection");
const femaleGrid = document.getElementById("femaleGrid");
const maleGrid = document.getElementById("maleGrid");
const submitFemaleBtn = document.getElementById("submitFemaleBtn");
const submitMaleBtn = document.getElementById("submitMaleBtn");

const STORAGE_KEYS = {
  sessionId: "bestdress_session_id",
  femaleDone: "bestdress_female_done",
  maleDone: "bestdress_male_done"
};

let sessionId = "";
let selectedFemale = "";
let selectedMale = "";

bootstrap();

submitFemaleBtn.addEventListener("click", submitFemaleVote);
submitMaleBtn.addEventListener("click", submitMaleVote);

async function bootstrap() {
  try {
    const settings = await ensureEventSettings();
    if (settings.phase !== "voting") {
      showAlert("Voting is not open yet. Please wait for organizer announcement.", "warning");
      return;
    }
    sessionId = getOrCreateSessionId();
    await startFlow();
  } catch (err) {
    showAlert(err.message || "Unable to load app settings.", "danger");
  }
}

async function startFlow() {
  clearAlert();
  try {
    const femaleDone = getBool(STORAGE_KEYS.femaleDone);
    const maleDone = getBool(STORAGE_KEYS.maleDone);

    if (femaleDone && maleDone) {
      doneSection.classList.remove("hidden");
      showAlert("This device has already completed voting.", "info");
      return;
    }

    if (!femaleDone) {
      const femaleParticipants = await getParticipantsByGender("female");
      renderParticipantGrid(femaleGrid, femaleParticipants, "female");
      femaleSection.classList.remove("hidden");
    } else {
      femaleSection.classList.add("hidden");
      await openMaleStep();
    }
  } catch (err) {
    showAlert(err.message || "Unable to start voting flow.", "danger");
  }
}

async function submitFemaleVote() {
  if (!selectedFemale) return;
  try {
    submitFemaleBtn.disabled = true;
    await submitSessionVote({
      sessionId,
      gender: "female",
      participantId: selectedFemale
    });
    setBool(STORAGE_KEYS.femaleDone, true);
    showAlert("Female vote submitted. Proceed to male category.", "success");
    femaleSection.classList.add("hidden");
    await openMaleStep();
  } catch (err) {
    submitFemaleBtn.disabled = false;
    showAlert(err.message || "Failed to submit female vote.", "danger");
  }
}

async function openMaleStep() {
  const maleParticipants = await getParticipantsByGender("male");
  renderParticipantGrid(maleGrid, maleParticipants, "male");
  maleSection.classList.remove("hidden");
}

async function submitMaleVote() {
  if (!selectedMale) return;
  try {
    submitMaleBtn.disabled = true;
    await submitSessionVote({
      sessionId,
      gender: "male",
      participantId: selectedMale
    });
    setBool(STORAGE_KEYS.maleDone, true);
    maleSection.classList.add("hidden");
    doneSection.classList.remove("hidden");
    clearAlert();
  } catch (err) {
    submitMaleBtn.disabled = false;
    showAlert(err.message || "Failed to submit male vote.", "danger");
  }
}

function renderParticipantGrid(targetEl, participants, gender) {
  targetEl.innerHTML = "";
  participants.forEach((p) => {
    const col = document.createElement("div");
    col.className = "col-6 col-md-4 col-lg-3";
    col.innerHTML = `
      <article class="participant-card p-2" data-id="${p.id}">
        <img src="${p.imageUrl}" alt="${escapeHtml(p.name)}" />
        <div class="pt-2">
          <div class="fw-semibold">#${p.number} ${escapeHtml(p.name)}</div>
        </div>
      </article>
    `;
    const card = col.querySelector(".participant-card");
    card.addEventListener("click", () => {
      const allCards = targetEl.querySelectorAll(".participant-card");
      allCards.forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      if (gender === "female") {
        selectedFemale = p.id;
        submitFemaleBtn.disabled = false;
      } else {
        selectedMale = p.id;
        submitMaleBtn.disabled = false;
      }
    });
    targetEl.appendChild(col);
  });
}

function showAlert(message, type = "info") {
  alertBox.className = `alert alert-${type}`;
  alertBox.textContent = message;
}

function clearAlert() {
  alertBox.className = "alert hidden";
  alertBox.textContent = "";
}

function escapeHtml(input) {
  return String(input)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getOrCreateSessionId() {
  const existing = localStorage.getItem(STORAGE_KEYS.sessionId);
  if (existing) return existing;
  const created = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(STORAGE_KEYS.sessionId, created);
  return created;
}

function getBool(key) {
  return localStorage.getItem(key) === "1";
}

function setBool(key, value) {
  localStorage.setItem(key, value ? "1" : "0");
}
