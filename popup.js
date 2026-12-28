// =======================
// AUTOMATIC GROUPS
// =======================

// The starting group for a tab the user hasn't organised themselves
function autoGroup(tab) {
  const domain = hostOf(tab);
  let group = "Others";

  if (domain.includes("stackoverflow") || domain.includes("askubuntu") || domain.includes("superuser")) {
    group = "StackOverflow";
  } else if (domain.includes("github")) {
    group = "GitHub";
  } else if (
    domain.includes("devdocs") ||
    domain.includes("reactjs.org") ||
    domain.includes("developer.mozilla") ||
    domain.includes("docs") ||
    domain.includes("kubernetes.io")
  ) {
    group = "Docs";
  } else if (
    domain.includes("npmjs") ||
    domain.includes("pypi") ||
    domain.includes("mvnrepository") ||
    domain.includes("rubygems")
  ) {
    group = "Package Repos";
  } else if (
    domain.includes("medium.com") ||
    domain.includes("dev.to") ||
    domain.includes("hashnode.dev") ||
    domain.includes("reddit.com")
  ) {
    group = "Tech News";
  } else if (
    domain.includes("codepen") ||
    domain.includes("codesandbox") ||
    domain.includes("replit") ||
    domain.includes("jsfiddle")
  ) {
    group = "Code Sandboxes";
  } else if (
    domain.includes("freecodecamp") ||
    domain.includes("udemy") ||
    domain.includes("coursera") ||
    domain.includes("edx") ||
    domain.includes("w3schools")
  ) {
    group = "Learning";
  } else if (
    domain.includes("postman") ||
    domain.includes("swagger") ||
    domain.includes("rapidapi") ||
    domain.includes("mocky") ||
    domain.includes("insomnia")
  ) {
    group = "API Tools";
  } else if (domain.includes("aws") || domain.includes("cloud.google") || domain.includes("azure")) {
    group = "Cloud Platforms";
  }

  return group;
}

// =======================
// HELPERS
// =======================

const byId = (id) => document.getElementById(id);

function hostOf(tab) {
  try {
    return new URL(tab.url).hostname;
  } catch (e) {
    return ""; // Some tabs have no usable URL
  }
}

// Names, titles and URLs come from websites or the user, so always use textContent
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function iconButton(icon, label) {
  const button = el("button", "icon-btn");
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.appendChild(el("span", `icon icon-${icon}`));
  return button;
}

function countTabs(n) {
  return `${n} tab${n === 1 ? "" : "s"}`;
}

// Swaps `nodes` for a question, and puts them back if the user cancels
function askInline(nodes, question, actionLabel, onConfirm) {
  const bar = el("div", "confirm");
  const cancel = el("button", "btn", "Cancel");
  const confirm = el("button", "btn btn-danger", actionLabel);
  bar.append(el("span", "confirm-text", question), cancel, confirm);

  nodes[0].before(bar);
  nodes.forEach((node) => (node.hidden = true));
  cancel.focus();

  cancel.addEventListener("click", () => {
    bar.remove();
    nodes.forEach((node) => (node.hidden = false));
    nodes[nodes.length - 1].focus();
  });
  confirm.addEventListener("click", () => {
    confirm.disabled = true;
    onConfirm();
  });
}

