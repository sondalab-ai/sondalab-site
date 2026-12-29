---
title: How a change lands
summary: How ADS sets the risk of a change, which changes land by themselves, and the checks, review layers and limits on the way.
order: 2
sources:
  - README.md
  - docs/guides/setup.md
  - internal/config/config.go
  - internal/cli/diff.go
  - internal/cli/diffinput.go
  - internal/flow/github.go
  - internal/flow/run.go
  - internal/flow/integrate.go
  - internal/flow/report.go
  - internal/flow/landing.go
  - internal/flow/answer.go
  - internal/flow/stuckanswers.go
  - internal/stage/answers.go
  - internal/agent/prompts/supervisor.md
  - internal/flow/attempt.go
  - internal/flow/view.go
  - internal/report/report.go
  - internal/report/view.go
  - internal/report/view_test.go
  - internal/risk/risk.go
  - internal/stage/validate.go
  - internal/stage/assess.go
  - internal/agent/exec.go
  - internal/agent/claude.go
  - internal/agent/kinds/kinds.go
  - internal/agent/opencode.go
  - internal/flow/stranger.go
  - internal/flow/learning.go
  - internal/stage/learn.go
  - internal/stage/memory.go
  - internal/flow/cap.go
  - internal/flow/checkslock.go
  - internal/flow/testsconflict.go
  - internal/flow/environment.go
  - internal/check/check.go
  - internal/onboard/stack.go
  - internal/stage/tests.go
  - internal/agent/prompts/assessor.md
  - internal/flow/pending.go
  - internal/flow/plangate.go
  - internal/flow/work.go
  - internal/flow/testedits.go
  - internal/flow/restart.go
  - internal/stage/proof.go
  - internal/stage/testfiles.go
  - internal/stage/testedits.go
  - internal/store/harness.go
  - internal/flow/signoff.go
  - internal/store/attempt.go
  - internal/flow/sendback.go
  - internal/flow/planlog.go
  - internal/agent/prompts/implementer.md
  - internal/stage/evidence.go
  - internal/flow/closed.go
  - internal/flow/triage.go
  - internal/stage/vitestalias.go
  - internal/oracle/oracle.go
  - internal/stage/review.go
syncedFrom: 96d6dd011c0ddff8bf8d9f1bf092c1a418d05b0b
verified: 2026-12-29
---

This page answers: will this change land by itself, or wait for me, and why? The answer depends on the risk of the change, its size, and what the review found. The rules below are the defaults that `ads init` writes, or that apply when `.ads/config.yaml` sets none.

## The risk of a change

The risk is the highest of three:

- the risk the team declares for the request;
- the path rules in `.ads/config.yaml`, for the files the change touches;
- the risk a reviewer raises.

Agents cannot lower the risk below the path rules. The risk decides who signs the change:

<div class="table-wrap">

| Risk | Lands | Signed by |
|---|---|---|
| trivial, low | by itself, when every check passes and the team key is set up | team key |
| medium | by itself, when every check passes, the run had no dispute and no stall, and the team key is set up; otherwise it waits for your sign-off. A fix of a sweep issue always waits. | team key, or you |
| high, critical | waits for your sign-off | your key |

</div>

The team key signs only once `ads init` has set up the team key and listed it as trusted in `.ads/allowed_signers`. Until then `ads work` does not start, so no change runs or lands.

The team rule `unattended: true` (default `false`) lets the team key sign a `medium`-risk change after a dispute or a stall, unless a sweep filed it:

- `high` and `critical` changes, and fixes of sweep issues at `medium` or higher, still wait for your sign-off even with `unattended: true`. A reviewer can raise the risk to `critical`, and an unknown risk class counts as `critical`.
- The size and scope limits below still apply. `high` and `critical` have no default line limit because they require human sign-off regardless of size; `review.max_diff_lines` overrides the defaults for other classes.
- A change whose final review did not run on the reviewed code waits for your sign-off.
- A question of the team, such as a plan, still stops the change until you answer.

Turn it on with a team-rule change, which needs your approval. ADS reads it only from the config on the trunk. New landings always apply rules 4 (`SigningPolicyRules = 4`, reserving rules 3 for unlocked tests). `ads audit verify` replays historical unattended signatures under rules 0, 2 and 3 against the trusted config of the trunk commit they landed on. The rest of this page describes the default, with `unattended` off.

