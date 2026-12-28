# Chrome Web Store listing

Copy each part into the matching field in the developer dashboard.

## Store listing tab

**Name** (comes from the manifest): Tabgrove – Tab Groups & Sessions

**Summary** (comes from the manifest): Sort your open tabs into your own groups, search them all, and save sessions to reopen later.

**Category:** the closest match to workflow, planning or productivity tools

**Language:** English

**Detailed description:**

Tabgrove sorts your open tabs into groups, so you can find the one you need without squinting at a row of tiny icons.

Click the Tabgrove icon to see every open tab, listed by group with its title and site. Common sites are grouped for you, and you can organise the rest your way.

GROUP TABS YOUR WAY
• Make your own groups and drag tabs into them
• Rename any group, including the automatic ones
• Choose to always put a site in the same group

FIND AND SWITCH
• Search every open tab by title or web address
• Click a tab to jump straight to it, even in another window
• Close one tab, a whole group or everything that matches a search

SAVE SESSIONS
• Save all your open tabs under a name
• Reopen them later with one click

PRIVATE BY DESIGN
• Tabgrove reads the titles and web addresses of your open tabs to list, search and group them
• Your groups and sessions, including their web addresses, are encrypted and saved only in your browser
• No account, ads or tracking

Works in light and dark mode.

**Images** (in this folder):
- Store icon: `icons/icon128.png` in the project
- Screenshots: `screenshot-1.png` to `screenshot-5.png` (1280 × 800)
- Small promo tile: `promo-440x280.png`

## Privacy tab

**Single purpose:** Tabgrove organises the user's open browser tabs: it lists them in groups, lets the user search, switch to, move and close them, and saves sets of tabs to reopen later.

**Permission justification, tabs:** Needed to read the titles and web addresses of open tabs so they can be listed, searched and sorted into groups by site, and to save them in a session. This is the extension's main feature.

**Permission justification, storage:** Needed to save the user's groups, group choices and sessions in their browser so they are still there next time.

**Permission justification, unlimitedStorage:** Saved groups and sessions are encrypted, and the key is kept in IndexedDB. This permission exempts it from eviction, so users do not lose access to their saved data. The extension stores only a small amount of data.

**Remote code** (if asked): No. All code is included in the package.

**Data usage:** select web browsing activity or web history, whichever the form offers. Tabgrove reads tab titles and addresses and saves some addresses on the device. Google counts this as handling user data even though nothing is sent anywhere.

**Certifications:** read each one before ticking it. Tabgrove does not sell or transfer data, does not use it for anything unrelated to its single purpose, and does not use it for credit or lending decisions.

**Privacy policy URL:** https://github.com/ataldangwal/CodexTabManager/blob/main/PRIVACY.md
