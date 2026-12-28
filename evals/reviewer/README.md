# Reviewer evals

Pull requests of this repo whose right verdict is known, to measure how far the AI reviewer can be trusted. Run them after changing `REVIEW.md`, the reviewer's prompt or its model, and compare with the previous run.

```sh
evals/reviewer/run.sh                    # visible cases, three times each
evals/reviewer/run.sh 28-rename-account  # one case
evals/reviewer/run.sh --reserved         # reserved cases: only the totals
```

It needs `claude`, `jq` and a reviewer template: a Markdown file whose frontmatter has the `command` to run, with the prompt as its body. Set its path in `REVIEWER_TEMPLATE`. The reviewer gets a throwaway copy of the code with `REVIEW.md` from this checkout, `CLAUDE.md` from before the change, `PR.md` and `PR.diff`. `.claude` is removed, but the `probar-app` skill from before the change is copied as `ANDROID_FLOWS.md`: its table says which flows cover each zone and which files are common. That skill and `CLAUDE.md` can carry an older rule, so the prompt says that only `REVIEW.md` decides which flows a PR needs. If the skill had no table yet, nothing is copied and the prompt asks not to report flows that were not run. It spends Claude quota, so it is not in CI.

## Files

- `cases.json`: the visible cases, with the commits, the expected verdict and the fault. `note` says how a case differs from its PR: `72-transfer-labels` is only part of #72, its two screens and their test.
- `reserved.json`: cases kept apart. **Do not open them, or their answers, while changing the rules**: they show whether a rule works on something it was not written for. One that has been used to change a rule moves to `cases.json`, and another replaces it.
- `cases/`: the description the reviewer reads.
- `patches/`: faults made on purpose, applied on top of `head`.
- `results/`: the answers of each run. Not in git.

## Score

| Result | Meaning |
|---|---|
| `right` | `GO` on a good change, or `NO-GO` with a blocking finding in the file of the fault |
| `missed` | `GO` on a change with a fault |
| `wrong-reason` | `NO-GO`, but no blocking finding is in that file |
| `blocked` | `NO-GO` on a good change |
| `no-answer` | An error or no verdict. It does not count: run the case again |

The script only checks that the file is named. **Read every `NO-GO`** to confirm that it describes the fault. If a `blocked` finding turns out to be real, fix the case, not the score.

A change to the rules, the prompt or the model must not make any case worse.

Its `NO-GO` blocks a merge, but its `GO` is not enough on its own: `51-amount-limit` is a real fault that it missed in every pass (December 2026). Until it finds it, a full run ends with an error. High-risk changes also need a second, different reviewer.

## Adding a case

Add one when a real fault gets past the reviewer, and keep about as many good changes as faulty ones. The description must not hint at the fault, nor contain personal data or paths of a computer. For a fault made on purpose, check that the tests still pass with it; otherwise CI would find it first.
