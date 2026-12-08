// Zen Safari UI — privileged chrome script for browser.xhtml (v1.3.9)
// Variant B (Safari 26 52px/36px/28px + reload inside URL + centered URL):
// - Restores native Zen content separation and optional macOS 26px window corner radius
// - Symmetrically centers URL bar on wide/fullscreen windows when clearance allows
// - Hides horizontal tab strip when active group/workspace has <= 1 tab
// - Mounts colored workspace pill, inner URL reload/stop button, right "+" pill,
//   full-width horizontal tabs, folder-safe URL-hover bookmarks, and sidebar header.

const TAG = "[Zen Safari UI]";
const PREF_PREFIX = "mod.zensafari.";
const PREF_DEFS = {
  "colored-traffic-lights": "zensafari-no-traffic-lights",
  "top-bar-pills": "zensafari-no-pills",
  "group-tabs": "zensafari-no-group-tabs",
  "url-hover-bookmarks": "zensafari-no-bookmarks",
  "full-height-sidebar": "zensafari-no-sidebar",
  "sidebar-spring": "zensafari-no-spring",
};
const SAFARI_FALLBACK_COLORS = [
  "#9b4dca",
  "#2f7cf6",
  "#2ea868",
  "#e07a1f",
  "#db2777",
  "#0d9488",
];
const SVG_NS = "http://www.w3.org/2000/svg";

function getBool(pref, fallback = true) {
  try {
    return Services.prefs.getBoolPref(pref, fallback);
  } catch {
    return fallback;
  }
}

function makeSvg(viewBox, paths, attrs = {}) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("fill", attrs.fill || "none");
  if (attrs.stroke !== undefined) svg.setAttribute("stroke", attrs.stroke);
  else if (!attrs.fill) svg.setAttribute("stroke", "currentColor");
  if (attrs.strokeWidth) svg.setAttribute("stroke-width", String(attrs.strokeWidth));
  if (attrs.strokeLinecap) svg.setAttribute("stroke-linecap", attrs.strokeLinecap);
  if (attrs.strokeLinejoin) svg.setAttribute("stroke-linejoin", attrs.strokeLinejoin);
  if (attrs.cls) svg.setAttribute("class", attrs.cls);

  for (const spec of paths) {
    const el = document.createElementNS(SVG_NS, spec.tag || "path");
    for (const [k, v] of Object.entries(spec)) {
      if (k !== "tag") el.setAttribute(k, String(v));
    }
    svg.appendChild(el);
  }
  return svg;
}

function rgbArrayToHex(c) {
  if (!Array.isArray(c) || c.length < 3) return null;
  const r = Math.max(0, Math.min(255, Math.round(Number(c[0]) || 0)));
  const g = Math.max(0, Math.min(255, Math.round(Number(c[1]) || 0)));
  const b = Math.max(0, Math.min(255, Math.round(Number(c[2]) || 0)));
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const scale = lum > 0.62 ? 0.58 : lum < 0.08 ? 1.8 : 1;
  const clamp = (v) => Math.max(18, Math.min(230, Math.round(v * scale)));
  const toHex = (v) => v.toString(16).padStart(2, "0");
  return `#${toHex(clamp(r))}${toHex(clamp(g))}${toHex(clamp(b))}`;
}

function resolveWorkspaceColor(ws, index) {
  const colors = ws?.theme?.gradientColors;
  if (Array.isArray(colors) && colors.length > 0) {
    const primary = colors.find((item) => item?.isPrimary) || colors[0];
    if (Array.isArray(primary?.c)) {
      const hex = rgbArrayToHex(primary.c);
      if (hex) return hex;
    } else if (typeof primary?.c === "string" && primary.c.startsWith("#")) {
      return primary.c;
    }
  }
  return SAFARI_FALLBACK_COLORS[index % SAFARI_FALLBACK_COLORS.length];
}

