# Promptly

Generate a **one-line zsh prompt** with a live path, a little procedural artwork,
and room to type. A failed command turns the input marker into a red `!` and
shows the exit code on the right. Add a clock with `--clock`.

![Nine one-line prompts in Ghostty, each with a sample command. The network prompt shows a failed command.](docs/compact.png)

Each line above is a different prompt. All nine engines default to one row,
including random rolls, galleries and the interactive explorer. Short paths
move the cursor left. Long paths keep their ending. The artwork and path
shrink in split panes, and the right side clears as you type.

## Try it in zsh

From this checkout, run the CLI with Node 22+ and zsh 5.8+. There are no
npm dependencies. Start in the repository root.

```zsh
node bin/promptly.js gallery --clock --seed spore
node bin/promptly.js preview --seed spore --clock --status 42
source <(node bin/promptly.js --seed spore --clock)
false
promptly_off
```

For a quick trial without Node, `source ./examples/clock.zsh` from the checkout.
Use `promptly_off` to restore your previous prompt. See also the
[folder-only](examples/leaf.zsh), [tiles](examples/folds.zsh),
[12-hour](examples/dusk.zsh) and [light background](examples/daylight.zsh) examples.

The [published binaries](https://github.com/yungibly/promptly/releases) and
`brew install yungibly/tap/promptly` track releases. For the new one-row
generator and widget options, use this checkout until the next release.

## Choose what appears

The remaining examples use the standalone `promptly` command. Substitute
`node bin/promptly.js` when working from source.

```zsh
promptly preview --seed quartz/12 --engine tiles --clock
promptly preview --no-user --path-depth 1 --widgets status,clock12
promptly preview --label dev --no-user --background light
promptly gallery --seed ink --count 9 --widgets status,host,jobs,clock
promptly gallery --height 2 --engine surface
```

The default left side includes your username and directory. `--no-user`
keeps just the directory. `--path-depth 1` keeps the current folder, `2`
adds its parent and `0` lets zsh show the full path within the available space.
`--label` adds up to 20 simple characters. For a static inscription, combine
`--no-info` with `--label`.

The default widget list is `status,jobs`. Both stay quiet when there is
nothing to report. `--clock` appends a 24-hour clock. `--widgets` replaces the
list and sets the order on the right.

| Widget | When it appears |
| --- | --- |
| `status` | After a failure, `!` replaces the input marker and `exit 42` shows the actual code. Success restores the normal marker. |
| `jobs` | While the shell has background jobs, with a count such as `1 job`. |
| `clock` or `clock12` | Local time when zsh draws the prompt, in 24-hour or 12-hour format. |
| `host` | Short host name, useful for remote sessions. |
| `history` | The current history event number. |
| `level` | Shell level from depth two onward. |
| `none` | Disables all widgets, including the failure marker. |

The right side needs at least 48 columns and enough room beside the command.
The failure marker survives even in the smallest panes. `--status 1` simulates a
failure in `preview` and `gallery` without running a failing command. Clocks
update on prompt expansion. Nothing polls in the background.

## Find a design and keep it

```zsh
promptly explore --clock --favorites favorites.json --out winner.zsh
source ./winner.zsh
```

The explorer previews the working directory, a failed command at home and a
40-column split when there is room. The sample commands are display text.

![Promptly explorer on a light terminal with three sizes of the same circuit](docs/explorer.png)

| Key | Action |
| --- | --- |
| Space | Roll another design within your options. |
| `t` | Cycle the clock through 24-hour, 12-hour and off. |
| `s`, `l`, `c` | Pin the shape, text layout or colors. Press again to release. |
| Up / Down, `p`, `v` | Focus an assembly fragment, pin it or switch to the full view. |
| `f`, `[`, `]` | Save a favorite or browse saved designs. |
| Tab, Enter | Compare with a favorite or adopt it as current. |
| `e`, `q` | Export the current design and exit, or quit without exporting. |

Favorites stay in memory unless you supply `--favorites`. Exports refuse to
overwrite files without `--force`. The UI uses stdin and stderr, so
`promptly explore > winner.zsh` saves only shell code.

To skip the UI, `promptly` writes a complete zsh file to stdout. Pipe it to
`pbcopy` on macOS or save it with `promptly --seed spore --clock --out prompt.zsh`.
Source the file from your startup configuration to keep that design across
sessions. Promptly leaves your startup files and shell hooks alone. Exports run
entirely in zsh and work with an empty `PATH`.

## Shape and color

Use `--engine` to explore one family or let Promptly pick. A nine-item gallery
covers every eligible engine before repeating a family. [Ten consecutive
default rolls](docs/defaults.png) and [more examples](docs/systems.png) show
the range. More rows always require an explicit height or a saved recipe.

| Engine | One-row design | Supported heights |
| --- | --- | --- |
| `surface` | Color panels, contrasting ends and divided fields | 1–3 |
| `prompt` | Brackets, beads, small rules and joins | 1–3 |
| `field` | Layered ridges, halftones and horizons | 1–8 |
| `tiles` | Interlocking diagonals, prisms and lozenges | 1–8 |
| `automaton` | A cellular automaton compressed into blocks or braille | 1–8 |
| `growth` | Vine tips, fronds and flowers | 1–8 |
| `plot` | Waves, pulses and small orbits | 1–8 |
| `assembly` | Independent fragments with optional links and relief | 1–12 |
| `network` | A continuous wire with contact points | 1–12 |

`--complexity 1..10` controls detail independently of height. `--weight 0..1`
changes the visual emphasis. Try `--symmetry mirror` for paired shapes. Outside
`network`, adjust the extent, number of pieces and joins with `--spread`,
`--fragments` and `--connectivity`. Run `promptly styles` for palettes,
materials and alphabets, or `promptly --help` for the full controls.

Palettes are generated in OKLCH. Use `--color-seed` to change just the colors,
`--palette velvet` for a named collection or `--background light` to tune
contrast for a light terminal. The terminal's default background stays intact.
Use a truecolor terminal for the full palette. Unicode needs a UTF-8 locale.
`--glyphs ascii` works with simple fonts and
`--glyphs powerline` uses optional Powerline caps. Previews honor `NO_COLOR`
and `--no-color`.

## Reproduce and vary

An explicit seed with the same options replays directly. Without a seed,
Promptly compares candidates from one engine at three path lengths. It measures
room for input, legibility, gaps and repeated marks. Galleries also compare the
shapes inside terminal cells, so a color change alone doesn't count as variety.

```sh
promptly inspect --seed spore --clock --out design.json
promptly mutate --from design.json --scope ornament --variation 2 --out variant.json
promptly --from variant.json --out variant.zsh
promptly inspect --from design.json --program
```

`inspect` saves a reloadable recipe. `--program` adds the drawing instructions
and quality measurements for diagnosis. Mutations can vary `structure`,
`ornament` or `all` while preserving resolved colors. Version 9 stores the
widget list, path choices, background, color data and component seeds.
Recipes 6–8 retain their original output. To use widgets with an old
favorite, start a fresh design with its seed and engine. Versions 1–5 are retired and their
standalone exports still work.

## Development

```sh
npm test
npm run examples
TUI_TEST_BIN=.tools/tui-test npm run test:terminal
npm run build
npm run test:binary
```

Builds use [Bun 1.4.2](https://bun.sh/docs/bundler/executables). The standalone
binary runs without a JavaScript runtime on the user's machine. Binary tests
compare the packaged CLI with the source in an isolated directory.

Terminal tests use [microsoft/tui-test](https://github.com/microsoft/tui-test)
`0.1.0-beta.5` with the Ghostty backend and isolated zsh startup files. They
check cursor positions, editing, wrapping, redraws, widgets and restoration.
See `artifacts/terminal/` for captures. With [Tuipeek](https://github.com/yungibly/tuipeek)
also installed as `.tools/tuipeek`, run `node scripts/showcase.js` to refresh
the documentation images. The captures reflect your username and clock.

See [architecture](docs/architecture.md) and [release maintenance](docs/releases.md).
