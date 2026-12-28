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
  if (icon === "close" || icon === "trash") button.classList.add("is-danger");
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
  form.append(el("button", "btn btn-primary", "Save"));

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
const HUES = 8;

let customGroups = []; // [{ id, name, hue }]
let groupNames = {}; // automatic group -> the user's name for it
let siteRules = {}; // site -> group id
let placedPages = {}; // page URL -> group id, so placements survive a browser restart
let placedTabs = {}; // tab id -> group id, so a tab keeps its group as it moves between pages

async function loadGroups() {
  const defaults = { customGroups: [], groupNames: {}, siteRules: {}, placedPages: {} };
  ({ customGroups, groupNames, siteRules, placedPages } = { ...defaults, ...(await readVault("groups", {})) });
  customGroups.forEach((group) => (group.hue ??= nextHue())); // groups made before colours existed
  ({ placedTabs } = await chrome.storage.session.get({ placedTabs: {} }));
}

function saveGroups() {
  const pages = Object.entries(placedPages);
  if (pages.length > MAX_PLACED_PAGES) placedPages = Object.fromEntries(pages.slice(-MAX_PLACED_PAGES));
  // Copied now, so a later change can't slip into this save
  const groups = structuredClone({ customGroups, groupNames, siteRules, placedPages });
  chrome.storage.session.set({ placedTabs });
  return updateVault("groups", {}, () => groups).catch(showSaveError);
}

function showSaveError() {
  showNotice("Your last change couldn't be saved.");
}

const isCustom = (id) => customGroups.some((group) => group.id === id);

// The user's groups first, then the automatic ones
const allGroupIds = () => [...customGroups.map((group) => group.id), ...AUTO_GROUPS];

function groupLabel(id) {
  return customGroups.find((group) => group.id === id)?.name ?? groupNames[id] ?? id;
}

function hueClass(id) {
  if (id === "Others") return "hue-none";
  const custom = customGroups.find((group) => group.id === id);
  // Automatic groups count from the end so they rarely match the user's first groups
  return `hue-${custom ? custom.hue : HUES - 1 - (AUTO_GROUPS.indexOf(id) % HUES)}`;
}

