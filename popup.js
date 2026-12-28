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

function displayTabGroups(groups) {
  const container = document.getElementById("tab-groups");
  const emptyMessage = document.getElementById("empty-message");

  if (!container) return;

  container.innerHTML = "";

  const groupMeta = {
    StackOverflow: { color: "#ffeaa7" },
    GitHub: { color: "#dfe6e9" },
    Docs: { color: "#a29bfe" },
    "Package Repos": { color: "#fab1a0" },
    "Tech News": { color: "#ffeaa7" },
    "Code Sandboxes": { color: "#55efc4" },
    Learning: { color: "#81ecec" },
    "API Tools": { color: "#fdcb6e" },
    "Cloud Platforms": { color: "#dfe6e9" },
    Others: { color: "#b2bec3" },
  };

  const groupNames = Object.keys(groups);

  if (emptyMessage) {
    emptyMessage.style.display = groupNames.length === 0 ? "block" : "none";
  }

  for (const groupName of groupNames) {
    const groupDiv = document.createElement("div");
    groupDiv.className = "group";

    const meta = groupMeta[groupName] || groupMeta.Others;
    groupDiv.style.borderLeft = `4px solid ${meta.color}`;
    // Title row
    const titleContainer = document.createElement("div");
    titleContainer.className = "group-title";
    titleContainer.style.display = "flex";
    titleContainer.style.justifyContent = "space-between";
    titleContainer.style.alignItems = "center";

    const title = document.createElement("strong");
    title.textContent = groupName;

    const closeBtn = document.createElement("img");
    closeBtn.src = "icons/close.svg";
    closeBtn.width = 14;
    closeBtn.height = 14;
    closeBtn.className = "delete-icon";
    closeBtn.title = "Close all tabs in this group";

    closeBtn.addEventListener("click", () => {
      const tabsToClose = groups[groupName] || [];
      if (tabsToClose.length === 0) {
        return;
      }
      const shouldClose = window.confirm(
        `Close ${tabsToClose.length} tab${tabsToClose.length === 1 ? "" : "s"} in "${groupName}"?`
      );
      if (!shouldClose) {
        return;
      }
      const tabIds = tabsToClose.map((tab) => tab.id).filter((id) => id != null);
      chrome.tabs.remove(tabIds, () => {
        // Reading lastError stops Chrome logging an error if a tab was already gone
        void chrome.runtime.lastError;
        refreshTabsAndGroups();
      });
    });

    titleContainer.appendChild(title);
    titleContainer.appendChild(closeBtn);
    groupDiv.appendChild(titleContainer);

    // Tabs list
    (groups[groupName] || []).forEach((tab) => {
      const tabDiv = document.createElement("div");
      tabDiv.className = "tab-item";

      // Titles and URLs come from websites, so never insert them as HTML
      if (tab.favIconUrl) {
        const favicon = document.createElement("img");
        favicon.src = tab.favIconUrl;
        favicon.alt = "";
        favicon.width = 16;
        favicon.height = 16;
        favicon.style.cssText = "vertical-align: middle; margin-right: 6px; border-radius: 3px;";
        tabDiv.appendChild(favicon);
      }

      const link = document.createElement("a");
      link.href = tab.url || "#";
      link.textContent = tab.title || tab.url || "Untitled";
      link.addEventListener("click", (e) => {
        e.preventDefault();
        switchToTab(tab);
      });
      tabDiv.appendChild(link);

      groupDiv.appendChild(tabDiv);
    });

    container.appendChild(groupDiv);
  }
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

let allTabs = [];

// Shows the tabs that match whatever is in the search box
function renderTabs() {
  const keyword = (document.getElementById("search-box")?.value || "").toLowerCase();
  const filtered = allTabs.filter(
    (tab) =>
      (tab.title || "").toLowerCase().includes(keyword) ||
      (tab.url || "").toLowerCase().includes(keyword)
  );
  displayTabGroups(groupTabs(filtered));
}

function refreshTabsAndGroups() {
  chrome.tabs.query({}, (tabs) => {
    allTabs = tabs || [];
    renderTabs();
  });
}

// =======================
// SESSIONS
// =======================

function loadSessions() {
  chrome.storage.local.get({ sessions: [] }, (result) => {
    const list = document.getElementById("saved-sessions");
    if (!list) return;

    list.innerHTML = "";

    (result.sessions || []).forEach((session, index) => {
      const li = document.createElement("li");
      li.className = "session-entry";

      const sessionLink = document.createElement("span");
      const when = session.timestamp ? new Date(session.timestamp).toLocaleString() : "";
      sessionLink.textContent = `${session.name}${when ? ` (${when})` : ""}`;
      sessionLink.className = "session-name";

      sessionLink.addEventListener("click", () => {
        (session.urls || []).forEach((url) => chrome.tabs.create({ url }));
      });

      const deleteIcon = document.createElement("img");
      deleteIcon.src = "icons/trash.svg";
      deleteIcon.width = 16;
      deleteIcon.height = 16;
      deleteIcon.className = "delete-icon";
      deleteIcon.title = "Delete session";

      deleteIcon.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteSession(index);
      });

      li.appendChild(sessionLink);
      li.appendChild(deleteIcon);
      list.appendChild(li);
    });
  });
}

function deleteSession(index) {
  chrome.storage.local.get({ sessions: [] }, (result) => {
    const updated = [...(result.sessions || [])];
    updated.splice(index, 1);
    chrome.storage.local.set({ sessions: updated }, () => loadSessions());
  });
}

// =======================
// DOM WIRING
// =======================

document.addEventListener("DOMContentLoaded", () => {
  // Initial render
  refreshTabsAndGroups();
  loadSessions();

  // Search
  const searchBox = document.getElementById("search-box");
  if (searchBox) {
    searchBox.addEventListener("input", renderTabs);
  }

  // Search icon focuses the search box
  document.getElementById("btn-focus-search")?.addEventListener("click", () => {
    searchBox?.focus();
  });

  // Save session
  const saveBtn = document.getElementById("save-session");
  if (saveBtn) {
    saveBtn.addEventListener("click", () => {
      const nameEl = document.getElementById("session-name");
      const sessionName = (nameEl?.value || "").trim();

      if (!sessionName) {
        alert("Please enter a session name.");
        return;
      }

      chrome.tabs.query({}, (tabs) => {
        const urls = (tabs || []).map((tab) => tab.url).filter(Boolean);
        const timestamp = new Date().toISOString();

        const sessionData = { name: sessionName, urls, timestamp };

        chrome.storage.local.get({ sessions: [] }, (result) => {
          const updatedSessions = [...(result.sessions || []), sessionData];
          chrome.storage.local.set({ sessions: updatedSessions }, () => {
            if (nameEl) nameEl.value = "";
            loadSessions();
          });
        });
      });
    });
  }

  // Toggle session input
  const toggleBtn = document.getElementById("toggle-session-input");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      const inputGroup = document.getElementById("session-input-group");
      if (!inputGroup) return;

      inputGroup.style.display = inputGroup.style.display === "none" ? "block" : "none";
    });
  }

  // Cancel session
  const cancelBtn = document.getElementById("cancel-session");
  if (cancelBtn) {
    cancelBtn.addEventListener("click", () => {
      const nameEl = document.getElementById("session-name");
      const inputGroup = document.getElementById("session-input-group");
      if (nameEl) nameEl.value = "";
      if (inputGroup) inputGroup.style.display = "none";
    });
  }
});
