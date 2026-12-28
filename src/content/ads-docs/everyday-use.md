---
title: Everyday use
summary: Recipes for the things you ask Claude Code every day, each with what you say, what you see and what happens.
order: 1
sources:
  - README.md
  - skills/ads-workflow/SKILL.md
  - internal/cli/diff.go
  - internal/cli/diffinput.go
  - internal/diffview/model.go
  - internal/cli/status.go
  - internal/cli/inbox.go
  - internal/cli/inbox_repos.go
  - internal/repos/repos.go
  - internal/inbox/model.go
  - internal/inbox/panes.go
  - internal/inbox/mouse.go
  - internal/inbox/approvals_view.go
  - internal/inbox/overlay.go
  - internal/flow/inbox.go
  - internal/flow/options.go
  - internal/flow/stuckanswers.go
  - internal/flow/session.go
  - internal/cli/work.go
  - internal/cli/trust.go
  - internal/flow/status.go
  - internal/flow/follow.go
  - internal/flow/ask.go
  - internal/flow/work.go
  - internal/flow/stranger.go
  - internal/flow/trustwords.go
  - internal/flow/trustfacts_test.go
  - internal/flow/trustrules.go
  - internal/report/report.go
  - internal/report/report_test.go
  - internal/report/view.go
  - internal/report/view_test.go
  - internal/flow/memorywaiting.go
  - internal/cli/memorydrift.go
  - internal/cli/memoryflags.go
  - internal/cli/memory.go
  - cmd/ads/testdata/script/session_approval.txtar
  - cmd/ads/testdata/script/trust_risk_rule.txtar
  - internal/flow/trustexempt.go
  - internal/trust/exempt.go
  - internal/cli/github_test.go
  - cmd/ads/testdata/script/github_flow.txtar
  - internal/flow/handcommits.go
  - internal/flow/triage.go
  - internal/flow/closed.go
  - internal/inbox/panes.go
  - internal/flow/plangate.go
  - internal/config/config.go
  - internal/flow/diff.go
  - internal/inbox/room.go
  - internal/inbox/room_act.go
  - internal/inbox/room_motion.go
  - internal/inbox/room_timeline.go
  - internal/inbox/room_view.go
  - internal/inbox/room_log.go
  - internal/flow/steplog.go
  - internal/flow/live.go
syncedFrom: 088e613bcad6ac342f230ce45dbb6d8817ca7e80
verified: 2026-12-28
---

This page answers: what do I say to Claude Code for the common jobs, and what comes back? After setup you never type an `ads` command yourself. Claude Code runs `ads` for you and shows its output as it is. Each recipe below starts with what it gets you.

Every session in a repository that uses ADS starts with a one-line reminder of what to say:

```text
ads: say "fix #N", "work the queue", "what is waiting for me?" or "sweep the codebase". Approve with "ok <code>". New here? Say "what is ads?".
```

## Get a tour

You learn the workflow in five steps, with the real state of your repository.

**Situation.** You open Claude Code in a repository that uses ADS for the first time.

**You say**

```text
what is ads?
```

**You see** a short tour in plain words: what ADS does, where work comes from, what to say, how approvals work, and last the list of what waits for you now. The tour changes nothing. "how do I start?" gives the same tour.

## Fix an issue

You get a change with tests and a review, from one sentence.

**Situation.** Issue #12 says a fee is truncated, but not how it should round.

**You say**

```text
fix #12
```

**You see** one question, because the issue is unclear:

```text
Waiting for you: #12 ApplyFee truncates
Blocked      Round half up or half even?
Options      1. half up  2. half even  3. keep truncating
Recommended  half up
Answer       say what to do in your own words, for example by repeating an option
```