// The colour the user's groups have used least
function nextHue() {
  const uses = Array(HUES).fill(0);
  customGroups.forEach((group) => group.hue != null && uses[group.hue]++);
  return uses.indexOf(Math.min(...uses));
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
  if (view === id) view = "all";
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
        const group = { id: `custom:${crypto.randomUUID()}`, name, hue: nextHue() };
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
  slot.scrollIntoView({ block: "nearest" });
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

// =======================
// MOVE MENU
// =======================

// The same move without dragging. One menu is shared by every tab.
let menuButton = null; // the button the menu is open for

function moveButton(tab) {
  const button = iconButton("move", "Move to group");
  button.setAttribute("aria-haspopup", "menu");
  button.setAttribute("aria-expanded", "false");
  // Links the two, so pressing the button isn't treated as a click outside the menu
  button.popoverTargetElement = byId("move-menu");
  button.addEventListener("click", (e) => {
    e.preventDefault(); // opened below instead, once it has been filled in
    const wasOpen = menuButton === button;
    byId("move-menu").hidePopover();
    if (!wasOpen) openMoveMenu(button, tab);
  });
  return button;
}

function menuItem(label, mark, checked, onChoose) {
  const item = el("button", "menu-item");
  item.type = "button";
  item.tabIndex = -1;
  item.title = label;
  item.setAttribute("role", checked == null ? "menuitem" : "menuitemradio");
  if (checked != null) item.setAttribute("aria-checked", String(checked));
  const markBox = el("span", "side-mark");
  markBox.append(mark);
  item.append(markBox, el("span", "side-label", label));
  if (checked) item.append(el("span", "icon icon-check"));
  item.addEventListener("click", () => {
    byId("move-menu").hidePopover();
    if (!checked) onChoose();
  });
  return item;
}

function openMoveMenu(button, tab) {
  const menu = byId("move-menu");
  const current = groupOf(tab);
  const used = groupTabs(allTabs);
  // The groups in the sidebar, plus the tab's usual group so it can always go back
  const ids = allGroupIds().filter((id) => used[id] || isCustom(id) || id === defaultGroup(tab));

  const list = el("div", "menu-list");
  list.append(
    ...ids.map((id) =>
      menuItem(groupLabel(id), el("span", `dot ${hueClass(id)}`), id === current, () => moveTab(tab, id))
    )
  );
  const create = menuItem("New group", el("span", "icon icon-plus"), null, () => startNewGroup(tab));
  create.classList.add("menu-new");
  menu.replaceChildren(el("div", "menu-title", "Move to"), list, create);
  menu.showPopover();

  // Below the button if there is room, otherwise above it
  const anchor = button.getBoundingClientRect();
  const { width, height } = menu.getBoundingClientRect();
  const below = anchor.bottom + 4;
  const top = below + height <= innerHeight - 8 ? below : anchor.top - height - 4;
  menu.style.left = `${Math.max(8, anchor.right - width)}px`;
  menu.style.top = `${Math.max(8, top)}px`;

  menuButton = button;
  button.setAttribute("aria-expanded", "true");
  (menu.querySelector("[aria-checked=true]") || menu.querySelector(".menu-item")).focus();
}

function setUpMoveMenu() {
  const menu = byId("move-menu");
  menu.addEventListener("beforetoggle", (e) => {
    if (e.newState !== "closed") return;
    menuButton?.setAttribute("aria-expanded", "false");
    menuButton = null;
  });
  menu.addEventListener("keydown", (e) => {
    const items = [...menu.querySelectorAll(".menu-item")];
    const at = items.indexOf(document.activeElement);
    const next = {
      ArrowDown: items[(at + 1) % items.length],
      ArrowUp: items[(at - 1 + items.length) % items.length],
      Home: items[0],
      End: items[items.length - 1],
    }[e.key];
    if (next) {
      e.preventDefault();
      next.focus();
    } else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault(); // Escape would otherwise close the popup
      const button = menuButton;
      menu.hidePopover();
      button?.focus();
    }
  });
  byId("tab-scroll").addEventListener("scroll", () => menu.hidePopover());
}

// =======================
// TABS
// =======================

let allTabs = [];
let currentTabId = null;
let view = "all"; // "all", "sessions" or a group id

function faviconFor(tab, host) {
  const letter = (host || tab.title || "?").charAt(0).toUpperCase();
  const tile = el("span", `favicon ${hueClass(groupOf(tab))}`);
  tile.setAttribute("aria-hidden", "true");
  if (!tab.favIconUrl) {
    tile.textContent = letter;
    return tile;
  }

  const img = el("img");
  img.alt = "";
  img.addEventListener("error", () => (tile.textContent = letter));
  img.src = tab.favIconUrl;
  tile.append(img);
  return tile;
}

function tabRow(tab) {
  const host = hostOf(tab).replace(/^www\./, "");
  const row = el("div", "row");
  const link = el("a", "row-link");
  link.href = tab.url || "#";
  link.title = `${tab.title || ""}\n${tab.url || ""}`.trim();
  link.draggable = false;
  if (tab.id === currentTabId) link.setAttribute("aria-current", "true");
  const text = el("span", "row-text");
  text.append(el("span", "row-title", tab.title || tab.url || "Untitled"), el("span", "row-host", host));
  link.append(faviconFor(tab, host), text);
  link.addEventListener("click", (e) => {
    e.preventDefault();
    switchToTab(tab);
  });
  const actions = el("div", "row-actions");
  const close = iconButton("close", "Close tab");
  close.addEventListener("click", () => closeTabs([tab]));
  actions.append(moveButton(tab), close);
  row.append(link, actions);
  makeDraggable(row, tab);
  return row;
}

