// =======================
// TAB GROUPING (NO AI)
// =======================

function groupTabs(tabs) {
  const groups = {};

  tabs.forEach((tab) => {
    let domain = "";
    try {
      const url = new URL(tab.url);
      domain = url.hostname || "";
    } catch (e) {
      domain = "";
    }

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

    if (!groups[group]) groups[group] = [];
    groups[group].push(tab);
  });

  return groups;
}

// =======================
// HELPERS
// =======================

const byId = (id) => document.getElementById(id);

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
  let host = "";
  try {
    host = new URL(tab.url).hostname.replace(/^www\./, "");
  } catch (e) {
    // Some tabs have no usable URL
  }

  const row = el("a", "row");
  row.href = tab.url || "#";
  row.title = `${tab.title || ""}\n${tab.url || ""}`.trim();
  if (tab.id === currentTabId) row.setAttribute("aria-current", "true");
  row.append(faviconFor(tab, host), el("span", "row-title", tab.title || tab.url || "Untitled"), el("span", "row-host", host));
  row.addEventListener("click", (e) => {
    e.preventDefault();
    switchToTab(tab);
  });
  return row;
}

function groupSection(name, tabs, searching) {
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
  setOpen(searching || !collapsedGroups.has(name));

  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    setOpen(open);
    if (searching) return;
    if (open) collapsedGroups.delete(name);
    else collapsedGroups.add(name);
    chrome.storage.local.set({ collapsedGroups: [...collapsedGroups] });
  });

  const close = iconButton("close", searching ? `Close matching tabs in ${name}` : `Close all tabs in ${name}`);
  close.addEventListener("click", () => {
    const question = `Close ${countTabs(tabs.length)}${searching ? " matching your search" : ` in ${name}`}?`;
    askInline([toggle, close], question, "Close", () => {
      chrome.tabs.remove(tabs.map((tab) => tab.id), () => {
        // Reading lastError stops Chrome logging an error if a tab was already gone
        void chrome.runtime.lastError;
        refreshTabsAndGroups();
      });
    });
  });

  head.append(toggle, close);
  list.append(...tabs.map(tabRow));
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
  const names = Object.keys(groups).sort((a, b) => (a === "Others") - (b === "Others"));
  byId("tab-groups").replaceChildren(...names.map((name) => groupSection(name, groups[name], query !== "")));

  byId("tab-count").textContent = allTabs.length;
  const empty = byId("empty-message");
  empty.hidden = matches.length > 0;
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
  chrome.storage.local.get({ collapsedGroups: [] }, (saved) => {
    collapsedGroups = new Set(saved.collapsedGroups);
    refreshTabsAndGroups();
  });
  loadSessions();

  byId("view-tabs").addEventListener("click", () => showView("tabs"));
  byId("view-sessions").addEventListener("click", () => showView("sessions"));
  byId("search-box").addEventListener("input", renderTabs);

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
