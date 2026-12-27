---
title: Approvals, undo, pause and stop
summary: How you approve an action with ok and its code, what the approval protects and what it does not, and how undo, pause and stop differ.
order: 3
sources:
  - README.md
  - skills/ads-workflow/SKILL.md
  - internal/approve/approve.go
  - internal/flow/ask.go
  - internal/flow/ask_test.go
  - internal/flow/trustrules.go
  - internal/flow/trustlist_test.go
  - internal/flow/answer.go
  - internal/cli/ask.go
  - internal/cli/diff.go
  - internal/flow/memoryheld.go
  - internal/flow/memoryheld_test.go
  - internal/flow/work.go
  - internal/flow/stranger.go
  - internal/cli/audit.go
  - internal/flow/work_test.go
  - internal/flow/github.go
  - internal/flow/status.go
  - internal/config/config.go
  - internal/report/report.go
  - internal/report/report_test.go
  - cmd/ads/testdata/script/session_approval.txtar
  - cmd/ads/testdata/script/signoff_flow.txtar
  - cmd/ads/testdata/script/work_stranger.txtar
  - internal/flow/trustexempt.go
  - internal/trust/exempt.go
  - internal/flow/signoff.go
  - internal/flow/memoryforget.go
  - internal/flow/memoryreset.go
  - internal/hooks/guard.go
  - internal/hooks/refusallog.go
  - internal/cli/guard.go
  - internal/cli/hooks.go
  - internal/flow/pending.go
  - internal/flow/plangate.go
  - internal/flow/report.go
  - internal/flow/planlog.go
  - internal/flow/triage.go
  - internal/cli/inbox.go
  - internal/inbox/approvals_view.go
  - internal/inbox/overlay.go
  - scripts/install.sh
  - internal/cli/wait.go
  - internal/store/attempt.go
  - internal/cli/work.go
  - internal/cli/signoff.go
  - internal/cli/status.go
  - internal/inbox/room.go
syncedFrom: 6cd8d51f2f9dd20457aaccb937b76d89356b437f
verified: 2026-12-27
---

This page answers: what needs my approval, how do I give it, and what is the difference between undo, pause and stop? These actions wait for you: a sign-off, an undo, a stop, a change of the team rules or of the team notes, a learned note that the team holds for you, forgetting or resetting learned notes, and work on an issue that an account without write access opened. A pause does not, because it loses nothing. Neither does dropping a waiting note or dismissing a reviewer flag on your computer ([Team notes](/ads/docs/team-notes/)).