function acceptTabs(node, id) {
  makeDropTarget(node, (tab) => groupOf(tab) !== id, (tab) => moveTab(tab, id));
}

function sideItem(id, label, mark, count) {
  const item = el("button", "side-item");
  item.type = "button";
  item.dataset.view = id;
  item.title = label;
  if (view === id) item.setAttribute("aria-current", "page");
  const markBox = el("span", "side-mark");
  markBox.append(mark);
  item.append(markBox, el("span", "side-label", label), el("span", "count", count));
  item.addEventListener("click", () => {
    showView(id);
    // The list was redrawn, so put keyboard focus back where it was
    document.querySelector(`.side-item[data-view="${CSS.escape(id)}"]`)?.focus();
  });
  return item;
}

function renderSidebar(groups) {
  // Empty groups the user made stay visible so tabs can be dragged in
  const ids = allGroupIds().filter((id) => groups[id] || isCustom(id));
  const items = ids.map((id) => {
    const item = sideItem(id, groupLabel(id), el("span", `dot ${hueClass(id)}`), groups[id]?.length ?? 0);
    acceptTabs(item, id);
    return item;
  });
  byId("side-groups").replaceChildren(
    sideItem("all", "All tabs", el("span", "icon icon-grid"), allTabs.length),
    ...items
  );
  if (view === "sessions") byId("view-sessions").setAttribute("aria-current", "page");
  else byId("view-sessions").removeAttribute("aria-current");
}

// One group among several, under a small heading that opens it
function groupSection(id, tabs) {
  const section = el("section", "group");
  const heading = el("button", "subheading");
  heading.type = "button";
  heading.title = `Show only ${groupLabel(id)}`;
  heading.append(
    el("span", `dot ${hueClass(id)}`),
    el("span", "subheading-name", groupLabel(id)),
    el("span", "count", tabs.length)
  );
  heading.addEventListener("click", () => showView(id));
  section.append(heading, ...tabs.map(tabRow));
  acceptTabs(section, id);
  return section;
}

// A single open group, with its controls
function groupPage(id, tabs) {
  const name = groupLabel(id);
  const page = el("section", "group");
  const heading = el("div", "heading");
  const title = el("h1", "heading-name", name);

  const rename = iconButton("pencil", `Rename ${name}`);
  rename.addEventListener("click", () => {
    const form = nameForm({
      value: name,
      groupId: id,
      onSave: (newName) => renameGroup(id, newName),
      onCancel: renderTabs,
      onDelete: isCustom(id) ? () => deleteGroup(id) : null,
    });
    heading.replaceChildren(form);
  });
  heading.append(title, rename);

  if (tabs.length > 0) {
    const close = iconButton("close", `Close all tabs in ${name}`);
    close.addEventListener("click", () => {
      askInline([title, rename, close], `Close ${countTabs(tabs.length)} in ${name}?`, "Close", () => closeTabs(tabs));
    });
    heading.append(close);
  }

  page.append(heading, ...tabs.map(tabRow));
  return page;
}

// Search results, with a way to close everything that matched
function searchPage(groups, matches) {
  const heading = el("div", "heading");
  const title = el("h1", "heading-name", `${countTabs(matches.length)} found`);
  const close = iconButton("close", "Close these tabs");
  close.addEventListener("click", () => {
    askInline([title, close], `Close ${countTabs(matches.length)} matching your search?`, "Close", () =>
      closeTabs(matches)
    );
  });
  heading.append(title, close);
  return [heading, ...listGroups(groups)];
}

function listGroups(groups) {
  return allGroupIds()
    .filter((id) => groups[id])
    .map((id) => groupSection(id, groups[id]));
}

function closeTabs(tabs) {
  chrome.tabs.remove(tabs.map((tab) => tab.id), () => {
    // Reading lastError stops Chrome logging an error if a tab was already gone
    void chrome.runtime.lastError;
    refreshTabsAndGroups();
  });
}