// A one-line form for naming a group. Leaving it saves a valid name and drops anything else.
function nameForm({ value = "", groupId = null, onSave, onCancel, onDelete }) {
  const form = el("form", "name-form");
  const input = el("input", "name-input");
  input.value = value;
  input.maxLength = 40;
  input.placeholder = "Group name";
  input.setAttribute("aria-label", "Group name");
  form.append(input);

  let finished = false;
  const finish = (callback, ...args) => {
    if (finished) return;
    finished = true;
    callback(...args);
  };
  const isTaken = () => {
    const name = input.value.trim().toLowerCase();
    return allGroupIds().some((id) => id !== groupId && groupLabel(id).toLowerCase() === name);
  };

  if (onDelete) {
    const remove = el("button", "btn btn-quiet-danger", "Delete group");
    remove.type = "button";
    remove.title = "Its tabs stay open and go back to their automatic groups";
    remove.addEventListener("click", () => finish(onDelete));
    form.append(remove);
  }
  form.append(el("button", "btn btn-small-primary", "Save"));

  input.addEventListener("input", () => input.setCustomValidity(""));
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.preventDefault(); // Escape would otherwise close the popup
    finish(onCancel);
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return finish(onCancel);
    if (isTaken()) {
      input.setCustomValidity("You already have a group with this name.");
      input.reportValidity();
      return;
    }
    finish(onSave, name);
  });
  form.addEventListener("focusout", (e) => {
    if (form.contains(e.relatedTarget)) return;
    const name = input.value.trim();
    if (name && !isTaken()) finish(onSave, name);
    else finish(onCancel);
  });

  setTimeout(() => input.select());
  return form;
}

// =======================
// CUSTOM GROUPS
// =======================

const AUTO_GROUPS = [
  "StackOverflow",
  "GitHub",
  "Docs",
  "Package Repos",
  "Tech News",
  "Code Sandboxes",
  "Learning",
  "API Tools",
  "Cloud Platforms",
  "Others",
];
const MAX_PLACED_PAGES = 500;

let customGroups = []; // [{ id, name }]
let groupNames = {}; // automatic group -> the user's name for it
let siteRules = {}; // site -> group id
let placedPages = {}; // page URL -> group id, so placements survive a browser restart
let placedTabs = {}; // tab id -> group id, so a tab keeps its group as it moves between pages

function loadGroups(callback) {
  const defaults = { customGroups: [], groupNames: {}, siteRules: {}, placedPages: {}, collapsedGroups: [] };
  chrome.storage.local.get(defaults, (saved) => {
    ({ customGroups, groupNames, siteRules, placedPages } = saved);
    collapsedGroups = new Set(saved.collapsedGroups);
    chrome.storage.session.get({ placedTabs: {} }, (session) => {
      placedTabs = session.placedTabs;
      callback();
    });
  });
}

function saveGroups() {
  const pages = Object.entries(placedPages);
  if (pages.length > MAX_PLACED_PAGES) placedPages = Object.fromEntries(pages.slice(-MAX_PLACED_PAGES));
  chrome.storage.local.set({
    customGroups,
    groupNames,
    siteRules,
    placedPages,
    collapsedGroups: [...collapsedGroups],
  });
  chrome.storage.session.set({ placedTabs });
}

const isCustom = (id) => customGroups.some((group) => group.id === id);

// The user's groups first, then the automatic ones
const allGroupIds = () => [...customGroups.map((group) => group.id), ...AUTO_GROUPS];

function groupLabel(id) {
  return customGroups.find((group) => group.id === id)?.name ?? groupNames[id] ?? id;
}

function siteOf(tab) {
  return /^https?:/.test(tab.url || "") ? hostOf(tab).replace(/^www\./, "") : "";
}

function lookUp(rules, key) {
  return Object.hasOwn(rules, key) ? rules[key] : undefined;
}

// Where a tab goes when it hasn't been moved by hand
function defaultGroup(tab) {
  return lookUp(siteRules, siteOf(tab)) ?? autoGroup(tab);
}

function groupOf(tab) {
  return lookUp(placedTabs, tab.id) ?? lookUp(placedPages, tab.url) ?? defaultGroup(tab);
}

function groupTabs(tabs) {
  const groups = {};
  tabs.forEach((tab) => (groups[groupOf(tab)] ??= []).push(tab));
  return groups;
}

function moveTab(tab, groupId) {
  delete placedTabs[tab.id];
  delete placedPages[tab.url];
  const backToDefault = defaultGroup(tab) === groupId;
  if (!backToDefault) {
    placedTabs[tab.id] = groupId;
    if (tab.url) placedPages[tab.url] = groupId;
  }
  saveGroups();
  renderTabs();

  const site = siteOf(tab);
  if (backToDefault || !site) {
    showNotice(`Moved to ${groupLabel(groupId)}.`);
    return;
  }
  showNotice(`Moved to ${groupLabel(groupId)}.`, `Always for ${site}`, () => {
    siteRules[site] = groupId;
    saveGroups();
    renderTabs();
    showNotice(`Tabs from ${site} will go to ${groupLabel(groupId)}.`);
  });
}