A fix of an issue that `ads sweep` filed needs your sign-off from risk `medium` up, even after a clean run and even with `unattended: true` under rules 4. Its text is untrusted, so its fix files no follow-up issues ([How a change lands](/ads/docs/how-changes-land/#sweep-issues)).

## The approval block

When an action needs you, Claude Code shows one block. Every block ends with the same short tail: `ads needs your approval:` and what ADS asks to do, one indented line with its cost or effect, a blank line, and last the line to reply with. A sign-off, a team-rule change, a note question or an issue from another account shows every detail in full above the tail. A stop or undo question is the 4 lines of the tail alone, except an undo whose runbook path does not fit on the effect line: the path then goes on its own line above the tail. Every line of the block but the last ends with ` |`, so the parts stay apart when Claude Code removes the line breaks. Claude Code shows the block in the `PostToolUse:Bash says:` line under the `ads ask` command. That line can sit inside a collapsed "Ran N shell commands" group: expand it to read the question and the code at its end.

**Situation.** #13 adds a target to the `Makefile`, which a path rule makes high risk. The report says `Ready for sign-off`.

**You say** nothing. Claude Code shows the report, runs `ads diff 13` to show the changed files, then asks for your sign-off at once (`ads ask signoff 13`) in the same turn. Saying "sign off #13" still works. To read the code, select #13 in `ads inbox` and press `d`. In a terminal, `ads inbox` also signs off with a key ([Everyday use](/ads/docs/everyday-use/#use-the-inbox-in-a-terminal)), and approves this question under the code ([Approve in the dashboard](#approve-in-the-dashboard)).

**You see**

```text
  Risk: high
  Tests: 1 frozen test failed before the change and passes now, checks pass
  Spent: 123k tokens
  Changed files:
    - cover_cdr0013_test.go (+18 −0)
    - Makefile (+4 −0)
  Head: 3f9c0a7b12de

ads needs your approval: sign off and land #13 "Add a cover target to the Makefile"
  Lands 2 changed files at risk high.

To approve, reply:   ok 4f2a
```

**What happens.** Reply with that line alone: `ok 4f2a`. Then the change is signed with your key and lands. The code is 4 random hex characters, new for each question, and appears only on the last line. The `Tests` line says `checks pass` only when the checks pass at the risk of the change. When they fail only where the trunk fails too, it says `checks fail on base too`.

In a feature change, the test author can change an old test, one that the trunk already had. When such a test passes on the trunk before the change too, the question lists it after the `Tests` line, under `Changed old tests that pass on the base too (check they were not weakened):`. Each test has its own line, for example `  - calc/calc_test.go: TestAdd`. Read those tests before you approve, to check that the change did not make them weaker.

When the test author deleted old tests, the question lists each one, never cut:

```text
  Deleted tests (check that nothing still needs them):
    - calc/legacy_test.go
```

In a change that an older ADS started, when the test author changed or kept tests after they were frozen ([How a change lands](/ads/docs/how-changes-land/#changes-that-an-older-ads-started)), the question lists every such test file under `Tests changed after the lock:`, never cut:

```text
  Tests changed after the lock:
    - calc/round_cdr0013_test.go (changed)
      reason: the old test expects half even, but the request asks for half up
    - kept: calc/fee_test.go
      reason: the test is right, change the code
```

Each file says `(new)`, `(changed)` or `(deleted)`, or starts with `kept:`. The reason of the test author follows, and `refused:` when ADS refused its new tests. A long reason goes on over more lines. A test file path too long for one line refuses the question: `a test path changed after the lock is too long to show in full in the question: rename the test file in a new change`.

When the change edits or deletes a test that existed before, or one that the test author wrote, or adds a test file of the implementer, the review of each edit comes first in the question, above the `Risk` line. Each line gives the path and the reason:

```text
  Rejected test edits: calc/round_test.go: the new case hides the bug
  Weakened tests: calc/fee_test.go: an assertion on the rounding was removed
  Edited tests: calc/add_test.go: a new case for negative numbers
```

`Rejected test edits:` comes first, then `Weakened tests:`, then `Edited tests:`. Rejected and weakened edits are never cut. `Edited tests:` shows at most 8 edits, then one line `Edited tests: and N more`. When the reviewer gave no answer on an edit, the reason starts with `the reviewer gave no answer`, and the edit counts as accepted and weakened. A change with a rejected or weakened edit, or an edit with no answer, waits for your sign-off at every risk, also with `unattended: true`, and this question is where you see why. Read those tests before you approve. In a change that an older ADS started, these lines are information only ([How a change lands](/ads/docs/how-changes-land/#review-of-test-edits)).

The question also lists the files outside the plan, under `Extra files, outside the plan:`, at most 8 and then `and N more`. They do not need a sign-off by themselves. A sensitive changed file shows in full under `Changed files:`, at most 32 of them. With more, the question is refused. It is also refused when the rejected and weakened test edits together are more than 32: `the change touches too many sensitive files, or one with a path too long, or has too many rejected or weakened test edits, to approve in one question: split it into smaller changes`.

To change the code instead of signing it off, say "change X". The team runs one more round, and then you get a new report and a new sign-off question. Until that round has run, the sign-off waits: `a change request waits: run ads work first, then sign off the new code`.

## How to answer

- Reply `ok <code>` within 60 minutes. After that the question expires: ask again. The approved action must also start within 60 minutes of your approval. A sign-off can then wait behind other landings: it signs at most 3 hours after its own landing starts its checks, and signs nothing when that landing starts more than 24 hours after your approval. It then says `the approval expired: ask again`. The integration commit records the landing start in an `ADS-Landing` trailer, and `ads audit verify` checks the same limits. The team rule `approval_ttl_minutes` changes the limit for a repository, as a whole number of minutes from 1 to 10080 (7 days). ADS reads it from the team rules on the trunk, never from a file in your working tree.
- If approval to keep team notes expires while ADS waits for the landing slot, request a new code. ADS tells you how long it waited.
- A plain "ok" with no code approves nothing. A reply with anything besides `ok` and the code approves nothing either.
- The fifth wrong code drops the question: ask again.
- If the change moved after you approved, the action does not happen, and Claude Code says so.

## Approve in the dashboard

You can also approve in `ads inbox`, in a terminal of your own. Keep it open in a terminal tab. Its `APPROVALS` group, at the top, lists the requests that wait in the Claude Code sessions of all your ADS repositories, oldest first, each with its repository folder. A new request shows within a second, with a `New approval` note in the top right corner.

`enter` reads the full question. `a`, or a click on `Approve`, approves exactly the request on screen once it has been on screen for 1 second: until then the button fills from left to right, and a press only shakes it (with motion off, the footer says `Approve is not ready yet`). When another request takes its place, the second starts again. A held key never approves: `a` here, and `A` under the code of a sign-off, act only after a pause of more than half a second since the previous press. `Approve` and `Dismiss` stay at the bottom of the request. A question too long to show in full ends in a `show all (N more lines)` line: `e`, or a click on that line, expands the request over the whole list, where `j` and `k`, the wheel, `space`, `g` and `G` scroll the question, and `e` or `esc` collapses it again. `x`, or a click on `Dismiss`, only hides a request in the inbox: `ok <code>` still approves it in its session. The control room (`w`, see [Watch the team work](/ads/docs/everyday-use/#watch-the-team-work)) covers the list: while it shows, no request is on screen, so nothing approves and no button fills. Back in the list, the request waits its full second again.

A sign-off has `Review code` in place of `Approve`. `enter`, or a click on `Review code`, shows its question first. Read it to its end, then `enter` opens its code over the list, in the ADS viewer, with `Approve` and `Dismiss` under it. Scroll to the end of the code, then `A` (Shift+a), or a click on `Approve`, approves. Right before that, ADS reads the head of the change again. When the change moved, nothing is approved, and the inbox says `the change moved since this code was shown: close and open it again`.

The session goes on by itself: after `ads ask`, Claude Code runs `ads wait <id>` in the background, which ends when the request is approved, in the session or in the inbox. When you already approved with `ok <code>`, the request leaves the inbox; a press before it leaves says `the request is gone or changed: nothing was approved`. The inbox does not run in a Claude Code session.

The approval window `ads-approve` and its desktop notification are gone. `make install` deletes an old `ads-approve` and says `install: removed the old approval window (ads-approve)`; `make uninstall` deletes it too.

## What the approval protects, and what it does not

ADS stores a hash of the code, not the code, so reading its files cannot approve anything. The hash is keyed with a key of your machine, kept in your user config directory (`ads/approval.key`).

The limits:

- Claude Code's transcript of the session holds the code in plain text.
- The guard that keeps the session away from the store, the key and the transcript is a text filter that runs as your own user. It stops mistakes and casual prompt injection. It does not stop a model that sets out to get around it. A real boundary needs an OS sandbox, which `ads` does not ship yet.

## What the guard refused

The guard hook of Claude Code writes one line to a log each time it refuses a tool call, fails with an internal error, or panics. The log is `guard-refusals.jsonl` in the `ads` folder of your user config folder, for example `~/Library/Application Support/ads/` on macOS. The file has mode 0600. Each line is JSON with the fields `time`, `kind` (`refusal`, `error` or `panic`), `tool`, `reason`, `repo` and `input`.

The log hides secrets. `input` is the command, path or pattern of the call. ADS masks it first, then clips it to 300 characters. It masks the code after an approval word, and the value of an option or variable whose name holds `token`, `secret`, `password` or `key`. Past 1 MiB the file moves to `guard-refusals.1.jsonl`, and ADS keeps that one old file. A log write that fails never changes what the guard decides.

`ads guard refusals` reads both files. It groups the reasons by the text before the first colon, most frequent first. Each group shows its count and the input of its first entry. With no log it prints `no refusals logged`. You and the agents can run it, so use it to see which refusals come up most.

## Undo, pause and stop

<div class="table-wrap">

| Action | You say | Needs approval | Loses work | Can still land |
|---|---|---|---|---|
| undo | `undo #12` | yes | no: a signed revert takes the change off the trunk, and its history stays | it has landed; the revert is reviewed before it lands |
| pause | `pause #12` | no | no: the pull request, the branch, the tests and the count of tokens used stay | yes: the step that runs when you pause can still land it |
| stop | `stop #12` | yes | yes: the work ends, the pull request is closed and its branch deleted | no |

</div>

Only a stop keeps a change from landing. When you only want the team to wait, pause.

## Undo a landed change

You take a landed change back without touching git yourself.

**Situation.** #12 landed this morning, and now the login fails.

**You say**

```text
undo #12, it broke the login
```

**You see**

```text
ads needs your approval: undo #12 "ApplyFee truncates instead of rounding"
  Landed on 2026-11-14.

To approve, reply:   ok 9e1b
```

**What happens.** After your `ok <code>`, ADS creates a revert of #12 with your reason, "it broke the login", and runs it. The revert is reviewed, by the correctness layer by default, and takes #12 off the trunk with a signed commit. The history of #12 stays in git. When later changes build on #12, the effect line says so, for example `Landed on 2026-11-14. 1 later change that builds on it stays.` Afterwards `what is waiting for me?` lists it under `Recent` as `undone`.

## Pause a change

You stop the team for now and keep everything it did.

**Situation.** #12 is in its first round, and you want to look at the issue again before the team spends more.

**You say**

```text
pause #12
```

**You see**

```text
Paused: #12 ApplyFee truncates instead of rounding            risk low · …
…
Resume       say "work on #12"
```

**What happens.** The team stops after its current step. Nothing is lost, and no approval is needed. The current step can still land the change. "work on #12", "fix #12" or "resume #12" goes on where it paused. While it is paused, `what is waiting for me?` shows the paused report in full when it is the most urgent decision. Otherwise it shows one line under `RUNNING`, `#12 "ApplyFee truncates instead of rounding": paused, say "work on #12" to go on`. When nothing runs, the answer is `nothing to pause for #12`.

## Stop a change

You make sure a change does not land.

**Situation.** #14 turned out to be a duplicate of another issue.

**You say**

```text
stop #14
```

**You see** the approval block, then the end:

```text
ads needs your approval: stop the work on #14 "Prevent duplicates"
  The team stops, and the pull request of the change is closed.

To approve, reply:   ok 2c7d

Stopped: #14 Prevent duplicates
```

**What happens.** After your `ok <code>`, the team stops, its pull request is closed and the branch of the change is deleted. The signed history of the change stays in git.

A stop also ends a stuck change: one that is still in progress while its last try failed and no try is open. After your `ok <code>`, the stop ends with `To try again, run ads resolve <change id> --retry.`

Four stops need no approval, because no change exists yet and nothing is lost:

- the answer `stop` to the question that a request typed `docs` asks before any work starts ([How a change lands](/ads/docs/how-changes-land/#docs-changes));
- `ads work 14 --stop` while the request only waits on a question before any work starts;
- the answer `stop` to the plan question of a change ([Everyday use](/ads/docs/everyday-use/#approve-a-feature-plan));
- the answer that picks the option of an assessor question that drops the request, for example `Drop it: no change in this repository` ([How a change lands](/ads/docs/how-changes-land/#a-question-before-work-starts)).

The plan question of a change is not an approval block either. You approve a plan with a plain answer, with no code: in a Claude Code session in your own words, for example "yes", and Claude Code answers `approve` for you. The signed change log still records the approval, marked as a session answer, or signed with your key when you answered `approve` in a terminal.

## Try again after a stop

Tell Claude Code what must change. It runs `ads work 14 --answer "<what to change>"`, and the team assesses the request again. A plain `ads work 14` on a stopped change starts nothing. It only says how to try again:

```text
Stopped: #14 Prevent duplicates
To try again, run ads work 14 --answer "<what to change>".
```

## Fix it by hand after a stop

After a stop, Claude Code can make the fix by hand, but only after your explicit yes in the chat. That yes is a plain answer, not an `ok <code>`. Claude Code makes the fix on a new branch from the trunk, with a name outside `ads/`, pushes only that branch, and opens its pull request into the trunk. It never pushes to the trunk and never merges the pull request: you review it and merge it. It never starts a hand fix while the change is not stopped.

## Stop a change without an issue

A change that you started from a plain description has no issue number. For its stop question, Claude Code asks with the change id, for example `ads ask stop CDR-0042`. It finds the id with `ads cdr list`, and asks you when it cannot tell which change is yours. Claude Code shows a question only when the `ads ask` command holds none of `| ; & < > $ ( )`, a backtick or a line break outside quotes, and no `$` or backtick inside double quotes. A description often holds one, and is safe in single quotes. The approval holds for that change only. After your `ok <code>`, Claude Code runs the stop with the description, as before.

In a terminal, `ads work` and `ads status` take the change id too, so you need not repeat the description: for example `ads status CDR-0042`, `ads work CDR-0042 --stop` or `ads work CDR-0042 --answer "<your words>"`. A change id stands alone: `a change id takes no other issue or change id`. An id that matches no change is refused with `no change has the id CDR-0042`. When a change moved during a sign-off, `ads signoff` names the next commands by the change id: `Next: ads status CDR-0042, then ads work CDR-0042`.

## A change of the team rules

Before approving named OpenCode routes, check the primary and fallback profiles for implementation and review. When distinct review is required, the implementer cannot use the same named OpenCode profile as the reviewer or arbiter. Two preset names can share a login. Choose an independent reviewer.

A change of the team rules shows what it does in plain words, so you see what you give up before you approve. For a path rule, ADS checks the files on the trunk and the files that open fixes change, with the old and the new rules. A change of `checks.sensitive_paths` alone shows the same effect, with the rules unchanged. A file that stays under `checks.sensitive_paths` is critical whatever the rules say, so it never counts. The list counts as a set: a change that only reorders or repeats its globs changes no risk, so it shows no effect. An open fix whose head is not in this clone is not counted, and the question says so. The files that lose protection come before the files that gain it.

**Situation.** Someone asks to make the default high-risk rule low risk.

**You see**

```text
  Changes the high-risk rule from high to low risk.
  2 files on the trunk lose protection and go from high to low risk, for example go.mod.
  New files that match these globs can get a lower risk.

ads needs your approval: change the team rules
  Makes the team-rule changes listed above.

To approve, reply:   ok 3d8f
```

**What happens.** Approve only if you mean it: after your `ok <code>`, a change to those files can land by itself. The third line warns that a future file can get a lower risk too, even when no file on the trunk does today. It also shows when you drop a glob from `checks.sensitive_paths`. If the files that change risk are not the same when `ads trust apply` lands the rule (a new one on the trunk or in an open fix, or one gone), the approval no longer holds: `the state changed after the approval: ask again`. A new file that changes no risk keeps it. This holds for a change of `checks.sensitive_paths` too. [Everyday use](/ads/docs/everyday-use/#stricter-rules) shows a change that adds protection. A change that turns learning on shows `Warning: this repository is public. Anyone can read the notes the team learns.` unless `gh` says that the repository is private. A config with no `memory` block has memory on, so adding `memory: {roles: []}` shows as turning memory off.

## A hand-made commit to a trust file

A commit to a trust file that `ads trust apply` did not sign breaks the trust chain of the trunk: the commands that read the trunk stop, and `ads audit verify` reports `changes <file> without a valid trust change`.

On your machine the git hooks stop most of these before they land. A commit, a move or a push of the trunk that brings such a commit is refused with `hand commit <id> changes <file>`, and the refusal names `ads trust`. The same goes for an amended or cherry-picked trust commit, because its signature no longer matches. A `git pull` that would merge a trust change from the remote is refused too, because the merge puts that change off the main line of the trunk: run `git merge --abort`, then `git pull --rebase`. A hand-made commit can still reach the trunk another way, for example on GitHub. Then repair it as follows.

A later signed commit that restores the file does not repair it. Run `ads trust propose --exempt <commit> -m "<reason>"` with the full id of the hand-made commit. It builds one unsigned commit that restores the trust files of that commit to their content before it, names the commit in an `ADS-Trust-Exempt` trailer, and prints its `rev`.

**You see**, after `ads ask trust <rev>`, the commit id, its subject, author and commit date, and the trust files it changed, as their own item. After your `ok <code>`, `ads trust apply <rev> -m "<reason>"` lands it signed with your key, and the trust chain skips that one commit.

**What happens.** In the session, only an exemption that restores `.ads/config.yaml` or the team notes can be asked. A restore of a file under `.ads/prompts/` lands only from a terminal with `ads trust apply`. ADS refuses the exemption when the hand-made commit changed `.ads/allowed_signers`, when another commit also breaks the chain, or when the files are not restored. One commit is exempted once. From the hand-made commit up to the exemption the trust files were never signed, so a change whose base lies in that range does not verify. Never sign an exemption by hand: one that the chain refuses breaks the chain for good.

## A learned note

When the team learns a note from a fix that touches a guard, the fix lands and the note waits for you. The report ends with `Next: ads ask memory-keep <CDR id>`, and the session asks at once:

```text
  Warning: from now on, the assessor and every reviewer read this note
  in each fix. It can change what they accept.
  …
  The fix has already landed. If you do not approve, the note is
  dropped and the fix stays.

ads needs your approval: let the agents remember 1 note from fix #12 (CDR-0042)
  The assessor and every reviewer read this note in each fix from now on.

To approve, reply:   ok 1c9a
```

After your `ok <code>`, `ads memory keep` lands the note, signed with your key. A note waits 7 days after its fix landed. The question warns that the repository is public, and that anyone can read the note, unless `gh` says that it is private. [Team notes](/ads/docs/team-notes/#a-held-learning) has the whole question, the reasons and how to drop a note.

## An issue from another account

ADS trusts the text of your `gh` login and of the accounts with write, maintain or admin permission on the repository. The text of any other account is untrusted. `ads work` drops the comments of such an account, so they never reach the agents. An issue that such an account opened waits for your approval.

**Situation.** #21 was opened by `eve`, who has no write access to the repository.

**You say**

```text
fix #21
```

**You see**

```text
  Opened by: "eve", an account without write access
  Its text reaches the agents as untrusted text.
  Follow-ups of this change are not filed.
  Comments of accounts without write access stay hidden from the agents.

  Untrusted text of the body, first lines:
  Line 1: "ApplyRefund returns the amount without the fee."
  Line 2: "The fee should be refunded too."
  Body size: 79 characters in 2 lines, 0 lines not shown
  Text digest: 83ed926aba131cadf701b560bd266b4b2c3716d5e084577d78f94995d55fa53a
  Full text: the cat line shows it with control characters escaped,
  and the shasum line prints the text digest of its exact bytes:
  cd "…/ads/outsider"
  cat 83ed926aba131cadf701b560bd266b4b2c3716d5e084577d78f94995d55fa53a.shown.txt
  shasum -a 256 83ed926aba131cadf701b560bd266b4b2c3716d5e084577d78f94995d55fa53a.txt

ads needs your approval: work on acme/ledger#21 "Refunds keep the fee"
  Lets the team work on this issue as untrusted text.

To approve, reply:   ok 7b2e
```

**What happens.** Claude Code runs `ads work 21`, which refuses: `#21 was opened by "eve", an account without write access, so it waits for ads ask outsider 21`. Claude Code then runs `ads ask outsider 21`, and you see the block. The question shows the first 3 non-blank lines of the body, each clipped at 60 characters. A clipped line ends with the count of characters it hides. Read the whole text in the `.shown.txt` file: its control characters are escaped. The `.txt` file holds the exact bytes, only for `shasum -a 256`, which prints the digest the question shows. Both files sit in your user config directory, under `ads/outsider/`, next to the approval key. A later run of ads removes them once they are older than the approval time limit, 60 minutes by default.

After your `ok <code>`, Claude Code runs `ads work 21` again, and the team works on it. The approved run reads the text again from GitHub, never from the files. The text stays untrusted, and the fix files no follow-up issues. It lands by the same risk rules as any other change.

- The approval is bound to the author and to a digest of the title and the body. If the title or the body changed after you approved, the run says `the state changed after the approval: ask again`.
- The approval holds for one run. When the team reads the issue again, for example after your answer to its question, it asks again.
- The signed log records the approval on the change it admits. `ads audit show` shows it as `issue of "eve", an account without write access: approved in session at <time>`.
- When ADS cannot check the account, for example because GitHub fails or the issue is in another repository than the remote, it treats the account as one without write access. The question then says `an account whose write access ads could not check`.
- From a terminal, outside Claude Code, `ads work 21` runs with a warning and no approval: `its text reaches the agents as untrusted text`. Without a terminal on stdin, for example in a script, it is refused: `run it from a terminal or approve it in the session (ads ask outsider 21)`.
- `ads ask outsider` on an issue that an account with write access opened says `it needs no approval`.
