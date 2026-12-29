---
name: release
description: Prepare a new app version - draft the CHANGELOG from PRs merged since the last tag, bump package.json, open the release PR and, once merged, tag it to start the Release workflow.
disable-model-invocation: true
---

# Release

A release is two passes: prepare a release PR, then tag `master` after the user merges it. Pushing the tag runs `.github/workflows/release.yml`, which checks the code, builds the Android APK on EAS (profile `preview`), creates a **draft** GitHub release with the CHANGELOG section and the APK attached, and tests that file. The owner publishes the draft. Never publish it or run `eas` yourself.

## 1. Prepare the release PR

1. Check that `master` is clean and up to date (`git fetch`, `git status`), and that `npm run check` passes.
2. Find the last tag (`git describe --tags --abbrev=0`) and its date (`git log -1 --format=%cI <tag>`).
3. List the PRs merged since then:
   `gh pr list --state merged --base master --search "merged:>=<date>" --json number,title,body`
4. Collect the `Changelog:` lines from each PR description. For a PR without one, draft a line from its title and diff, or leave it out if it isn't user-visible (CI, docs, refactors). Show the list to the user and ask what to change.
5. Propose the next version (patch for fixes only, minor for new features) and ask the user to confirm it.
6. Create `chore/release-vX.Y.Z` from `master`, then:
   - `npm version X.Y.Z --no-git-tag-version` (`app.config.js` reads the version from `package.json`)
   - Append a section at the end of `docs/CHANGELOG.md`, in Spanish, matching the existing ones: `---`, a blank line, `## [X.Y.Z] - YYYY-MM-DD`, then `### Añadido` / `### Cambiado` / `### Corregido` as needed.
   - Remove the released items from `docs/ROADMAP.md`.
7. Show the diff and commit `chore: release vX.Y.Z`.
8. All the Android flows must have passed on the code that is published. On that commit, run `node scripts/nightly.js release`:
   - **Exit code 0:** the last nightly run on `master` is good, and since its commit only documents and the version number have changed. It counts: do not run the flows again. Before pushing, check that `git config core.hooksPath` gives `.githooks`: `npm ci` sets it, and without it the push runs no check. If it does not, run `npm ci`, and stop if it fails.
   - **Any other result, an error included:** with the emulator off, run `npm ci`, so that the flows use the dependencies that will be published. If it fails, stop: the release does not go on. Then run `npm run e2e`, with no arguments and in the background, because it takes about 35 minutes. Nothing else that is heavy at the same time (see the `probar-app` skill). If it ends with any code other than 0, stop: do not push or open the PR, and tell the user which flow failed and why, or that the setup did (code 2, no flow ran). Never repeat it just to get a pass. A fix goes in its own PR, and then the release starts again from the new `master`.
9. With the emulator off, ask before pushing and opening the PR. In its description, give the tested commit and the output of the script, or the result and time of each flow if you ran them.

## 2. Tag after the merge

Once the user says the PR is merged:

1. `git switch master && git pull`, and check that `package.json` has the new version.
2. Check that this is the code the flows tested: `node scripts/nightly.js same-code <tested commit>`. If the exit code is not 0, something else has changed, such as the app, its dependencies or a flow in `.maestro/`, new or edited: run `npm ci` with the emulator off and all the flows again on `master`, with the same rules. If `npm ci` or a flow fails, do not tag.
3. Ask before pushing, then run `git tag -a vX.Y.Z -m "vX.Y.Z"` and `git push origin vX.Y.Z`.
4. Give the user the Actions run link (`gh run list --workflow release.yml --limit 1`). The workflow fails early if the tag doesn't match `package.json` or the CHANGELOG has no section for the version.

## 3. Test the APK and publish

The run builds the APK, leaves it in the draft, and then runs all the flows on that file and the update test: the APK of the last published release, with an expense, and the new one over it. So every published release needs its APK attached, as `gestor-gastos-X.Y.Z.apk`.

- **Green:** give the user the link to the draft (`gh release view vX.Y.Z --json url`). They install the APK on their phone over the app they have, look at the icon, the splash screen and the start-up, and publish the draft themselves.
- **Red:** nothing is published. The summary of the run says what failed and links to the screenshots. Never publish it, and tell the user which case it is:
  - The machine or the network: look first at whether the draft has the APK (`gh release view vX.Y.Z --json isDraft,assets`). Never repeat it just to get a pass.
    - **It has it:** with their OK, `gh run rerun <run> --failed`. It tests the same APK and does not build again.
    - **There is no draft:** the first job failed before creating it. The same command builds again on EAS: say so, and ask first.
    - **The draft has no APK:** attaching it failed, and a rerun stops when it tries to download it. The user deletes that draft, and then the same command builds again on EAS: say so, and ask first.
  - The app or a flow: the fix goes in its own PR and in a new version. The user deletes the draft. Do not move the tag.
