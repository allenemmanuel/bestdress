import {
  ensureEventSettings,
  generateVoterCodes,
  getAllCodes,
  onParticipantsChange,
  saveParticipant,
  setEventPhase,
  uploadParticipantImage
} from "./app.js";

const configSection = document.getElementById("configSection");
const alertBox = document.getElementById("alertBox");
const participantForm = document.getElementById("participantForm");
const participantName = document.getElementById("participantName");
const participantGender = document.getElementById("participantGender");
const participantNumber = document.getElementById("participantNumber");
const participantImage = document.getElementById("participantImage");
const participantsList = document.getElementById("participantsList");
const phaseSelect = document.getElementById("phaseSelect");
const updatePhaseBtn = document.getElementById("updatePhaseBtn");
const codeCountInput = document.getElementById("codeCountInput");
const generateCodesBtn = document.getElementById("generateCodesBtn");
const codesOutput = document.getElementById("codesOutput");

let unlocked = true;

participantForm.addEventListener("submit", addParticipant);
updatePhaseBtn.addEventListener("click", updatePhase);
generateCodesBtn.addEventListener("click", generateCodes);

init();

async function init() {
  configSection.classList.remove("hidden");
  bindLiveParticipantList();
  await refreshCodes();
  try {
    const settings = await ensureEventSettings();
    phaseSelect.value = settings.phase || "preview";
  } catch (err) {
    showAlert(err.message || "Could not load settings.", "danger");
  }
}

function bindLiveParticipantList() {
  onParticipantsChange((participants) => {
    if (!participants.length) {
      participantsList.innerHTML = "<p class='text-muted mb-0'>No participants saved yet.</p>";
      return;
    }
    participantsList.innerHTML = participants
      .map((p) => `<div>#${p.number} - ${escapeHtml(p.name)} (${p.gender})</div>`)
      .join("");
  });
}

async function addParticipant(event) {
  event.preventDefault();
  if (!unlocked) return;

  try {
    const file = participantImage.files[0];
    if (!file) {
      showAlert("Please choose a participant image.", "warning");
      return;
    }
    participantForm.querySelector("button[type='submit']").disabled = true;
    const imageUrl = await uploadParticipantImage(file, participantGender.value);
    await saveParticipant({
      name: participantName.value,
      gender: participantGender.value,
      number: Number(participantNumber.value),
      imageUrl,
      isActive: true
    });
    participantForm.reset();
    showAlert("Participant saved successfully.", "success");
  } catch (err) {
    showAlert(err.message || "Failed to save participant.", "danger");
  } finally {
    participantForm.querySelector("button[type='submit']").disabled = false;
  }
}

async function updatePhase() {
  if (!unlocked) return;
  try {
    updatePhaseBtn.disabled = true;
    await setEventPhase(phaseSelect.value);
    showAlert(`Phase updated to "${phaseSelect.value}".`, "success");
  } catch (err) {
    showAlert(err.message || "Failed to update phase.", "danger");
  } finally {
    updatePhaseBtn.disabled = false;
  }
}

async function generateCodes() {
  if (!unlocked) return;
  try {
    generateCodesBtn.disabled = true;
    const count = Number(codeCountInput.value);
    if (!Number.isFinite(count) || count < 1) {
      showAlert("Enter a valid number of codes.", "warning");
      return;
    }
    await generateVoterCodes(count, 8);
    showAlert(`${count} voter codes generated.`, "success");
    await refreshCodes();
  } catch (err) {
    showAlert(err.message || "Failed to generate codes.", "danger");
  } finally {
    generateCodesBtn.disabled = false;
  }
}

async function refreshCodes() {
  const codes = await getAllCodes(300);
  codesOutput.value = codes.map((c) => `${c.code} | F:${c.usedFemale ? 1 : 0} M:${c.usedMale ? 1 : 0}`).join("\n");
}

function showAlert(message, type = "info") {
  alertBox.className = `alert alert-${type}`;
  alertBox.textContent = message;
}

function escapeHtml(input) {
  return String(input)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