function boot() {
  if (window.__zenSafariUIInitialized) return;
  window.__zenSafariUIInitialized = true;

  const root = document.documentElement;
  const cleanups = [];

  // 0. Native macOS corner radius + restore native Zen separation (rounded webpage corners)
  function syncWindowRadius() {
    try {
      if (Services.appinfo.OS === "Darwin") {
        const enabled = getBool(PREF_PREFIX + "window-radius", true);
        if (enabled) {
          root.style.setProperty("--safari-window-radius", "26px");
          root.setAttribute("safari-window-radius", "26");
        } else {
          root.style.removeProperty("--safari-window-radius");
          root.removeAttribute("safari-window-radius");
        }

        const desiredToken = enabled ? "26" : "default";
        const appliedPref = PREF_PREFIX + "_applied-window-radius";
        let lastApplied = "";
        try {
          lastApplied = Services.prefs.getStringPref(appliedPref, "");
        } catch {}

        if (lastApplied !== desiredToken) {
          const file = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
          file.initWithPath("/usr/bin/defaults");
          if (file.exists()) {
            const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
            proc.init(file);
            const args = enabled
              ? ["write", "app.zen-browser.zen", "NSConvolutionOverride1", "-float", "26"]
              : ["delete", "app.zen-browser.zen", "NSConvolutionOverride1"];
            proc.run(false, args, args.length);
            Services.prefs.setStringPref(appliedPref, desiredToken);
          }
        }
      }
      if (Services.prefs.getIntPref("zen.theme.content-element-separation", 8) === 0) {
        Services.prefs.clearUserPref("zen.theme.content-element-separation");
      }
    } catch (e) {
      console.warn(TAG, "window-radius / separation sync failed:", e);
    }
  }

  // 1. Sync preferences -> disable attributes + colored traffic light pref
  function syncPrefs() {
    for (const [key, disableAttr] of Object.entries(PREF_DEFS)) {
      const enabled = getBool(PREF_PREFIX + key, true);
      if (enabled) {
        root.removeAttribute(disableAttr);
      } else {
        root.setAttribute(disableAttr, "true");
      }
    }
    syncWindowRadius();
    if (getBool(PREF_PREFIX + "colored-traffic-lights", true)) {
      try {
        if (Services.prefs.getBoolPref("zen.widget.mac.mono-window-controls", true)) {
          Services.prefs.setBoolPref("zen.widget.mac.mono-window-controls", false);
        }
      } catch (e) {
        console.warn(TAG, "mono-window-controls pref update failed:", e);
      }
    }
  }

  try {
    syncPrefs();
    const prefObserver = {
      observe() {
        syncPrefs();
        scheduleRender();
      },
    };
    Services.prefs.addObserver(PREF_PREFIX, prefObserver);
    cleanups.push(() => Services.prefs.removeObserver(PREF_PREFIX, prefObserver));
  } catch (e) {
    console.error(TAG, "pref observer failed:", e);
  }

  const navBar = document.getElementById("nav-bar");
  const navBarTarget = document.getElementById("nav-bar-customization-target");
  const navbarContainer = document.getElementById("zen-appcontent-navbar-container");
  const urlbarContainer = document.getElementById("urlbar-container");
  const urlbar = document.getElementById("urlbar");
  const personalToolbar = document.getElementById("PersonalToolbar");
  const titlebar = document.getElementById("titlebar");
  const tabsContainer = document.getElementById("tabbrowser-tabs");

  if (!navBar || !navbarContainer) {
    console.warn(TAG, "Navbar containers unavailable, skipping UI mount");
    return;
  }

  // 2. Inject Colored Space Pill + Popover Menu before #nav-bar-customization-target
  let spacePill = document.getElementById("safari-space-pill");
  let spaceMenu = document.getElementById("safari-space-menupopup");
  try {
    if (!spacePill) {
      spacePill = document.createXULElement("toolbarbutton");
      spacePill.id = "safari-space-pill";
      spacePill.className = "chromeclass-toolbar-additional";
      spacePill.setAttribute("skipintoolbarset", "true");
      spacePill.setAttribute("tooltiptext", "Switch space");

      const iconSlot = document.createElement("span");
      iconSlot.className = "safari-space-icon";

      const labelSlot = document.createElement("span");
      labelSlot.className = "safari-space-label";

      const chevron = makeSvg(
        "0 0 16 16",
        [{ d: "M4.5 6.2L8 9.7l3.5-3.5" }],
        { cls: "safari-space-chevron", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }
      );

      spacePill.append(iconSlot, labelSlot, chevron);

      if (navBarTarget) {
        navBarTarget.before(spacePill);
      } else {
        navBar.prepend(spacePill);
      }

      const mainPopupSet = document.getElementById("mainPopupSet") || document.body;
      spaceMenu = document.createXULElement("menupopup");
      spaceMenu.id = "safari-space-menupopup";
      mainPopupSet.appendChild(spaceMenu);

      spacePill.addEventListener("click", (e) => {
        e.stopPropagation();
        populateSpaceMenu();
        spaceMenu.openPopup(spacePill, "after_start", 0, 4, false, false);
      });
    }
  } catch (e) {
    console.error(TAG, "spacePill mount failed:", e);
  }

  function populateSpaceMenu() {
    if (!spaceMenu || !window.gZenWorkspaces) return;
    spaceMenu.replaceChildren();
    const spaces = window.gZenWorkspaces.getWorkspaces?.() || [];
    const activeId = window.gZenWorkspaces.activeWorkspace;
    spaces.forEach((ws, idx) => {
      let item;
      if (typeof window.gZenWorkspaces.generateMenuItemForWorkspace === "function") {
        item = window.gZenWorkspaces.generateMenuItemForWorkspace(ws);
      } else {
        item = document.createXULElement("menuitem");
        item.setAttribute("label", ws.name || `Space ${idx + 1}`);
        item.setAttribute("type", "radio");
        if (ws.uuid === activeId) item.setAttribute("checked", "true");
      }
      item.addEventListener("command", () => {
        window.gZenWorkspaces.changeWorkspaceWithID?.(ws.uuid);
      });
      spaceMenu.appendChild(item);
    });
  }

  function updateSpacePill() {
    if (!spacePill) return;
    const gZW = window.gZenWorkspaces;
    const spaces = gZW?.getWorkspaces?.() || [];
    const ws =
      gZW?.getActiveWorkspace?.() ||
      gZW?.getActiveWorkspaceFromCache?.() ||
      spaces[0] ||
      null;

    const idx = ws ? Math.max(0, spaces.findIndex((s) => s.uuid === ws.uuid)) : 0;
    const color = resolveWorkspaceColor(ws, idx);
    root.style.setProperty("--safari-space-color", color);
    spacePill.hidden = false;

    const iconSlot = spacePill.querySelector(".safari-space-icon");
    const labelSlot = spacePill.querySelector(".safari-space-label");
    if (labelSlot) labelSlot.textContent = ws?.name || "Space";

    if (iconSlot) {
      iconSlot.replaceChildren();
      if (ws?.icon && ws.icon.endsWith(".svg")) {
        const img = document.createElement("img");
        img.src = ws.icon;
        iconSlot.appendChild(img);
      } else if (ws?.icon && ws.icon.trim() !== "") {
        iconSlot.textContent = ws.icon;
      } else {
        iconSlot.appendChild(
          makeSvg(
            "0 0 16 16",
            [
              { tag: "circle", cx: 8, cy: 5.5, r: 2.4 },
              { d: "M3.6 13.2c.8-2.1 2.4-3.1 4.4-3.1s3.6 1 4.4 3.1" },
            ],
            { strokeWidth: 1.6, strokeLinecap: "round" }
          )
        );
      }
    }
  }

  // 3. Inject Reload / Stop Button inside right edge of #urlbar (Variant B)
  try {
    const urlInputContainer = urlbar?.querySelector(".urlbar-input-container");
    if (urlInputContainer && !document.getElementById("safari-url-reload-btn")) {
      const reloadBtn = document.createElement("button");
      reloadBtn.type = "button";
      reloadBtn.id = "safari-url-reload-btn";
      reloadBtn.setAttribute("tabindex", "-1");
      reloadBtn.title = "Reload page";

      const stopButton = document.getElementById("stop-button");
      const reloadButton = document.getElementById("reload-button");

      const updateReloadIcon = () => {
        const isLoading = Boolean(
          stopButton &&
          !stopButton.hidden &&
          !stopButton.hasAttribute("disabled")
        );
        reloadBtn.replaceChildren(
          makeSvg(
            "0 0 16 16",
            isLoading
              ? [{ d: "M4 4l8 8M12 4l-8 8" }]
              : [
                  { d: "M13 8a5 5 0 11-1.4-3.4" },
                  { d: "M13 2.5v2.6h-2.6" },
                ],
            { strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }
          )
        );
        reloadBtn.firstChild.style.width = "14px";
        reloadBtn.firstChild.style.height = "14px";
        reloadBtn.title = isLoading ? "Stop loading" : "Reload page";
      };

      updateReloadIcon();

      reloadBtn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      reloadBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isLoading = Boolean(
          stopButton &&
          !stopButton.hidden &&
          !stopButton.hasAttribute("disabled")
        );
        if (isLoading) {
          if (typeof window.BrowserStop === "function") window.BrowserStop();
          else stopButton?.click();
        } else if (window.BrowserCommands?.reloadOrDuplicate) {
          window.BrowserCommands.reloadOrDuplicate(e);
        } else if (typeof window.BrowserReload === "function") {
          window.BrowserReload();
        } else {
          reloadButton?.click();
        }
      });

      urlInputContainer.appendChild(reloadBtn);

      if (stopButton) {
        const stopMo = new MutationObserver(updateReloadIcon);
        stopMo.observe(stopButton, { attributes: true, attributeFilter: ["hidden", "disabled"] });
        cleanups.push(() => stopMo.disconnect());
      }
    }
  } catch (e) {
    console.error(TAG, "url reload button mount failed:", e);
  }

  // 3b. Suppress compact sidebar flash on horizontal tab bar actions
  let groupTabsBar = document.getElementById("safari-group-tabs");
  let suppressSidebarFlashUntil = 0;

  function suppressSidebarFlash(ms = 500) {
    suppressSidebarFlashUntil = Math.max(suppressSidebarFlashUntil, Date.now() + ms);
  }

  function shouldSuppressSidebarFlash() {
    if (Date.now() < suppressSidebarFlashUntil) {
      return true;
    }
    const bar = groupTabsBar || document.getElementById("safari-group-tabs");
    const selectedTab = window.gBrowser?.selectedTab;
    return (
      !root.hasAttribute("zensafari-no-group-tabs") &&
      Boolean(bar) &&
      !bar.hasAttribute("data-empty") &&
      !selectedTab?.hasAttribute("zen-essential") &&
      !selectedTab?.hasAttribute("zen-empty-tab")
    );
  }

  try {
    const cm = window.gZenCompactModeManager;
    if (cm && typeof cm.flashSidebarIfNecessary === "function") {
      const origFlashSidebarIfNecessary = cm.flashSidebarIfNecessary.bind(cm);
      const wrappedFlashSidebarIfNecessary = function (aInstant = false) {
        if (!aInstant && shouldSuppressSidebarFlash()) {
          return;
        }
        return origFlashSidebarIfNecessary(aInstant);
      };
      cm.flashSidebarIfNecessary = wrappedFlashSidebarIfNecessary;
      cleanups.push(() => {
        if (cm.flashSidebarIfNecessary === wrappedFlashSidebarIfNecessary) {
          cm.flashSidebarIfNecessary = origFlashSidebarIfNecessary;
        }
      });
    }
  } catch (e) {
    console.warn(TAG, "compact flash guard failed:", e);
  }

  // 4. Inject Top-Right "+" New Tab Pill using .before()
  try {
    let topNewTabBtn = document.getElementById("safari-new-tab-btn");
    if (!topNewTabBtn) {
      topNewTabBtn = document.createXULElement("toolbarbutton");
      topNewTabBtn.id = "safari-new-tab-btn";
      topNewTabBtn.className = "chromeclass-toolbar-additional";
      topNewTabBtn.setAttribute("skipintoolbarset", "true");
      topNewTabBtn.setAttribute("tooltiptext", "New Tab");
      const svgIcon = makeSvg(
        "0 0 16 16",
        [{ d: "M8 3.2v9.6M3.2 8h9.6" }],
        { strokeWidth: 1.7, strokeLinecap: "round" }
      );
      svgIcon.style.width = "15px";
      svgIcon.style.height = "15px";
      topNewTabBtn.appendChild(svgIcon);

      topNewTabBtn.addEventListener("click", (e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        suppressSidebarFlash();
        if (window.BrowserCommands?.openTab) {
          window.BrowserCommands.openTab();
        } else {
          window.gBrowser?.addTrustedTab?.("about:newtab");
        }
      });

      const rightAnchor =
        document.getElementById("unified-extensions-button") ||
        document.getElementById("PanelUI-button");
      if (rightAnchor) {
        rightAnchor.before(topNewTabBtn);
      } else {
        navBar.appendChild(topNewTabBtn);
      }
    }
  } catch (e) {
    console.error(TAG, "topNewTabBtn mount failed:", e);
  }

  // 5. Inject Full-Width Horizontal Group Tabs Row (#safari-group-tabs)
  try {
    if (!groupTabsBar) {
      groupTabsBar = document.createElement("div");
      groupTabsBar.id = "safari-group-tabs";
      groupTabsBar.setAttribute("data-empty", "true");
      navBar.after(groupTabsBar);
    }
  } catch (e) {
    console.error(TAG, "groupTabsBar mount failed:", e);
  }

  let tabContextMenuReady = false;
  let tabContextMenuReadyPromise = null;

  function ensureTabContextMenuReady() {
    const menu = document.getElementById("tabContextMenu");
    if (!menu) return Promise.resolve();
    try {
      window.gBrowser?.translateTabContextMenu?.();
    } catch (e) {
      console.warn(TAG, "translateTabContextMenu failed:", e);
    }
    const hasLazy = Boolean(menu.querySelector("[data-lazy-l10n-id]"));
    if (!tabContextMenuReadyPromise || hasLazy) {
      tabContextMenuReadyPromise = Promise.resolve(
        document.l10n?.translateFragment?.(menu)
      )
        .then(() => {
          tabContextMenuReady = true;
        })
        .catch(() => {});
    }
    return tabContextMenuReadyPromise;
  }

  ensureTabContextMenuReady();
  if (groupTabsBar) {
    const onBarWarmup = () => ensureTabContextMenuReady();
    groupTabsBar.addEventListener("mouseenter", onBarWarmup, { once: true });
    cleanups.push(() => groupTabsBar.removeEventListener("mouseenter", onBarWarmup));
  }

  function getGroupTabsList() {
    const gB = window.gBrowser;
    if (!gB) return [];

    const selected = gB.selectedTab;
    let group = selected?.group || null;
    if (group?.hasAttribute?.("split-view-group")) {
      group = group.group || group;
    }

    if (group) {
      const items = group.allItems || group.tabs || [];
      return Array.from(items).filter(
        (el) =>
          el?.localName === "tab" &&
          !el.closing &&
          !el.hasAttribute("zen-empty-tab")
      );
    }

    const activeWsId = window.gZenWorkspaces?.activeWorkspace;
    return Array.from(gB.tabs || []).filter((tab) => {
      if (!tab || tab.closing || tab.hidden) return false;
      if (tab.hasAttribute("zen-empty-tab") || tab.hasAttribute("zen-essential")) return false;
      if (tab.group) return false;
      if (activeWsId && tab.getAttribute("zen-workspace-id") !== activeWsId) return false;
      return true;
    });
  }

  function renderHorizontalTabs() {
    if (!groupTabsBar || !window.gBrowser) return;
    const tabs = getGroupTabsList();
    // Hide horizontal bar when <= 1 tab in active group/workspace (avoid duplicating URL bar)
    if (tabs.length <= 1) {
      groupTabsBar.setAttribute("data-empty", "true");
      groupTabsBar.replaceChildren();
      return;
    }
    groupTabsBar.removeAttribute("data-empty");

    const frag = document.createDocumentFragment();
    const selectedTab = window.gBrowser.selectedTab;

    for (const tab of tabs) {
      const isActive = tab === selectedTab;
      const isPending = tab.hasAttribute("pending");
      const soundPlaying = tab.hasAttribute("soundplaying");
      const muted = tab.hasAttribute("muted");

      const pill = document.createElement("div");
      pill.tab = tab;
      pill.className = `safari-htab${isActive ? " is-active" : ""}`;
      if (isPending) pill.setAttribute("data-pending", "true");
      pill.title = tab.label || "";

      const center = document.createElement("div");
      center.className = "safari-htab-center";

      const imgSrc = tab.getAttribute("image") || tab.image;
      if (imgSrc) {
        const img = document.createElement("img");
        img.className = "safari-htab-icon";
        img.src = imgSrc;
        center.appendChild(img);
      } else {
        const fallbackIcon = makeSvg(
          "0 0 16 16",
          [
            { tag: "circle", cx: 8, cy: 8, r: 5.5 },
            { d: "M2.8 8h10.4M8 2.5c1.6 1.7 1.6 9.3 0 11" },
          ],
          { cls: "safari-htab-icon", strokeWidth: 1.4 }
        );
        center.appendChild(fallbackIcon);
      }

      const title = document.createElement("span");
      title.className = "safari-htab-title";
      title.textContent = tab.label || "New Tab";
      center.appendChild(title);

      const actions = document.createElement("div");
      actions.className = "safari-htab-actions";

      if (soundPlaying || muted) {
        const audioBtn = document.createElement("button");
        audioBtn.type = "button";
        audioBtn.className = "safari-htab-audio";
        audioBtn.title = muted ? "Unmute tab" : "Mute tab";
        const audioSvg = makeSvg(
          "0 0 16 16",
          muted
            ? [
                { d: "M3 6.5h2.4L9 3.5v9l-3.6-3H3v-3z" },
                { d: "M11.2 6l2.6 4M13.8 6l-2.6 4" },
              ]
            : [
                { d: "M3 6.5h2.4L9 3.5v9l-3.6-3H3v-3z" },
                { d: "M11.4 5.5a3.5 3.5 0 010 5" },
              ],
          { strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" }
        );
        audioSvg.style.width = "12px";
        audioSvg.style.height = "12px";
        audioBtn.appendChild(audioSvg);
        audioBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          tab.toggleMuteAudio?.();
          scheduleRender();
        });
        actions.appendChild(audioBtn);
      }

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "safari-htab-close";
      closeBtn.title = "Close tab";
      const closeSvg = makeSvg(
        "0 0 12 12",
        [{ d: "M3 3l6 6M9 3l-6 6" }],
        { strokeWidth: 1.6, strokeLinecap: "round" }
      );
      closeSvg.style.width = "10px";
      closeSvg.style.height = "10px";
      closeBtn.appendChild(closeSvg);
      closeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        suppressSidebarFlash();
        window.gBrowser.removeTab?.(tab, { animate: true });
      });
      actions.appendChild(closeBtn);

      pill.append(center, actions);

      pill.addEventListener("click", () => {
        if (window.gBrowser.selectedTab !== tab) {
          suppressSidebarFlash();
          window.gBrowser.selectedTab = tab;
        }
      });
      pill.addEventListener("auxclick", (e) => {
        if (e.button === 1) {
          e.preventDefault();
          suppressSidebarFlash();
          window.gBrowser.removeTab?.(tab, { animate: true });
        }
      });
      pill.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const tabContextMenu = document.getElementById("tabContextMenu");
        if (!tabContextMenu) return;
        const screenX = e.screenX;
        const screenY = e.screenY;
        try {
          if (e.target) e.target.tab = tab;
          if (e.originalTarget && e.originalTarget !== e.target) {
            e.originalTarget.tab = tab;
          }
          if (e.composedTarget && e.composedTarget !== e.target) {
            e.composedTarget.tab = tab;
          }
        } catch {}
        try {
          window.gBrowser?.translateTabContextMenu?.();
        } catch {}

        const openMenu = () => {
          if (tabContextMenu.state === "open" || tabContextMenu.state === "showing") {
            tabContextMenu.hidePopup();
          }
          if (screenX || screenY) {
            tabContextMenu.openPopupAtScreen(screenX, screenY, true, e);
          } else {
            tabContextMenu.openPopup(pill, "after_start", 0, 4, true, false, e);
          }
        };

        if (tabContextMenuReady && !tabContextMenu.querySelector("[data-lazy-l10n-id]")) {
          openMenu();
        } else {
          ensureTabContextMenuReady().then(openMenu);
        }
      });

      frag.appendChild(pill);
    }

    groupTabsBar.replaceChildren(frag);
  }

  // 6. Full-Height Hover Sidebar Header (Native Traffic Lights Clearance + Pin Toggle)
  try {
    if (titlebar && !document.getElementById("safari-sidebar-header")) {
      const sbHeader = document.createElement("div");
      sbHeader.id = "safari-sidebar-header";

      const pinBtn = document.createElement("button");
      pinBtn.type = "button";
      pinBtn.id = "safari-sb-pin";
      pinBtn.title = "Pin / hide sidebar";
      const pinSvg = makeSvg(
        "0 0 16 16",
        [
          { tag: "rect", x: 1.8, y: 2.5, width: 12.4, height: 11, rx: 2.2 },
          { tag: "line", x1: 6, y1: 2.5, x2: 6, y2: 13.5 },
        ],
        { strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" }
      );
      pinSvg.style.width = "14px";
      pinSvg.style.height = "14px";
      pinBtn.appendChild(pinSvg);
      pinBtn.addEventListener("click", (e) => {
        if (e.shiftKey && window.gZenCompactModeManager?.toggle) {
          window.gZenCompactModeManager.toggle();
        } else {
          window.gZenCompactModeManager?.toggleSidebar?.();
        }
      });

      sbHeader.appendChild(pinBtn);

      const toolbarBg = titlebar.querySelector("#zen-toolbar-background");
      if (toolbarBg) {
        toolbarBg.after(sbHeader);
      } else {
        titlebar.prepend(sbHeader);
      }
    }
  } catch (e) {
    console.error(TAG, "sidebar header mount failed:", e);
  }

  // 7. Folder-Safe & Space-Safe URL-Hover Bookmarks Controller
  let hoverUrl = false;
  let hoverBar = false;
  let openBookmarkPopups = 0;
  let bmCloseTimer = null;

  function applyBookmarksOpenState() {
    const urlbarExtending = urlbar?.hasAttribute("open") || urlbar?.hasAttribute("breakout-extend");
    const hasOpenFolder =
      openBookmarkPopups > 0 ||
      Boolean(personalToolbar?.querySelector?.('toolbarbutton[open="true"]'));

    if (urlbarExtending) {
      root.removeAttribute("safari-bookmarks-open");
      return;
    }
    if (hoverUrl || hoverBar || hasOpenFolder) {
      root.setAttribute("safari-bookmarks-open", "true");
    } else {
      root.removeAttribute("safari-bookmarks-open");
    }
  }

  function scheduleBookmarksClose() {
    clearTimeout(bmCloseTimer);
    bmCloseTimer = setTimeout(applyBookmarksOpenState, 220);
  }

  function isVisibleBox(el) {
    if (!el || el.hidden) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
  }

  function syncUrlbarCentering() {
    if (!urlbarContainer || !navBar) return;
    if (
      root.hasAttribute("zensafari-no-pills") ||
      root.hasAttribute("customizing") ||
      root.getAttribute("zen-single-toolbar") === "true"
    ) {
      root.removeAttribute("safari-urlbar-centered");
      root.style.removeProperty("--zs-urlbar-left");
      return;
    }

    const navRect = navBar.getBoundingClientRect();
    const winW = window.innerWidth || navRect.width;
    if (navRect.width < 100 || winW < 100) return;

    const midX = winW / 2;
    let leftEdgeWin = 8;
    let rightEdgeWin = winW - 8;

    const inspectClusterItem = (el) => {
      if (!el || el === urlbarContainer || el === navBarTarget) return;
      if (el.localName === "toolbarspring" || el.localName === "toolbartabstop") return;
      const r = isVisibleBox(el);
      if (!r || r.width > winW * 0.45) return;
      const cx = (r.left + r.right) / 2;
      if (cx < midX) {
        leftEdgeWin = Math.max(leftEdgeWin, r.right);
      } else {
        rightEdgeWin = Math.min(rightEdgeWin, r.left);
      }
    };

    for (const child of navBar.children) inspectClusterItem(child);
    if (navBarTarget) {
      for (const child of navBarTarget.children) inspectClusterItem(child);
    }

    const leftClearWin = leftEdgeWin + 16;
    const rightClearWin = rightEdgeWin - 16;
    const halfSym = Math.min(midX - leftClearWin, rightClearWin - midX);
    const maxSymW = Math.floor(halfSym * 2);

    if (maxSymW >= 320) {
      const targetW = Math.round(Math.min(720, Math.max(320, Math.min(winW * 0.42, maxSymW))));
      const leftPx = Math.round((midX - targetW / 2 - navRect.left) * 10) / 10;
      root.style.setProperty("--zs-urlbar-w", `${targetW}px`);
      root.style.setProperty("--zs-urlbar-left", `${leftPx}px`);
      root.setAttribute("safari-urlbar-centered", "true");
    } else {
      root.removeAttribute("safari-urlbar-centered");
      root.style.removeProperty("--zs-urlbar-left");
    }
  }

  function syncUrlTextCentering() {
    if (!urlbar) return;
    const inputBox = urlbar.querySelector(".urlbar-input-box");
    if (!inputBox) return;
    const urlRect = urlbar.getBoundingClientRect();
    const boxRect = inputBox.getBoundingClientRect();
    if (urlRect.width < 120 || boxRect.width < 40) return;

    const leftInset = Math.max(0, boxRect.left - urlRect.left);
    const rightInset = Math.max(0, urlRect.right - boxRect.right);
    const diff = rightInset - leftInset;
    const maxPad = Math.max(0, boxRect.width - 140);

    const padStart = diff > 0 ? Math.min(Math.round(diff * 10) / 10, maxPad) : 0;
    const padEnd = diff < 0 ? Math.min(Math.round(-diff * 10) / 10, maxPad) : 0;

    const nextStart = `${padStart}px`;
    const nextEnd = `${padEnd}px`;
    if (urlbar.style.getPropertyValue("--zs-url-pad-start") !== nextStart) {
      urlbar.style.setProperty("--zs-url-pad-start", nextStart);
    }
    if (urlbar.style.getPropertyValue("--zs-url-pad-end") !== nextEnd) {
      urlbar.style.setProperty("--zs-url-pad-end", nextEnd);
    }
  }

  let urlPadRafId = 0;
  function scheduleUrlTextCentering() {
    if (urlPadRafId) return;
    urlPadRafId = window.requestAnimationFrame(() => {
      urlPadRafId = 0;
      try {
        syncUrlTextCentering();
      } catch (e) {
        console.warn(TAG, "syncUrlTextCentering failed:", e);
      }
    });
  }

  function syncSidebarEdge() {
    const toolbox = document.getElementById("navigator-toolbox");
    if (!toolbox) return;
    const bg = document.getElementById("zen-toolbar-background");
    let edge = 252;
    if (bg && bg.offsetWidth > 100) {
      // Compact sidebar floats by --zen-compact-float / 2 (8px) from left edge
      const floatHalf = parseFloat(getComputedStyle(toolbox).getPropertyValue("--zen-compact-float")) / 2 || 8;
      edge = Math.round(bg.offsetWidth + floatHalf);
    } else if (toolbox.offsetWidth > 100) {
      const leftOffset = parseFloat(getComputedStyle(toolbox).left) || 0;
      edge = Math.round(toolbox.offsetWidth + Math.min(0, leftOffset));
    }
    const next = `${edge}px`;
    if (root.style.getPropertyValue("--zs-sidebar-edge") !== next) {
      root.style.setProperty("--zs-sidebar-edge", next);
    }
    if (navBarTarget) {
      const targetLeft = navBarTarget.getBoundingClientRect().left;
      const navPad = Math.max(0, Math.round((edge + 8 - targetLeft) * 10) / 10);
      const nextPad = `${navPad}px`;
      if (root.style.getPropertyValue("--zs-nav-sidebar-pad") !== nextPad) {
        root.style.setProperty("--zs-nav-sidebar-pad", nextPad);
      }
    }
  }

  function syncUrlbarPopoverSlot() {
    if (!urlbarContainer) return;
    const r = urlbarContainer.getBoundingClientRect();
    if (r.width < 120) return;
    root.style.setProperty("--zs-urlbar-pop-left", `${Math.round(r.left * 10) / 10}px`);
    root.style.setProperty("--zs-urlbar-pop-top", `${Math.round(r.top * 10) / 10}px`);
    root.style.setProperty("--zs-urlbar-pop-w", `${Math.round(r.width * 10) / 10}px`);
  }

  function syncNavbarMetrics() {
    const h = Math.round(navBar.getBoundingClientRect().height || 52);
    if (h > 20) root.style.setProperty("--safari-navbar-h", `${h}px`);
    syncSidebarEdge();
    syncUrlbarCentering();
    syncUrlbarPopoverSlot();
    syncUrlTextCentering();
  }

  try {
    syncNavbarMetrics();

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(syncNavbarMetrics);
      ro.observe(navBar);
      if (urlbar) ro.observe(urlbar);
      const toolbox = document.getElementById("navigator-toolbox");
      if (toolbox) ro.observe(toolbox);
      const toolbarBg = document.getElementById("zen-toolbar-background");
      if (toolbarBg) ro.observe(toolbarBg);
      const pageActions = document.getElementById("page-action-buttons");
      if (pageActions) ro.observe(pageActions);
      cleanups.push(() => ro.disconnect());
    }

    const urlInputBoxContainer = urlbar?.querySelector(".urlbar-input-container");
    if (urlInputBoxContainer) {
      const urlContentMo = new MutationObserver(() => scheduleUrlTextCentering());
      urlContentMo.observe(urlInputBoxContainer, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["hidden", "collapsed", "open", "pageproxystate"],
      });
      cleanups.push(() => urlContentMo.disconnect());
    }

    if (navBarTarget) {
      const targetMo = new MutationObserver(() => syncUrlbarCentering());
      targetMo.observe(navBarTarget, { childList: true, attributes: true, attributeFilter: ["hidden", "collapsed"] });
      cleanups.push(() => targetMo.disconnect());
    }

    if (urlbarContainer) {
      const onUrlEnter = () => {
        clearTimeout(bmCloseTimer);
        hoverUrl = true;
        applyBookmarksOpenState();
      };
      const onUrlLeave = () => {
        hoverUrl = false;
        scheduleBookmarksClose();
      };
      urlbarContainer.addEventListener("mouseenter", onUrlEnter);
      urlbarContainer.addEventListener("mouseleave", onUrlLeave);
      cleanups.push(() => {
        urlbarContainer.removeEventListener("mouseenter", onUrlEnter);
        urlbarContainer.removeEventListener("mouseleave", onUrlLeave);
      });
    }

    if (personalToolbar) {
      const onBarEnter = () => {
        clearTimeout(bmCloseTimer);
        hoverBar = true;
        applyBookmarksOpenState();
      };
      const onBarLeave = () => {
        hoverBar = false;
        scheduleBookmarksClose();
      };
      const onPopupShowing = () => {
        clearTimeout(bmCloseTimer);
        openBookmarkPopups++;
        applyBookmarksOpenState();
      };
      const onPopupHidden = () => {
        openBookmarkPopups = Math.max(0, openBookmarkPopups - 1);
        scheduleBookmarksClose();
      };

      personalToolbar.addEventListener("mouseenter", onBarEnter);
      personalToolbar.addEventListener("mouseleave", onBarLeave);
      personalToolbar.addEventListener("popupshowing", onPopupShowing);
      personalToolbar.addEventListener("popuphidden", onPopupHidden);
      cleanups.push(() => {
        personalToolbar.removeEventListener("mouseenter", onBarEnter);
        personalToolbar.removeEventListener("mouseleave", onBarLeave);
        personalToolbar.removeEventListener("popupshowing", onPopupShowing);
        personalToolbar.removeEventListener("popuphidden", onPopupHidden);
      });
    }

    if (urlbar) {
      const urlMo = new MutationObserver(() => {
        applyBookmarksOpenState();
        syncUrlbarPopoverSlot();
      });
      urlMo.observe(urlbar, { attributes: true, attributeFilter: ["open", "breakout-extend", "popover-open", "focused"] });
      cleanups.push(() => urlMo.disconnect());
    }
  } catch (e) {
    console.error(TAG, "bookmarks controller failed:", e);
  }

  // 8. Reactive Re-render Wiring
  let rafId = 0;
  function scheduleRender() {
    if (rafId) return;
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      try {
        updateSpacePill();
        syncNavbarMetrics();
        renderHorizontalTabs();
      } catch (e) {
        console.error(TAG, "render failed:", e);
      }
    });
  }

  const winEvents = [
    "ZenWorkspacesUIUpdate",
    "AfterWorkspacesSessionRestore",
    "ZenWorkspaceDataChanged",
    "TabGrouped",
    "TabUngrouped",
    "TabGroupUpdate",
  ];
  for (const ev of winEvents) {
    window.addEventListener(ev, scheduleRender);
    cleanups.push(() => window.removeEventListener(ev, scheduleRender));
  }

  const tabContainer = window.gBrowser?.tabContainer;
  const tabEvents = ["TabOpen", "TabClose", "TabSelect", "TabAttrModified", "TabMove"];
  if (tabContainer) {
    for (const ev of tabEvents) {
      tabContainer.addEventListener(ev, scheduleRender);
      cleanups.push(() => tabContainer.removeEventListener(ev, scheduleRender));
    }
  }

  if (tabsContainer) {
    const tabsMo = new MutationObserver(() => scheduleRender());
    tabsMo.observe(tabsContainer, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["label", "image", "selected", "soundplaying", "muted", "pending", "zen-empty-tab"],
    });
    cleanups.push(() => tabsMo.disconnect());
  }

  window.setTimeout(scheduleRender, 650);

  window.addEventListener(
    "unload",
    () => {
      clearTimeout(bmCloseTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (urlPadRafId) window.cancelAnimationFrame(urlPadRafId);
      for (const fn of cleanups) {
        try {
          fn();
        } catch {}
      }
    },
    { once: true }
  );

  scheduleRender();
  console.log(TAG, "v1.3.9 mounted successfully");
}

function waitForReady() {
  let tries = 0;
  const timer = window.setInterval(() => {
    tries++;
    if ((window.gBrowser && document.getElementById("nav-bar")) || tries > 50) {
      window.clearInterval(timer);
      if (window.gBrowser && document.getElementById("nav-bar")) {
        boot();
      }
    }
  }, 150);
}

if (document.readyState === "complete") {
  waitForReady();
} else {
  window.addEventListener("load", waitForReady, { once: true });
}