**What happens.** Claude Code runs `ads work 12` in the background. When the request is clear, the team writes the tests (none for a docs change), makes the change and reviews it, and you get a report that starts with `Landed`, `Ready for sign-off` or `Waiting for you`. A feature change, or another change with open design choices, first stops at its plan ([Approve a feature plan](/ads/docs/everyday-use/#approve-a-feature-plan)). Here it asks first. Answer in your own words, for example "half up": the team goes on from where it stopped. A plain description works as well as an issue number, for example "add a cover target to the Makefile". For a new feature or a structurally complex change, Claude Code first asks whether you want to brainstorm the spec with it. After a yes, you talk the spec through, and only the decisions you agreed on go to the team. It does not ask for a bug, a small fix, a chore, a resume, an answer or a queue run.

In a repository without a remote, detach the trunk from any worktree before starting `ads work`.

`ads work` exits 0 when the change landed, when it stopped or paused as you asked, and when it skipped an issue. It exits 2 when the change waits for you: a question, a sign-off, or a stop or pause that a plain run found. Exit 2 is not a failure, even when the session marks the background command as failed. Only exit 1 is an error. A warning such as `GitHub: …` or `no sandbox: …` shows once: a GitHub warning once per change and text in one run, and `no sandbox` once per change across runs. A new change of the same issue, such as a new try after a stop, shows it again.

Comments of accounts without write access never reach the team: `ads work` drops them. An issue that such an account opened waits for your `ok <code>` before the team reads it ([Approvals, undo, pause and stop](/ads/docs/approvals-and-undo/#an-issue-from-another-account)).

## Approve a feature plan

You see how the team means to build a feature before it spends anything on the work.

**Situation.** #13 asks for a new `cover` target in the `Makefile`, and the assessor types it as a feature.

**You say**

```text
fix #13
```

**You see** the plan question, then the whole plan:

```text
Waiting for you: #13 Add a cover target to the Makefile
Blocked      Approve this feature plan, or answer with what to change.
Options      1. approve  2. stop
Recommended  approve
Answer       say what to do in your own words, for example by repeating an option
Plan
  Approach   Add a cover target that runs go test with a cover profile.
  Choice     Where the profile goes: cover.out in the root
  Rejected   a build folder: the repository has none
  File       Makefile
  Test       make cover writes cover.out
```

**What happens.** A feature change stops at its plan before the test author starts. The plan shows the approach, each choice with the option taken and the options rejected with their reasons, the files and the tests. Approve it in your own words, for example "yes", "ok" or "go": Claude Code runs `ads work 13 --answer approve`, and the team goes on with this plan. The assessor does not run again, so the approval costs nothing. ADS itself takes only the whole word `approve` as an approval, so a plain "yes" typed in a terminal asks for a new plan. To change the plan, say what to change, for example "put the profile in build/": Claude Code passes your words to the assessor, and you get a new plan. The signed change log records the plan and your approval when the work starts. `stop` drops the request with no approval, because no change exists yet. A bug fix, chore or refactor stops at a plan only when the assessor finds open design choices. A docs change never does. The team rule `plan_gate: false` turns the stop off. Without the key it is on.

## Work the queue

You clear the issues you labeled for the team, one at a time, without starting each one.

**Situation.** Three open issues carry the `ads` label.

**You say**

```text
work the queue
```

**You see** the report of each change, then what waits for you, one decision at a time:

```text
Landed: #12 ApplyFee truncates instead of rounding            bug · risk low · 1.2M tokens · $0.21
…

Ready for sign-off: #13 Add a cover target to the Makefile    feature · risk high · …
…
Sign-off     read the code with ads diff 13, then approve
…
2 need you · 1 ready · 1 question
QUESTIONS
  #14 "Split loses the remainder": a question: Keep the remainder on the last share?
```

**What happens.** Claude Code runs `ads work --queue` in the background. It works the open issues labeled `ads`, then the follow-ups the team filed, one at a time by default. From a terminal, `--parallel N` (default `1`) works up to `N` issues at once, `--per-profile N` (default `1`) caps simultaneous calls per named profile across models, and `--batch-tokens N` (default `0`, no limit) sets a soft reported-token ceiling that stops launching new calls once reached without blocking in-flight parallel workers and prints `Batch usage: <spent> / <limit> reported tokens including cache` to stderr; all three flags require `--queue`. When a provider hits a rate or quota limit (`PROVIDER_WAIT`) or the batch allowance runs out (`BATCH_LIMIT`), the open stage stays open for a later run and `ads work` exits with code `2`. The run ends with what waits for you, the same way as `ads status` ([What's waiting](#whats-waiting)): the most urgent decision in full, a summary line, then each other one on one line under the heading of its group. Each decision shows once. Claude Code then takes up to 4 waiting decisions together, in the order the list shows them. When the trunk already does what an issue asks, the run can print `Closed #N "title" as already done. Reopening it puts it back in the queue.` instead of a report ([How a change lands](/ads/docs/how-changes-land/#already-done)). Issues that `ads sweep` filed carry the `ads` label too, so the queue works them like the others. The queue skips an issue that an account without write access opened, with `skipped #N: opened by an account without write access`: say "fix #N" to work on it after your approval.

## Sweep the codebase

You get new work for the team, found in the code instead of written by you.

**Situation.** The queue is empty, and you want the team to look for problems.

**You say**

```text
sweep the codebase
```

**You see** the report of the sweep, with one line per filed issue:

```text
Read 4 files at trunk 3f9c0a7b12de
bugs  1 kept · 1 dropped · 1k tokens
bugs  calc/calc.go:3  Add subtracts
line  calc/calc.go:40
Filed #1 https://github.com/o/r/issues/1
```

**What happens.** Claude Code runs `ads sweep` in the background. Read-only sweeper agents read part of the trunk and file what they find as issues labeled `ads`. A sweep fixes nothing: say "work the queue" next. "what would a sweep find?" runs `ads sweep --dry-run`, which files nothing. "sweep every day" sets a local schedule. [Find work](/ads/docs/find-work/) has the rules, the limits and the schedule.

## What's waiting

You see in one list every change that needs you, and what ended last.

**Situation.** You come back after lunch and want to know what needs you.

**You say**

```text
what is waiting for me?
```

**You see**

```text
Ready for sign-off: #13 Add a cover target to the Makefile    feature · risk high · …
…
Sign-off     read the code with ads diff 13, then approve
…
3 need you · 1 ready · 1 blocked · 1 question · 2 older
↷ Closed 1 issue as already done: #9
BLOCKED
  #14 "Split loses the remainder": a question: The check "test" could not run.
QUESTIONS
  #15 "Export the totals": a question: Which format?
OLDER THAN 7 DAYS
  2 questions with no answer for 7 days. In ads inbox, D drops them; the issues stay open.
Recent:
  #12 "ApplyFee truncates instead of rounding": landed 2026-11-14
```

**What happens.** Claude Code runs `ads status`. It fetches from the remote first, unless another `ads` command in this clone fetched less than 30 seconds ago. So a push from another computer can show up to 30 seconds later, and `ads sync` fetches it at once. A change waits for a sign-off, an answer to a question, or because you paused it. ADS sorts what waits into groups, most urgent first:

<div class="table-wrap">

| Group | What is in it |
|---|---|
| `READY TO LAND` | changes that wait for your sign-off |
| `BLOCKED` | changes that stopped on the tests, the environment, no progress or tests that contradict each other; a stuck change, whose last try failed while no try is open; a change whose run stopped in the middle of a step, for example after a crash or a closed terminal; and a change whose landing stopped in the middle |
| `PLANS TO APPROVE` | plans of a change that has not started yet |
| `QUESTIONS` | every other question |
| `RUNNING` | paused changes, and running changes with no new step for 12 hours or more |
| `OLDER THAN 7 DAYS` | questions with no change yet that nobody answered for 7 days |

</div>

The most urgent decision comes first, in full, as `ads work` prints it: the question with its options, the sign-off report, or the paused report. Within a group, the one that has waited longest comes first. A question is shown whole: its text and its recommendation wrap at words and are never cut with `…`. A stuck change shows a line such as `stuck: the last try failed because an agent's output did not match its schema, and no new try runs`; answer it to start a new try, or stop it. A change whose landing stopped in the middle is not offered as stale: its line says to run `ads resume` in a terminal while no other ads command runs, then to run `ads work` on it again. Then comes the summary line, with the count of each group: `need you` counts every group but the older one. Every other decision follows on one line, under the heading of its group. The older questions are only counted, never listed: `D` in the [inbox](#use-the-inbox-in-a-terminal) drops them, and their issues stay open on GitHub. A question counts as older from 7 days after it was first asked; an answer or a new question starts the count again. A change never becomes older. Claude Code takes up to 4 decisions together, in the order the list shows them, and never the older ones unless you ask. It first shows the full text of each one, then asks them in one round of questions. It runs your answers in the background side by side, at most 3 at once, with one follower for all of them. For waiting plans it first gets up to 4 plan texts the same way, then asks about them together. Approvals still come one at a time, each with its own `ok <code>`. When ADS closed issues as already done, a line under the summary names them, for example `↷ Closed 1 issue as already done: #9`. It stays until you dismiss it with `c` in the inbox, and it also shows under `Nothing is waiting for you.` When nothing waits, the first line is `Nothing is waiting for you.` When learned notes wait for your ok, the first line is `2 learned notes wait for your ok. Say "show waiting notes".` instead. After the list, a line counts the commits on the trunk that ADS did not make since its last change, for example `2 hand commits on main since the last ads change.` Commits merged on GitHub count too. A note commit from `ads note land` does not count, and it does not reset the count ([Team notes](/ads/docs/team-notes/#land-notes-without-a-review)). A line can also say that team notes changed in MxM or that a reviewer flagged a team note ([Team notes](/ads/docs/team-notes/)). Ask "what happened on #12?" for the report of one change (`ads status 12`). When the Claude Code hook that records approvals is missing, the output says `approvals do not work here: run ads init in a terminal`.

## Use the inbox in a terminal

You decide on every waiting change from one full-screen list, with one key for each action.

**Situation.** Several changes wait for you, and you want to handle them outside Claude Code. Keep the inbox open in a terminal tab: it is also where you approve what Claude Code sessions ask for.

**You run**, in a terminal, from any folder:

```text
ads inbox
```

**You see**

```text
╭─ TO DO ────────────────────╮╭─ READY TO LAND ────────────────────────────────────────────────────╮
│▌✓ Ready to land          2 ││▌#268  Keep failing test name in output_tail of a failed go t…  3d  │
│ ✗ Blocked                2 ││ #284  Refuse in-repo rg while the ripgrep config may apply; …  3d  │
│ ? Plans to approve       1 │╰────────────────────────────────────────────────────────────────────╯
│ ? Questions              1 │╭─ DETAIL ───────────────────────────────────────────────────────────╮
│ ○ Older than 7 days      1 ││ #268  Keep failing test name in output_tail of a failed go test r… │
│                            ││ sign-off · Ready to land                                           │
│                            ││ /Users/me/src/agentic-dev-system                                   │
│                            ││ s sign off · d diff · p pause · x stop                             │
│                            ││                                                                    │
│                            ││ Waits for your sign-off. All 3 rounds passed review; the checks    │
│                            ││ pass on the head commit. The change keeps the name of the failing  │
│                            ││ test in output_tail, so the reviewer reads which test failed       │
│                            ││ without opening the log.                                           │
╰────────────────────────────╯╰────────────────────────────────────────────────────────────────────╯
↑↓ move · ←→ pane · enter open · w work · 2 · tab sessions · ? help · q quit
```

**What happens.** The inbox lists every ADS repository used on this machine. A repository joins the list the first time an ADS command runs in it, and a deleted one leaves it. Multiple local clones that share the same ADS remote appear once (preferring the clone you launched from, if any), while still showing fresher local progress, run locks and sessions from sibling clones. The header shows the repository and the trunk, or the number of repositories when there are several, and the same summary line as `ads status`, for example `6 need you · 2 ready · 2 blocked · 1 plan · 1 question · 1 older`. The left pane lists the groups of [What's waiting](#whats-waiting), most urgent first, each with its count, under an `APPROVALS` group when a Claude Code session waits for your approval ([Approve in the dashboard](/ads/docs/approvals-and-undo/#approve-in-the-dashboard)). The right pane lists the items of the selected group, oldest first, and below them the selected item with its repository folder and the keys that act on it. When the pane has room, one line under the keys says in plain words what each key does, for example `a  answer: pick an option or type your own answer; ads sends it to the team and the work goes on`; with no room, one line says that `?` shows them. A stuck item offers `a` (a new try: you say what to change, and ads starts a fresh try from the trunk), `d` and `x`. An item whose landing stopped offers only `d`, with a line that tells you to run `ads resume` in a terminal while no other ads command runs. With several repositories, each row also names its repository. Every action runs in the repository of its row. A repository that can be read neither on your computer nor with a fetch shows its own error line, and the others stay on screen. A repository whose trunk was rewritten on the remote shows its error and no list. `←` and `→` (or `h` and `l`) switch between the panes, and `↑` and `↓` (or `j` and `k`) move in the pane you are in. The mouse works too: a click selects a group or a row, a click on a button acts, and the wheel moves the selection. The inbox first shows the list that is already on your computer. Then it fetches from each repository's remote and updates the list. While that runs, the header says `updating…`, with the names of the repositories when there are several. After it, the header shows the time of the last update, for example `updated 10:32`: with several repositories, the oldest one. The list reloads by itself every 30 seconds. When a fetch fails or takes longer than 60 seconds, the list stays, and the footer says `this list may be old · R tries again` with the reason. After a fetch that took too long, the inbox fetches again by itself only after 5 minutes, and `R` fetches at once. The inbox needs a terminal of at least 80×24: below that it shows only `The terminal is too small: ads inbox needs 80×24.`, and only `q` acts. When nothing waits, the screen says `Nothing needs you · ads work --queue finds new work`. When nothing is listed because a repository could not be read, it says `The repository could not be read · R reads again` instead (`2 of 3 repositories could not be read` when there are several), and the error line of that repository stays in the footer.

<div class="table-wrap">

| Key | What it does |
|---|---|
| `enter` | in the groups pane, goes to the items; on a question, opens its options as `a` does ([Answer a question](#answer-a-question-in-the-inbox)); on any other item, or while a command runs for the item, shows the full report or question, laid out at the width of the window |
| `s` | signs off and lands the change |
| `a` | answers a question: pick one of its options or type your own answer ([Answer a question](#answer-a-question-in-the-inbox)); starts a new try of a stuck change; on an approval, approves it |
| `r` | resumes a paused or stale change |
| `p` | pauses the change |
| `x` | stops the change; on a question that has no change, drops the question; on an approval, hides it here only |
| `d` | opens the code of the change over the list, in the ADS viewer; `esc` or `q` closes it |
| `D` | on the older group, drops every older question |
| `c` | dismisses the line of the issues ADS closed as already done |
| `?` | shows or hides every key of the pane you are in |
| `R` | reloads the list at once |
| `w` | opens the control room, where you watch the changes at work ([Watch the team work](#watch-the-team-work)) |

</div>

A task opens from the data on your computer, so it waits neither for the remote nor for a running `ads work`. When an update finds that the open task changed, the footer says `this changed: press R to read it again`. When the task is gone from the list, `R` says `this task does not wait any more`. `ads signoff` still refuses a report that is out of date.

A sign-off or a stop first shows the full report. Scroll to its end, then press `y` to confirm or `n` to cancel. You type no `ok <code>`. Each action runs its ADS command in the background: the inbox stays on screen, the row of the item shows that it runs, and a toast reports the result. A second action on the same item waits for the first to end. When the list may be old, resume, pause, stop and answer fetch first. If the fetch fails or the task changed, nothing runs, and the inbox says why. During this check the footer says `1 command waits for a check: quitting cancels it`. Quitting the inbox, Ctrl+C or closing the terminal does not stop a command that already runs, and the footer says so. It does stop a fetch. The inbox does not run in a Claude Code session. With `SONDALAB_ACCESSIBLE=1` or `ACCESSIBLE` set, `ads inbox` prints the `ads status` text instead of the full screen.

### Answer a question in the inbox

`a` or `enter` on a question lists its options under the question, numbered, with a last entry `type my own answer`, for example:

```text
› 1. try a different change (recommended)
  2. stop
  3. type my own answer
```

The recommended option is marked `(recommended)` and selected. When the question recommends none, nothing is selected, and `enter` says `Pick an option first: ↑↓ or its number.` The selected option is shown in full, so what you see is what is sent. For one second after `enter` opened the options, another `enter` picks nothing, so a double press sends no answer.

<div class="table-wrap">

| Key | What it does |
|---|---|
| `↑` `↓` (or `j` `k`) | moves the selection |
| `1` to `9` | selects that entry; `enter` then acts on it |
| `enter` | acts on the selected entry |
| `pgup`, `pgdn` or `space` | scrolls the question |
| `esc` | closes the answer screen and sends nothing |

</div>

What `enter` does depends on the option:

- `stop` opens the same stop confirm as `x`. On the docs-type question, where no change exists yet, `stop` is sent as the answer and drops the question.
- Any other option is a complete answer and is sent exactly as written: `approve` on a plan, `fix the finding`, `try a different change`, `fix it without these files`, `rewrite the tests`, `I fixed it, run the checks again`, `chore`, `keep docs (high risk)`, `close as already done`, `keep it open`, and the options that an agent wrote. It is sent only once the end of the question was on screen; before that, `enter` says `Read to the end first: pgdn or space scrolls down.`
- `type my own answer` opens the text line, and `enter` sends what you type.
- A budget question of an older ADS offers only `stop`, because it takes no other answer ([Limits of a change](/ads/docs/how-changes-land/#limits-of-a-change)).
- A question that an older ADS asked, for example with the option `say how to fix it`, shows complete answers too.

When the question alone does not say enough, a `Proposed` line above the options shows what the agents said: the problem that the reviewer found, the ruling of the arbiter, the argument of the implementer, or what blocks the implementer. For a stuck change an agent writes the answers, and `Details` lines explain them ([How a change lands](/ads/docs/how-changes-land/#answers-for-a-stuck-change)).

A question with no options shows only the text line, as before.

Right before it sends an answer, the inbox checks it against the question on screen: it reads the question again, and when it changed, nothing is sent and the footer says `the question changed since you read it: nothing was sent, open it again and answer the new question`. A short gap remains between that check and the start of `ads work --answer`, in which a new question could still take the answer. While the question is still being read, `enter` says `The question is still being read: try again.` A question that the inbox could not read cannot be answered there: it says `This question cannot be answered here: the inbox could not read it. Read it with ads status in a terminal and answer it there.`

A question that you drop with `x` or `D` leaves its issue open on GitHub. The issue stays out of the queue until its title or body changes or you answer the question. `D` first asks `? Drop the 2 older questions? The issues stay open on GitHub. [y/N]`, then drops them one at a time. A question that fails to drop stays in the list, with the error below it. A question that ADS cannot drop, because it no longer knows its issue or text, is skipped and counted.

When ADS closed issues as already done, a line above the keys names them, for example `↷ Closed 1 issue as already done: #9  ·  c dismiss`. `c` hides it here and in `ads status`.

`tab` shows what each session did: each Claude Code session, each inbox and each terminal run, with the changes it worked on and where they are now. ADS keeps this history in a local file of your clone. It starts with the first `ads work`, `ads signoff` or `ads revert` after you update ADS.

A change that you started from a plain description can show only `s` and `d`, when ADS no longer knows the description.

## Watch the team work

You see what each change at work does right now, stage by stage, and you can pause or stop it.

**Situation.** Changes run in the background, and you want to see how far each one is without asking Claude Code.

**You press** `w` in `ads inbox`. The key line shows how many changes are open in your repositories, for example `w work · 3`.

**You see**

```text
 ads · control room   1 running · 1 wait for you · 1 quiet · 1 repo     13:00
────────────────────────────────────────────────────────────────────────────────
▌ #268  Keep failing test name                          agentic-dev-system  r1/3
▌ · plan ━━━━ ✓ tests ━━━━ ✓ implement ━━━━ ✓ check ━━━━ ○ review ━━━━ ○ land
▌             2 frozen     2 files          2 passed
▌ ▒ WAITS FOR YOU · sign-off
▌ ▕█████▌          ▏ 3.5M / 10M tokens   ◷ 21 min / 60
────────────────────────────────────────────────────────────────────────────────
▌ #412  Retry a flaky clone                             agentic-dev-system  r1/3
▌ · plan ━━━━ ✓ tests ━━━━ ▶ IMPLEMENT ━━━━ ○ check ━━━━ ○ review ━━━━ ○ land
▌             2 frozen
▌ ▒ Implementing: Retry a flaky clone
▌ ▕█████▌          ▏ 3.5M / 10M tokens   ◷ 21 min / 60
────────────────────────────────────────────────────────────────────────────────
▌ #97  Cache the token lookup                           agentic-dev-system  r1/3
▌ · plan ━━━━ ✓ tests ━━━━ ✓ implement ━━━━ ▶ CHECK ━━━━ ○ review ━━━━ ○ land
▌             2 frozen     2 files
▌ ▒ quiet for 22 min
▌ ▕█████▌          ▏ 3.5M / 10M tokens   ◷ 21 min / 60
────────────────────────────────────────────────────────────────────────────────

 ↑↓ move · enter open · p pause · x stop · w back · q quit
```

**What happens.** The list slides away and the control room shows one lane for each change at work, in every ADS repository of this machine. The header counts what the lanes do (running, waiting for you, paused, quiet) and the repositories, and shows the time. The selected lane lies on a lighter ground with a cyan bar on its left. Each lane has five lines:

- The number and title of the change, its repository, and its round: `r1` is round 1.
- The stage track: plan, tests, implement, check, review, land. `✓` is done, `▶` is the stage that runs now, with its name in capitals, and `○` is not reached yet. `·` marks a stage the change does not have: only a feature has a plan, and a `docs` change has no tests.
- What each finished stage gave, under its name: the steps of the plan, the frozen tests, the changed files, and the checks that passed, or `2 of 5 failed` in red. During the review, one light for each review layer: `●` clean, `◑` running, `○` not started, `✕` a finding.
- One line in plain words that says what the running stage does now, for example `Reviewing: 3 layers, 1 done, no findings so far`. During `check`, it distinguishes active check progress (such as `Checking: go test (2/3) · 1m35s`) from a checks-lock wait (showing `lock wait` under `check` and naming the blocking change and wait reason). In a later round it names the review findings that the round fixes.
- The tokens used against the [token cap](/ads/docs/how-changes-land/#limits-of-a-change) of a change, as a bar and in numbers, and the time the team worked.

Changes that wait for you come first, then the running ones, then the paused, the quiet and the stale ones, each oldest first. A lane changes its fourth line when the change is not running:

- **It waits for you:** it lies on a faint amber ground, its amber left bar pulses gently, and the line says `WAITS FOR YOU · sign-off`, or `question`, `stuck` (the last try failed and no try is open, or the run stopped in the middle of a step) or `landing stopped` (the landing stopped in the middle). `enter` on it closes the control room and selects its task in the list.
- **Paused:** `Paused · p to resume`.
- **Quiet:** no new step for 15 minutes: `quiet for 22 min`, or in hours after an hour. The lane stops moving.
- **Starting:** a run that has no change yet, because ADS still reads the request, says `Starting`. The lane goes away when the change exists or the run ends.
- **Stale:** no new step for 12 hours: `stale · nothing has run for 13 h`, in amber.

A running lane moves: comets run along the track out of the running stage, and a dot sweeps under it. A new change grows in, a finished stage flashes green, and a change that goes back to implement for a new round sends a `◀` back along its track, with a banner in the top line for 4 seconds, for example `◆ #412 back to implement · round 2 of 3`. A change that lands sends a green wave along its track, and a toast says `✓ Landed · #412 · agentic-dev-system`. A change that is stopped or undone fades away with `Stopped · #412 · agentic-dev-system` or `Undone · #412 · agentic-dev-system`. When motion is off, for example with `SONDALAB_REDUCED_MOTION=1`, nothing moves and every change shows at once; the banner and the toasts still show.

`enter` on a lane at work opens its timeline over the lanes: its steps in time order, in plain words, each after its time, for example:

```text
12:35  Tests written · 2 frozen
12:42  Round 1 implemented · 2 files
12:44  Checks passed · 2 checks
```

`↑` and `↓` scroll the timeline, and `esc` closes it.

`l` on a lane opens its step log full screen: every step of every agent from the change's log, grouped by try and round (`Try 1 · Round 2`), each with its time, who did it, a line in plain words such as `Checks: 1 of 2 passed`, and its details (the plan, each round's summary, the failed checks and the end of their output, each finding with its place). A question shows in amber with who asked, why, the full question and its options, and your answers show as `You answered: …`. The log follows new steps while you are at the bottom, and says `new steps below` when you scrolled up. `↑` `↓` (or `j` `k`), `space`, `g` and `G` scroll it, as does the mouse wheel; `esc` or `l` goes back to the room. It holds only what the log records: the agents' own transcripts are not kept.

`i` on a lane (from the control room or the step log) opens the live **Agent Thread** for that change, rendered as a chat-style conversation with speaker headers, `from → to` routing arrows for agent-to-agent peer dialogue, role-tinted gutters, and a composer at the bottom. Technical detail tails stay compact by default; press `Ctrl+O` to expand or collapse full details. Press `Tab` (or prefix `? `) to switch between **Reply/Steer** mode (`STEER` queues signed guidance for the next agent turn without interrupting the active step, `ANSWER` resolves an open question and resumes, and `REVISE` requests another round on ready code) and **Ask (read-only Q&A)** mode, which queries a read-only advisor profile (Claude, Codex, Antigravity or OpenCode) about the issue's live state, log, checks and diff without steering or modifying the run (`Ctrl+C` cancels an in-flight Q&A turn). From inside the thread, `Ctrl+D` opens the embedded diff viewer, `Ctrl+P` pauses or resumes, and `Ctrl+X` stops. You can also steer or ask directly from a terminal with `tact steer <issue|CDR> "<guidance>"`, `tact steer <issue|CDR> --reply "<answer>"`, `tact steer <issue|CDR> --ask "<question>"`, or `tact steer <issue|CDR>` to open that change's Agent Thread directly.

`p` pauses the selected change only while a try is open, or resumes it when it is paused, stale, or stuck because its run stopped; it is not offered on a change whose last try failed, a stopped landing, a change with no open try or a `Starting` lane. `x` stops it, but not a stopped landing, which waits for `ads resume`. A confirm opens first, for example `Pause #412? It stops after the current step.`, `Resume #412?` or `Stop #412? The pull request closes and the work is dropped.` Only `y` runs it; `n` or `esc` cancels. The action runs in the background, as in the list, and a toast reports the result. Unless a fetch just confirmed the task, `p` and `x` fetch first, and nothing runs when the fetch fails or the change moved. The confirm closes by itself, and nothing runs, when its change leaves the control room or changes while it is open. A lane whose log does not verify shows only `a change whose log does not verify`. It offers no `p` and no `x`, and neither does a lane whose issue or description ADS no longer knows.

<div class="table-wrap">

| Key | What it does |
|---|---|
| `↑` `↓` (or `j` `k`) | moves between the lanes; with the timeline open, scrolls it |
| `enter` | opens the timeline of a lane at work; on a lane that waits for you, goes to its task in the list |
| `l` | opens the step log of the lane full screen |
| `i` | opens the live Agent Thread to steer, answer, ask read-only Q&A, or open diff/pause/stop inline |
| `p` | pauses the change while a try is open, or resumes it when it is paused or stale |
| `x` | stops the change, but not a stopped landing |
| `esc` | closes the step log or the timeline, or else goes back to the list |
| `w` | goes back to the list |
| `q` | quits the inbox |

</div>

The mouse wheel moves between the lanes, or scrolls the timeline or the step log. Back in the list, the selection stays, and the next `w` opens the control room as you left it. The control room reads every repository every 2 seconds while it shows, and nothing while it is hidden. A read of one repository waits up to 60 seconds, so a busy machine does not freeze the room as quickly. It says `Reading…` until it has read your repositories. A repository that cannot be read shows one dim line with its error, its lanes stay dimmed with their last data, and `p` and `x` refuse them until the next read. When every repository was read and no change is open, it says `Nothing is running.`

## One more round

You correct a change in your own words before it lands, without writing code.

**Situation.** #13 is ready for sign-off, but you want the new Makefile target to be called `coverage`.

**You say**

```text
change the target name to coverage
```

**You see** the end of the new round, then a new report:

```text
#13  End    ready for sign-off · …

Ready for sign-off: #13 Add a cover target to the Makefile    feature · risk high · …
…
Why          risk high
Sign-off     read the code with ads diff 13, then approve
```

**What happens.** After a report, "change X" means one more round with your words: Claude Code runs `ads work 13 --answer "change the target name to coverage"`. While the change is not landed, a comment on its pull request steers the next round too. After a change has landed, "change X" starts a new change that names the landed one.

After a report that starts with `Ready for sign-off`, Claude Code shows the report, runs `ads diff 13` to show the changed files, and asks for your sign-off in the same turn. You do not have to say "sign off #13" first, but it still works. Say "show the code of #13" to read the code alone: Claude Code runs `ads diff 13` and asks for nothing.

`ads diff` is read-only and pushes nothing. Like `ads status`, it uses a fetch that is less than 30 seconds old. Give it an issue number, a change id or `--text "<description>"`. In a Claude Code session it lists the changed files, then opens the code in the tool git names in `diff.guitool` when that is set, without waiting for it. Else it ends with `Read it in ads inbox: select #13 and press d.` (the change id when you gave no issue number): the inbox opens the code in the ADS viewer, over the list. In a terminal it opens `diff.tool` or `diff.guitool`, else the ADS viewer in place. When you send its output to a pipe or a file, it lists the changed files and says how to read the code. A diff tool that you set in git always comes first.

When the change edits or deletes tests, `ads diff` lists their files first: the rejected test edits, then the weakened ones, then the other edited tests, then the rest of the files. The sign-off question and the report list the edits in the same order ([Approvals](/ads/docs/approvals-and-undo/#the-approval-block)).

The ADS viewer shows a file tree on the left and the code of every file on the right, with line numbers and the changed words marked. Long lines wrap, and a wide window shows the old and the new code side by side. Its title bar names the repository, the title of the change and its issue number, then the change id, so you can tell several viewers apart. In a narrow window the names are cut or left out. You approve in the session or in `ads inbox`, not in the viewer that `ads diff` opens.

The viewer also shows the implementer's own words next to the code. Above the first file, it shows the implementer's summary of each round of the latest try, under the label `Implementer's summary, round 1`. Below a line that the implementer calls significant, it shows a short note under the label `Implementer's note`. A note whose line is not in the diff shows under the header of its file. These words come from the agent, so read them as its claim and check them against the code. A file marked viewed folds its notes with its code. A change recorded before ADS kept notes shows its summaries and no notes. A diff tool that you set in git shows the code as before, with no summaries or notes.

<div class="table-wrap">

| To | Press | Or with the mouse |
|---|---|---|
| scroll | `j` `k`, arrows, `space` `b` | the wheel |
| go to the next or the previous file | `tab`, `shift+tab` | click the file in the tree |
| go to the next or the previous hunk | `]`, `[` | |
| mark a file viewed: it folds, and the next file opens | `v` | click the file header |
| search, then the next or the previous match | `/`, `n`, `N` | |
| switch side by side and one column | `s` | |
| switch line wrap | `w` | |
| show or hide the file tree | `t` | drag the line next to the tree to resize it |
| see every key | `?` | |
| quit | `q` | |

</div>

A report can show a `Branch` line in place of the `PR` line, for example `Branch       refs/ads/attempts/CDR-0002/A1 · 2 files +10 −2 · not on GitHub`. Then GitHub has no pull request for the change, so there is nothing to read or comment on there: steer it with "change X" in the session. The line names the local ref of the change and its size, so you can read the code with `ads diff`. It ends with `not on GitHub` when the change stays on your machine until your sign-off (high risk, or a CI file), and with `no pull request` when the change was pushed but the pull request could not be opened. The report and the sign-off work as usual.

## Stricter rules

You make a folder high risk, so from now on every change there waits for your sign-off. The rule lands only after your approval, signed with your key.

**Situation.** Your trunk has two files under `payment/`, and you want every change there to wait for you.

**You say**

```text
be stricter on payment/
```

**You see** the proposed rule in plain words, with the files it affects, then the approval question:

```text
Adds payment/** to the high-risk rule.
2 files on the trunk gain protection and go from low to high risk, for example payment/charge.go.
rev …

  Adds payment/** to the high-risk rule.
  2 files on the trunk gain protection and go from low to high risk, for example payment/charge.go.

ads needs your approval: change the team rules
  Makes the team-rule changes listed above.

To approve, reply:   ok 7c1e
```

**What happens.** Claude Code writes the new `.ads/config.yaml` to a file, proposes it with `ads trust propose`, and asks for your approval. ADS checks the files on the trunk and the files that open fixes change, with the old and the new rules, and says which ones gain or lose protection. A line that counts a file only an open fix has says `on the trunk or in open fixes`. After your `ok <code>`, `ads trust apply` lands the rule on the trunk, signed with your key. Other team rules go the same way, for example "let medium changes land by themselves only up to 200 lines". The question shows at most eight changes, each in one line of at most 160 characters; a larger change is refused with `the team-rule change is too large to approve: split it into smaller changes`. When the change touches the `facts` block of an adapter, the question shows each fact as a sentence, for example `Adapter codex reports tokens, and not usd` or `Adapter codex keeps no session files, as the team declares: ads cannot check it`. Signers and prompts change only from a terminal.

You can use the same team-rule process to [assign OpenCode to a role](/ads/docs/getting-started/#the-agents). The adapter kind is `opencode`. To use a named Tact profile, grant it the role for this repository and add its name under `profile` in the signed adapter. Run `tact team` to check the selected profile, model, effort and fallback order.

## Update the team notes

You give the reviewers what the team already knows about the repository, after your approval.

**Situation.** MxM on your computer holds facts about the repository, and you want the team notes to hold them. Memory is on by default, so the assessor and the reviewers read the notes unless the config says `memory: {roles: []}`.

**You say**

```text
update the team notes
```

**You see** the notes it proposes, then the approval question:

```text
Adds the note:
  "Fee rounding uses banker's rounding."
rev …

…

ads needs your approval: change the team rules
  Makes the team-rule changes listed above.

To approve, reply:   ok 6b0d
```

**What happens.** Claude Code runs `ads memory propose`, which turns the `core` MxM facts of this computer into team notes, at most 8 at a time. After your `ok <code>`, `ads trust apply` lands them on the trunk, signed with your key. "show waiting notes" asks for the notes the team learned from a fix that wait for you, "forget the note …" removes notes, and "show flagged notes" shows the notes a reviewer found contradicted by the code. [Team notes](/ads/docs/team-notes/) has the rules.

## Repair the trust chain

A commit to a trust file that `ads trust apply` did not sign breaks the trust chain of the trunk. `ads doctor` and the commands that read the trunk name the commit, and the error ends with `(to repair it: ads trust propose --exempt <commit>)`.

**You say**

```text
repair the trust chain
```

**What happens.** Claude Code runs `ads trust propose --exempt <commit> -m "<reason>"` with the full commit id, and shows its lines. Then it runs `ads ask trust <rev>`, and after your `ok <code>`, `ads trust apply <rev> -m "<reason>"` lands one commit signed with your key. The trust chain then skips that one commit. A commit that changed `.ads/allowed_signers`, or a trunk with more than one such commit, has no such repair. [Approvals and undo](/ads/docs/approvals-and-undo/#a-hand-made-commit-to-a-trust-file) has the details.

## Follow only

You keep the live lines to the changes you care about.

**Situation.** Two changes run at once, and you only care about the high-risk one.

**You say**

```text
follow only high risk
```

**You see** only the lines of #13, the high-risk change:

```text
#13  Plan   risk high (forecast): Makefile matches a path rule, declared trivial
#13  End    ready for sign-off · 123k tokens
```

**What happens.** While the team works, Claude Code runs `ads status --follow`, which is quiet by default. It prints the plan of each change, what a change that already runs does now, a line when the risk of a change moves, and an `End` line when the change lands, waits for you, or stops. Claude Code shows you only the risk lines and the `End` lines, as they are. A long `End` or risk line goes on over more lines that start with the same issue number, so the reason is never cut. `ads status --follow --verbose` prints every step, such as `round 1 · implementer done · 32 s`, but Claude Code never adds `--verbose`. By default it follows every running change. "follow only high risk" runs `ads status --follow --risk high`, and "follow only #13" runs `ads status 13 --follow`. A change whose risk rises out of the filter, for example to critical, ends with `risk is now critical: no longer followed`.
