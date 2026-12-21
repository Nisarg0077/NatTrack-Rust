# NetTrack Branch & Release Workflow

This repository uses a simple branch workflow so `main` always stays stable and ready for releases.

## Branches

| Branch | Purpose |
| :--- | :--- |
| `main` | Stable, tested release branch. Only receives merges from `dev`. Tags (`vX.Y.Z`) trigger GitHub Releases. |
| `dev` | Integration branch for day-to-day testing. All task branches merge here first. |
| `fix/<topic>` | Bug fixes branched from `dev` (e.g., `fix/rate-estimator-and-ema`). |
| `feat/<topic>` | New features branched from `dev` (e.g., `feat/windows-etw`). |
| `refactor/<topic>` | Cleanup or shared component extractions branched from `dev`. |
| `docs/<topic>` | Documentation updates branched from `dev`. |

## Day-to-Day Task Flow

1. Start from an up-to-date `dev`:
   ```powershell
   git checkout dev
   ```
2. Create a task-specific branch:
   ```powershell
   git checkout -b fix/<short-name>
   ```
3. Make focused changes and commit using Conventional Commits:
   - `feat(scope): ...` — new feature
   - `fix(scope): ...` — bug fix
   - `perf(scope): ...` — performance improvement
   - `refactor(scope): ...` — code restructuring without behavior change
   - `docs: ...` — documentation only
   - `ci: ...` — GitHub Actions workflow changes
   - `chore(release): ...` — version bumps and housekeeping
4. Verify before merging:
   ```powershell
   npm run build
   cargo test --package nettrack-core
   cargo check --package nettrack-app
   ```
5. Merge into `dev` (do not merge straight into `main`):
   ```powershell
   git checkout dev
   git merge --no-ff fix/<short-name> -m "merge: fix/<short-name> into dev"
   ```
6. Update `ISSUES_TRACKER.md` (local, gitignored) as items are completed.

## Release Flow (`dev` → `main`)

Only after testing on Windows and Android:
1. Bump version in:
   - `package.json`
   - `nettrack-core/Cargo.toml`
   - `src-tauri/Cargo.toml`
   - `src-tauri/tauri.conf.json`
2. Merge `dev` into `main` and push `origin main`.
3. Create & push tag `vX.Y.Z` (or run the GitHub Release workflow).
4. Delete merged task branches locally once no longer needed.
