# Promptly

Design a **one-line zsh prompt** that leaves room to type. Choose a look,
try it in your shell and keep it as a standalone file. Every one of the 13
families defaults to a single row. The lines below are nine separate prompts.

![Nine one-line prompts in Ghostty with sample commands. The fourth shows a failed command and the Git branch.](docs/compact.png)

## Start here

From the checkout, use Node 22+ and zsh 5.8+. There are no npm dependencies.

```zsh
node bin/promptly.js
```

1. Press **g** to compare six prompts. Pick **1–6** or press **Space** for more.
2. Try **t** for time, **w** for widget presets or **i** to select individual
   widgets. Press **u** to undo. **?** shows all keys.
3. Press **e** to save, then run the `source` line printed in your terminal.
   Press **q** to leave without exporting.

The first save uses `./prompt.zsh`. Later picks use `prompt-2.zsh` and so on.
Run `promptly_off` in zsh to return to your old prompt.

![Six prompts in the picker. Numbers select a design and Space refreshes the choices.](docs/chooser.png)

### Try it immediately

```zsh
source <(node bin/promptly.js --short --git --clock)
false
promptly_off
```

Without Node, try `source ./examples/developer.zsh`, or choose
[a moon and clock](examples/midnight.zsh), [a skyline](examples/city.zsh),
[a ribbon](examples/ribbon.zsh), [a woven band](examples/braid.zsh) or
[a light background](examples/daylight.zsh).

The remaining examples use `promptly`. Substitute `node bin/promptly.js`
when working from source. The [published binaries](https://github.com/yungibly/promptly/releases)
and `brew install yungibly/tap/promptly` follow tagged releases. Use this
checkout for the latest changes until the next release.

### Keep a favorite

```zsh
promptly setup --widgets dev --clock
```

**e** saves the selected design to `~/.config/promptly/prompt.zsh`, or under
`$XDG_CONFIG_HOME` if set. Add the printed `source` line to `~/.zshrc` if you
want it on every launch. Promptly leaves your startup files alone.

- `promptly setup --force` reopens that file. Save with **e** or cancel with **q**.
- `promptly --from ./prompt.zsh` reopens any saved Promptly file for editing.
  Import reads the embedded JSON recipe without executing the shell file.
- `promptly explore --favorites favorites.json --out winner.zsh` keeps a
  collection across sessions. Without `--favorites`, favorites last until you quit.
- `promptly doctor` checks native zsh expansion, undo, locale and terminal support.

## Choose what appears

The left side shows your username and directory. When a command fails, the
input marker turns into a red `!` and the right side shows the actual exit
code. A successful command clears both. Short paths release space for typing
and long paths keep their ending. A split pane gets a compact rendering.
Zsh clears the right side when the command reaches it.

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

### Widgets

Choose a preset with **w** or `--widgets`. Use **i** to toggle and rearrange
individual widgets. Up and Down select a row, Space toggles it, and Left and
Right move an enabled widget. Enter applies your changes and Esc cancels.

| Preset | What you get |
| --- | --- |
| `essentials` (default) | Failures and background jobs. Quiet on success. |
| `dev` | Failures, Git branch, slow commands, Python environment and jobs. |
| `remote` | Failures, SSH host, root warning, shell depth and jobs. |
| `quiet` | An unchanging input marker and no right-hand details. |

`--clock`, `--git` and `--duration` add to your selection. A comma-separated
list replaces it and sets the display order. For example, `--widgets status,git,clock`
puts the clock last.

| Widget | What appears |
| --- | --- |
| `status` | A red `!` and a code such as `exit 42` on failure. |
| `jobs` | A count such as `1 job` while work is running in the background. |
| `clock` or `clock12` | Local time in 24-hour or 12-hour format when the prompt is drawn. |
| `git` | Branch inside a local checkout or linked worktree, or an abbreviated detached HEAD. |
| `duration` | Elapsed time for the previous command if it took at least two seconds. |
| `venv` | Active Python virtual environment or Conda environment name. |
| `ssh` or `host` | Short host name in SSH sessions only, or in every session. |
| `root` | A warning in a privileged shell. |
| `history` | The current history event number. |
| `level` | Shell level from depth two onward. |

The right side needs at least 48 columns and room beside the input. Some
secondary details wait for wider panes. The failure marker works even at the
smallest sizes. `--status 1` simulates a failure in `preview` and `gallery`.

All exports run in zsh with an empty `PATH`. The default prompt and clock
use native prompt escapes. Git, duration and Python use opt-in zsh hooks,
removed by `promptly_off`. Git reads local HEAD metadata with shell builtins.
There is no polling. If your Python activation script also adds a prefix,
set `export VIRTUAL_ENV_DISABLE_PROMPT=1` before activating the environment.

[See the widget editor](docs/widgets.png)

## Fine-tune a design

The picker shows the current directory, a sample failure at home and a
40-column split when space permits. Sample commands are display text.

![A light terminal previewing one skyline in three situations](docs/explorer.png)

| Key | Action |
| --- | --- |
| Space, `g` | Reroll the prompt or compare six one-line designs. |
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

`promptly gallery --count 13` samples all families before repeating one.
Use `--engine` to focus on a family. See [ten consecutive rolls](docs/defaults.png)
and [more examples](docs/systems.png). Taller designs require an explicit
height such as `--height 2` or a saved recipe.

| Engine | One-row design | Supported heights |
| --- | --- | --- |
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
`promptly explore > winner.zsh` lets you pick interactively and sends the
chosen source to stdout. `--out` refuses to overwrite files without `--force`.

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
resolved colors. Current recipes use format 10. Formats 6–9 retain their exact
exports. Asking for a newer feature can upgrade a recipe when editing.
Versions 1–5 are retired and their existing standalone exports still work.

## Development

```sh
npm test
npm run examples
npm run build
npm run test:binary
TUI_TEST_BIN=.tools/tui-test npm run test:terminal
```

Builds use [Bun 1.4.2](https://bun.sh/docs/bundler/executables). Binary tests
compare the packaged CLI with the source in an isolated directory.

The terminal suite uses [microsoft/tui-test](https://github.com/microsoft/tui-test)
`0.1.0-beta.5` with Ghostty and isolated zsh startup files. It checks cursor
positions, editing, wrapping, redraws, widgets, setup and restoration.
See `artifacts/terminal/` for captures. With [Tuipeek](https://github.com/yungibly/tuipeek)
installed as `.tools/tuipeek`, run `node scripts/showcase.js` to refresh
the screenshots. The captures reflect your username and clock.

See [architecture](docs/architecture.md) and [release maintenance](docs/releases.md).