A report that starts with `Ready for sign-off` waits for you. Its `Sign-off` line says `read the code with ads diff 13, then approve` (the issue number, or the change id when there is no issue). Claude Code runs `ads diff 13` for you, then asks for your approval in the same turn. `ads diff` is read-only and pushes nothing. In a Claude Code session it lists the changed files, then opens the code in the tool git names in `diff.guitool` when that is set. Else it says `Read it in ads inbox: select #13 and press d.`: `ads inbox` shows the code over its list, and a sign-off approval there shows `Approve` under the code ([Approve in the dashboard](/ads/docs/approvals-and-undo/#approve-in-the-dashboard)). In a terminal it opens `diff.tool` or `diff.guitool`, else the ADS viewer in place. Next to the code, the ADS viewer shows the implementer's summary of each round and its notes on the lines it calls significant ([One more round](/ads/docs/everyday-use/#one-more-round)).

After your `ok <code>`, the change is signed with your key. If the change moved in the meantime, the sign-off stops and the team gives a new report.

Each `ads work` on a change that waits for your sign-off checks whether the trunk moved. When the trunk moved, it runs the checks again on the merged tree; when the trunk did not move and the signed `Validate` run already passed every check for the final risk on that head, landing reuses that signed evidence and still recomputes the size, scope and test-edit gates from git. If the trunk moved and the change now conflicts with it, or a check fails, the change goes back to the team instead of showing ready.

To change a change that waits for your sign-off, say "change X" in the session instead of approving. Claude Code passes your words with `--answer`, the team runs one more round with them, and the change then shows ready again with the new code. The tokens of that round count toward the token cap of the change. When the change already used its cap, the request ends the change ([Limits of a change](#limits-of-a-change)).

Only a request in the session starts this round. A comment on the pull request of a waiting change does not: comments steer only rounds that are running (and `tact steer` or the Control Room Agent Thread can queue the same non-blocking steering guidance directly from your terminal). Until the requested round has run, the sign-off waits. `ads ask signoff` and `ads signoff` say `a change request waits: run ads work first, then sign off the new code`. If you ask for a change while the change is landing, ADS stops the landing and runs the round first. If an older ADS ignored a request on a waiting change, that request runs at the next `ads work` on the change after you upgrade.

When the code of a change stays on your machine until your sign-off (high risk, or a CI file), ADS opens its pull request as a draft. The pull request text says that the code stays on this machine, and how to read it: run `ads diff 13` in the clone that ran ADS. When GitHub refuses a draft, ADS opens a normal pull request instead.

## Path rules

A change to one of these files is `high` risk:

- dependency manifests and lock files, such as `package.json`, `go.mod` or `Cargo.lock`;
- package manager settings and test runner configuration, such as `.npmrc`, `pnpm-workspace.yaml`, `vitest.config.*` or `jest.config.*`. A repository set up before this default existed keeps the list in its own `.ads/config.yaml`;
- test runner files, such as `conftest.py`, `pyproject.toml` or a file below a `__mocks__` folder, in any folder and in any letter case ([Test files and risk](#test-files-and-risk));
- CI configuration and build files, such as `.github/**` or a `Makefile`;
- `**/auth/**`, `**/crypto/**` and `**/migrations/**`;
- the files that steer agents: `.claude/**`, `CLAUDE.md`, `AGENTS.md`, `.mcp.json`, and others.

A change to `.claude/**`, `.mcp.json`, `CLAUDE.md`, `**/CLAUDE.md`, `AGENTS.md`, `.github/workflows/**`, `.github/actions/**`, `.gitmodules` or `.gitattributes` is `critical`.

## Size limits

Even within its risk, a change lands by itself only when it is small. The limit counts added plus deleted lines, without test files. The files outside the plan count ([below](#files-outside-the-plan)). A change that an older ADS started still counts an edit or a deletion of an existing test:

- `trivial`: at most 20 changed lines;
- `low`: at most 200;
- `medium`: at most 400.

A binary file also makes the change wait for your sign-off.

## Files outside the plan

The assessor writes a plan that names the files of a change. The team may change other files when the fix needs them. The report and the sign-off question list them under `Extra files`: at most 8, then `+N more`. They do not make the change wait for your sign-off. They count for the risk and for the size limit.

A sensitive file outside the plan is different. It is a path in `checks.sensitive_paths`, a path that a path rule puts at `high` or `critical`, or a CI file such as `.github/**` or `.gitlab-ci.yml`. No config makes a CI file a plain one. The implementer first gets one round to do the work without it. When the file is still there, the team asks you:

```text
The change touches sensitive files outside the plan: .github/workflows/ci.yml.
Options      1. allow these files (the change then waits for your sign-off)
             2. fix it without these files
             3. stop
```

After you allow it, the change waits for your sign-off, also with `unattended: true`. The change keeps the higher risk of that file, also when the implementer removes it later. A test file is never a file outside the plan ([Test files and risk](#test-files-and-risk)).

The sign-off question shows each sensitive changed file in full. It lists at most 32 of them. With more, or with a path too long for one line, the question is refused: split the change into smaller changes.

## Checks

The checks are the commands under `checks` in `.ads/config.yaml`. `ads init` writes them for the stack it finds in the root files of the repository (`go.mod`, `Cargo.toml`, `package.json` with its lock file, `pyproject.toml`, `uv.lock`, `poetry.lock`). It reads those files and runs nothing. A Go module gets the Go checks. A pnpm repository with Vitest in its root `package.json` gets the check `pnpm exec vitest run` and `checks.setup: "pnpm install --frozen-lockfile --prefer-offline"`. npm, yarn, Jest, Rust and Python with pytest get their own commands. The `Stack` line of `ads init` names what it found. A repository with no known stack gets no check command, and `ads work` refuses to start until the config names one: `No check command in .ads/config.yaml`.

`checks.setup` is an optional command that prepares a checkout, for example `pnpm install --frozen-lockfile`. ADS runs it once in each checkout it makes before the checks run there: the change, the copy of the base, the copy for the tests and the copy for a reviewer's reproducer. It runs with the same tools, temporary home and `checks.timeout_seconds` as the checks, so a package manager starts with an empty cache each time and needs network access. With `sandbox.driver: container` the checks have no network, so an install that needs a registry fails there. `setup` is a reserved check name.

A check that fails the same way on the base, before the change, is accepted only up to `medium` risk. From `high` up it blocks the round. The report then says `checks fail on base too`, not `checks pass`.

Deterministic compile and lint failures (such as Go `[build failed]`, `golangci-lint` issues, Rust `error[E...]` and TypeScript `error TS...`) fail fast on the first attempt without flaky retries or a base comparison. Two consecutive byte-identical failures also stop further flaky retries early. Under unlocked tests, `proof` runs before the configured `checks.by_risk` suite so a missing proof or broken new test returns to the implementer immediately without waiting on the full test suite.

A check that cannot run proves nothing about the code: a missing tool, packages that are not installed, a Go module that the read-only module cache of a check image does not hold, no test files, or a failed `checks.setup`. The fix then stops with one question about the environment, instead of one more round:

```text
Waiting for you: #12 ApplyFee truncates instead of rounding
Blocked      The check "test" could not run; the output says: "No test files found, …
Options      1. stop  2. I fixed it, run the checks again
Recommended  I fixed it, run the checks again
Answer       say what to do in your own words, for example by repeating an option
```

Fix the environment, then answer `I fixed it, run the checks again`: ADS runs the checks again on the same code, with no new round. To give up, stop the change.

## Workflow tiers

ADS scales loop depth and workflow stages automatically across three tiers derived from the change type, effective risk and optional assessor `complexity` (`simple`, `standard` or `complex`). Path rules, diff size and reviewers can always promote a change to a stricter tier, never demote it:

<div class="table-wrap">

| Tier | When | Workflow adjustments | Revision round cap |
|---|---|---|---|
| `fast` | `trivial` risk, `docs`, `revert`, `low`-risk `chore`, or `simple` `low`-risk `bug` | Skips separate `test_author` (implementer writes tests and code together while `proof` and the reviewer still verify them), skips learning extraction, and omits the separate final look for `trivial` and `docs` | 2 |
| `standard` | `low`/`medium` bugs, features, refactors | Skips separate `test_author` for `chore` and `refactor`; runs review layers concurrently on one shared checkout | 4 |
| `deep` | `high`/`critical` risk or `complex` | Starts the implementer directly on `escalate_to` when configured; runs all 6 review layers concurrently on one shared checkout | 7 |

</div>

When `checks.test_runner` is configured, Claude implementer turns also receive a sandboxed `verify_tests` MCP tool (capped at 5 targeted calls and 120 seconds per call, validated relative paths only; `Bash` remains forbidden) plus a `round_history` ledger and 6 KiB failure tails so compile and unit-test errors are fixed inside Round 1.

## Tests of a change

A new change starts under rules 4 (which includes unlocked tests from rules 3): its tests are not frozen. For `standard` and `deep` bugs and features, the test author writes new test files first, from the request, before any code exists; `fast`-tier changes, `chore`, `refactor`, `docs` and `revert` skip the separate test-author turn. Their names carry the change tag, for example `split_cdr0007_test.go`, or `split.cdr0007.test.ts` in the usual JavaScript and TypeScript form. From then on the implementer may add, change, move and delete test files and test data, also the files of the test author, for example to add a case or to move a table out of a test file. It may never touch `.ads/`. ADS does not call the test author back during a try, and it has no test repair and no question about the tests of a try: a reviewer judges each test edit ([Review of test edits](#review-of-test-edits)).

The test author can also write the files that `checks.test_support_paths` names, for example Go `testdata/` snapshot files that a test compares against. They need no change tag, they are not given to the test runner, and they are test files like the others. A `bug` or `feature` change still needs at least one test file from the test author: support files alone fail with `test author wrote no tests`.

ADS runs the tests of the test author on the base, without the change, before the implementer starts. It refuses them when a test file cannot load, when the tests do not compile in a way that the change does not explain, when a check of `checks.test_file_checks` finds a problem in a test file, or, for a `feature` change in Go, when a new test passes on the base. In the same try, and with no question, it then sends the tests back to the test author, once, with the reason. When the second tests are refused too, ADS asks nothing. The implementer gets the tests and the reason, marked as unproven, and writes or fixes the tests itself. The second run of the test author counts toward the token cap of the change.

A test file must load in the test runner. A file with a syntax error, or one that imports a module that does not exist, proves nothing about the code. With a plain `vitest run` or `jest` test runner, ADS adds the JSON report of the runner to the run to see this. A test of a `feature` change may import a new module of the change, by a relative path or, with Vitest, through a path alias that stays inside the repository. ADS reads the aliases from `vitest.config.*`, `vite.config.*` and the `compilerOptions.paths` of `tsconfig.json`. Set `checks.oracle: exit` to judge the run by its exit code only. Go tests get the same rule from the compiler: a test of a `feature` change may call new names of the change, but any other compile error refuses the tests. `checks.test_file_checks` names checks, for example `[lint]`, that also judge the files of the test author. Each name must be a command of `checks.commands`. For a `feature` change, a type error on a name that the change adds is not counted.

### The proof check

A check named `proof` replaces the frozen-test check, in every round and at every risk. The name is reserved, like `setup`: a new config cannot use it for a command.

- The new and changed test files of the change, whoever wrote them, run on the code with the change, after `checks.setup`, and they must pass.
- For a `bug` or a `feature` change, the same files also run on the base with the test files of the head, and at least one new or changed test must fail there. For Go, that is a test whose function the change adds or changes. For other runners, the files count as a whole.
- For a `feature` change, tests that do not compile on the base count as failing when the compiler errors name only things that the change adds. For a `bug` change they do not count: the test must run and fail.
- A `chore` or a `refactor` change needs no test that fails on the base. A `docs` change and an undo have no proof check.
- A missing proof is a failed check, like any other. It goes to the implementer with the text `no new or changed test fails without your change`. A run on the base that times out or cannot start gives the outcome that the check could not run, with the text `could not run the tests on the code without your change`.

The report shows what the tests did on its `Proof` line, for example `2 new tests failed before the change and pass now · checks pass`. When the proof and another check fail in turn for three rounds, ADS stops and asks ([Limits of a change](#limits-of-a-change)).

### Test files and risk

- Test files do not count toward the size limit ([Size limits](#size-limits)), and they are never files outside the plan.
- A test runner file is `high` risk: a named runner config or setup file, such as `conftest.py`, `pyproject.toml`, `jest.config.js` or a file below a `__mocks__` folder, in any folder and in any letter case. A runner loads it by itself, so it changes how every test runs. The risk reason says `a test runner file changed:` and lists the paths. A `vite.config.ts` is plain code.
- A path that matches the test paths only in another letter case, for example `Foo_TEST.go`, makes the change at least `high`: a test runner does not take it as a test (Go compiles it as product code). The risk reason says `a path matches the test paths only in another letter case:` and lists the paths.
- An edited test, a deleted test and a changed golden snapshot no longer raise the risk by themselves. The reviewer judges those edits instead.
- The scan for tampering with the test run reads test files too. It flags, for example, a Go `TestMain` that does not surely run the tests, `flag.Set("test.` and `flag.Lookup("test.`.

The team can delete files, for example in a cleanup. The implementer deletes files through its `delete` list, test files too. ADS never deletes a file outside the checkout, in `.git` or in `.ads` this way.

### Changes that an older ADS started

A change that an older ADS started and that still has work to do starts again from the current code, under rules 4 ([Open changes after an update of ads](#open-changes-after-an-update-of-ads)). A change that already passed its review keeps its old rules, though any new landing enforces the current human sign-off policy. Only an old change asks the questions of the frozen-test rules: `Could not load the frozen test`, `The implementer asked again to change the tests` and `The test path check refused the commit`. An answer to one of them starts a fresh try, as before. An old log keeps its test repair steps, and `ads audit verify` reads them ([Status API](/ads/docs/status-api/#one-change)).

A change that an older ADS left stuck, with its last try failed and no try open, no longer stops every run. `ads work` on it names the cause, and an answer starts a fresh try whose test author gets your answer. A stop ends it too, after your `ok <code>` ([Approvals, undo, pause and stop](/ads/docs/approvals-and-undo/#stop-a-change)).

Only one run works on a change, or on a request, at a time. A second `ads work` on it, from another session or from `ads inbox`, is refused at once with `A run is already running on #12: wait for it to end, or pause or stop it. Nothing was started and no answer was recorded.` While a run works on an answer, the question is no longer offered in the other place.

When a run ends in the middle of a step, for example after a crash or a closed terminal, `ads status` shows the change as stuck once its claim has expired, for example `stuck: the run stopped in the review of round 2 (last step 2026-12-20 10:15 UTC) and nothing works on it; to resume it, run ads work 12`. `ads work 12` resumes it from that step.

For a change of type `refactor`, `chore` or `docs`, each acceptance criterion names what stays the same, for example "MONOREPO_ROOT still resolves to the same path", and the new text goes in the intent. So a comment-only change in a code file is a `chore`, and its tests check that the code still behaves the same, never the text of the comment. The intent also names the files and the functions that hold the code to change, so the implementer starts at the right place. A repository that keeps its own `.ads/prompts/assessor.md` or `.ads/prompts/test_author.md` does not get these rules.

## Review layers

Each layer is a separate reviewer. Independent layers run concurrently on one shared read-only checkout of the candidate head and record their results in deterministic layer order. The more risk, the more layers:

<div class="table-wrap">

| Risk | Layers |
|---|---|
| trivial | correctness |
| low | correctness, scope |
| medium | correctness, scope, acceptance |
| high, critical | correctness, scope, acceptance, security, concurrency, api |

</div>

A finding blocks the change only from severity `major`, and only with a reproducer: a test that fails on the change. A finding without both does not block the change.

For the default `security`, `concurrency` and `api` review layers (when no custom or override layer prompt is configured and no memory call is running), ADS omits `frozen_tests` from the reviewer inputs when the changed-file list and diff are untruncated and no changed path appears in `frozen_tests`.

When the implementer disputes a confirmed finding, ADS runs a bounded one-turn peer dialogue (`review.peer_dialogue`, enabled by default) before calling the independent arbiter, recorded as signed `agent.message` events (at most 8 messages per round and 1 reviewer reply per finding). If the reviewer withdraws the finding on concrete diff or CDR evidence, the finding moves to `REFUTED` and skips the arbiter call (human-upheld findings can never be withdrawn by peer dialogue). If the reviewer maintains the finding, both the implementer's dispute and the reviewer's reply go to the arbiter. Set `review: {peer_dialogue: false}` to skip peer dialogue and route disputes straight to the arbiter.

## Review of test edits

ADS finds each test edit from git, never from an agent report. A test edit is an edit or a deletion of a test or test support file that existed on the base, judged against its base version, or a test file that the implementer adds. A symlink, a gitlink and a mode change count, and the match of a path ignores letter case. An undo may put back exactly what the change it undoes changed, with no review of that path.

The agent that made the edit, the implementer or the test author, gives a reason of at most 500 bytes and says if the tests now catch less than before. The correctness reviewer then answers on each edit: accept or reject, whether it is weakened, and a reason. It runs at every risk level when the change has test edits. The reviewer gets the version before and after of each file, and the version of the test author when the implementer changed a file that the test author had changed. A version above 64 KiB is cut, and the cut is visible. A binary file shows its size only.

- A rejected edit goes back to the implementer with the reason, with no question. It clears when the reviewer accepts the edit on a later head, or when the edit is gone.
- When the reviewer rejects the same path on two heads in a row, ADS asks you:

```text
Waiting for you: #12 ApplyFee truncates instead of rounding
Blocked      The reviewer rejected a test edit twice: internal/fee/fee_test.go: "the new case hides the bug".
Options      1. keep the edit  2. say how to fix it  3. stop
Recommended  say how to fix it
Answer       say what to do in your own words, for example by repeating an option
```

  `keep the edit` keeps the edit on this head only. It then counts as accepted and weakened, so the change waits for your sign-off. A path that the question cannot show whole, or too many paths, leave out this option. `say how to fix it` gives your words to the implementer.
- A missing answer is asked once more. A path that still has no answer counts as accepted and weakened, and its reason says `the reviewer gave no answer`.
- The final look can also mark an edit as weakened. An edit that undoes or removes a change of the test author counts as weakened too, from git alone, whatever the reviewer said.
- After a rebase, a test that only the trunk changed is no edit.

A change with a weakened test, a rejected edit, or a test edit with no answer waits for your sign-off at every risk, also with `unattended: true`. `ads audit verify` rejects a team-signed landing of such a change. The audit reads the edits from the landed diff and the answers from the log, so a log entry cannot hide an edit. Every other test edit leaves the landing rules as they are.

A test path that the log cannot record, for example `x\y_test.go`, stops the review with a clear reason before any reviewer call. A change with too many test edits to record stops with `too many test edits to record: split the change`.

The report lists the edits: a `Test edits` line starts with `rejected:` for a rejected edit, a `Weakened` line shows a weakened one, both in full, and every other edit has one `Test edits` line. A change that waits for a weakened test says `a test was weakened`. The sign-off question lists them first, as `Rejected test edits:`, `Weakened tests:` and `Edited tests:` ([Approvals](/ads/docs/approvals-and-undo/#the-approval-block)). `ads diff` lists the files in the same order. `ads status --json` has them in `change.test_edits` ([Status API](/ads/docs/status-api/#one-change)).

A change that an older ADS started keeps the information-only rule: its answers do not change the risk, what lands or when, and its frozen tests stay locked.

## Team notes in a change

When `memory.roles` in `.ads/config.yaml` names them, the assessor and the review layers read the team notes and the learned notes. The default is `[assessor, reviewer]`, so memory is on when the config has no `memory` block. `memory: {roles: []}` turns it off, and then no agent reads a note. The final look and the environment layer never get notes. Whatever the config says, ADS removes `.ads/memory/` from every agent and check checkout, and refuses a change that puts a file there.

With `memory.learn` on (the default) and a role in `memory.roles`, the implementer may propose up to 3 learnings, and the review layers judge them after the review passes. The learnings that every judging layer kept land with the fix, in the same commit, appended to `.ads/memory/learned.md`. The size limits leave that file out. A learning that touches a guard, comes from untrusted request text, belongs to a high-risk fix, or makes a check less strict is held: it does not land with the fix, and once the fix has landed it waits for your `ok <code>`. The guard words also match spaced letters such as "t e s t", and a learning in a script other than Latin is held too. A kept learning lands with no question, so in a public repository anyone can read it: the first time ADS adds a note to `.ads/memory/learned.md`, it says so. The report lists them under `Learned`:

```text
Learned      kept: "Fee rounding in billing/ rounds half to even."
```

An undo removes the learned lines of the fix it undoes. [Team notes](/ads/docs/team-notes/) has the rules.

## Docs changes

A change of type `docs` has no test author: a test of a docs change passes before and after it, so it proves nothing. The plan names no test author, and the report's Proof line says so:

```text
…
#14  Plan   implementer, 1 review layer · at most 60M tokens
…
Proof        docs only, no test · checks pass
```

A docs change may touch only documentation: `*.md`, `*.mdx`, `*.markdown`, `*.rst` and `*.adoc` files. When a request typed `docs` has a file in its scope that is not documentation, for example a comment fix in a `.py` file, or a glob such as `docs/**` that can hold code, ADS asks one question before any work starts:

```text
Waiting for you: #14 Fix the comment of MONOREPO_ROOT
Blocked      The request is typed docs, but its scope holds files that are not docs: scripts/…
Options      1. chore  2. keep docs (high risk)  3. stop
Recommended  chore
Answer       say what to do in your own words, for example by repeating an option
```

- `chore`: the change gets the risk that the rules give its diff, and its normal tests.
- `keep docs (high risk)`: the change stays a docs change and waits for your sign-off.
- `stop`: no change exists yet, so nothing is lost and no approval is needed. The issue then stays out of the queue until you change its title or body, or answer the question again. Remove its `ads` label to drop it for good.

Only these answers count. Any other answer asks again, and the question then names the accepted answers.

If the diff of a docs change changes any other file, its risk becomes at least `high`, so it waits for your sign-off, and its Proof line no longer says `docs only`. The report's `Risk` line names the file and the rule, for example `Risk         high: scripts/build.sh is not a docs file, and a docs change may only change docs, declared low`.

## A question before work starts

The assessor reads the request before any work starts. When the request is not clear, for example when the work belongs to another repository, it asks one question with two or three options:

```text
Waiting for you: #298 Move the docs pages
Blocked      The work belongs to the site repository. What now?
Options      1. Drop it: no change in this repository  2. Make a change here anyway
Recommended  Drop it: no change in this repository
Answer       say what to do in your own words, for example by repeating an option
```

The assessor can mark one option as the one that drops the request. An answer that is exactly that option, in any letter case, ends the request at once: no change exists yet, so nothing is lost and no approval is needed. The issue then stays out of the queue until you change its title or body, or answer the question again. Any other answer goes back to the assessor. When the options do not fit on one line, each option starts on its own line, so no option is cut short.

A question with no change yet that nobody answers for 7 days moves to the group `OLDER THAN 7 DAYS` of `ads status` and `ads inbox` ([Everyday use](/ads/docs/everyday-use/#whats-waiting)). The 7 days count from when the question was first asked; an answer or a new question starts them again. A change never moves there.

## Already done

Sometimes the trunk already does what the issue asks. The assessor then answers `done` instead of writing a change: a short summary of what the code does (at most 400 characters), and 1 to 5 evidence entries, each `path:symbol` (a name that appears in that file) or `path:line`. ADS checks every entry on the trunk before it trusts the answer: the file must be a plain file inside the repository, reached through no link, outside `.git` and `.ads`, at most 1 MiB, and it must hold the name or have the line.

ADS closes the issue by itself only when all of these hold:

- every evidence entry checked out on the trunk;
- the issue text comes from trusted authors, so never for an issue that `ads sweep` filed or that an account without write access wrote;
- you did not answer `keep it open` to this issue before;
- ADS did not close this issue as already done before.

It closes the issue once, with a comment that shows the summary and the evidence and says that reopening the issue puts it back in the queue. The run prints:

```text
Closed #9 "ApplyFee rounds to the cent" as already done. Reopening it puts it back in the queue.
```

`ads status` and `ads inbox` then show `↷ Closed 1 issue as already done: #9` until you dismiss it with `c` in the inbox. The list is local to your clone. A request from `ads work --text` closes nothing: it ends with `Already done: <description>. Nothing was changed or closed.`

In every other case ADS asks you:

```text
Blocked      The code already does what the request asks: Apply already rounds. Evidence: a.go:Apply, a.go:2.
Options      1. close as already done  2. keep it open
Recommended  close as already done
```

- `close as already done` closes the issue the same way, with no new assessor call. It needs no approval.
- `keep it open` goes back to the assessor, which then writes the change or asks what is left. It never answers `done` again for this issue.

When an evidence entry fails the check, the question starts with `The assessor says the code already does what the request asks, but ads could not check its evidence:`, names the entry and why it failed, and recommends `keep it open`. A reopened issue that ADS closed before is never closed by itself again: the next time, ADS asks. When ADS cannot tell whether it closed the issue before, for example with no GitHub, it asks too. When the close on GitHub fails, ADS warns and keeps the question.

## The plan of a feature change

For a change of type `feature`, and for a `bug`, `chore` or `refactor` change with open design choices, the assessor also writes a plan: how the change will be built, each design choice with the options it rejected and why, the files it will add or edit, and the tests. Before any work starts, ADS shows the plan and asks:

```text
Waiting for you: #20 Export a report as CSV
Blocked      Approve this feature plan, or answer with what to change.
Options      1. approve  2. stop
Recommended  approve
Answer       say what to do in your own words, for example by repeating an option
Plan
  Approach   Add a CSV writer next to the PDF export and a button that calls it.
  Choice     Where the writer lives: src/export/
  Rejected   src/report/: the report code must not know about file formats
  File       src/export/csv.ts
  Test       src/export/csv.cdr0012.test.ts
```

For a change that is not a feature, the question is `This change has open design choices. Approve its plan, or answer with what to change.`

- `approve`, the whole word in any letter case: the change starts with this plan, with no new assessor call. In a Claude Code session you can approve in your own words, for example "yes" or "go": Claude Code then answers `approve` for you.
- `stop`: no change exists yet, so nothing is lost and no approval is needed, as for a drop option above.
- Any other answer goes back to the assessor with your words, a plain "yes" typed in a terminal too. When the new change still needs a plan, you see it.

After the approval, the first try of the change records the plan and its approval in the signed change log (`plan.proposed` and `plan.approved`), so `ads audit verify` covers them. An approval from a terminal is signed with your key. An approval from a Claude Code session is recorded by ADS and marked as a session answer: it needs no `ok <code>`. A plan too large for one log entry is cut, with a visible mark, instead of failing. The report, the history in the pull request and `ads status --json` show the approved plan of a running or finished change.

The team rule `plan_gate` is on when the config leaves it out. If the assessor omits a plan while `plan_gate` is on, ADS retries the assessor once for a concrete plan and fails cleanly if it still returns none, rather than asking you to approve an empty plan. To start changes with no plan question, change the team rules, for example "turn off the plan gate". By default the assessor decides whether a `bug`, `chore` or `refactor` change needs a plan. The team rule `needs_design_adapter` names another adapter that decides it, in one more agent call.

## The final look

Before a change lands by itself, one more reviewer sees only the request and the final diff. A problem it confirms sends the change back for one more round. If it finds a problem again, the team asks you:

```text
Waiting for you: #12 ApplyFee truncates instead of rounding
Blocked      The final review found a problem again: "…".
Proposed     The reviewer found: …
Options      1. fix the finding  2. stop
Recommended  fix the finding
Answer       say what to do in your own words, for example by repeating an option
```

`Proposed` shows the problem in the words of the reviewer. When the arbiter ruled on the finding or the implementer disputed it, the line shows that too. Before this question, an agent writes specific answers. They replace `fix the finding`, which shows only when the agent wrote none ([the answers of an agent](#answers-for-a-stuck-change)).

A finding can also come back after the arbiter ruled on it. ADS then asks `The finding "…" came back after the arbiter ruled.` with one answer of the agent, or else `fix the finding`. When the arbiter rejected the finding before, the question also offers `the finding is wrong, dispute it again`: the implementer can dispute the new finding, and the arbiter rules on it.

## Follow-ups

The assessor and the implementer can name other problems they saw that the request does not ask for. ADS files at most 2 of them as follow-up issues for each fix, the most important first. The others still show in the report, marked `(not filed)`. Work that the fix makes stale is not a follow-up: the assessor puts it in the scope of the change, so the fix does it itself. That covers the docs and help text of the changed behaviour, direct callers, test helpers, and a release note when the repository asks for one. The agents never suggest a follow-up in another repository. A wider scope can raise the risk of a change, for example when it touches an existing test file, so such a change can wait for your sign-off more often.

## Raised risk

A reviewer can raise the risk. The change then follows the rules of the higher risk, and the report says so on its `Risk` line, for example `Risk         high: security review raised it, declared low`. A change you expected to land by itself can then wait for your sign-off.
## Sweep issues

An issue that `ads sweep` filed holds text that a model wrote after it read trunk code (see [Find work](/ads/docs/find-work/)). Anyone who lands code can plant text there, so ADS treats that text as untrusted. ADS knows a sweep issue by the marker in its body, not by its label, whoever filed it.

- Its fix lands by itself only at risk `trivial` or `low`.
- From `medium` up, its fix always waits for your `ok <code>`, even after a clean run with no dispute and no stall.
- Its fix files no follow-up issues, so text planted in the code never turns into more issues.
- When the trunk already does what it asks, ADS never closes it by itself: it asks you ([Already done](#already-done)).

The `Why` line of the report says why the fix waits:

```text
Why          found by the sweep, risk medium
Sign-off     read the code with ads diff 12, then approve
```

When a reviewer raised the risk, the line reads `found by the sweep, a reviewer raised the risk to <risk>`.

## Issues from other accounts

The text of an account without write access on the repository is untrusted. `ads work` drops its comments, so they never reach the agents. An issue that such an account opened needs your `ok <code>` before the team reads it ([Approvals, undo, pause and stop](/ads/docs/approvals-and-undo/#an-issue-from-another-account)). Its fix files no follow-up issues. It lands by the same risk rules as any other change.

## Limits of a change

A change has three fixed limits. No setting changes them, and ADS never asks for more:

<div class="table-wrap">

| Limit | Value |
|---|---|
| Tokens of one change, over all its tries | 60 million |
| Steps of one try, landing tries not counted | 64 |
| Time of one agent call | 20 minutes |
| Consecutive failed revision rounds (since last answer) | 2 (`fast`), 4 (`standard`), 7 (`deep`) |

</div>

Tokens count every kind, cache reads included. ADS checks the cap before each agent call, so the last call can go over it. A call that runs 20 minutes is stopped and tried once more; when that call runs 20 minutes too, the change ends. ADS does not count the tokens of a call that it stopped, because the agent reports them only at its end.

When a change reaches a limit it ends. ADS closes its pull request with its branch, as for a stop, and prints its report with the reason, for example `this change used its 60 million tokens`. The log of the change stays. To try again, say "work on #12" (`ads work 12`): it starts a new change with a new count. The queue leaves such an issue out until you do that. A change that passed its review has no limit any more, because its landing needs no agent.

By contrast, when a provider reports a limit (`PROVIDER_WAIT`) or a batch run exhausts its `--batch-tokens` soft ceiling (`BATCH_LIMIT`), the current stage stays open for a later run, keeps its spend and finished review layers, and `ads run --all` / `ads work --queue` exits with code `2`. Change limits take precedence. `ads run --all` accepts `--parallel N` (default `1`), `--per-profile N` (default `1`, simultaneous calls per named profile across models) and `--batch-tokens N` (default `0`, no limit; stops launching new calls once reported spend reaches `N` without blocking in-flight parallel workers), all requiring `--all`; when `--batch-tokens` is positive, it prints `Batch usage: <spent> / <limit> reported tokens including cache` to stderr.

The calls of a fix and the assessor have no dollar limit. The assessor call has a time limit of 10 minutes and counts toward the change's token cap. Only a sweep with `sweep.budget.usd` passes `--max-budget-usd` to Claude Code. Ctrl-C on `ads work` ends the running stage cleanly, and a run that was killed counts up to the last thing it recorded, at most about 5 minutes back.

An older ADS had a budget for each risk and asked for one more budget. Such a question can only be stopped now: `this change waits on a budget question of an older ads: stop it, then start it again`. The settings `budgets`, `budget_auto_grants` and `adapters.<name>.max_budget_usd` are gone. ADS ignores them on the trunk, `ads doctor` names them in a `Removed settings` warning, and a team-rule change whose config still holds one is refused with `budgets is not a setting any more: remove it`. The limits of a [sweep](/ads/docs/find-work/) stay.

The changes of one clone coordinate their check suites through `checks.max_parallel` slots (default `2` under `sandbox.driver: container` and `1` on the unconfined host `none`). When all slots are busy, the next change waits its turn while other agents keep working, printing `another change runs its checks now: this change waits for its turn.` once. Both `ads status` and the `ads inbox` control room distinguish active check progress (current check, `i/n`, and elapsed time) from checks-lock waits (naming the blocking change(s) and wait reason). The wait does not count in the 3-hour window of a sign-off. A pause or a stop ends the wait within 30 seconds, and Ctrl-C ends it at once.

When the last two failed rounds made the same change and the checks gave the same results, when three consecutive failed rounds produce byte-identical failing check outputs even with code edits (semantic stagnation, after giving early `escalate_to` a round to recover), or when consecutive failed rounds reach the workflow tier's revision round cap (2, 4 or 7), ADS stops before another round and asks one question:

```text
Waiting for you: #12 ApplyFee truncates instead of rounding
Blocked      The last two rounds made the same change and the check "test" failed the same way: …
Options      1. Round the fee half to even in ApplyFee and keep the truncation in FeePreview
             2. stop
Details      1. …
Recommended  Round the fee half to even in ApplyFee and keep the truncation in FeePreview
Answer       say what to do in your own words, for example by repeating an option
```

When ADS knows the cause, the question names it, for example a check that fails on the base too at a risk that does not accept that. An agent writes the first option ([the answers of an agent](#answers-for-a-stuck-change)). When it wrote none, the options are `try a different change` and `stop`, and ADS recommends `stop`. To try again, pick an answer, or say what the implementer must do differently. A `Proposed` line shows what the implementer said about its last round. A change in the diff or in any check result never triggers this question, and the count starts again after your answer.

A fix can also go round in circles while each round changes the code: two checks fail in turn, for example the `proof` check and the `test` check. One round only the first fails, the next round only the second fails, then only the first again. The two checks likely contradict each other, so another round would only flip them again. After three such failed rounds, ADS stops before another round and asks one question:

```text
Waiting for you: #12 ApplyFee truncates instead of rounding
Blocked      Checks "proof" and "test" failed in turn for three rounds: a fix for one breaks the other. proof: "…"; test: "…".
Options      1. say how to fix it  2. stop
Recommended  say how to fix it
Answer       say what to do in your own words, for example by repeating an option
```

Each quote is one failing line from the output of that check. `say how to fix it` gives your words to the implementer. An agent replaces that option with a specific answer when it finds one ([the answers of an agent](#answers-for-a-stuck-change)). Rounds where both checks fail together, or where only one of them fails each time, never trigger this question. As above, the count starts again after your answer. A change that an older ADS started still gets the older question about the frozen check, with the options `rewrite the tests`, `try a change that passes the frozen tests and the other tests` and `stop`.

**OpenCode limits**

An `opencode` adapter adds up usage across steps. Reasoning tokens count as output. ADS checks the final JSON answer and the reported spend after the call. If any step omits a token count or dollar cost required by a limit, ADS rejects the answer. A reported zero counts.

For named routes, ADS can try the next listed OpenCode adapter after a recognized provider rate, quota, free-tier or model budget limit. The limit must arrive before any output, tool use or completed step. ADS checks each role grant and keeps the same sandbox driver, tool permissions and remaining budget. An HTTP status alone cannot trigger a retry. Authentication failures, configuration errors and partial work stop the call. If no reset time is known, ADS applies a one-minute cooldown.

If OpenCode reports a provider error, ADS shows the recognized error type and HTTP error status when available. For `provider.invalid-request`, check the endpoint and model ID. For `provider.free-limit`, check the free usage allowance. ADS leaves out raw provider messages, response bodies and stderr because they can contain credentials.

ADS can count only what the agents report. An `exec` agent must report each amount that a limit of its call counts, or ADS refuses its answer:

- With a token limit, its `cost` reports at least one of `tokens_in`, `tokens_out`, `tokens_cache_write` and `tokens_cache_read`. Every call of a fix has one, the assessor call too.
- With a dollar limit (for example `sweep.budget.usd`), its `cost` reports `usd`. The assessor has no dollar limit.
- A field that is `null` counts as missing. A reported `0` is accepted.

The error names what is missing, for example `exec adapter: the cost has no usd and no tokens, but a limit of the call counts them`. A `claude` agent fails the same way when its call has a dollar limit and Claude Code reports no cost: `claude adapter: output has no total_cost_usd, but a limit of the call counts usd`.

An `exec` adapter can declare in its `facts` block which amounts its agent reports, for example `facts: {cost: [tokens]}`. `cost` lists `tokens`, `usd`, both, or none (`[]`). An amount that the list leaves out is declared as not reported. Without `cost`, ADS checks each answer against the limits of its call, as above.

- After each call, an answer that leaves out an amount the list promises fails, also when no limit counts it. The error then ends in `or the adapter facts promise them`, for example `exec adapter: the cost has no usd, but a limit of the call counts them or the adapter facts promise them`.
- When the config loads, ADS refuses a `cost` list that leaves out an amount with a limit, because each call would fail after its spend. For example `adapters.codex: facts.cost says the agent does not report tokens, but the fixed token cap of a change limits tokens for the implementer: add tokens to facts.cost`. For the `escalate_to` adapter of the implementer, the error says `for the implementer (escalate_to of <implementer adapter>)`.
- Every role has a token limit, so a role adapter with a `cost` list must list `tokens`. The assessor and `needs_design_adapter` have no USD limit, so adapters that report only tokens are accepted.
- A limit of the sweep that the config does not set is marked `(built in)`, for example `sweep.budget.tokens (built in)`.
- A trunk config that already has such a list still reads, so a team-rule change can repair it. `ads doctor` shows the error as an `Adapter costs` warning ([Getting started](/ads/docs/getting-started/#check-ads-doctor)).

### Answers for a stuck change

Before ADS asks about a stuck change, an agent reads the code, the failures, the review findings and your earlier answers. It writes one or two specific answers, and `Details` lines explain each one. It recommends its first answer, or `stop` when no answer is likely to work. This applies to these questions:

- The last two rounds made no progress.
- The final review found a problem again.
- The arbiter gave no usable ruling on a finding, or a finding came back after the ruling.
- Two checks, for example the proof of the tests and another check, contradict each other.
The answer you pick goes to the next agent with its details. You can always type your own answer. The text comes from an agent, so an answer of it never approves anything: it allows no file outside the plan and approves no plan.

The call uses the adapter of the implementer and can only read. It takes at most 3 minutes and counts toward the token cap of the change. When the call fails, the question offers general answers, such as `try a different change`.

## Open changes after an update of ads

Update ADS on every computer of the team at the same time. An older ADS refuses a change that has files outside the plan, a change whose log holds the event `tests.edits_reviewed` of the review of test edits, a change that started under rules 3 (unlocked tests), and a change that started under rules 4 (`SigningPolicyRules`, which reserves rules 3 for unlocked tests). `ads audit verify` replays historical unattended signatures under rules 0, 2 and 3.

When a new ADS changes the rules of a change, each open change starts again once, at the next `ads work` on it. The new try begins from the current code, and its agents get your earlier answers. The old branch stays.

- The new try lands by its own checks only. A dispute, a question or the higher risk of the old try does not make it wait for your sign-off. This does not hold when an older ADS started the old try after a try of the new ADS.
- ADS can ask again for a sensitive file that you allowed before the restart, because the new try starts with no allowed files.
- A change that already passed its review does not start again. It keeps its old rules.
- A change that waits on a budget question of an older ADS does not start again by itself. Stop it first, then start it again ([Limits of a change](#limits-of-a-change)).

Land or finish the open changes that you do not want to restart before you update.

## Example: the same fix, two outcomes

A 12-line fix in `src/` lands by itself; the same fix touching `package.json` waits for you.

**Situation.** Issue #12 asks to round a fee. The team declares it `low`.

**You say**

```text
fix #12
```

**You see**, when the fix changes 12 lines in `src/` only:

```text
#12  Step   risk low: as declared
…
#12  End    landed · …
```

**You see**, when the same fix also adds a dependency to `package.json`:

```text
#12  Step   risk high: package.json matches a path rule
…
#12  End    ready for sign-off · …
```

**What happens.** In the first case the risk stays `low`, 12 lines is within the limit of 200, and the change lands by itself once every check and the final look pass. In the second, `package.json` is a dependency manifest, so a path rule makes the change `high`: six review layers check it, and it waits for your `ok <code>` (see [Approvals, undo, pause and stop](/ads/docs/approvals-and-undo/)).
