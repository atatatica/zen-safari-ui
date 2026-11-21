# Zen Safari UI

A [Sine](https://github.com/CosmoCreeper/Sine) mod for **Zen Browser** (1.24+) that brings **macOS Tahoe / Safari 26** proportions, Liquid Glass chrome, full-width horizontal group tabs, and URL-hover bookmarks into Zen's workspace and hover-sidebar workflow.

![Zen Safari UI main view](assets/preview-main.png)

## Features

- **Safari 26 Proportions**: 52px top bar, 36px Liquid Glass URL bar & pill capsules, and native macOS concentric webpage corners (`~18px` with `zen.theme.content-element-separation = 8`, optional `26px` window corner radius via `NSConvolutionOverride1`).
- **True Symmetric URL Bar**: Dynamically centered relative to the browser window (`--zs-urlbar-w`, no `transform` so floating URL breakout stays intact), with centered URL text and an integrated reload/stop button inside the bar. Automatically falls back to flexible flow on narrow windows.
- **Unified Pill Capsules & Colored Space Pill**:
  - Left: sidebar toggle pill (`36×36`), colored active workspace pill with click-to-switch space menu, and unified `[‹ | ›]` navigation capsule.
  - Right: unified `[+ | Extensions | Menu]` capsule with seamless inactive-window icon dimming (`:-moz-window-inactive`).
- **Colored macOS Traffic Lights**: Restores active red / yellow / green window controls with Safari 26 edge clearance.
- **Full-Width Horizontal Tabs**: Displays equal-width 28px Safari tab pills across the full bar width for the active tab group (or ungrouped tabs in the current workspace), automatically hidden when only 1 tab is open.
- **Folder-Safe & Space-Scoped URL-Hover Bookmarks**: Reveals `#PersonalToolbar` smoothly only when hovering the URL bar (or while a bookmark folder menu is open), keeping native Zen space-scoped bookmarks and nested folder popups intact.
- **Full-Height Hover Sidebar**: Neutral frosted dark/light sidebar spanning full window height with top clearance for macOS traffic lights, spring reveal transition, and native Zen workspace swipe gesture (`ZenSpacesSwipe`) preserved.

## Screenshots

### Full-Width Horizontal Tabs
![Horizontal group tabs](assets/preview-tabs.png)

### Full-Height Hover Sidebar
![Full-height hover sidebar](assets/preview-sidebar.png)

### URL-Hover Bookmarks Bar
![URL-hover bookmarks bar](assets/preview-bookmarks.png)

## Installation (Sine)

1. Install [Sine](https://github.com/CosmoCreeper/Sine) in Zen Browser.
2. Make sure **Multiple Toolbars** layout is active in Zen settings (`zen.view.use-single-toolbar = false`).
3. Open **Zen Settings -> Sine -> General** and enable **Enable installing JS from unofficial sources** (`sine.allow-unsafe-js = true`).
4. Click **Install from GitHub** / **Add Mod** and enter:
   ```text
   atatatica/zen-safari-ui
   ```
5. Disable conflicting mods if installed (`Safari-like Zen`, `Bookmark Toolbar Tweaks`).
6. Fully restart Zen (`Cmd+Q`).

## Preferences

Configurable under **Zen Settings -> Sine -> Zen Safari UI**:

| Preference | Default | Description |
| --- | --- | --- |
| `mod.zensafari.colored-traffic-lights` | `true` | Colored macOS traffic lights when active |
| `mod.zensafari.window-radius` | `true` | Native macOS 26px window corner radius (`NSConvolutionOverride1`, restart required) |
| `mod.zensafari.top-bar-pills` | `true` | Safari pill capsules, colored workspace pill, and centered URL bar |
| `mod.zensafari.group-tabs` | `true` | Full-width horizontal tabs for active group/workspace (hidden on `<= 1` tab) |
| `mod.zensafari.url-hover-bookmarks` | `true` | Reveal bookmarks bar on URL bar hover with folder & space support |
| `mod.zensafari.full-height-sidebar` | `true` | Full-height hover sidebar with traffic-light clearance |
| `mod.zensafari.sidebar-spring` | `true` | Smooth spring reveal animation for hover sidebar |

## Compatibility

- Tested on **Zen Browser 1.24.1b** on **macOS 26 (Tahoe)**.
- Requires **Multiple Toolbars** mode (`zen.view.use-single-toolbar = false`) and **Compact Mode** for hover sidebar behavior.

## License

[MIT](LICENSE)
