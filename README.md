# Promptly

Design a **one-line zsh or Bash prompt** that leaves room to type. Choose a look,
try it in your shell and keep it as a standalone file. Every one of the 18
families defaults to a single row. The lines below are nine separate prompts.

![Nine one-line prompts in Ghostty with sample commands. The fourth shows a failed command and the Git branch.](docs/compact.png)

## Start here

On macOS or Linux, install with Homebrew and open the picker in a terminal.

```zsh
brew install yungibly/tap/promptly
promptly
```

1. Press **a** to see the styles or **g** to compare six prompts. Pick **1–6**
   in the gallery or press **Space** for more.
2. Try **t** for time, **w** for widget presets or **i** to select individual
   widgets. Press **u** to undo. **?** shows all keys.
3. Press **e** to save, then run the `source` line printed in your terminal.
   Press **q** to leave without exporting.

Promptly detects **zsh 5.8+ or Bash 5.1+**. The first save uses `./prompt.zsh`
or `./prompt.bash`. Later picks get numbered filenames. To change the one
you kept, run `promptly edit ./prompt.zsh` or `promptly edit ./prompt.bash`.
Run `promptly_off` to return to your old prompt in the current session.
[See Bash setup and macOS requirements](docs/bash.md).

Already installed? Run `brew update && brew upgrade yungibly/tap/promptly`.
You can also use a [standalone binary](https://github.com/yungibly/promptly/releases)
or replace `promptly` with `node bin/promptly.js` from a checkout with Node 22+.
You only need the target shell for previews and activation.

![Six prompts in the picker. Numbers select a design and Space refreshes the choices.](docs/chooser.png)

### Try it immediately

```zsh
source <(promptly --short --widgets workbench --clock)
false
false | true
promptly_off
```

In zsh, try `source ./examples/workbench.zsh` from a checkout or choose
[a flowering border](examples/garden.zsh), [a metro line](examples/transit.zsh),
[a ticket](examples/ticket.zsh), [prisms](examples/prism.zsh), [fish](examples/tide.zsh),
[a moon and clock](examples/midnight.zsh), [a skyline](examples/city.zsh),
[a ribbon](examples/ribbon.zsh), [a woven band](examples/braid.zsh) or
[a light background](examples/daylight.zsh).

### Keep a favorite

```zsh
promptly setup --widgets workbench --clock
```

**e** saves your design under `~/.config/promptly/` or an absolute
`$XDG_CONFIG_HOME/promptly/`. Each shell has its own file, `prompt.zsh` or
`prompt.bash`. To keep it across sessions, add the printed `source` line to
`~/.zshrc` or [your Bash startup file](docs/bash.md). Promptly leaves startup
files alone.

### Edit or restore

| What you want to change | Open the picker | Recover the previous save |
| --- | --- | --- |
| Your `promptly setup` prompt | `promptly edit` | `promptly restore` |
| A specific file | `promptly edit ./custom.zsh` | `promptly restore ./custom.zsh` |
| Bash from a zsh session | `promptly edit --shell bash` | `promptly restore --shell bash` |

Try **t** to add a clock, **i** for widgets or **a** for a new look.
Press **e** to save in place or **q** to cancel. After saving or restoring,
**run the printed `source` line** to see the change in your current shell.

Each changed save keeps one private backup next to the file, for example
`prompt.zsh.promptly-backup`. Run `promptly restore` again to swap back.
Canceling and saving identical content leave the backup alone. This also
works with `setup --force` and forced shell exports. Use the original prompt
path with `restore`, even if that file is missing.

The picker reads the embedded recipe without running the file. Saving
regenerates the script from that recipe. Keep any hand-written shell code
separate. For a symlink, edit its target directly.

- `promptly explore --from ./prompt.zsh` starts a new copy. Use this with
  JSON recipes too.
- `promptly explore --favorites favorites.json --out winner.zsh` keeps a
  collection across sessions. Without `--favorites`, favorites last until you quit.
- `promptly doctor` shows the selected shell and checks native expansion,
  undo, locale and terminal support.
- `promptly export --from prompt.zsh --out prompt.bash` converts a saved
  one-row design. The filename selects the shell. Only recipe data is read.

## Choose what appears

The left side shows your username and directory. Short paths leave more room
for typing. When space gets tight, Promptly drops whole parent folders.
It can shrink the artwork to keep the current folder readable. Only names
that still exceed the available cells get an ellipsis.

When a command fails, the input marker turns into a red `!`. The exit code
appears on the right in zsh or before the cue in Bash when it fits.
A successful command clears both. Zsh clears the right side when the
command reaches it. Bash reserves space for typing before adding widgets.

```zsh
promptly preview --short --clock --status 42
promptly gallery --engine lunar --no-user --path-depth 2
promptly preview --widgets status,git,duration,clock12
promptly gallery --label dev --background light
```

`--short` shows just the current folder. `--no-user` keeps the path without
your name. `--path-depth 2` shows the parent and folder, and `0` restores the
full path within the available space. `--label` adds up to 20 simple characters.
Combine it with `--no-info` for a static inscription.

### Check your typing space and speed

`fit` draws the same prompt at 40, 60, 80 and 120 columns. Each row reports
the cells available to type and how many you can use before zsh clears
the right side. Try a real project with `--cwd` or a particular split with
`--width`. Use a saved design or seed to compare the same prompt.

```zsh
promptly fit --seed silks/16 --engine transit --widgets workbench --clock
promptly fit --from prompt.zsh --cwd ~/Code --width 64 --status 42
promptly bench --from prompt.zsh --iterations 1000
```

`bench` reports microseconds per prompt and the size of the exported file.
It times the selected hooks and prompt expansion in a fresh shell with
an empty `PATH`. The result is the median of five warm batches. Shell startup,
generation and terminal drawing are outside the timer. Use `--json` with
either command for scripts.

For a comparison that includes shell startup and interactive commands, see
[Promptly versus Starship](docs/benchmarks.md). The interactive benchmark
checks the visible output of each configuration before accepting its timings.

### Widgets

Choose a preset with **w** or `--widgets`. Use **i** to toggle and rearrange
individual widgets. Up and Down select a row, Space toggles it, and Left and
Right move an enabled widget. Enter applies your changes and Esc cancels.

| Preset | What you get |
| --- | --- |
| `essentials` (default) | Failures and background jobs. Quiet on success. |
| `dev` | Failures, Git branch, slow commands, Python environment and jobs. |
| `remote` | Failures, SSH host, root warning, shell depth and jobs. |
| `workbench` | Everything in `dev` plus failed pipeline stages, Git operations, project runtime and read-only directories. |
| `ops` | Everything in `remote` plus containers, direnv or Nix, read-only directories and slow commands. |
| `quiet` | An unchanging input marker and no right-hand details. |

`--clock`, `--git`, `--stash` and `--duration` add to your selection. A comma-separated
list replaces it and sets the display order. For example, `--widgets status,git,clock`
puts the clock last.

| Widget | What appears |
| --- | --- |
| `status` | A red `!` and a code such as `exit 42` on failure. |
| `jobs` | A count such as `1 job` while work is running in the background. |
| `clock`, `clock12` or `seconds` | Local time in 24-hour, 12-hour or 24-hour format with seconds. Updates on zsh redraw or the next Bash prompt. |
| `date` | Local month and day. |
| `git` | Branch inside a local checkout or linked worktree, or an abbreviated detached HEAD. |
| `stash` | `stash 2` for two saved changesets. Large or unavailable reflogs with a loose ref show `stash`. Hidden when empty. |
| `operation` | Merge, rebase, patch application, cherry-pick, revert or bisect, with progress when available. |
| `pipeline` | Stage codes such as `pipe 1\|0` for `false \| true`, even if the last command succeeded. |
| `project` | Nearest project folder, falling back to the repository name. |
| `runtime` | Toolchain inferred from project files and a pinned version when available. |
| `write` | `read-only` in a directory you cannot write to. |
| `env` | Active direnv or Nix shell. |
| `container` | Container name, dev container or Codespace from environment markers. |
| `duration` | Elapsed time for the previous command if it took at least two seconds. |
| `venv` | Active Python virtual environment or Conda environment name. |
| `ssh` or `host` | Short host name in SSH sessions only, or in every session. |
| `root` | A warning in a privileged shell. |
| `history` | The current history event number. |
| `level` | Shell level from depth two onward. |

The right side needs at least 48 columns and room beside the input. Some
secondary details wait for wider panes. The failure marker works even at the
smallest sizes. `--status 1` simulates a failure in `preview`, `gallery` or `fit`.

Both renderers run with an empty `PATH`. In zsh the default prompt and clock
use native prompt escapes. Context widgets opt into hooks removed by
`promptly_off`. Git rereads HEAD and operation files at each prompt. Project
discovery searches up to 64 parent directories, then caches the result until
you change directory or five seconds pass. A new project marker in a parent
can take that long to appear. The runtime widget reads declarations such as
`.nvmrc` or `.python-version`. It never launches a compiler or version manager.
If your Python activation script also adds a prefix,
set `export VIRTUAL_ENV_DISABLE_PROMPT=1` before activating the environment.

[See the widget editor](docs/widgets.png)

## Fine-tune a design

The picker shows the current directory, a sample failure at home and a
40-column split when space permits. Sample commands are display text.

![A light terminal previewing one skyline in three situations](docs/explorer.png)

| Key | Action |
| --- | --- |
| Space, `g` | Reroll the prompt or compare six one-line designs. |
| `a` | Browse styles. Tab switches to colors. Arrows select, Enter applies and Esc cancels. |
| `m` / `M` | Next or previous engine, including automatic selection. |
| `u` / `U` | Undo or redo a change. |
| `b`, `n`, `d` | Switch background, toggle username or cycle path depth. |
| `t`, `w`, `i` | Cycle time formats, change presets or edit widgets. |
| `s`, `l`, `c` | Pin the shape, layout or colors. Press again to release. |
| Up / Down, `p`, `v` | Focus an assembly fragment, pin it or switch to the full view. |
| `f`, `[`, `]` | Save a favorite or browse saved designs. |
| Tab, Enter | Compare with a favorite or adopt it as current. |
| `e`, `q`, `?` | Save, quit or open the keyboard guide. |

### Shape and color

Press **a** to compare how the same seed looks across all eligible families.
Tab shows the generated palette and 17 named choices on your current prompt.
Space shuffles styles or generates new colors. Use **u** to undo a selection.

![All 18 styles compared on the same live path in the picker](docs/styles.png)

`promptly gallery --count 18` samples all families before repeating one.
Use `--engine` to focus on a family. See [ten consecutive rolls](docs/defaults.png)
and [more examples](docs/systems.png). Bash supports one row. In zsh, taller
designs require an explicit height such as `--height 2` or a saved recipe.

| Engine | One-row design | Supported heights |
| --- | --- | --- |
| `garden` | Blossoms, vines and tiny garden borders | 1–3 |
| `prism` | Cut glass, facets and refracted bands | 1–3 |
| `tide` | Waves, boats and tiny schools of fish | 1–3 |
| `transit` | Metro stations, interchanges and links between fields | 1–3 |
| `ticket` | Perforated paper, stamped fields and ticket stubs | 1–3 |
| `ribbon` | Folded bands, contrasting panels and stepped joins | 1–3 |
| `skyline` | Towers, rooflines, city lights and sunsets | 1–3 |
| `lunar` | Moon phases, comets, stars and orbits | 1–3 |
| `weave` | Threads, braids and knots | 1–3 |
| `surface` | Color panels, contrasting ends and divided fields | 1–3 |
| `prompt` | Brackets, beads, small rules and joins | 1–3 |
| `field` | Layered ridges, halftones and horizons | 1–8 |
| `tiles` | Interlocking diagonals, prisms and lozenges | 1–8 |
| `automaton` | A cellular automaton in blocks or braille | 1–8 |
| `growth` | Vine tips, fronds and flowers | 1–8 |
| `plot` | Waves, pulses and small orbits | 1–8 |
| `assembly` | Independent fragments with optional links and relief | 1–12 |
| `network` | A continuous wire with contact points | 1–12 |

`--complexity 1..10` controls detail independently of height. `--weight 0..1`
changes emphasis. Try `--symmetry mirror` for paired shapes. Outside `network`,
adjust the extent, number of pieces and joins with `--spread`, `--fragments`
and `--connectivity`. Run `promptly styles` to browse options.

Palettes are generated in OKLCH. Use `--color-seed` to change just the colors,
`--palette velvet` for a named collection or `--background light` for a light
terminal. Use truecolor and a UTF-8 locale for the full palette and artwork.
`--glyphs ascii` works with simple fonts. `--glyphs powerline` uses optional
Powerline caps. Previews honor `NO_COLOR` and `--no-color`.

## Scripts and recipes

Piping or redirecting the default command writes only shell code. Use
`promptly export` to get the same output in a terminal. An explicit
`promptly explore --shell zsh > winner.zsh` lets you pick interactively and
sends the chosen source to stdout. `--out` refuses to overwrite files without
`--force`. Shell redirection with `>` bypasses Promptly’s backups.

Use `--shell zsh` or `--shell bash` to pin the target in scripts. Otherwise
a `.zsh` or `.bash` filename selects the shell, with `--out` taking precedence
over `--from`. With neither extension, Promptly checks its parent process,
then `$SHELL`, then falls back to zsh. A wrapper can hide the calling shell.
The output extension and `--shell` must agree.

```sh
promptly --seed spore --clock --out prompt.zsh
promptly inspect --from prompt.zsh --out design.json
promptly mutate --from design.json --scope ornament --variation 2 --out variant.json
promptly --from variant.json --out variant.zsh
promptly inspect --from prompt.zsh --program
```

The same seed and options replay a design. Without a seed, Promptly compares
candidates at three path lengths, measuring room for input, legibility, gaps
and repeated marks. Galleries also compare shapes inside terminal cells.

`inspect` saves a recipe. `--program` adds drawing instructions and quality
measurements. Mutations vary `structure`, `ornament` or `all` while preserving
resolved colors. Current recipes use format 11. Formats 6–10 retain their exact
zsh exports. Asking for a newer feature can upgrade a recipe when editing.
Versions 1–5 are retired and their existing standalone exports still work.

## Development

```sh
npm test
npm run bench
npm run examples
npm run build
npm run test:binary
TUI_TEST_BIN=.tools/tui-test npm run test:terminal
TUI_TEST_BIN=.tools/tui-test npm run test:bash-terminal
TUI_TEST_BIN=.tools/tui-test npm run test:edit-terminal
```

Builds use [Bun 1.4.2](https://bun.sh/docs/bundler/executables). Binary tests
compare the packaged CLI with the source in an isolated directory.
Run them with zsh 5.8+ and Bash 5.1+ on `PATH`.

The terminal suite uses [microsoft/tui-test](https://github.com/microsoft/tui-test)
`0.1.0-beta.5` with Ghostty and isolated zsh startup files. It checks cursor
positions, editing, wrapping, redraws, widgets, setup and restoration.
See `artifacts/terminal/` for captures. With [Tuipeek](https://github.com/yungibly/tuipeek)
installed as `.tools/tuipeek`, run `node scripts/showcase.js` to refresh
the screenshots. The captures reflect your username and clock.

See [architecture](docs/architecture.md) and [release maintenance](docs/releases.md).
