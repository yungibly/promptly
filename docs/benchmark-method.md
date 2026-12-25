# Comparing interactive prompts with Starship

Run the optional benchmark on an idle macOS or Linux machine. It uses
Python 3.9+ with `venv` and `pty`, Git 2.28+, a UTF-8 locale, Starship and
either Zsh 5.8+ or Bash 5.1+. Generating Promptly exports from a checkout
also requires Node 22+. Only the benchmark needs Python.

```sh
python3 scripts/versus.py --shell zsh --json artifacts/versus-zsh.json
python3 scripts/versus.py --shell bash --json artifacts/versus-bash.json
```

Use `--starship /path/to/starship` to select a Starship binary or put it on
`PATH`. Use `--promptly /path/to/promptly` for a packaged build. To include
a previous build, add `--baseline /path/to/older/promptly`. Both Promptly
options accept a binary or a `.js` CLI. A pre-Bash release can participate
in the Zsh comparison only.

## What appears

The harness generates a fixed Promptly ribbon with `--seed atelier/33
--engine ribbon --short --no-user` and a matching single-line Starship
configuration. Both show the same folder, ribbon ends and input cue.
Context appears on the right in Zsh and immediately before the cue in Bash.
The benchmark uses 120 columns so all selected fields fit.

| Promptly widgets | Starship modules besides directory and character | Cases |
| --- | --- | --- |
| `quiet` | None. The cue stays the same on failure. | Root |
| `essentials` | `status`, `jobs` | Root |
| `status,git,clock` | `status`, `git_branch`, `time` | Root, 32 levels deep |
| `dev` | `status`, `git_branch`, `cmd_duration`, `python`, `jobs` | Root, 32 levels deep, alternating directories |

Each run creates an isolated home, startup files, two Git repositories
and a Python virtual environment under `artifacts/`. Each repository has
one commit, a modified file at depth 32 and an untracked file. Stationary
cases use the root or a folder 32 levels deep in the first repository.
The `cd` case alternates between that root on branch `fast` and a folder
32 levels deep in the second repository on branch `next`. Both the folder
and branch must change on every switch. The comparison requests only the
Git branch and active Python environment name. Working-tree counts and
executable version discovery are outside the test.

Every prompt must match the expected text after stripping terminal controls
and normalizing spaces. This checks field values and order. Colors, spacing
and cursor positions need a separate terminal test. The checks include the
failure cue, code, recovery and current UTC minute where configured.

In `dev` the harness sets `VIRTUAL_ENV` and puts the environment on `PATH`.
After the first prompt it starts a background job that stays active for all
warm samples. It checks that the job count appears and clears. In the first
root session per tool it also runs `sleep 2.1` and requires a visible `2s`.
Starting and stopping the job and running the slow command are untimed.
The `essentials` case has the jobs widget enabled with zero jobs. A mismatch
stops the run. These are examples of the normalized Zsh rows.

```text
◥ sample ◤ ! exit 42 git fast py lab 1 job
◥ sample ◤ ❯ git fast 2s py lab 1 job
◥ sample ◤ ❯ git fast py lab 1 job
◥ leaf ◤ ❯ git next py lab 1 job
```

## What the timer includes

- **First prompt** starts before opening a fresh pseudoterminal and
  launching the interactive shell. Startup sources a saved Promptly file
  or evaluates `starship init zsh` or `starship init bash`. Generating the
  saved file and writing the TOML happen beforehand. The harness does
  not flush OS caches between launches.
- **Warm round trip** starts immediately before writing a command to the
  same shell. After a practice failure and success, timed commands alternate
  between `true` and a shell function returning 42. The directory-switch
  case alternates two successful `cd` commands instead. It includes the
  cost of changing directories, discovering a new repository and updating
  the branch.
- Both timers stop when the parent receives the entire prompt. ZLE enables
  bracketed paste after drawing both sides. In Bash a final
  `PROMPT_COMMAND` entry appends the same invisible OSC 133 B marker to
  both prompts. The timing includes pseudoterminal I/O, the command itself,
  shell hooks, expansion, process launches, the Bash marker where applicable
  and scheduler delays. It excludes graphical terminal painting and checking
  the captured text.

The standard Starship shell integrations stay intact. For example, in
Starship 1.28.1 Zsh invokes `starship prompt` for each side even when
`right_format` is empty. Bash also invokes `starship time`. Promptly runs
the installed shell code. For local tuning, `promptly bench` measures
expansion inside the shell and has different timing boundaries.

## Reading the results

Each case defaults to six rounds and twelve timed commands per session.
The order cycles through all tool permutations. Every tool gets six fresh
launches and 72 warm samples per case. The table reports the median and
nearest-rank p95 in microseconds. With six launches, startup p95 is the
slowest launch. Use `--rounds 24 --samples 24` for more observations.
The JSON includes tool versions, the exact Starship configuration, example
rows, every timing in execution order and separate summaries for each
command. Compare runs on the same machine under similar load.