function renderTabs() {
  const query = byId("search-box").value.trim();
  const groups = groupTabs(allTabs);

  // An automatic group disappears once its last tab is gone
  if (view !== "all" && view !== "sessions" && !groups[view] && !isCustom(view)) view = "all";

  renderSidebar(groups);

  let content = [];
  let emptyText = "";
  if (query) {
    const keyword = query.toLowerCase();
    const matches = allTabs.filter(
      (tab) => (tab.title || "").toLowerCase().includes(keyword) || (tab.url || "").toLowerCase().includes(keyword)
    );
    if (matches.length > 0) content = searchPage(groupTabs(matches), matches);
    else emptyText = `No open tabs match “${query}”.`;
  } else if (view === "all") {
    content = listGroups(groups);
    if (allTabs.length === 0) emptyText = "No open tabs.";
  } else if (view !== "sessions") {
    content = [groupPage(view, groups[view] || [])];
    if (!groups[view]) emptyText = "Nothing here yet. Open All tabs and drag a tab onto this group.";
  }

  byId("tab-groups").replaceChildren(...content);
  byId("empty-message").hidden = !emptyText;
  byId("empty-message").textContent = emptyText;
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

async function loadSessions() {
  const sessions = await readVault("sessions", []);
  // Newest first, keeping each session's stored position for deletion
  byId("saved-sessions").replaceChildren(...sessions.map(sessionItem).reverse());
  byId("session-count").textContent = sessions.length;
  byId("sessions-empty").hidden = sessions.length > 0;
}

async function changeSessions(change) {
  try {
    await updateVault("sessions", [], change);
    await loadSessions();
  } catch (e) {
    alert("Your sessions couldn't be saved. Please try again.");
  }
}

async function saveSession(name) {
  const tabs = await chrome.tabs.query({});
  const urls = tabs.map((tab) => tab.url).filter(Boolean);
  const session = { name, urls, timestamp: new Date().toISOString() };
  await changeSessions((sessions) => [...sessions, session]);
}

function deleteSession(index) {
  return changeSessions((sessions) => sessions.filter((_, i) => i !== index));
}

// =======================
// DOM WIRING
// =======================

function showView(next) {
  view = next;
  byId("search-box").value = "";
  byId("notice").hidden = true;
  byId("panel-tabs").hidden = view === "sessions";
  byId("panel-sessions").hidden = view !== "sessions";
  byId("tab-scroll").scrollTop = 0;
  renderTabs();
}

// Searching always covers every tab, whichever group is open
function search() {
  if (byId("search-box").value.trim() && view !== "all") {
    view = "all";
    byId("panel-tabs").hidden = false;
    byId("panel-sessions").hidden = true;
  }
  byId("tab-scroll").scrollTop = 0;
  renderTabs();
}

// Reads the user's tabs, so it only runs once they have agreed to that
async function start() {
  try {
    await openVault();
    await migratePlainData();
    await loadGroups();
    await loadSessions();
  } catch (e) {
    console.error("Could not open saved data:", e);
    byId("welcome").hidden = true;
    byId("locked").hidden = false;
    return;
  }
  byId("welcome").hidden = true;
  byId("locked").hidden = true;
  document.body.classList.add("ready");
  refreshTabsAndGroups();
  byId("search-box").focus();
}

function askForConsent() {
  byId("welcome").hidden = false;
  byId("welcome-accept").addEventListener("click", () => {
    chrome.storage.local.set({ dataUseAccepted: new Date().toISOString() }, start);
  });
  byId("welcome-decline").addEventListener("click", () => window.close());
}

document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get({ dataUseAccepted: null }, ({ dataUseAccepted }) => {
    if (dataUseAccepted) start();
    else askForConsent();
  });
  byId("locked-retry").addEventListener("click", start);
  byId("locked-erase").addEventListener("click", () => eraseVault().then(start, start));
  setUpMoveMenu();

  byId("view-sessions").addEventListener("click", () => {
    showView("sessions");
    byId("session-name").focus();
  });
  byId("search-box").addEventListener("input", search);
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