function renameGroup(id, name) {
  const custom = customGroups.find((group) => group.id === id);
  if (custom) custom.name = name;
  else if (name === id) delete groupNames[id];
  else groupNames[id] = name;
  saveGroups();
  renderTabs();
}

// Forgets the group; its tabs stay open and return to their automatic groups
function deleteGroup(id) {
  const name = groupLabel(id);
  const without = (rules) => Object.fromEntries(Object.entries(rules).filter(([, groupId]) => groupId !== id));
  customGroups = customGroups.filter((group) => group.id !== id);
  siteRules = without(siteRules);
  placedPages = without(placedPages);
  placedTabs = without(placedTabs);
  collapsedGroups.delete(id);
  saveGroups();
  renderTabs();
  showNotice(`Deleted ${name}. Its tabs are still open.`);
}

// Asks for a name, then creates the group and moves `tab` into it if there is one
function startNewGroup(tab) {
  const slot = byId("new-group-slot");
  slot.replaceChildren(
    nameForm({
      onSave: (name) => {
        slot.replaceChildren();
        const group = { id: `custom:${crypto.randomUUID()}`, name };
        customGroups.push(group);
        if (tab) {
          moveTab(tab, group.id);
        } else {
          saveGroups();
          renderTabs();
        }
      },
      onCancel: () => slot.replaceChildren(),
    })
  );
  slot.closest(".scroll").scrollTop = 0;
}

let noticeTimer;

function showNotice(text, actionLabel, onAction) {
  const notice = byId("notice");
  const hide = () => (notice.hidden = true);
  const message = el("span", "notice-text", text);
  message.title = text;
  notice.replaceChildren(message);
  if (actionLabel) {
    const action = el("button", "btn notice-action", actionLabel);
    action.title = actionLabel;
    action.addEventListener("click", onAction);
    notice.append(action);
  }
  const dismiss = iconButton("close", "Dismiss");
  dismiss.addEventListener("click", hide);
  notice.append(dismiss);
  notice.hidden = false;

  // Leave it up while there is still something to choose
  clearTimeout(noticeTimer);
  if (!actionLabel) noticeTimer = setTimeout(hide, 4000);
}

// =======================
// DRAG AND DROP
// =======================

let draggedTab = null;

