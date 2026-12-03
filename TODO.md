# VKxd Launcher — WPF maintenance notes

This checklist describes the current `native-windows` implementation. It is not a claim that every UI path has been exercised by CI.

## Implemented in the current branch

- [x] Native C# / WPF desktop UI in Brazilian Portuguese; no Electron, Chromium, HTML, or WebView.
- [x] Empty-by-default local game library with manual `.exe` selection; removing a library entry does not delete the executable.
- [x] Favorites, search/sort, most-recent launch time, per-game profiles, and local persistence.
- [x] Local WMI inventory and clearly labeled heuristic recommendations; no invented VRAM, Vulkan, compatibility, stability, or performance claims.
- [x] Public GitHub/GitLab release metadata lookup and manually added public HTTPS sources; versions come from repository tags.
- [x] Explicit, separately confirmed DLL apply and restore operations with archive limits, allowlisted DLL names, PE architecture checks, backup/hash state, and conflict preservation.
- [x] Profile assets now record their selected graphics layer; apply is blocked if a saved asset belongs to a different layer or an older profile.
- [x] DXVK HUD/cache/experimental async variables are passed only when starting a game with a DXVK profile; they do not install DLLs or guarantee support.
- [x] Windows workflow runs installer/profile tests, publishes a self-contained executable, and requires a responsive main-window smoke check before uploading an artifact.

## Follow-up work

- [ ] Add automated tests for profile persistence, catalog input validation, and the asset/layer association guard; the current suite primarily covers installer behavior.
- [ ] Expand the Windows UI smoke test beyond window title/responsiveness when a reliable interaction harness is available.
- [ ] Continue visual accessibility review at Windows scaling/DPI settings, including keyboard focus, empty states, and color contrast.
- [ ] Consider a clearly labeled manual API and driver preference only if required; do not infer them or imply verified runtime detection.

## Deliberate non-goals and cautions

The launcher does not install or replace graphics drivers, verify a Vulkan ICD, test games, or guarantee compatibility, stability, or performance. DXVK/VKD3D-Proton and community forks are not implied to support a particular Windows game. DLL modification can violate game terms, trigger anti-cheat, break files, or lead to a suspension or ban; users must confirm that their game publisher permits it.

A passing build or window smoke is not end-to-end evidence for catalog, hardware, persistence, DLL application, or game launching.
