import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {
  getDownloadURL,
  ref,
  uploadBytes
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";
import { db, storage } from "./firebase-config.js";

const participantsCol = collection(db, "participants");
const voterCodesCol = collection(db, "voterCodes");
const votesCol = collection(db, "votes");
const settingsRef = doc(db, "system", "eventSettings");

const DEFAULT_SETTINGS = {
  phase: "preview",
  maxPerGender: 10,
  adminPasswordHash: "69aac739c8077e7a7d03a69e0bccf31e6d5bbd35bab4a5012f429696c7f320df",
  updatedAt: null
};

export async function ensureEventSettings() {
  const snap = await getDoc(settingsRef);
  if (!snap.exists()) {
    await setDoc(settingsRef, { ...DEFAULT_SETTINGS, updatedAt: serverTimestamp() });
    return { ...DEFAULT_SETTINGS };
  }
  return snap.data();
}

export async function setEventPhase(phase) {
  await updateDoc(settingsRef, {
    phase,
    updatedAt: serverTimestamp()
  });
}

export function onSettingsChange(callback) {
  return onSnapshot(settingsRef, (snap) => callback(snap.exists() ? snap.data() : DEFAULT_SETTINGS));
}

export async function getParticipantsByGender(gender) {
  const q = query(
    participantsCol,
    where("gender", "==", gender),
    where("isActive", "==", true),
    orderBy("number", "asc")
  );
  const snaps = await getDocs(q);
  return snaps.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function onParticipantsChange(callback) {
  const q = query(participantsCol, where("isActive", "==", true), orderBy("gender", "asc"), orderBy("number", "asc"));
  return onSnapshot(q, (snaps) => {
    callback(snaps.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function uploadParticipantImage(file, gender) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fileRef = ref(storage, `participants/${gender}/${Date.now()}_${safeName}`);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}

export async function saveParticipant({ id, name, gender, number, imageUrl, isActive = true }) {
  const payload = {
    name: String(name || "").trim(),
    gender,
    number: Number(number),
    imageUrl: String(imageUrl || ""),
    isActive: Boolean(isActive),
    updatedAt: serverTimestamp()
  };
  if (id) {
    await updateDoc(doc(db, "participants", id), payload);
    return id;
  }
  const created = await addDoc(participantsCol, {
    ...payload,
    createdAt: serverTimestamp()
  });
  return created.id;
}

export async function setAdminPassword(password) {
  const hash = await hashText(password);
  await setDoc(
    settingsRef,
    {
      adminPasswordHash: hash,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function verifyAdminPassword(password) {
  await ensureEventSettings();
  const expectedHash = DEFAULT_SETTINGS.adminPasswordHash;
  const hash = await hashText(password);
  return hash === expectedHash;
}

export async function generateVoterCodes(count = 100, length = 8) {
  const created = [];
  for (let i = 0; i < count; i += 1) {
    let code = randomCode(length);
    let exists = await getDoc(doc(db, "voterCodes", code));
    while (exists.exists()) {
      code = randomCode(length);
      exists = await getDoc(doc(db, "voterCodes", code));
    }
    await setDoc(doc(db, "voterCodes", code), {
      code,
      isActive: true,
      usedFemale: false,
      usedMale: false,
      createdAt: serverTimestamp(),
      usedAt: null
    });
    created.push(code);
  }
  return created;
}

export async function submitVote({ code, gender, participantId }) {
  const cleanedCode = String(code || "").toUpperCase().trim();
  const cleanedGender = gender === "male" ? "male" : "female";
  const voteDocRef = doc(db, "votes", `${cleanedCode}_${cleanedGender}`);
  const codeRef = doc(db, "voterCodes", cleanedCode);
  const participantRef = doc(db, "participants", participantId);

  await runTransaction(db, async (tx) => {
    const codeSnap = await tx.get(codeRef);
    if (!codeSnap.exists()) throw new Error("Invalid code.");
    const codeData = codeSnap.data();
    if (!codeData.isActive) throw new Error("Code is inactive.");
    if (cleanedGender === "female" && codeData.usedFemale) throw new Error("Female vote already used.");
    if (cleanedGender === "male" && codeData.usedMale) throw new Error("Male vote already used.");

    const participantSnap = await tx.get(participantRef);
    if (!participantSnap.exists()) throw new Error("Participant not found.");
    const p = participantSnap.data();
    if (!p.isActive) throw new Error("Participant is inactive.");
    if (p.gender !== cleanedGender) throw new Error("Participant gender mismatch.");

    const existingVote = await tx.get(voteDocRef);
    if (existingVote.exists()) throw new Error("Vote already submitted.");

    tx.set(voteDocRef, {
      code: cleanedCode,
      gender: cleanedGender,
      participantId,
      participantName: p.name,
      createdAt: serverTimestamp()
    });

    tx.update(codeRef, {
      usedFemale: cleanedGender === "female" ? true : codeData.usedFemale,
      usedMale: cleanedGender === "male" ? true : codeData.usedMale,
      usedAt: serverTimestamp()
    });
  });
}

export async function submitSessionVote({ sessionId, gender, participantId }) {
  const cleanedSessionId = String(sessionId || "").trim();
  const cleanedGender = gender === "male" ? "male" : "female";
  const voteDocRef = doc(db, "votes", `${cleanedSessionId}_${cleanedGender}`);
  const participantRef = doc(db, "participants", participantId);

  if (!cleanedSessionId) throw new Error("Invalid session.");

  await runTransaction(db, async (tx) => {
    const participantSnap = await tx.get(participantRef);
    if (!participantSnap.exists()) throw new Error("Participant not found.");
    const p = participantSnap.data();
    if (!p.isActive) throw new Error("Participant is inactive.");
    if (p.gender !== cleanedGender) throw new Error("Participant gender mismatch.");

    const existingVote = await tx.get(voteDocRef);
    if (existingVote.exists()) throw new Error("Vote already submitted on this device.");

    tx.set(voteDocRef, {
      sessionId: cleanedSessionId,
      gender: cleanedGender,
      participantId,
      participantName: p.name,
      createdAt: serverTimestamp()
    });
  });
}

export async function getCodeStatus(code) {
  const cleanedCode = String(code || "").toUpperCase().trim();
  const snap = await getDoc(doc(db, "voterCodes", cleanedCode));
  if (!snap.exists()) return null;
  return snap.data();
}

export async function getTop3ByGender(gender) {
  const votesQ = query(votesCol, where("gender", "==", gender));
  const voteSnaps = await getDocs(votesQ);
  const total = voteSnaps.size;
  const scoreMap = new Map();
  voteSnaps.docs.forEach((d) => {
    const item = d.data();
    scoreMap.set(item.participantId, (scoreMap.get(item.participantId) || 0) + 1);
  });

  const participants = await getParticipantsByGender(gender);
  const ranked = participants
    .map((p) => {
      const votes = scoreMap.get(p.id) || 0;
      const percentage = total > 0 ? (votes / total) * 100 : 0;
      return {
        ...p,
        votes,
        percentage
      };
    })
    .sort((a, b) => b.votes - a.votes || a.number - b.number)
    .slice(0, 3);

  return { totalVotes: total, top3: ranked };
}

export async function getAllCodes(limitCount = 200) {
  const q = query(voterCodesCol, orderBy("code", "asc"), limit(limitCount));
  const snaps = await getDocs(q);
  return snaps.docs.map((d) => d.data());
}

export function formatPercent(value) {
  return `${value.toFixed(1)}%`;
}

async function hashText(value) {
  const data = new TextEncoder().encode(value);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomCode(length) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let output = "";
  for (let i = 0; i < length; i += 1) {
    output += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return output;
}