function makeDropTarget(node, accepts, onDrop) {
  node.addEventListener("dragover", (e) => {
    if (!draggedTab || !accepts(draggedTab)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    node.classList.add("drop");
  });
  node.addEventListener("dragleave", (e) => {
    if (!node.contains(e.relatedTarget)) node.classList.remove("drop");
  });
  node.addEventListener("drop", (e) => {
    node.classList.remove("drop");
    if (!draggedTab || !accepts(draggedTab)) return;
    e.preventDefault();
    const tab = draggedTab;
    draggedTab = null;
    document.body.classList.remove("dragging");
    onDrop(tab);
  });
}

function makeDraggable(row, tab) {
  row.draggable = true;
  row.addEventListener("dragstart", (e) => {
    draggedTab = tab;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", tab.title || "");
    row.classList.add("dragged");
    document.body.classList.add("dragging");
  });
  row.addEventListener("dragend", () => {
    draggedTab = null;
    row.classList.remove("dragged");
    document.body.classList.remove("dragging");
  });
}

// The same move without dragging, for keyboards and long lists
function moveMenu(tab) {
  const menu = el("span", "icon-btn move");
  const select = el("select");
  select.title = "Move to group";
  select.setAttribute("aria-label", `Move ${tab.title || "tab"} to group`);

  const current = groupOf(tab);
  allGroupIds().forEach((id) => select.append(new Option(groupLabel(id), id, id === current, id === current)));
  select.append(el("hr"), new Option("New group…", "new"));

  // Arrow keys would otherwise move the tab on every press
  select.addEventListener("keydown", (e) => {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    select.showPicker();
  });
  select.addEventListener("change", () => {
    const choice = select.value;
    select.value = current;
    if (choice === "new") startNewGroup(tab);
    else moveTab(tab, choice);
  });
  menu.append(el("span", "icon icon-move"), select);
  return menu;
}

// =======================
// TABS
// =======================

let allTabs = [];
let currentTabId = null;
let collapsedGroups = new Set();

function faviconFor(tab, host) {
  const letter = el("span", "favicon favicon-letter", (host || tab.title || "?").charAt(0).toUpperCase());
  letter.setAttribute("aria-hidden", "true");
  if (!tab.favIconUrl) return letter;

  const img = el("img", "favicon");
  img.alt = "";
  img.addEventListener("error", () => img.replaceWith(letter));
  img.src = tab.favIconUrl;
  return img;
}

function tabRow(tab) {
  const host = hostOf(tab).replace(/^www\./, "");
  const row = el("div", "row");
  const link = el("a", "row-link");
  link.href = tab.url || "#";
  link.title = `${tab.title || ""}\n${tab.url || ""}`.trim();
  link.draggable = false;
  if (tab.id === currentTabId) link.setAttribute("aria-current", "true");
  link.append(faviconFor(tab, host), el("span", "row-title", tab.title || tab.url || "Untitled"), el("span", "row-host", host));
  link.addEventListener("click", (e) => {
    e.preventDefault();
    switchToTab(tab);
  });
  row.append(link, moveMenu(tab));
  makeDraggable(row, tab);
  return row;
}

function groupSection(id, tabs, searching) {
  const name = groupLabel(id);
  const section = el("section", "group");
  const head = el("div", "group-head");
  const list = el("div", "group-list");

  const toggle = el("button", "group-toggle");
  toggle.type = "button";
  const label = el("span", "", name);
  label.append(" ", el("span", "count", tabs.length));
  toggle.append(el("span", "icon icon-chevron"), label);

  // A search always shows its matches, even in collapsed groups
  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    list.hidden = !open;
  };
  setOpen(searching || !collapsedGroups.has(id));

  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    setOpen(open);
    if (searching) return;
    if (open) collapsedGroups.delete(id);
    else collapsedGroups.add(id);
    chrome.storage.local.set({ collapsedGroups: [...collapsedGroups] });
  });

  const rename = iconButton("pencil", `Rename ${name}`);
  rename.addEventListener("click", () => {
    const form = nameForm({
      value: name,
      groupId: id,
      onSave: (newName) => renameGroup(id, newName),
      onCancel: renderTabs,
      onDelete: isCustom(id) ? () => deleteGroup(id) : null,
    });
    head.replaceChildren(form);
  });

  const close = iconButton("close", searching ? `Close matching tabs in ${name}` : `Close all tabs in ${name}`);
  close.addEventListener("click", () => {
    const question = `Close ${countTabs(tabs.length)}${searching ? " matching your search" : ` in ${name}`}?`;
    askInline([toggle, rename, close], question, "Close", () => {
      chrome.tabs.remove(tabs.map((tab) => tab.id), () => {
        // Reading lastError stops Chrome logging an error if a tab was already gone
        void chrome.runtime.lastError;
        refreshTabsAndGroups();
      });
    });
  });

  head.append(toggle, rename);
  if (tabs.length > 0) {
    head.append(close);
    list.append(...tabs.map(tabRow));
  } else {
    list.append(el("p", "group-empty", "Drag tabs here"));
  }
  makeDropTarget(section, (tab) => groupOf(tab) !== id, (tab) => moveTab(tab, id));
  section.append(head, list);
  return section;
}

