# VKxd Launcher — WPF technical notes

These notes describe the `native-windows` source branch. They distinguish implemented behavior from unverified runtime support; a successful compile or window smoke is not evidence of game compatibility.

## Application architecture

The desktop client is C# / WPF targeting .NET 10 for Windows. XAML provides the UI; the application does not embed Electron, Chromium, HTML, or a WebView. The interface is Brazilian Portuguese. Library, source catalog, profiles, and installer state are stored locally under `%LOCALAPPDATA%\VKxd\Launcher`.

The library starts empty. The user selects `.exe` files manually. Removing a library record does not remove the original executable. The application keeps one most-recent launch timestamp per game rather than a multi-event history log.

## Local hardware inventory

Hardware details are queried through Windows Management Instrumentation (WMI). The application reports the fields actually returned by the system and does not estimate dedicated VRAM from shared memory. The Jasper Lake label is inferred only for a CPU model matching Intel N5100. GPU filtering is based on model-name heuristics and should not be treated as authoritative device classification.

Recommendations are informational heuristics. They do not test Vulkan, drivers, a game's API, compatibility, stability, or performance.

## Public catalog and profiles

The catalog queries public GitHub/GitLab release APIs over HTTPS. Release tags and assets come from those APIs; the app does not invent version numbers. Release metadata lookup is distinct from downloading or applying a package. User-added sources are limited to supported public repository URL forms.

DXVK HUD, async, and state-cache options are per-game preferences. When launching a game, the app can pass `DXVK_HUD=fps`, `DXVK_ASYNC=1`, and `DXVK_STATE_CACHE=1` according to the selected DXVK profile. These variables do not install DLLs or guarantee that a selected build recognizes them. They are not passed as DXVK options for VKD3D-Proton.

A release asset must be associated with a game's profile before an explicit apply action. The selected graphics layer and asset association must remain consistent; a stale association must be reselected before applying. Review the layer association logic when changing profile or catalog flows.

## Applying and restoring packages

DLL application and restoration are separate, user-confirmed operations. Download size is bounded; archive formats and expanded-entry/size limits are constrained; archive paths are checked against traversal; executable PE architecture is inspected; and only an explicit allowlist of DLL names is eligible for the game's directory. SHA-256 is checked when published by the release source, but a hash does not establish that a binary is safe.

Existing files are backed up and local install state records hashes. During update or restoration, files changed since the launcher's last recorded operation are treated as conflicts and preserved rather than overwritten automatically. These mechanisms reduce accidental overwrites; they do not prove a third-party package is benign or compatible.

Replacing game DLLs can break a game, violate its terms, trigger anti-cheat, or lead to suspension or a ban. Users must confirm that their game publisher permits the change, and should not apply layers to protected games unless explicitly allowed.

## Build and verification

The project targets `net10.0-windows` and uses WPF. The native Windows Actions workflow runs unit tests, builds/publishes the application, and checks that the main window appears with the expected title and answers a `WM_NULL` responsiveness probe. This smoke gate does not exercise every control or establish runtime behavior for catalog, hardware, profile persistence, DLL operations, or games.

See [`README.md`](README.md) for build commands, workflow artifact details, and user-facing limitations. The branch does not include a repository-wide license; dependencies retain their upstream licenses.
