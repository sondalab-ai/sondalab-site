---
title: Getting started
summary: What you need, how to install ADS, how to set it up once in your repository, and what your first change looks like.
order: 0
sources:
  - README.md
  - docs/guides/setup.md
  - go.mod
  - scripts/install.sh
  - internal/cli/wizard.go
  - internal/cli/team_preset.go
  - internal/cli/team_draft.go
  - internal/cli/team_editor.go
  - internal/cli/context.go
  - internal/onboard/repo.go
  - internal/cli/work.go
  - internal/flow/landing.go
  - internal/report/report.go
  - internal/report/report_test.go
  - internal/report/view.go
  - internal/cli/agents.go
  - internal/config/config.go
  - internal/cli/doctor.go
  - internal/cli/memorydrift.go
  - internal/hooks/claude/settings.json
  - internal/hooks/install.go
  - internal/hooks/setters.go
  - internal/hooks/linked.go
  - scripts/uninstall.sh
  - internal/agent/kinds/kinds.go
  - internal/agent/opencode.go
  - internal/onboard/ghversion.go
  - cmd/ads/testdata/script/init_rerun.txtar
  - cmd/ads/testdata/script/init_agents.txtar
  - cmd/ads/testdata/script/init_agents_wizard.txtar
  - cmd/ads/testdata/script/init_wizard.txtar
  - internal/onboard/runner.go
  - internal/term/input.go
  - internal/term/steps.go
  - internal/term/tui.json
  - cmd/ads/testdata/script/version.txtar
  - cmd/ads/testdata/script/work_default.txtar
  - internal/onboard/stack.go
  - internal/onboard/launchdhome.go
  - internal/cli/doctorchecks.go
  - skills/ads-workflow/SKILL.md
  - internal/hooks/guard.go
  - internal/agentenv/agentenv.go
  - internal/sandbox/sandbox.go
  - internal/flow/plangate.go
  - internal/onboard/commitkey.go
  - internal/sign/commitkey.go
  - internal/cli/sessionsign.go
syncedFrom: 96d6dd011c0ddff8bf8d9f1bf092c1a418d05b0b
verified: 2026-12-29
---

This page answers: what do I need, how do I install `ads`, what does the setup ask, and what does my first change look like? You run the install and the setup once, in a terminal. After that you work by talking to Claude Code.

## What you need

- Go 1.27.3 or newer (the `go` line of the ADS `go.mod`).
- git 2.38 or newer. With git 2.46 or newer, a sign-off question also shows line counts for a text file that `.gitattributes` marks as binary.
- OpenSSH: `ssh-keygen` and `ssh-add`.
- Claude Code. You work through it, and its hooks make approvals in the session work. Standard setup offers Claude agents for every role when the `claude` CLI is on your `PATH`.
- The GitHub CLI, `gh`, 2.50 or newer. It is optional. Without it, run `ads init --no-github`. ADS reads the `stateReason` field of `gh issue list` for the queue, for follow-up issues and for `ads sweep`. Older `gh` versions do not have that field. `make install` and `ads doctor` warn when `gh --version` is older than 2.50 or cannot be read. The install does not fail for the gh version.
- MxM is optional. Memory is on by default, and `ads memory propose` reads the team notes from MxM ([Team notes](/ads/docs/team-notes/)). Without it, a person writes the notes by hand.

## Install

The install builds `ads`, puts it in your Go bin directory, and copies the ADS skill for Claude Code. You need access to the repository.

```sh
git clone https://github.com/sondalab-ai/agentic-dev-system.git && cd agentic-dev-system
make install
```