// Shows the tabs that match whatever is in the search box
function renderTabs() {
  const query = byId("search-box").value.trim();
  const keyword = query.toLowerCase();
  const matches = allTabs.filter(
    (tab) => (tab.title || "").toLowerCase().includes(keyword) || (tab.url || "").toLowerCase().includes(keyword)
  );

  const groups = groupTabs(matches);
  // Empty groups the user made stay visible so tabs can be dragged in
  const ids = allGroupIds().filter((id) => groups[id] || (isCustom(id) && !query));
  byId("tab-groups").replaceChildren(...ids.map((id) => groupSection(id, groups[id] || [], query !== "")));

  byId("tab-count").textContent = allTabs.length;
  const empty = byId("empty-message");
  empty.hidden = ids.length > 0;
  empty.textContent = query ? `No open tabs match “${query}”.` : "No open tabs.";
}

function refreshTabsAndGroups() {
  chrome.tabs.query({ active: true, currentWindow: true }, (active) => {
    currentTabId = active?.[0]?.id ?? null;
    chrome.tabs.query({}, (tabs) => {
      allTabs = tabs || [];
      renderTabs();
    });
  });
}

function switchToTab(tab) {
  chrome.tabs.update(tab.id, { active: true }, () => {
    if (chrome.runtime.lastError) {
      // The tab was closed while the popup was open
      refreshTabsAndGroups();
      return;
    }
    chrome.windows.update(tab.windowId, { focused: true });
  });
}

// =======================
// SESSIONS
// =======================

function sessionItem(session, index) {
  const urls = session.urls || [];
  const saved = session.timestamp
    ? new Date(session.timestamp).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : "";

  const item = el("li", "session");
  const open = el("button", "session-open");
  open.type = "button";
  open.title = `Open ${countTabs(urls.length)}`;
  open.append(
    el("span", "session-name", session.name),
    el("span", "session-meta", [countTabs(urls.length), saved].filter(Boolean).join(", saved "))
  );
  open.addEventListener("click", () => urls.forEach((url) => chrome.tabs.create({ url })));

  const remove = iconButton("trash", `Delete ${session.name}`);
  remove.addEventListener("click", () => {
    askInline([open, remove], `Delete “${session.name}”?`, "Delete", () => deleteSession(index));
  });

  item.append(open, remove);
  return item;
}

function loadSessions() {
  chrome.storage.local.get({ sessions: [] }, ({ sessions }) => {
    // Newest first, keeping each session's stored position for deletion
    byId("saved-sessions").replaceChildren(...sessions.map(sessionItem).reverse());
    byId("session-count").textContent = sessions.length;
    byId("sessions-empty").hidden = sessions.length > 0;
  });
}

function saveSession(name) {
  chrome.tabs.query({}, (tabs) => {
    const urls = tabs.map((tab) => tab.url).filter(Boolean);
    const session = { name, urls, timestamp: new Date().toISOString() };
    chrome.storage.local.get({ sessions: [] }, ({ sessions }) => {
      chrome.storage.local.set({ sessions: [...sessions, session] }, loadSessions);
    });
  });
}

function deleteSession(index) {
  chrome.storage.local.get({ sessions: [] }, ({ sessions }) => {
    chrome.storage.local.set({ sessions: sessions.filter((_, i) => i !== index) }, loadSessions);
  });
}

// =======================
// DOM WIRING
// =======================

function showView(view) {
  for (const name of ["tabs", "sessions"]) {
    byId(`view-${name}`).setAttribute("aria-selected", String(name === view));
    byId(`panel-${name}`).hidden = name !== view;
  }
  byId(view === "tabs" ? "search-box" : "session-name").focus();
}

document.addEventListener("DOMContentLoaded", () => {
  loadGroups(refreshTabsAndGroups);
  loadSessions();

  byId("view-tabs").addEventListener("click", () => showView("tabs"));
  byId("view-sessions").addEventListener("click", () => showView("sessions"));
  byId("search-box").addEventListener("input", renderTabs);
  byId("new-group").addEventListener("click", () => startNewGroup());
  makeDropTarget(byId("new-group"), () => true, startNewGroup);

  const nameInput = byId("session-name");
  const saveButton = byId("save-session");
  nameInput.addEventListener("input", () => {
    saveButton.disabled = !nameInput.value.trim();
  });
  byId("session-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) return;
    saveSession(name);
    nameInput.value = "";
    saveButton.disabled = true;
  });
});
