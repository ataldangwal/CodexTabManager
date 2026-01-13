const enableAI = document.getElementById("enable-ai")?.checked;
    console.log("AI toggle is", enableAI);
async function getAIGroupName(tabs, fallbackName) {
    const enableAI = document.getElementById("enable-ai")?.checked;
    console.log("AI toggle is", enableAI); // inside getAIGroupName()

    if (!enableAI || tabs.length === 0) return fallbackName;
  
    const titles = tabs.map(tab => tab.title).join("\n");
    const prompt = `You are a helpful browser assistant. Suggest a short, relevant name (max 5 words) for the following open browser tabs:\n\n${titles}`;
  
    const payload = {
      model: "openai/gpt-3.5-turbo",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 20,
      temperature: 0.5
    };
  
    const headers = {
      "Authorization": "Bearer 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",
      "Content-Type": "application/json"
    };
  
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers,
          body: JSON.stringify(payload)
        });
  
        const data = await response.json();
        const aiName = data?.choices?.[0]?.message?.content?.trim();
        if (aiName) return aiName;
      } catch (err) {
        console.warn(`AI naming failed on attempt ${attempt}:`, err);
      }
    }
  
    return fallbackName;
  }
  

function groupTabs(tabs) {
    const groups = {};
    tabs.forEach(tab => {
      const url = new URL(tab.url);
      const domain = url.hostname;
  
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
        domain.includes("npmjs") || domain.includes("pypi") ||
        domain.includes("mvnrepository") || domain.includes("rubygems")
      ) {
        group = "Package Repos";
      } else if (
        domain.includes("medium.com") || domain.includes("dev.to") ||
        domain.includes("hashnode.dev") || domain.includes("reddit.com")
      ) {
        group = "Tech News";
      } else if (
        domain.includes("codepen") || domain.includes("codesandbox") ||
        domain.includes("replit") || domain.includes("jsfiddle")
      ) {
        group = "Code Sandboxes";
      } else if (
        domain.includes("freecodecamp") || domain.includes("udemy") ||
        domain.includes("coursera") || domain.includes("edx") ||
        domain.includes("w3schools")
      ) {
        group = "Learning";
      } else if (
        domain.includes("postman") || domain.includes("swagger") ||
        domain.includes("rapidapi") || domain.includes("mocky") ||
        domain.includes("insomnia")
      ) {
        group = "API Tools";
      } else if (
        domain.includes("aws") || domain.includes("cloud.google") ||
        domain.includes("azure")
      ) {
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
  
    container.innerHTML = "";
  
    if (Object.keys(groups).length === 0) {
      emptyMessage.style.display = "block";
      return;
    } else {
      emptyMessage.style.display = "none";
    }
  
    const groupMeta = {
      "StackOverflow": { color: "#ffeaa7" },
      "GitHub": { color: "#dfe6e9" },
      "Docs": { color: "#a29bfe" },
      "Package Repos": { color: "#fab1a0" },
      "Tech News": { color: "#ffeaa7" },
      "Code Sandboxes": { color: "#55efc4" },
      "Learning": { color: "#81ecec" },
      "API Tools": { color: "#fdcb6e" },
      "Cloud Platforms": { color: "#dfe6e9" },
      "Others": { color: "#b2bec3" }
    };
  
    for (let groupName in groups) {
      const groupDiv = document.createElement("div");
      groupDiv.className = "group";
  
      const meta = groupMeta[groupName] || groupMeta["Others"];
      groupDiv.style.backgroundColor = meta.color;
  
      // Group title container (title + close button)
      const titleContainer = document.createElement("div");
      titleContainer.className = "group-title";
      titleContainer.style.display = "flex";
      titleContainer.style.justifyContent = "space-between";
      titleContainer.style.alignItems = "center";
  
      const title = document.createElement("strong");
      title.textContent = groupName;
  
      const closeBtn = document.createElement("img");
      closeBtn.src = "https://cdn-icons-png.flaticon.com/512/1828/1828778.png"; // cross icon
      closeBtn.width = 14;
      closeBtn.height = 14;
      closeBtn.className = "delete-icon";
      closeBtn.title = "Close all tabs in this group";
      closeBtn.addEventListener("click", () => {
        const tabsToClose = groups[groupName];
        tabsToClose.forEach(tab => {
          chrome.tabs.remove(tab.id);
        });
      });
  
      titleContainer.appendChild(title);
      titleContainer.appendChild(closeBtn);
      groupDiv.appendChild(titleContainer);
  
      groups[groupName].forEach(tab => {
        const tabDiv = document.createElement("div");
        tabDiv.className = "tab-item";
        tabDiv.innerHTML = `
          <img src="${tab.favIconUrl}" width="16" height="16" style="vertical-align: middle; margin-right: 6px; border-radius: 3px;" />
          <a href="${tab.url}" target="_blank">${tab.title}</a>
        `;
        groupDiv.appendChild(tabDiv);
      });
  
      container.appendChild(groupDiv);
    }
  }
  
  
  
  let allTabs = [];
  
  chrome.tabs.query({}, function (tabs) {
    allTabs = tabs;
    const grouped = groupTabs(tabs);
    displayTabGroups(grouped);
  });
  
  document.getElementById("search-box").addEventListener("input", (e) => {
    const keyword = e.target.value.toLowerCase();
    const filtered = allTabs.filter(tab =>
      tab.title.toLowerCase().includes(keyword) ||
      tab.url.toLowerCase().includes(keyword)
    );
    const grouped = groupTabs(filtered);
    displayTabGroups(grouped);
  });
  
  document.getElementById("save-session").addEventListener("click", () => {
    const sessionName = document.getElementById("session-name").value.trim();
    if (!sessionName) {
      alert("Please enter a session name.");
      return;
    }
  
    chrome.tabs.query({}, tabs => {
      const urls = tabs.map(tab => tab.url);
      const timestamp = new Date().toISOString();
  
      const sessionData = {
        name: sessionName,
        urls: urls,
        timestamp: timestamp
      };
  
      chrome.storage.local.get({ sessions: [] }, result => {
        const updatedSessions = [...result.sessions, sessionData];
        chrome.storage.local.set({ sessions: updatedSessions }, () => {
          document.getElementById("session-name").value = "";
          loadSessions();
        });
      });
    });
  });
  
  function loadSessions() {
    chrome.storage.local.get({ sessions: [] }, result => {
      const list = document.getElementById("saved-sessions");
      list.innerHTML = "";
  
      result.sessions.forEach((session, index) => {
        const li = document.createElement("li");
        li.className = "session-entry";
  
        const sessionLink = document.createElement("span");
        sessionLink.textContent = `${session.name} (${new Date(session.timestamp).toLocaleString()})`;
        sessionLink.className = "session-name";
        sessionLink.addEventListener("click", () => {
          session.urls.forEach(url => chrome.tabs.create({ url }));
        });
  
        const deleteIcon = document.createElement("img");
        deleteIcon.src = "https://cdn-icons-png.flaticon.com/512/1214/1214428.png";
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
    chrome.storage.local.get({ sessions: [] }, result => {
      const updated = result.sessions;
      updated.splice(index, 1);
      chrome.storage.local.set({ sessions: updated }, loadSessions);
    });
  }
  
  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("toggle-session-input").addEventListener("click", () => {
      const inputGroup = document.getElementById("session-input-group");
      inputGroup.style.display = inputGroup.style.display === "none" ? "block" : "none";
    });
  
    document.getElementById("cancel-session").addEventListener("click", () => {
      document.getElementById("session-name").value = "";
      document.getElementById("session-input-group").style.display = "none";
    });
  
    loadSessions();
  });
  
  document.addEventListener("DOMContentLoaded", () => {
    const aiToggle = document.getElementById("enable-ai");
  
    if (aiToggle) {
      aiToggle.addEventListener("change", () => {
        const enabled = aiToggle.checked;
        console.log("AI Grouping toggled:", enabled);
        // You can later trigger refresh or re-grouping here
      });
    }
  });
  