If the Go bin directory is not on your `PATH`, the installer asks before it adds it to your shell file. When an older install left the approval window `ads-approve` next to `ads`, it deletes it and says `install: removed the old approval window (ads-approve)`: you approve by typing `ok <code>`, or in `ads inbox` ([Approvals, undo, pause and stop](/ads/docs/approvals-and-undo/#approve-in-the-dashboard)). Then check the install.

**You see**

```text
$ ads version
sonda/lab ads …
```

## Set up once: `ads init`

Run `ads init` in the repository you work on, in a terminal. Before each step it says what the step checks, why `ads` needs it, and what it changes, and it asks before it changes anything.

### What `ads init` asks you

- on a new repository, to choose a saved Tact team if available, or continue with standard setup,
- to set your signing key, which needs a passphrase (it can create one), and to create the team key;
- to add both keys as signing keys on GitHub, so the commits they sign show as verified;
- optionally, to create a commit key, `~/.ssh/ads_commit_ed25519`, with no passphrase, and, after you confirm, to add it to your GitHub account as a signing key. New Claude Code sessions sign their commits with it, so GitHub accepts their pull requests when the rules ask for signed commits. It approves nothing in ADS. A session does not use it when your git config already sets `commit.gpgsign=true`. Pass `--no-sign-commits` during `ads init` (or at any time later) to record `ads.signCommits=false` in local git config: `ads doctor` then reports the step cleanly disabled without warning, existing SSH keys are kept, and sessions skip injecting commit-key signing until you run `ads init --sign-commits`. Otherwise `ads doctor` warns when the key is missing or not on GitHub;
- to make the first signed commit of `.ads/` on the trunk (the main branch, for example `main`), or a join request when `.ads/` already exists (opened as a draft pull request when GitHub supports drafts, with a warning not to merge it on GitHub — an existing signer applies it with `ads trust apply`);
- to set the GitHub rulesets of the trunk, the git hooks, and the Claude Code hooks that make approvals in the session work;
- to create the GitHub labels that ADS uses, `ads` and `ads-learning`, when they are missing. It never changes a label that exists. Creating a label needs write access, so run `ads init` once as a maintainer. `ads doctor` names each missing label.

The Claude Code hooks are the `PreToolUse`, `PostToolUse`, `UserPromptSubmit` and `SessionStart` entries of the untracked `.claude/settings.local.json` (or your user settings under `$CLAUDE_CONFIG_DIR/settings{,.local}.json` or `~/.claude/settings{,.local}.json`, matching either `ads` or `tact` hook commands). `SessionStart` shows you, at the start of every session, a one-line reminder of what to say, with "what is ads?" for a short tour. It also tells a new session, in count lines with no note text, when learned notes wait for your ok, when team notes changed in MxM, and when a reviewer flagged team notes. A repository set up before this entry existed needs `ads init` once more. Claude Code reads these hooks when a session starts, so start a new session after `ads init`.

The git hooks are `pre-commit`, `pre-push` and `reference-transaction` in `.git/hooks`. They refuse a commit, a move or a push of the trunk from Claude Code, Codex, Antigravity and OpenCode agent shells and from the agents, tests and checks that ADS runs, unless ADS itself lands it. You can commit, merge and push on the trunk with plain git from your own terminal. The hooks refuse a commit of yours only when it changes a trust file ([A hand-made commit to a trust file](/ads/docs/approvals-and-undo/#a-hand-made-commit-to-a-trust-file)). `ads status` counts the commits on the trunk that ADS did not make. Hooks that were there keep running before the ADS checks: ADS moves each one to `.git/hooks/<name>.d/`. If your project keeps its hooks in a tracked folder set by `core.hooksPath` (a `setup` script often does this), ADS links those hooks from `.git/hooks` and removes `core.hooksPath`. An edit of a tracked hook then applies at once. Agents cannot change such a hook: the guard refuses it, so ask a person to make that edit. The setup also warns about a line in `package.json`, `.husky/`, `lefthook.yml` or a `Makefile` that sets `core.hooksPath` again. Remove that command, because it turns the ADS hooks off when it runs.

On a new repository, `ads init` also writes the checks for the stack it finds in the root files, such as `go.mod` or `package.json` with its lock file. It runs nothing to find them. The `Stack` line names what it found, for example `Go` or `pnpm + Vitest`. With no known stack it warns `no known stack: no check command, so ads work refuses until .ads/config.yaml has one`: `ads work` does not start until the config names a check command ([How a change lands](/ads/docs/how-changes-land/#checks)).

On macOS, `ads init` refuses to touch launchd when `HOME` is not the home of your account, and names both paths. Agents in Claude Code cannot run `ads init`: run it yourself in a terminal.

### Why there are two keys

The team key signs what the agents do and the changes that land by themselves. Your key signs what you do: your answers, approvals, sign-offs and team-rule changes.

You can skip the team key step, but then `ads work` does not start: it stops with `the team key is not set up: run ads init in a terminal`. It starts once `ads init` has set up the team key and listed it as trusted.

Running `ads init` again is safe: a step that is already fine reports `ok`, and the run fixes what is left. The last line says what to do next.

**You see** (a run with nothing left to fix)

```text
$ ads init
…
  ✓ Signing key on GitHub       …
  ✓ Team key on GitHub          …
  ✓ Rulesets                    …
  ✓ GitHub labels               …
  ✓ Server check                …

Summary  12 ok · 0 fixed · 1 warn · 0 failed
    Next: run ads doctor any time to re-check this setup
```

## The agents

On a new repository, `ads init` offers saved Tact teams before the standard agent choice.

### Reuse a team

1. In Tact, open **Profiles** and press **r**, then **e**. Assign named profiles to roles. Press **s** and name the preset.
2. In `~/.config/tact/profiles.yaml`, grant each profile its roles for the destination repository. Include supervisor for each implementer.
3. Run `ads init` interactively in the new repository. Select the preset. Review the roles and fallback order, then confirm. Setup includes the team in the first signed configuration.

Presets store named profiles, models, effort and fallback order. Credentials and permissions stay local. Roles omitted from a preset use the standard Claude assignments during setup and require the Claude CLI.

For an existing repository, press **r** from **Profiles**, then **o**. Select a preset to preview changes. Omitted roles keep their trusted settings. Press **p** to review the proposal, then **a** and type `apply` to sign.

### Standard setup

Standard setup remains the default. With `--yes` or without a terminal, setup ignores presets.

- **Claude Code is installed.** When the `claude` CLI is on your `PATH`, `ads init` asks whether to use the claude agents for every role. The default is yes, and with `--yes` or without a terminal it takes yes. Then `claude-opus` implements, and `claude-sonnet` writes the tests, reviews, settles disputes, assesses the requests and sweeps the trunk ([Find work](/ads/docs/find-work/)).
- **No Claude Code, or you say no.** Every role gets the `fake` adapter, which does no work, and a first change stops at the assessor. Install Claude Code if it is missing, then ask its session to "use the claude agents for every role". That is a team-rule change, so it needs your approval (see [Approvals, undo, pause and stop](/ads/docs/approvals-and-undo/)).
- **OpenCode v2.** You can assign OpenCode to any role. Install `opencode` on the sandbox driver's PATH and configure credentials there. Add an entry like `writer: {kind: opencode, model: openai/gpt-5, effort: high}` under `adapters` in the team rules, then name `writer` under `roles.implementer`. Choose a variant your model supports.
- **Your own agent command.** An adapter of kind `exec` runs a command you name. It must report the cost of each call, or ADS refuses its answer ([How a change lands](/ads/docs/how-changes-land/#limits-of-a-change)). An optional `facts` block says what the agent does, because ADS cannot see it: `cost` lists the amounts each answer reports (`tokens`, `usd`, both, or `[]`), `schema` is `native` when the agent enforces the result schema itself (the default is `validated`), and `sessions: false` says that it keeps no session files.

**You see**, with Claude Code installed:

```text
$ ads init
…
  ● Agents                      claude CLI found at …
? Use the claude agents for every role in .ads/config.yaml? [Y/n]
…
  ✓ Agents                      every role uses the claude agents: claude-opus implements, claude-sonnet does the rest
```

**You see**, without it:

```text
  ! Agents                      no claude CLI on PATH: every role uses the fake adapter, and the first change stops at the assessor
    Try: install Claude Code, then ask its session: use the claude agents for every role
```

For OpenCode, both `model` and `effort` are optional. ADS combines them as `provider/model#variant`. With only `effort`, ADS asks OpenCode for the default model in the task directory. If OpenCode returns `null` while its catalog loads, ADS checks the configured default with `opencode --standalone debug config`. Your `effort` replaces any variant on that default. If neither source provides a usable model, set `model` explicitly. With neither setting, OpenCode chooses the model.

To use a named Tact preset, add `profile: oc-work` to the OpenCode adapter. In `~/.config/tact/profiles.yaml`, grant that profile the roles it can run for the repository. For example, a profile that handles implementation and supervision could use

```yaml
profiles:
  oc-work:
    runtime: opencode
    model: vendor/model
    effort: low
    projects:
      - directory: ~/src/app
        roles: [implementer, supervisor]
```

Replace the directory, model and variant with your own. The adapter overrides each profile setting it specifies. Tact checks the local executable and grants. ADS runs the CLI under the configured sandbox driver, which needs its own credentials. Selecting a profile leaves host credentials on the host.

To try a backup model after a provider limit, set `fallbacks: [backup]` and define `backup` as another named OpenCode route with matching tool permissions. See [how ADS handles a limit](/ads/docs/how-changes-land/#limits-of-a-change).

ADS starts a private OpenCode server with project config disabled. It requests scoped file access and allows web tools only when both the tool list and network permission allow them. Managed settings can override these rules. The sandbox provides isolation. OpenCode can save sessions, and ADS checks the final JSON answer.

Each kind reads only its own keys. Every kind reads `kind`, `allowed_tools` and `escalate_to`. Besides those, `opencode` reads `model`, `effort`, `profile` and `fallbacks`, `fake` reads only `script`, `exec` reads only `command` and `facts`, `claude` reads only `model`, `profile`, `effort`, `fallbacks`, `permission_mode` and `bare` (a named `profile` cannot use `bare`), and `codex` requires `profile` and also reads `model`, `effort` and `fallbacks`. ADS refuses any other key when the config loads, also when it holds an empty value such as `bare: false`, for example `adapters.x: kind exec does not read model: remove the key`. A `codex` adapter is review-only: it may serve only `reviewer` and `arbiter` (not `needs_design_adapter`), accepts no `allowed_tools`, reports tokens and not USD, and cannot enforce a schema natively (`validated`). Fallbacks may not let the implementer judge its own change by overlapping the `reviewer` or `arbiter` adapter routes. In Tact, `tact profiles`, `tact start --dry-run`, `tact capacity`, and the Team section (`tact team` and the Team editor) classify every provider by unmanned automode support (`Full auto` for Claude and OpenCode, `Review only` for Codex, and `Interactive only` for Antigravity) and explicitly list profiles that do not support full unmanned mode. If a Claude profile sets `permission_mode: auto` on a CLI or plan that rejects it before any turn runs, ADS automatically degrades once to scoped `dontAsk`, and the route selector skips unsupported or review-only routes on write roles in favor of the next unmanned-capable fallback. A trunk config that already has an invalid key still reads, so a team-rule change can remove it.

Where an agent runs depends on its kind. An `exec` or `opencode` adapter runs under the sandbox driver (`sandbox.driver`, default `none`). With `none` it runs on your machine as you, with your `HOME` and no file isolation, so its command can read any of your files, for example the gh login in `~/.config/gh/hosts.yml`. Use driver `container` to isolate it: the command then runs in a container with no network, a read-only root, and only the work directory and a scratch `/tmp`. A `claude` adapter always runs on your machine, for its login. ADS limits it through Claude Code: Claude Code gets the tools of `allowed_tools` (by default `Read(./**)`, plus `Edit(./**)` and `Write(./**)` for the test author and the implementer), with those allow rules, `--setting-sources ""`, `--strict-mcp-config`, `--mcp-config '{"mcpServers":{}}'` (or a single sandboxed `tact-verify` MCP server exposing `verify_tests` for Claude implementer turns when `checks.test_runner` is configured), `--settings '{"disableAllHooks":true,"autoMemoryEnabled":false}'`, and no `Bash`. In the `dontAsk` mode (the default), a role that may read also gets `Glob` and `Grep` with no allow rule, so it can find files by name or content. Claude Code then refuses a search outside the work directory, or the search finds nothing there. In the `dontAsk` mode, Claude Code lets a role that may read read every file in the work directory, so a `Read` rule narrower than `./**` does not narrow it. The config refuses `Bash`, `Glob`, `Grep` (in any letter case), an entry that holds more than one rule, a `Read`, `Edit` or `Write` rule that is not scoped to the work directory, and a `permission_mode` such as `bypassPermissions`: it allows only `manual`, `acceptEdits`, `plan` and `dontAsk`. ADS does not check other tools that the team adds to `allowed_tools`, such as `WebFetch`, and it does not isolate the claude process from your files. A `codex` adapter also runs on your machine, using only the supplied diff and evidence with no workspace checkout or tools (`--ephemeral --json --sandbox read-only --skip-git-repo-check --ignore-user-config --no-subagents --disable shell_tool --disable unified_exec --disable apps --disable plugins --disable hooks --disable memories -c web_search="disabled"`), and refuses a truncated diff.

The checks, the `proof` run of the tests and `checks.setup` run under the same driver. With driver `container`, each command runs in `sandbox.image` with `docker` (or `sandbox.runtime`), as your uid and gid, with `HOME=/tmp`, no network and the limits `sandbox.pids_limit` (512 by default), `sandbox.memory` (`2g`) and `sandbox.cpus` (2). Set `sandbox.cache_dir` to an absolute host directory to mount a persistent `/cache` volume (`GOCACHE` and `GOLANGCI_LINT_CACHE`) across disposable checkouts, and set `checks.max_parallel` to control how many check runs execute concurrently (default `2` for `container`, `1` for `none`). So the image must hold every tool and dependency that the checks need, and a user entry for your uid when a check runs a tool that looks the user up, such as `ssh-keygen`. When a Go check needs a module that the image's read-only module cache does not hold, for example after a change to `go.mod`, the check could not run: ADS asks before it spends a round, you rebuild the image, and you answer `I fixed it, run the checks again`. On a computer where each program start is slow, a container can also make the checks much faster, because the programs start inside the container's Linux system.

## Check: `ads doctor`

`ads doctor` re-runs the read-only checks of the setup. It changes no file and no branch of your checkout. Run it in a terminal when something does not work.

It can also run your checks on the trunk the way `ads work` does: `checks.setup` once, then each check of the lowest risk class that has one, in a temporary checkout of the trunk tip with a temporary `HOME`. Each command gets at most 300 seconds and no retry. It also tries `checks.test_runner` on the first file that matches `checks.test_paths`. These run the commands of the repository on your machine, so the first `ads doctor` in a clone asks before it runs them, and remembers a yes in the local git config of the clone. Without a terminal, or with `--json`, it skips them unless you pass `--checks`. `--no-checks` always skips them. One `Trunk setup`, `Trunk check <name>` or `Test runner` line per step says why a step fails and what to do, for example that the command already fails on the trunk, so `ads work` cannot tell a change's own failure from it. A setup that installs packages needs network access. It exits 0 when no check failed, 1 when one did, and 2 on an internal error. `ads doctor --json` prints the same result for a script. While any role uses the `fake` adapter, it shows an `Agents` warning that names those roles.

It also checks the agents and their config. The adapters of the roles count, and so does the `escalate_to` adapter of the implementer:

- `Agent login (<adapter>)` runs the login check of the adapter with your shell environment: `claude auth status` for a `claude` adapter and `codex login status` for a `codex` adapter. When an adapter names a `profile`, the check runs for that profile without the ambient shell's provider selectors. An `exec` or `fake` adapter has no login check and no line. The line warns when the CLI is missing, when the check fails, or when it does not finish in 15s.
- `Agent facts (<adapter>)` says who checks the result schema and whether the agent keeps session files, for every adapter other than `fake`. It warns when the agent keeps session files, because they hold the change and its code outside the worktree. An `exec` adapter keeps them by default. For an `exec` adapter each fact says `(declared)` when the `facts` block sets it, and `(default)` otherwise.
- An `Adapter keys` warning shows the first key that the kind of an adapter does not read, with the fix `remove the key with a team-rule change`.
- An `Adapter costs` warning shows a limit on an amount which an adapter declares it does not report, with the fix `change facts.cost with a team-rule change` ([How a change lands](/ads/docs/how-changes-land/#limits-of-a-change)).
- A `Removed settings` warning names settings that ADS has no more and ignores, such as `budgets`, with the fix `remove them with a team-rule change`.

`ads work` refuses a config with an `Adapter keys` or an `Adapter costs` warning.

It also checks the notes of the agents ([Team notes](/ads/docs/team-notes/)):

- `Memory` says whether memory is on, which roles read the team notes and whether the team learns from each fix. Memory is on by default; `memory: {roles: []}` in `.ads/config.yaml` turns it off. Unless `gh` says that the repository is private, the line says that anyone who can read the repository can read the learned notes.
- `Learning rules` is a hint that shows only while learning is on and `.ads/config.yaml` sets `memory.min_rules: 1`, below the current guard rules version ([Team notes](/ads/docs/team-notes/#a-held-learning)).
- `Team notes and MxM` compares each team note from MxM with the MxM facts of this clone. It is ok, a warning with the count of notes per state and the fix `say "update the team notes"`, or skipped with `cannot check` and the reason, for example `mxm is not on PATH`. It only reports, and it shows only when the team notes hold a note from MxM.
- `Trust chain` fails when a commit changed a trust file outside `ads trust apply`. Its fix names the repair `ads trust propose --exempt <commit>` ([Everyday use](/ads/docs/everyday-use/#repair-the-trust-chain)).
- `Learned notes` fails when a commit changed `.ads/memory/learned.md` outside ADS, for example a hand edit. It names the commit, with the fix `ads memory reset`.
- `Learned notes issue` warns when the GitHub issue that lists the waiting learned notes is out of date, and is skipped when notes wait and the repository has no GitHub remote.

When `gh` is installed and logged in, `ads doctor` shows a `GitHub CLI version` line. It reads `gh --version`:

- It is ok at gh 2.50 or newer, and shows `gh <version>`.
- It warns when gh is older: `gh <version> is older than 2.50: gh issue list has no stateReason field`.
- It warns when the version is unknown: `the gh version is unknown: …`, with what `gh --version` printed or why it failed.

The fix of both warnings is `upgrade gh to 2.50 or newer`. With `--no-github`, or when `gh` is missing or not logged in, the line does not show.

## Your first change

**Situation.** Issue #12 is a small bug: a fee is truncated instead of rounded. You want it fixed, with a test, without writing the code yourself.

**You say** in Claude Code:

```text
fix #12
```

**You see** the risk of the change, its end, then the report:

```text
#12  Plan   risk low (forecast): as declared
#12  End    landed · 1.2M tokens · $0.21

Landed: #12 ApplyFee truncates instead of rounding            bug · risk low · 1.2M tokens · $0.21
Intent       ApplyFee rounds the fee to the nearest cent, halves up.
Changed      ledger/ledger.go (+3 −1)
Proof        2 new tests failed before the change and pass now · checks pass
Review       correctness ✓
             1 round · 0 open findings · 0 advisory
…
Undo         say "undo #12"
```

**What happens.** Claude Code runs `ads work 12` in the background, follows it with `ads status --follow`, and relays only the risk lines and the `End` line. A test author writes tests that fail on the current code. An implementer changes the code until those tests and the checks pass, and may add, change and delete tests itself. A `proof` check makes sure that the new and changed tests pass with the change and, for a bug or a feature, that at least one fails without it. A reviewer checks the change. A reviewer also judges each edit of an existing test and each test file that the implementer adds, and the report lists these answers. A test that now catches less makes the change wait for your sign-off at every risk ([How a change lands](/ads/docs/how-changes-land/#review-of-test-edits)). A change of trivial, low or medium risk that stays within its size limit and passes every check can land by itself, signed in git. The report is the last thing you see: `Landed`, `Ready for sign-off` when it waits for you, or `Waiting for you` with one question. A feature change, or another change with open design choices, first stops at its plan: approve it in your own words, for example "yes", or say what to change. The team rule `plan_gate: false` turns that stop off ([Everyday use](/ads/docs/everyday-use/#approve-a-feature-plan)). If you press Ctrl-C while it runs, the running stage ends cleanly, the steps after it still run, and the command exits with 130 (143 for SIGTERM); a second signal kills it at once. [Everyday use](/ads/docs/everyday-use/) has more recipes, and [How a change lands](/ads/docs/how-changes-land/) has the rules.

## Update

```sh
git pull && make install
```

This also updates the skill. The git hooks call the binary by its full path, so they pick up the new one.

## Uninstall

```sh
make uninstall                      # this machine
make uninstall ARGS="--repo <dir>"  # this machine and one repository
```

The script lists what it removes and asks once. On this machine it removes the `ads` binary and its `PATH` line, an old approval window `ads-approve`, the queue of waiting requests, the skill, the `ads.*` settings of your global git config, the ADS entries of the Claude Code hooks, every sweep schedule on macOS, and the matching ADS team and commit signing keys on GitHub when it can identify them from the local public keys. On Linux, `ads sweep schedule` wrote no file: remove the line that runs `sweep --scheduled` from your crontab yourself. With `--repo`, it also removes the ADS git hooks and settings of that repository, and puts back the hooks that ADS kept in `<name>.d/` or saved as `<name>.pre-ads`. Clean each repository where you ran `ads init`: without the `ads` binary, its hooks block commits and pushes. On macOS, when `HOME` is not the home of your account, the script still removes the files under that `HOME` but stops no launchd job, and says why.

It never removes `.ads/` on the trunk, the GitHub rulesets, other signing keys on GitHub, or your local SSH keys. It prints the commands for those.
