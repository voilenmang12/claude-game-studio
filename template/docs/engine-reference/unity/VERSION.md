# Unity Engine — Version Reference

Imported by `CLAUDE.md` on every turn: keep it short. Release dates, sources, the full timeline notes and migration
notes live in `release-history.md` (read on demand).

| Field | Value |
|-------|-------|
| **Engine Version** | Unity 6.6 (6000.6.7f1) — supported update release, not LTS; move to 6.7 LTS when it ships |
| **Installed at pin time** | 6000.6.7f1 — matches the pin (probed 2026-11-05: `Unity.exe -version` and `ProjectSettings/ProjectVersion.txt`) |
| **Release Date** | Sep 2026 (6.6); the 6.3 LTS baseline of the other files shipped Dec 2025 |
| **Latest editor on the pinned line** | NOT VERIFIED this run — 6000.6.7f1 is the installed editor |
| **Project Pinned** | 2026-11-05 (re-pinned from 6.3 LTS by `/setup-engine unity`; the 6.3 pin dated 2026-02-13) |
| **Last Docs Verified** | 2026-11-05 (6.4, 6.5, 6.6 what's-new pages and 6.4/6.5/6.6 upgrade guides); 2026-10-17 (release timeline); 2026-02-13 (6.3 baseline in the other files) |
| **LLM Knowledge Cutoff** | May 2025 |

## Knowledge Gap Warning

The model's training covers Unity up to about 2022 LTS; the whole Unity 6 series changed APIs it does not know
(May 2025 is a floor: a newer model may know more). **Before any version-qualified API, check
`breaking-changes.md`, `deprecated-apis.md` and `current-best-practices.md` in this folder.**

This reference can also sit **ahead of the installed editor**: check `Installed at pin time` above before trusting
a version-qualified claim (`NOT DETERMINED` means the gap is unknown, not absent).

## Post-Cutoff Version Timeline

| Version | Release | Risk Level | Status |
|---------|---------|------------|--------|
| 6.0 LTS | Oct 2024 | HIGH | Before the cutoff, still unconfirmed; support ended Oct 2026 |
| 6.1 | Apr 2025 | MEDIUM | Before the cutoff, still unconfirmed |
| 6.2 | Aug 2025 | MEDIUM | Supported Update |
| 6.3 LTS | Dec 2025 | HIGH | LTS until Dec 2027; baseline of the other files |
| 6.4 | Mar 2026 | HIGH | End of life; `EntityId` replaces `InstanceID`, URP Compatibility Mode removed |
| 6.5 | Jun 2026 | HIGH | End of life; Built-In Render Pipeline deprecated, 2D lights and `RenderSprite` |
| 6.6 | Sep 2026 | HIGH | **Pinned**; Play Mode skips domain reload by default for new projects, WebGPU for Web |
| 6.7 | Beta | — | The next LTS; re-pin with `/setup-engine` when it ships |
