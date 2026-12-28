// =======================
// ENCRYPTED STORAGE
// =======================
// Groups and sessions contain web addresses, so they are encrypted with AES-256-GCM before
// being saved. The key lives in IndexedDB and is marked non-extractable: the browser will use
// it for this extension but never hand over its contents. The unlimitedStorage permission
// stops the browser evicting it when disk space runs low.

const VAULT_NAMES = ["groups", "sessions"];
let vaultKey = null;
let lastWrite = Promise.resolve();

const vaultField = (name) => `encrypted:${name}`;

function requestDone(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function openKeyDatabase() {
  const request = indexedDB.open("tabgrove", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("keys");
  return requestDone(request);
}

// Loads the key, making one the first time. A missing key for data that already exists is an
// error: a new key could never read that data, and saving with it would overwrite it.
async function openVault() {
  const database = await openKeyDatabase();
  try {
    const store = (mode) => database.transaction("keys", mode).objectStore("keys");
    vaultKey = await requestDone(store("readonly").get("main"));
    if (vaultKey) return;

    const saved = await chrome.storage.local.get(VAULT_NAMES.map(vaultField));
    if (Object.keys(saved).length > 0) throw new Error("The encryption key is missing");

    const newKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    // If another window made a key in the meantime, add() fails and theirs is used
    await requestDone(store("readwrite").add(newKey, "main")).catch(() => {});
    vaultKey = await requestDone(store("readonly").get("main"));
    if (!vaultKey) throw new Error("The encryption key could not be saved");
  } finally {
    database.close();
  }
}

function toBase64(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}

const fromBase64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

// The name is authenticated too, so one field's data can't be swapped in for another's
const cipher = (name, iv) => ({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(name) });

async function encryptField(name, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const data = await crypto.subtle.encrypt(cipher(name, iv), vaultKey, plain);
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
}

async function decryptField(name, field) {
  const plain = await crypto.subtle.decrypt(cipher(name, fromBase64(field.iv)), vaultKey, fromBase64(field.data));
  return JSON.parse(new TextDecoder().decode(plain));
}

async function readVault(name, fallback) {
  const { [vaultField(name)]: field } = await chrome.storage.local.get(vaultField(name));
  return field ? decryptField(name, field) : fallback;
}

// Saves run one at a time, so a slower earlier save can't replace a newer one.
// `change` receives the saved value and returns the new one.
function updateVault(name, fallback, change) {
  const write = lastWrite.then(async () => {
    const value = change(await readVault(name, fallback));
    await chrome.storage.local.set({ [vaultField(name)]: await encryptField(name, value) });
  });
  lastWrite = write.catch(() => {});
  return write;
}

// Encrypts data saved by versions that stored it as plain text. The plain copy is removed
// only after the encrypted one has been read back successfully.
async function migratePlainData() {
  const groupFields = ["customGroups", "groupNames", "siteRules", "placedPages"];
  const oldFields = [...groupFields, "sessions", "collapsedGroups"];
  const old = await chrome.storage.local.get(oldFields);
  if (Object.keys(old).length === 0) return;

  const saved = await chrome.storage.local.get(VAULT_NAMES.map(vaultField));
  const groups = Object.fromEntries(Object.entries(old).filter(([field]) => groupFields.includes(field)));
  const values = {};
  if (Object.keys(groups).length > 0 && !saved[vaultField("groups")]) values.groups = groups;
  if (old.sessions && !saved[vaultField("sessions")]) values.sessions = old.sessions;

  for (const [name, value] of Object.entries(values)) {
    await updateVault(name, null, () => value);
    if (JSON.stringify(await readVault(name)) !== JSON.stringify(value)) throw new Error("Encryption check failed");
  }
  await chrome.storage.local.remove(oldFields);
}

// Last resort when the saved data can't be read
async function eraseVault() {
  await chrome.storage.local.remove(VAULT_NAMES.map(vaultField));
  const database = await openKeyDatabase();
  await requestDone(database.transaction("keys", "readwrite").objectStore("keys").clear());
  database.close();
  vaultKey = null;
}
