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
  - internal/flow/repair.go
  - internal/stage/repair.go
  - internal/agent/prompts/test_repair.md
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
syncedFrom: 14cc6c9137e64bd3a144408438032caa5f83e0c7
verified: 2026-12-21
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

The team rule `unattended: true` (default `false`) lets the team key land every risk below `critical`:

- A `high` change lands by itself. So does a `medium` change after a dispute or a stall, and a fix of a sweep issue at `medium` or `high`.
- A `critical` change still waits for your sign-off. A reviewer can raise the risk to `critical`, and an unknown risk class waits too.
- The size and scope limits below still apply. `high` has no line limit by default: set one with `review.max_diff_lines`, for example `review: {max_diff_lines: {high: 800}}`.
- A change whose final review did not run on the reviewed code waits for your sign-off.
- A question of the team, such as a plan, still stops the change until you answer.

Turn it on with a team-rule change, which needs your approval. ADS reads it only from the config on the trunk. `ads audit verify` checks each landing with the config of the trunk commit it landed on. The rest of this page describes the default, with `unattended` off.

A report that starts with `Ready for sign-off` waits for you. Its `Sign-off` line says `read the code with ads diff 13, then approve` (the issue number, or the change id when there is no issue). Claude Code runs `ads diff 13` for you, then asks for your approval in the same turn. `ads diff` is read-only and pushes nothing. In a Claude Code session it lists the changed files, then opens the code in the tool git names in `diff.guitool` when that is set. Else it says `Read it in ads inbox: select #13 and press d.`: `ads inbox` shows the code over its list, and a sign-off approval there shows `Approve` under the code ([Approve in the dashboard](/ads/docs/approvals-and-undo/#approve-in-the-dashboard)). In a terminal it opens `diff.tool` or `diff.guitool`, else the ADS viewer in place. Next to the code, the ADS viewer shows the implementer's summary of each round and its notes on the lines it calls significant ([One more round](/ads/docs/everyday-use/#one-more-round)).

After your `ok <code>`, the change is signed with your key. If the change moved in the meantime, the sign-off stops and the team gives a new report.

Each `ads work` on a change that waits for your sign-off runs the checks again on the current trunk. The report then shows the notes the team learned, so you see them before you sign off. If the trunk moved and the change now conflicts with it, or a check fails, the change goes back to the team instead of showing ready.

To change a change that waits for your sign-off, say "change X" in the session instead of approving. Claude Code passes your words with `--answer`, the team runs one more round with them, and the change then shows ready again with the new code. The tokens of that round count toward the token cap of the change. When the change already used its cap, the request ends the change ([Limits of a change](#limits-of-a-change)).

Only a request in the session starts this round. A comment on the pull request of a waiting change does not: comments steer only rounds that are running. Until the requested round has run, the sign-off waits. `ads ask signoff` and `ads signoff` say `a change request waits: run ads work first, then sign off the new code`. If you ask for a change while the change is landing, ADS stops the landing and runs the round first. If an older ADS ignored a request on a waiting change, that request runs at the next `ads work` on the change after you upgrade.

When the code of a change stays on your machine until your sign-off (high risk, or a CI file), ADS opens its pull request as a draft. The pull request text says that the code stays on this machine, and how to read it: run `ads diff 13` in the clone that ran ADS. When GitHub refuses a draft, ADS opens a normal pull request instead.

## Path rules

A change to one of these files is `high` risk:

- dependency manifests and lock files, such as `package.json`, `go.mod` or `Cargo.lock`;
- package manager settings and test runner configuration, such as `.npmrc`, `pnpm-workspace.yaml`, `vitest.config.*` or `jest.config.*`. A repository set up before this default existed keeps the list in its own `.ads/config.yaml`;
- CI configuration and build files, such as `.github/**` or a `Makefile`;
- `**/auth/**`, `**/crypto/**` and `**/migrations/**`;
- the files that steer agents: `.claude/**`, `CLAUDE.md`, `AGENTS.md`, `.mcp.json`, and others.

A change to `.claude/**`, `.mcp.json`, `CLAUDE.md`, `**/CLAUDE.md`, `AGENTS.md`, `.github/workflows/**`, `.github/actions/**`, `.gitmodules` or `.gitattributes` is `critical`.

## Size limits

Even within its risk, a change lands by itself only when it is small. The limit counts added plus deleted lines, without the new frozen tests. An edit or a deletion of an existing test counts, and so do the files outside the plan ([below](#files-outside-the-plan)):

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

After you allow it, the change waits for your sign-off, also with `unattended: true`. The change keeps the higher risk of that file, also when the implementer removes it later. A sensitive test outside the plan that the test author edits or deletes raises no question, but the change waits for your sign-off too.

The sign-off question shows each sensitive changed file in full. It lists at most 32 of them. With more, or with a path too long for one line, the question is refused: split the change into smaller changes.

## Checks

The checks are the commands under `checks` in `.ads/config.yaml`. `ads init` writes them for the stack it finds in the root files of the repository (`go.mod`, `Cargo.toml`, `package.json` with its lock file, `pyproject.toml`, `uv.lock`, `poetry.lock`). It reads those files and runs nothing. A Go module gets the Go checks. A pnpm repository with Vitest in its root `package.json` gets the check `pnpm exec vitest run` and `checks.setup: "pnpm install --frozen-lockfile --prefer-offline"`. npm, yarn, Jest, Rust and Python with pytest get their own commands. The `Stack` line of `ads init` names what it found. A repository with no known stack gets no check command, and `ads work` refuses to start until the config names one: `No check command in .ads/config.yaml`.

`checks.setup` is an optional command that prepares a checkout, for example `pnpm install --frozen-lockfile`. ADS runs it once in each checkout it makes before the checks run there: the change, the copy of the base, the copy for the tests and the copy for a reviewer's reproducer. It runs with the same tools, temporary home and `checks.timeout_seconds` as the checks, so a package manager starts with an empty cache each time and needs network access. With `sandbox.driver: container` the checks have no network, so an install that needs a registry fails there. `setup` is a reserved check name.

A check that fails the same way on the base, before the change, is accepted only up to `medium` risk. From `high` up it blocks the round. The report then says `checks fail on base too`, not `checks pass`.

A check that cannot run proves nothing about the code: a missing tool, packages that are not installed, a Go module that the read-only module cache of a check image does not hold, no test files, or a failed `checks.setup`. The fix then stops with one question about the environment, instead of one more round:

```text
Waiting for you: #12 ApplyFee truncates instead of rounding
Blocked      The check "test" could not run; the output says: "No test files found, …
Options      1. stop  2. I fixed it, run the checks again
Recommended  I fixed it, run the checks again
Answer       say what to do in your own words, for example by repeating an option
```

Fix the environment, then answer `I fixed it, run the checks again`: ADS runs the checks again on the same code, with no new round. To give up, stop the change.

## Tests of a change

The test author writes new test files that carry the change tag in their name, for example `split_cdr0007_test.go`, or `split.cdr0007.test.ts` in the usual JavaScript and TypeScript form. Only the test author writes tests. When a request says "add tests", the assessor turns it into acceptance criteria, and the implementer never writes a test file, even when the issue or your answer asks it to: a new test file counts as a test edit, and ADS refuses it.

The test author can also write the files that `checks.test_support_paths` names, for example Go `testdata/` snapshot files that a test compares against. These files are frozen with the tests, so the implementer cannot change them, and they need no change tag. They are not given to the test runner, and they count toward the scope and size limits like any other new file. A `bug` or `feature` change still needs at least one test file: support files alone fail with `test author wrote no tests`. A new support file that can change how the existing tests run makes the change at least `high`, so it waits for your sign-off. That covers `conftest.py`, a `__mocks__` file, a Jest or Vitest config or setup file, any Python or JavaScript file, and any support file outside a `testdata` folder.

A golden snapshot is the exception: a file below a `testdata/golden/` folder that is not runner code or a runner file. Any Python or JavaScript file, a `conftest.py`, a Jest or Vitest config or setup file and a `__mocks__` file keep the frozen check there too, because a test runner loads them. The implementer may regenerate one, a frozen one or one that already exists on the trunk, for example after it changes a prompt that a snapshot records. Adding, deleting or linking a snapshot is still refused. A change that changes a snapshot is at least `high`, so it waits for your sign-off. The risk reason names the file, for example `snapshot update: internal/stage/testdata/golden/implementer.prompt.md`. The report says `the change updates the golden snapshot internal/stage/testdata/golden/implementer.prompt.md`, and `ads status --json` gives the risk source `snapshot`.

A test file must load in the test runner. A file with a syntax error, or one that imports a module that does not exist, proves nothing about the code. With a plain `vitest run` or `jest` test runner, ADS adds the JSON report of the runner to the frozen run to see this. It refuses such a file before it freezes the tests and asks you, with the file and the error in the question. A test of a `feature` change may import a new module of the change, by a relative path or, with Vitest, through a path alias that stays inside the repository. ADS reads the aliases from `vitest.config.*`, `vite.config.*` and the `compilerOptions.paths` of `tsconfig.json`. Set `checks.oracle: exit` to judge the run by its exit code only. Go tests get the same rule from the compiler. A test of a `feature` change may call new names of the change, but any other compile error refuses the tests, and the question names the first compiler errors, each after its file name, line and column, for example `frozen tests do not compile on base: x_cdr0001_test.go:6:14: undefined: x (+2 more)`. When the frozen tests stop compiling later, the implementer gets each compile error with its position at the end of the check output.

`checks.test_file_checks` names checks, for example `[lint]`, that also judge the files of the test author before ADS freezes the tests. Each name must be a command of `checks.commands`. When such a check fails with a finding in a test file, ADS refuses the tests and asks you: `A check fails on the tests: "..."`, with the check and its lines. A finding in any other file stays for the implementer. For a `feature` change, a type error on a name that the change adds is not counted.

Before it freezes the tests of a `bug` or `feature` change, ADS runs them on the base, without the change, and they must fail there. For a `feature` change in Go, ADS looks at each test function: a new test may not pass on the base, and at least one new or changed test must fail. A test method of a suite, such as `func (s *S) TestX`, counts as a test function. A test whose code did not change still counts as changed when a declaration that it uses changed, for example a top-level table of cases that got a new row. ADS judges each test by its folder and its name, so two tests with the same name in two folders each get their own result. An old test may pass, also when the test author changed it, for example to add a new item to a test that lists every item. The `Ready for sign-off` report then lists each changed old test that passed, one on each line under `Old tests    passed on the base:`, as the file path and the test name, for example `calc/calc_test.go: TestAdd`. The sign-off question lists the same tests under `Changed old tests that pass on the base too (check they were not weakened):`, so you can check that the change did not make them weaker.

When a new Go test of a `feature` change passes on the current code, ADS first sends the tests back to the test author, once, in the same try, with no question. The test author gets the name of each such test and the rule: every test must fail on the current code, so a check of current behaviour goes inside a test that fails on the base, or the test is dropped. This second run of the test author counts toward the token cap of the change. Only when the new tests have the same problem again does ADS ask you, and a `Sent back` line under the question says that it already sent them back:

```text
Waiting for you: #20 Add a half-up mode to ApplyFee
Blocked      The tests were refused: "frozen test passes on base: TestApplyFeeHalfEven".
Sent back    ads sent the tests back to the test author once before this question
Options      1. write the tests again without this problem  2. stop
Recommended  write the tests again without this problem
Answer       say what to do in your own words, for example by repeating an option
```

This example shows the general answers. When an agent finds a specific way to write the tests, its answers replace them ([the answers of an agent](#answers-for-a-stuck-change)).

When a frozen test file cannot load later, ADS runs it again on the frozen tests without the change. If it loads there, the change broke it, and the implementer gets another round. If it fails there too, no round of the implementer can fix it. ADS then calls the test author back in the same try to fix the file so that it loads, with the same tests (see below). There is no question. ADS asks only for a `docs` change or an undo, which have no test author, when the test author kept the file and it still cannot load, or when the try has used all its test repairs:

```text
Waiting for you: #11 Share link escapes HTML
Blocked      Could not load the frozen test "apps/api/src/share.cdr0004.test.ts": "Transform failed…
Options      1. rewrite the tests  2. stop
Recommended  rewrite the tests
Answer       say what to do in your own words, for example by repeating an option
```

Answer with how the tests must be written. ADS ends this try and starts a fresh one: a new test author gets your answer and the error, and its tests are frozen again. A frozen test is never edited.

The implementer may not change test files. The test author therefore adds new items to an old test that lists every item of a kind, for example every setup step, when the change adds one.

The team can delete files, for example in a cleanup. The implementer deletes files that are not tests. The test author deletes old tests of behavior that the change removes. A change that deletes old tests is at least `high`, so it waits for your sign-off, and the sign-off question names each deleted test ([Approvals, undo, pause and stop](/ads/docs/approvals-and-undo/#the-approval-block)). ADS never deletes a file outside the checkout, in `.git` or in `.ads` this way.

Once the tests are frozen, ADS calls the test author back in the same try, for a test repair, in four cases:

- The fix changes or deletes a frozen test, or changes another test file. ADS refuses that commit.
- The implementer asks for a test change instead of editing a test: it names 1 to 20 test files and says why. ADS does not commit that round, and drops its summary and disputes.
- A frozen test file cannot load, as above.
- The last two rounds made the same change, and the frozen tests are among the checks that still fail. Then the implementer asked for nothing: ADS asks the test author whether a frozen test blocks a correct fix, and gives it every frozen test of the change.

The test author gets the test files to judge, the reason of the implementer when it gave one, and the checks that failed. It works on the base code plus the frozen tests, and never sees the code of the implementer. It may change, add or delete only those files. Deleting a test file of the base makes the change at least `high` risk. It must keep what each test checks. Then it does one of two things:

- It changes the tests. ADS checks them with the same rules as the first tests, freezes them again, and the implementer goes on with the new tests.
- It keeps the tests, with a reason. The implementer reads the reason in its next round and must change the code instead. When the new tests break a rule, ADS keeps the old tests too, and the implementer reads why.

In a `bug` or `feature` change, a new test file and a file of the first frozen tests must still fail on the base after a repair. An existing test file that was not in the first frozen tests may pass on the base, as long as another frozen test still fails there. An example is a list that must name each new field. A repair that deletes a frozen test is refused when no remaining test fails on the base.

The run goes on with no question. The call of the test author counts toward the token cap of the change. When a repair after two same rounds changes or deletes a frozen test, the change becomes at least `high` risk, so you sign it off: ADS, not the implementer, asked for that test change. The `Risk` line then gives the reason `a no_progress test repair changed frozen tests:` with the test files.

The report shows one `Tests` line for each repair, for example `Tests        changed after the lock: p/n_test.go (new), p/c_test.go (changed) · reason: …`, or `kept after a request: p/k_test.go · reason: …` when the test author kept the tests that the implementer asked for. A repair that ADS started itself and that kept the tests says `kept:`. The report shows at most 2 repairs, then `+N more`. The sign-off question lists every test file changed after the lock ([Approvals, undo, pause and stop](/ads/docs/approvals-and-undo/#the-approval-block)).

When the implementer asks again for tests that the test author kept, ADS gives it the same reason without a new call. When it asks a third time with nothing new in between, ADS stops and asks:

```text
Waiting for you: #12 ads init creates missing labels
Blocked      The implementer asked again to change the tests "internal/onboard/wizard_test.go". The test author wants to keep them: "…".
Proposed     Expect the new label text in TestWizardLabels …
Options      1. let the test author change these tests  2. stop
Recommended  stop
Answer       say what to do in your own words, for example by repeating an option
```

`Proposed` shows the test change in the words of the implementer, when it gave a reason. When ADS refused the new tests of the test author, the question says `ads refused what the test author did` with the reason, and it recommends `let the test author change these tests`.

After any answer but stop, the count starts again: when the implementer repeats its request, ADS calls the test author, who also reads your answer.

A try gets at most 3 test repairs. A request that ADS answers with an earlier reason, with no new call, does not count. When the implementer asks for a fourth repair, ADS asks the same kind of question, for example `The implementer asked again to change the tests "internal/onboard/setup_test.go" after 3 test repairs in this try.`, and recommends `let the test author change these tests`. Your answer allows up to 3 more test repairs. After 3 repairs, a frozen test that cannot load and two same rounds get their own question again, with no repair.

A `docs` change and an undo (a revert change) have no test author, so they keep the older question. ADS asks it at once:

```text
Waiting for you: #16 Document the label setup
Blocked      The test path check refused the commit: the fix changed test files, but the tests are frozen: "internal/onboard/wizard_test.go"…
Options      1. rewrite the tests  2. stop
Recommended  rewrite the tests
Answer       say what to do in your own words, for example by repeating an option
```

Answer with how the tests must change. ADS ends this try and starts a fresh one: a new test author gets your answer, the refused test files and the output of the checks that failed.

When ADS refuses the tests before it freezes them, it asks how to write them, and your answer goes to the test author of the same try. If the trunk moved after that try started, for example with a fix that lets the tests compile, ADS ends the try and starts a fresh one on the new trunk instead. Its test author gets the question and your answer.

A change that an older ADS left stuck, with its last try failed and no try open, no longer stops every run. `ads work` on it names the cause, and an answer starts a fresh try whose test author gets your answer. A stop ends it too, after your `ok <code>` ([Approvals, undo, pause and stop](/ads/docs/approvals-and-undo/#stop-a-change)).

Only one run works on a change, or on a request, at a time. A second `ads work` on it, from another session or from `ads inbox`, is refused at once with `A run is already running on #12: wait for it to end, or pause or stop it. Nothing was started and no answer was recorded.` While a run works on an answer, the question is no longer offered in the other place.

When a run ends in the middle of a step, for example after a crash or a closed terminal, `ads status` shows the change as stuck once its claim has expired, for example `stuck: the run stopped in the review of round 2 (last step 2026-12-20 10:15 UTC) and nothing works on it; to resume it, run ads work 12`. `ads work 12` resumes it from that step.

For a change of type `refactor`, `chore` or `docs`, each acceptance criterion names what stays the same, for example "MONOREPO_ROOT still resolves to the same path", and the new text goes in the intent. So a comment-only change in a code file is a `chore`, and its tests check that the code still behaves the same, never the text of the comment. The intent also names the files and the functions that hold the code to change, so the implementer starts at the right place. A repository that keeps its own `.ads/prompts/assessor.md` or `.ads/prompts/test_author.md` does not get these rules.

## Review layers

Each layer is a separate reviewer. The more risk, the more layers:

<div class="table-wrap">

| Risk | Layers |
|---|---|
| trivial | correctness |
| low | correctness, scope |
| medium | correctness, scope, acceptance |
| high, critical | correctness, scope, acceptance, security, concurrency, api |

</div>

A finding blocks the change only from severity `major`, and only with a reproducer: a test that fails on the change. A finding without both does not block the change.

## Review of test edits

ADS finds each edit or deletion of a test or test support file from git, never from an agent report. A file counts when it existed on the base, or when the test author wrote it. A symlink, a gitlink and a mode change count, and the match of a path ignores letter case.

The agent that made the edit, the implementer or the test author, gives a reason of at most 500 bytes and says if the tests now catch less than before. The correctness reviewer then answers on each edit: accept or reject, whether it is weakened, and a reason. It runs at every risk level when the change has test edits. The reviewer gets the version before and after of each file. A version above 64 KiB is cut, and the cut is visible. A binary file shows its size only.

A missing answer is asked once more. A path that still has no answer counts as accepted and weakened, and its reason says `the reviewer gave no answer`. The final look can also mark an edit as weakened. After a rebase, a test that only the trunk changed is no edit. After a test repair, the edits of the implementer stay its own, with their weakened marks.

A test path that the log cannot record, for example `x\y_test.go`, stops the review with a clear reason before any reviewer call. A change with too many test edits to record stops with `too many test edits to record: split the change`.

The answers are information only. They do not change the risk, what lands or when, and the frozen tests stay locked. The report lists the edits: a `Test edits` line starts with `rejected:` for a rejected edit, a `Weakened` line shows a weakened one, both in full, and every other edit has one `Test edits` line. The sign-off question lists them first, as `Rejected test edits:`, `Weakened tests:` and `Edited tests:` ([Approvals](/ads/docs/approvals-and-undo/#the-approval-block)). `ads diff` lists the files in the same order. `ads status --json` has them in `change.test_edits` ([Status API](/ads/docs/status-api/#one-change)).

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

The team rule `plan_gate` is on when the config leaves it out. To start changes with no plan question, change the team rules, for example "turn off the plan gate". By default the assessor decides whether a `bug`, `chore` or `refactor` change needs a plan. The team rule `needs_design_adapter` names another adapter that decides it, in one more agent call.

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

A reviewer can raise the risk. The change then follows the rules of the higher risk, and the report says so on its `Risk` line, for example `Risk         high: security review raised it, declared low`. A change you expected to land by itself can then wait for your sign-off. A test repair that ADS started after two same rounds, and that changed or deleted a frozen test, raises the risk to at least `high` the same way.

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
| Time of one agent call | 60 minutes |

</div>

Tokens count every kind, cache reads included. ADS checks the cap before each agent call, so the last call can go over it. A call that runs 60 minutes is stopped and tried once more; when that call runs 60 minutes too, the change ends. ADS does not count the tokens of a call that it stopped, because the agent reports them only at its end.

A change that reaches a limit ends. ADS closes its pull request with its branch, as for a stop, and prints its report with the reason, for example `this change used its 60 million tokens`. The log of the change stays. To try again, say "work on #12" (`ads work 12`): it starts a new change with a new count. The queue leaves such an issue out until you do that. A change that passed its review has no limit any more, because its landing needs no agent.

The calls of a fix have no dollar limit. The assessor call has a limit of $1.00 and 10 minutes. Claude Code gets a dollar limit as `--max-budget-usd`. A call that reaches it fails, and its cost still counts. Ctrl-C on `ads work` ends the running stage cleanly, and a run that was killed counts up to the last thing it recorded, at most about 5 minutes back.

An older ADS had a budget for each risk and asked for one more budget. Such a question can only be stopped now: `this change waits on a budget question of an older ads: stop it, then start it again`. The settings `budgets`, `budget_auto_grants` and `adapters.<name>.max_budget_usd` are gone. ADS ignores them on the trunk, `ads doctor` names them in a `Removed settings` warning, and a team-rule change whose config still holds one is refused with `budgets is not a setting any more: remove it`. The limits of a [sweep](/ads/docs/find-work/) stay.

The changes of one clone take turns at their checks: only one runs its checks at a time, before the review and again before the landing. Two full test runs at once slow each other down until both reach their time limit. The agents of other changes keep working meanwhile. A change that waits for its turn prints `another change runs its checks now: this change waits for its turn.` once. The wait does not count in the 3-hour window of a sign-off. A pause or a stop ends the wait within 30 seconds, and Ctrl-C ends it at once.

When the last two failed rounds made the same change and the checks gave the same results, the change makes no progress. ADS then stops before another round and asks one question:

```text
Waiting for you: #12 ApplyFee truncates instead of rounding
Blocked      The last two rounds made the same change and the check "test" failed the same way: …
Options      1. Round the fee half to even in ApplyFee and keep the truncation in FeePreview
             2. stop
Details      1. …
Recommended  Round the fee half to even in ApplyFee and keep the truncation in FeePreview
Answer       say what to do in your own words, for example by repeating an option
```

When the frozen tests are among the checks that still fail, ADS first calls the test author for a test repair, with no question ([Tests of a change](#tests-of-a-change)). It asks only for a `docs` change or an undo, when the test author kept the same tests before, or when the try has used its 3 test repairs. When ADS knows the cause, the question names it, for example a check that fails on the base too at a risk that does not accept that. An agent writes the first option ([the answers of an agent](#answers-for-a-stuck-change)). When it wrote none, the options are `try a different change` and `stop`, and ADS recommends `stop`. To try again, pick an answer, or say what the implementer must do differently. A `Proposed` line shows what the implementer said about its last round. A change in the diff or in any check result never triggers this question, and the count starts again after your answer or a test repair.

A fix can also go round in circles while each round changes the code: the frozen tests and one other check fail in turn. One round only the frozen tests fail, the next round only the other check fails, then only the frozen tests again. The two tests likely contradict each other, so another round would only flip them again. After three such failed rounds, ADS stops before another round and asks one question:

```text
Waiting for you: #12 ApplyFee truncates instead of rounding
Blocked      The frozen check and check "test" failed in turn for three rounds: the tests may contradict each other. frozen: "…"; test: "…".
Options      1. rewrite the tests  2. try a change that passes the frozen tests and the other tests  3. stop
Recommended  stop
Answer       say what to do in your own words, for example by repeating an option
```

Each quote is one failing line from the output of that check. The second option gives the implementer another round. An agent replaces it with a specific answer when it finds one ([the answers of an agent](#answers-for-a-stuck-change)). `rewrite the tests` ends this try and starts a fresh one: a new test author gets your answer, the question and the output of the checks that failed. Rounds where both checks fail together, or where only one of them fails each time, never trigger this question. As above, the count starts again after your answer or a test repair.

ADS can count only what the agents report. An `exec` agent must report each amount that a limit of its call counts, or ADS refuses its answer:

- With a token limit, its `cost` reports at least one of `tokens_in`, `tokens_out`, `tokens_cache_write` and `tokens_cache_read`. Every call of a fix has one, the assessor call too.
- With a dollar limit, its `cost` reports `usd`. The assessor always has one, so an `exec` assessor always reports `usd`.
- A field that is `null` counts as missing. A reported `0` is accepted.

The error names what is missing, for example `exec adapter: the cost has no usd and no tokens, but a limit of the call counts them`. A `claude` agent fails the same way when its call has a dollar limit and Claude Code reports no cost: `claude adapter: output has no total_cost_usd, but a limit of the call counts usd`.

An `exec` adapter can declare in its `facts` block which amounts its agent reports, for example `facts: {cost: [tokens]}`. `cost` lists `tokens`, `usd`, both, or none (`[]`). An amount that the list leaves out is declared as not reported. Without `cost`, ADS checks each answer against the limits of its call, as above.

- After each call, an answer that leaves out an amount the list promises fails, also when no limit counts it. The error then ends in `or the adapter facts promise them`, for example `exec adapter: the cost has no usd, but a limit of the call counts them or the adapter facts promise them`.
- When the config loads, ADS refuses a `cost` list that leaves out an amount with a limit, because each call would fail after its spend. For example `adapters.codex: facts.cost says the agent does not report tokens, but the fixed token cap of a change limits tokens for the implementer: add tokens to facts.cost`. For the `escalate_to` adapter of the implementer, the error says `for the implementer (escalate_to of <implementer adapter>)`.
- Every role has a token limit, so a role adapter with a `cost` list must list `tokens`. The assessor also has the limit of $1.00 per call, so an `exec` assessor with a `cost` list must list `tokens` and `usd`. The same holds for the adapter that `needs_design_adapter` names, which makes a second assessor call. For it the error says `for the assessor (needs_design_adapter)`.
- A limit of the sweep that the config does not set is marked `(built in)`, for example `sweep.budget.tokens (built in)`.
- A trunk config that already has such a list still reads, so a team-rule change can repair it. `ads doctor` shows the error as an `Adapter costs` warning ([Getting started](/ads/docs/getting-started/#check-ads-doctor)).

### Answers for a stuck change

Before ADS asks about a stuck change, an agent reads the code, the failures, the review findings and your earlier answers. It writes one or two specific answers, and `Details` lines explain each one. It recommends its first answer, or `stop` when no answer is likely to work. This applies to these questions:

- The last two rounds made no progress.
- The final review found a problem again.
- The arbiter gave no usable ruling on a finding, or a finding came back after the ruling.
- The frozen tests and another check contradict each other.
- ADS refused the new tests.

The answer you pick goes to the next agent with its details. You can always type your own answer. The text comes from an agent, so an answer of it never approves anything: it allows no file outside the plan and approves no plan.

The call uses the adapter of the implementer and can only read. It takes at most 3 minutes and counts toward the token cap of the change. When the call fails, the question offers general answers, such as `try a different change`.

## Open changes after an update of ads

Update ADS on every computer of the team at the same time. An older ADS refuses a change that has files outside the plan, and a change whose log holds the event `tests.edits_reviewed` of the review of test edits.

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
