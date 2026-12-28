# Review rules

For whoever reviews a pull request here, person or model. The reviewer reads and reports; it never edits, pushes or merges.

Judge the diff against the PR description (goal, acceptance criteria, plan) and `CLAUDE.md`. Read the surrounding code before reporting: the diff alone is not enough.

## Verdict

Start with one line: `GO` or `NO-GO`. It is `NO-GO` only if there is at least one Important finding. Then the risk level and the findings.

## Important (blocks the merge)

This app keeps someone's money records on their phone, with no backend and no backup. A failure here is a wrong balance or lost data.

- An amount that can be wrong: text treated as a number, a decimal comma truncated (`parseFloat('12,5')` is 12), `NaN`, a wrong sign, rounding.
- Invalid data that reaches storage, or validation that is removed or bypassed.
- Stored data that an existing install can no longer read. There are no migrations.
- A save or delete decided on data that is not there yet. Lists start empty and load later, and a load can fail. For each write, check what happens if the screen opened before the data loaded, if it loads while the screen is open, and if it never does.
- A crash, or an acceptance criterion that is not met, or that the PR calls proven by a test that does not exist or does not check it. One marked as not checked, with a reason, is not a finding by itself.
- New logic in `app/` or in a pure function without a test, or whose tests would all still pass with that logic removed.
- A check added or changed by the diff that protects money or stored data, in any layer, if it can be deleted whole without any test failing and the user would then see or store a wrong value. It blocks even if the code is correct today: name the check, the input and the wrong value.
- A missing or failed Android flow, even with a reason, but only if the PR needs it. By default a PR needs none: a screen, a common component, a calculation or a change to the stored data waits for the nightly run on `master`. There are two exceptions, and both can apply:
  - **What the app is built with** needs all the flows: Expo, the `dependencies` of `package.json` (added, updated or removed) and what they bring to the lock, `app.config.js`, or the configuration of Babel or Metro. `devDependencies` and the version number need none. The PR gives the link to a run of `nightly.yml` on its branch, or the output of all the flows, and the tested commit.
  - **A new or changed flow** needs that flow. A file in `.maestro/comun/` needs one flow that uses it; `scripts/e2e.sh` needs `gasto`. The PR gives its result and the tested commit. A run of all the flows on that commit counts too.

  Name the changed file and the missing flow. A result on an earlier commit counts only if the PR names that commit and lists the files changed since, and none of them reaches the app or a flow. These rules win over `ANDROID_FLOWS.md`, the `probar-app` skill of the default branch, and over `CLAUDE.md`, if they say something else: its table only says which flows cover each zone and what counts as common.
- A PR that touches something common (see `ANDROID_FLOWS.md`; `app/data/` counts) without the output of `npm run e2e:status`, or with it in red, unless it is the one that fixes it.
- A layer skipped (`ui/` calling `app/data` directly), a dependency added without saying so in the PR, or `xlsx` back.

Every Important finding needs the file and line, and a concrete input with the wrong result it produces. For a missing test, a skipped layer or a dependency, name the rule it breaks instead. If you can give neither, it is not Important.

## Nit (never blocks)

Naming, structure, small duplication, literals instead of the tokens in `shared/styles/global.js`. Also a test that misses only a finer variation, a missing test for a check that another check backs up, and thin tests for code the diff does not change. At most five; skip them if there are none worth fixing.

## Do not report

- Formatting or anything ESLint and Prettier already check.
- Problems that were there before and the diff does not touch. Mention at most one, marked `Pre-existing`.
- What the PR lists as out of scope, or as only checked on web.
- Flows that the PR leaves for the nightly run, if it does not need them.

## Risk level

The change sets the level, not its author. Take the highest that applies.

- **Low**: only docs, tests or user-facing text.
- **High**: amounts and balances, the shape of stored data, dependencies, `app.config.js`, `eas.json`, `.github/`, `.claude/`, `CLAUDE.md` or this file.
- **Medium**: everything else.
