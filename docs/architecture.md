# Architecture / continuation notes

## Version 11

Automatic rolls stay one line across 18 families. `relations-v11.js` places
the live words, decides how much room each junction has and passes the
available intervals to `lettering.js` and `ticket.js`. The strokes follow
the width of the rendered words. `systems/etchings.js` draws gardens, glass
and water. `transit.js` connects labels and stations. Miniatures can divide
a single image around the words or use paired marks. Structural random
streams stay independent from ornament and palette choices.

### Fit and redraw cost

The CLI budgets for a username, the current folder and editable input. The
`squeeze` pass in `reflow.js` shortens live reservations before replacing
the design with a compact mark. The narrow fallback preserves field order
and emphasis. The last column belongs to zsh. `compile.js` emits a lookup
table for fixed scenes. A column count selects frames for the requested
path, just the last folder and a more compact design for long names.
Native zsh cell counts choose the frame. The compiler groups adjacent
color changes into RGB sequences inside zero-width regions.
Only dynamic, width-relative overlays require enumerating intermediate
widths. The earlier selectors remain in exports of recipe versions 6–10.

`previewBatch` renders comparisons in one isolated shell, switching exports via
`promptly_off`. Zsh measures rendered cells with native prompt conditions.
Bash reports the cursor position calculated by its export.
One design can be expanded at multiple values of `COLUMNS` without sourcing
it again. The picker also visits home and refreshes the context in this
shell. `fit` subtracts these measurements from the usable terminal width,
leaving one separating cell when the right side is visible. The picker also
caches the results per design and viewport. Appearance choices hold the
exact revisions to adopt on Enter, so previewing does not add history.

`promptly bench` sources an export in an isolated shell, warms it up and
times five batches of the installed hooks and native prompt expansion.
`npm run bench` compares v10 and v11 using identical flags, a synthetic
checkout with a Node version file, and a subdirectory 32 levels deep. It
reports the median of three alternating runs per case. Timing is diagnostic
and depends on the local filesystem, CPU load and shell build.
For real interactive timings, [the Starship comparison](benchmark-method.md)
uses pseudoterminals and checks every prompt before recording results.

### Bash 5.1 and later

`bash.js` uses the same scene spans and width plans as the zsh compiler.
`runtime.bash` updates the layout on changes to the terminal width or
identity. A `PROMPT_COMMAND` entry captures status and pipeline results.
The optional timer uses `PS0`. Inline widgets compete for space in
priority order, then print in recipe order. Readline owns editing.
The Bash preview expands the actual `PS1` and reports the same cursor
budget as the export. See [Bash support](bash.md).

### Optional context

The v11 template in `context-v11.zsh` compiles only the requested probes.
Native-only selections need no hooks. For other selections the update
hook snapshots pipeline results first. Directory and project discovery
stop at the repository boundary or after 64 parents. A change of directory
invalidates discovery, as do local checkout creation and loss of the cached
checkout. Intermediate markers are rechecked every five seconds on demand.
Worktree pointers, HEAD and operation files are read on each redraw.
`stash` follows the common Git directory for linked worktrees. It counts
short reflogs, reads at most 4 KiB and falls back to a presence indicator
at the limit or when only a loose stash ref is available. Reftable and
packed-only refs with no reflog are outside this check.
Metadata is bounded and branch and environment values stay out of executable
expressions. Git and runtime cache their width budgets. Unusual events can
temporarily displace less important widgets. ZLE owns right-side clearance
while typing, and the failure cue stays on the left.

## Version 10

The same one-row budget applies to all 13 families. `ribbon.js` joins flowing
text panels with folds, checks, cutouts and stepped transitions. Drawing
intervals and their colors are sampled separately. The whole group follows
the live length of the text. `systems/artists.js` provides three new drawing
functions for miniature skylines, moons and braids. All eight miniature
engines can now split their drawings around the live fields. The split-pane
planner adds breakpoints at 33 and 46 usable cells so moderately narrow
terminals can show a longer path.

### Command line and picker

An implicit invocation opens the picker when all three streams are terminals
and no output path or force flag is set. Pipes, redirection and `export` still
produce clean shell source. An explicit `explore` uses stdin and stderr and can
send the selected prompt to a pipe. The picker chooses an available filename,
then creates it exclusively on save. `setup` uses the XDG config directory.

`detect-shell.js` gives priority to `--shell`, then output and input suffixes.
On Linux it reads the parent's name from procfs. On macOS it asks `/bin/ps`
for that process only. If neither identifies Bash or zsh it uses `$SHELL`,
then zsh. The detector runs in the CLI. Exported prompts have no new work.

`edit [FILE]` opens a standalone export or the current shell's setup file.
`cli-files.js` reads the embedded JSON recipe from a snapshot. `--from` also
accepts a JSON file. Neither runs input shell code. The picker holds the
snapshot until save. `prompt-files.js` checks identity, mode and bytes again
under a short-lived lock before replacing the file. The backup is a private
`.promptly-backup` sibling with the previous bytes, permissions, filename
and checksum. A changed save stages both files in the same directory and
publishes the backup first. `restore` swaps revisions or recovers a missing
file. Each rename is atomic, but the pair is not a filesystem transaction.
Canceling, saving identical bytes or encountering a stale edit leaves the
undo point intact.

An interrupted write can leave a `.promptly-lock` directory. Check that
no save is running before removing an orphaned lock with `rmdir`. Exclusive
creation uses a hard link from a staged file in the destination directory.

`exploration.js` retains 50 design revisions, including pins and options.
Favorites live outside the revision stack. Selecting a gallery design or
applying a widget list is one change. Canceling a selection leaves history
untouched. A fresh roll preserves font, background, path, identity, palette
and widget choices. The picker previews the selected shell's native output.

### Optional live context

Native widgets use the same expansion path as version 9. The SSH indicator
checks the shell environment when sourced and root uses zsh's privilege test.
Git, Python and elapsed time opt into `context.zsh`. The compiler includes
only the requested sections. They share one additive `precmd_functions`
entry. Timing also adds a `preexec_functions` entry, preferring
`EPOCHREALTIME` and falling back to `SECONDS`. The timer clears after each
measurement. The default prompt has no hooks.

Git reads a local HEAD or worktree pointer using zsh builtins. It does not
inspect the index. Newlines and terminal control characters are excluded from
the displayed values. Environment and branch text goes into quoted array
entries with doubled percent signs. The right-hand expansion selects these
entries directly without reevaluating the returned values as shell code.
The last entry identifies the active context so older exports that replace
the array retire these hooks on the next prompt. Re-sourcing or disabling
a version 10 prompt removes its hooks and preserves other registered functions.

The following sections document the shared renderer and earlier formats.

## Version 9

All nine engines default to one row. The height table in `src/engines.js`
describes what an explicit request can draw. `footprint` returns `[1]` for
fresh designs. Versions 6–8 still use their historical bounds and distributions.
New recipes save `user`, `pathDepth`, `widgets` and `background` alongside the
resolved drawing, palette and component choices.

### Layout and command entry

- `relations-v9.js` builds a flowing group of live values and optional label.
  Proposals for caps, joins, textured edges and panels compete for the
  available cells. Higher complexity can add detail without adding a row.
- `systems/miniature.js` arranges the type and supplies a small drawing area
  to field, tiles, automaton, growth or plot. It can put the art on either
  side, between fields or in a matched pair. Reflections include the dot
  positions inside braille characters.
- `strand.js` draws a narrow graph or assembly strip. An inline network joins
  contacts along a single path. An assembly partitions a strip into regions
  with independent seeds. If a cut leaves too little material, a contour
  quantized to eighths of a cell fills the same region. For larger designs,
  `art-band.js` reserves a text area before graph growth or fragment placement.
- `reflow.js` plans for usable width, which excludes the last terminal column.
  A fixed scene can be compiled once as soon as the art, text and editing
  allowance fit. A split pane uses a shorter live group with a small mark
  from the same family when space permits. Below 28 columns only the input
  cue remains. Earlier versions retain the 80-column switch.

A default one-row design reserves at most 40 cells including the marker and
the space before input. A label can raise the limit to 47. A single
`Scene.live` group with `flow: true` omits trailing padding. As a result,
the literals after the group, including the cue, move left when a shorter
value releases cells. A second fixed live reservation must never follow
that group. In the scene, `cursor` is the maximum position. For the actual
position in a working directory use `previewFrame`. It measures native
prompt width with zero-width `%(l...)` indicators, including on wide paths.
The preview restores a simulated exit code before expanding each half.

### Shell feedback

`src/widgets.js` maps known widget names to native zsh escapes and rejects
arbitrary formats. The compiler keeps the one-cell input cue separate
through flattening so `%(?...)` can change it to `!` on failure. `%?`
provides the number and `%j` the job count. `%D`, `%m`, `%h` and `%L`
provide local time, host, history and shell depth. `%1~` through `%64~`
limit the directory components before zsh applies cell-width truncation.
Starting at 48 columns, ZLE owns the right prompt and hides it whenever input
needs the space. All of this happens during native prompt expansion. There are
no new callbacks or external commands.

The explorer uses the same renderer for the working directory, home after a
failed command and a 40-column split. The latter two are simulations.
`t` changes the recipe's clock choice. Preview caching includes the rendering
options and expires clock entries when a later redraw crosses a minute.

### Sampling and evaluation

Fresh unseeded rolls compare six candidates within the first engine and
height. Free explorer rerolls try five. A close score within 0.008 of the
best preserves the earlier candidate, so a small difference in estimated ink
doesn't systematically suppress a quieter treatment. A specified seed or
recipe bypasses this comparison.

`measure.js` evaluates a short home path, a project and a deep path at
79 usable columns. `quality.js` measures the longest internal gaps, clipping,
repetition, crowding, typing room and balance. The right prompt is excluded
because it yields to input. `inspect --program` exposes the component costs
and underlying measurements. Gallery selection balances engine coverage,
then compares the location, density and subcell shape of the remaining
choices. Unicode geometry is used for selection across all glyph modes.

The new OKLCH palettes target a dark or light reference background and a
related surface color. Both references must give at least 4.5:1 contrast
against the text and accent inks. The user's terminal background is untouched.

The sections below describe the shared pipeline and earlier designs. Historical
sampling, curation and layout rules remain relevant when replaying old recipes.

## Pipeline

`seed/options -> engine + footprint sampling -> primitive program -> ornament expressions -> responsive cell scene -> zsh compiler -> standalone prompt`

- `src/random.js`: stable integer RNG seeded through SHA-256. Independent streams
  isolate palette, structure, and ornament choices.
- `src/primitives.js`: theme-free points, paths, translation, reflection, repetition,
  and an undirected connection graph. Atomic proposals declare attachment ports.
- `src/marks.js`: small cell-art algebra: stroke (including diagonals), mark, pixel,
  text slot, group, translation, reflection, repetition, clipping, and subtraction.
  Geometry is rasterized during generation, then emitted into the shared cell IR.
- `src/design.js`: automatic engine sampling, compatible controls, resolved traits,
  versioned recipes, and scoped mutation. Automatic mode is a selection policy.
- `src/relations.js`: the version-6 role composer. Protected text intervals form
  relation trees; atomic treatments can attach to individual roles or groups.
  One visual-weight budget controls paint and edges independently of complexity.
- `src/relations-v7.js`: compatible body/accent layers, independent side ends,
  protected surface cutouts, and motifs around role intervals.
- `src/relations-v8.js`: the version-8 compact composer. Hugging text clusters,
  line relations, command-entry attachment, and treatments inside reservations.
- `src/interactions.js`: structural artwork ports, protected text masks, and
  optional attachments/occlusion. Overlays never delete the underlying graph.
- `src/motifs.js`: shared stroke rhythms with graded shortening, shifting,
  thinning, and fragmentation inside fixed bounds.
- `src/exploration.js`: deterministic rerolls, local pins, and favorite recipes.
- `src/explorer.js`: optional terminal UI, native zsh previews, explicit favorites
  persistence, and source export. Cursor controls are confined to this CLI UI.
- `src/role-band.js`: attaches the shared role composer to larger artwork.
- `src/identity.js`: the legacy narrow (28–79 column) live-field fallback.
- `src/engines.js`: the engine table: row range, sampled footprints, controls,
  sampling weight, and the first recipe version that samples each engine.
- `src/chromatic.js`: continuous OKLCH color relationships, gamut mapping, and
  contrast checks. Named color streams are independent of geometry and detail.
- `src/palettes.js`: seventeen optional named color bookmarks and contrast ink for
  filled text. Existing collections are unchanged for recipe compatibility.
- `src/assembly.js`: freeform composition. Partitions a seeded spatial region,
  generates independent recursive pieces, optionally links eligible neighbors,
  and decorates them. Version 7 compacts reserved regions rather than painted
  occupancy so local rerolls retain placement and intentional empty cells.
- `src/systems/`: the version-8 generative systems (`field`, `tiles`,
  `automaton`, `growth`, `plot`), their shared raster medium, the compact
  one-to-three-row forms, live-role staging, and `texture.js`, the small
  textures and rhythms that the compact composer also uses.
- `src/measure.js`: rasterizes a flattened design at the 79-cell planning width
  into occupancy, live-role, glyph, and ink grids. Gallery signatures and the
  quality score share it.
- `src/quality.js` scores each candidate in three path contexts.
- `src/gallery.js` compares geometry within and across families.
- `src/compose.js`: the network generator. Starts with a seeded route and recursively
  rewrites its segments using detour, loop, branch, fork, stitch, and repeat. The
  derivation records each operation's parent, depth, paths, and optional removal.
- `src/ornaments.js`: tiny expression trees: atom, sequence, enclosure, repetition,
  reflection. Independent alphabets give them character, without prescribing geometry.
- `src/grammars.js`: engine builders and the label-only narrow fallback. The
  classic named layouts and version 1–5 generators were removed in 0.9; their
  exported `.zsh` files are standalone and still work, but their recipes no
  longer load.
- `src/scene.js`: ordered text/fill runs. X coordinates are `(per-mille anchor,
  column offset)`. Rows are discrete. A fill's end is exclusive; text supports
  left/center/right alignment. A wire run connects two affine vertices and carries a
  material's 16-glyph connection table. Fixed-width slots reserve live text roles.
  A hugging slot (`slot(..., options)` or the compound `live(row, x, width, parts,
  pad)`) draws literal glyphs right after each live value and pads only the rest
  of its reservation with a pad glyph or pattern, so brackets, caps, and leaders
  follow the text while later columns stay fixed. A textured pad is a strip as
  long as the reservation with one ink per glyph: the text covers its start and
  the rest is revealed wherever the text ends.
  Ink can be a palette index or a foreground/background pair. Later text overpaints
  wires, including spaces; spaces with a background are occupied artwork.
- `src/flatten.js`: resolve ordered overlays and wire junctions into colored spans
  in JavaScript. Span boundaries retain affine anchors; wire masks are resolved
  before export, including width-dependent intersections and clipping.
- `src/compile.js`: lower spans to literal prompt text and zsh padding expressions.
  Resolve widths 1–1000 during generation, coalesce adjacent widths with identical
  string plans, and share repeated rows when that reduces output size. This moves
  work into the CLI; exported prompts contain no drawing interpreter.
  Version 7 uses a balanced arithmetic width selector to avoid zsh stack limits
  when overlapping anchors produce many width transitions; older source stays exact.
- `src/runtime.zsh`: small installation/undo wrapper for those strings. Native
  parameter expansion selects the width case and pads its gaps without a fork.
- `src/preview.js`: executes the same source in `zsh -f`, including the right
  prompt; no separate art renderer.
- `bin/promptly.js`: human/agent CLI, JSON recipes, preview, mutation, export.

## Version 7 component composition and exploration

Fresh composed recipes resolve `artSeed`, `layoutSeed`, `roleSeed`, `motifSeed`,
`interactionSeed`, and `fragmentSeeds`. Main seeds remain bounded at 256
characters; component seeds allow 512 characters for derived fragment names.
Saved versions 1–6 use their frozen paths. Twelve version-6 source/scene hashes
cover all four engines and glyph modes in `test/fixtures/v6-baseline.json`.

`layoutSeed` controls assembly partitions and fragment rectangles. Each logical
piece has a `piece:N` ID and its own seed; reflected partners share that ID.
Piece geometry and detail streams cannot consume a neighbor's RNG state. Row
compaction follows reservations rather than occupied cells, preserving pinned
positions and the negative space of partially erased fragments. Optional bridges
require facing occupied rectangle-boundary ports and paint only the gap. Artwork
runs carry `fragmentId` metadata for temporary explorer focus; compilation ignores
this metadata.

The role and interaction seeds choose field placement before artwork occupancy
is consulted. Connections can be rejected without moving a field. Explicit
padding masks protect live text while the original network graph stays intact.
Compact body and accent proposals can coexist when their cells and global weight
budget permit it. Left and right surface ends vary independently; surface masks
only subtract gaps between fields, never any live character reservation.

The explorer is a generator-side process. It uses the same native-zsh preview
as every other path and restores terminal raw mode, screen state, and handlers
on export, quit, interrupts, and errors. UI goes to stderr; stdout contains only
an explicitly exported prompt. Favorite files are opt-in JSON recipe arrays,
written atomically; prompt exports use exclusive creation unless forced.

Without local pins, rerolls resample the full automatic space subject to explicit
CLI controls. Shape pins retain all component geometry. Layout pins hold field
positions while artwork changes. Fragment pins hold the composition frame,
role masks, motif, and detail seed, then resample only unpinned fragment seeds.
Color pins preserve resolved color values. Favorites save the complete resulting
recipe, including independently rerolled pieces; loading a favorite clears pins.
Reference comparison never silently changes the current export target.

The top decoration occupies a multiline left prompt canvas. The input
row has an ordinary short left prompt and a native right prompt. This lets zsh
handle input wrapping and hide the right ornament when typing reaches it. Nothing
paints into the editable buffer or moves the cursor manually.

## Version 8 hugging text and compact relations

The uncurated version-7 review found compact prompts that were one template:
fixed-width fields with brackets, caps, and pills at the far end of each
reservation, so the padding inside read like a blank form. Larger engines
ended every input row with a right-aligned ornament string, and every network
drew the same full-width route plus a left rail into `╰──›`.

Live values now hug their decoration (see the scene IR and runtime contract).
`role-relations/3` composes text clusters rather than fields. The plan
(`structure:relations-v8`, from `roleSeed`) shuffles roles, then relates each
neighbor: flow into one cluster with a tight, spaced, or word joiner (`uic in
~/x`); stand apart on the line (fixed, or width-relative when not on the input
line); or start a new line that aligns, indents, or steps from the line above
with a corner connector. Command entry follows the last line (marker at the
reservation end) or starts below it: bare, aligned under the text, on a left
rail with stubs to each line, or on an elbow hanging from the last cluster.
`fragments` bounds clusters per line; `connectivity` biases rails, elbows, and
steps; `spread` biases width-relative splits. Height stays a cap; empty rows go.

Every cluster reserves its live widths, joiners, one lead cell before any line,
and a small treatment allowance. Treatments must fit that allowance, and unused
cells become pad, so weight, complexity, ornament, and color never move a field,
a later cluster, or the input anchor (tests replay this). Connections are
structural; at weight 0 their cells stay empty. Atomic proposals
(`structure:relations-v8:treatments`, ranked by `:preference`) compete for one
fill/edge/treatment budget: bare (a real competitor), bracket (one family per
prompt; nested brackets use a distinct one; sockets where a line meets them),
pill (independent flat, half-block, or round ends), segmented pill (per-item
surfaces with a transition), tag, edge, item-level accents inside unfilled
clusters, leaders, tails, a strip row, a gradient bed, and a right accent. A
path before the cursor strongly prefers a leader so its slack never reads as a
form field. Corridors to width-relative clusters stay empty.

Interest comes from material, not size. Each reservation is a canvas: its
slack reveals one texture strip (`src/systems/texture.js`, anchored to the
cluster's first cell) behind and after the text. The plan sets aside texture
room before any paint: a tail of 6–16 cells past a line's last reservation
(never on the input line, after a split, or where an elbow or step leaves), and
a strip row above or below the text when the height budget has a row to spare.
Each prompt has one idea, chosen from the ornament stream: a pair of a kind that
holds up in one row and a kind for a texture two rows tall. Surface uses filled
material: ridge and dissolve, and an occasional half-block automaton slice set
back toward the ground so it stays texture rather than a second subject, with
automata and gradient bands two rows tall. Prompt uses line work: a gapless
truchet chain, a single-strand wave, a vine, and maze (kept near a fifth so
slashes never become the look), with ridge and dissolve as accents and a
truchet meander two rows tall. A one-row gradient reads as a slab, so it
appears only as a bed or a surface band.
Texture stays outside related text: a tail, or a leader
into command entry; a gap between clusters of one line keeps a quiet rhythm. A
strip beside a textured canvas is the same texture two rows tall, so a strip
and a tail read as one gesture. Below weight 0.25 the idea is a single quiet
rhythm. Complexity becomes texture detail, never extra cells. A bed (a
truecolor gradient plate whose left edge dithers out of the terminal, hugging
the text and glowing into command entry or ending a few cells past the text in
a dithered edge) is then the idea, and other canvases keep the rhythm; a bed
and a strip never share a prompt. Elbows, steps, and rails carry a gradient
toward command entry. The right accent (6–12 cells of a solid kind,
`design.rightRuns`, one ink per run) is proposed for about one prompt in ten
and never beside a strip. Any nonzero weight affords one gesture; weight 0
stays bare. Texture inks are literal colors from `raster.palette`, so explorer
color rerolls change them while geometry holds.

Assembly and network bands are one-line plans from the same composer. Their
extent is exact. Inside the art the marker moves to the input row, and the last
cluster's pad becomes the attaching line when the art connects on the right, or
goes quiet. Version 8 networks draw the left rail to command entry only
sometimes. The rail moves the band, so it is a layout choice drawn from the
interaction seed (`structure:network:input`, recorded as `program.inputLink`)
and survives art rerolls under a layout pin; a railed route starts at the left
edge, other first routes start and end at sampled extents. Right
prompt ornaments appear in about one in ten assembly or network prompts. The
28–79 column fallback flows the path after the name.

## Runtime contract

The standalone file needs only zsh builtins. Geometry responds to `COLUMNS`.
The username and current directory use native `%n` and `%~` prompt escapes.
Version 9 adds the feedback described above. `PROMPT_SUBST` selects precompiled
strings and evaluates only parameter padding and integer arithmetic. Native prompt
truncation and `%(l..)` conditions keep live fields inside fixed cell reservations.
`%N(l..X)` draws X only while fewer than N cells precede it, so the unrolled
condition for column N paints exactly that cell. Hugging runs emit each value
(`%W<..<%~%<<`, or `%W>..>%n%>>` so names keep their start), then their literal
parts, then conditions from the run's minimum printed width to its end. Each
part contributes at least one cell; truncation widths exclude the literal parts.
Pad glyphs are escaped for the conditional (`%%`, `%)`, and a `,` separator for
`.`). A textured pad puts each cell's color escapes inside its own condition,
since any condition may be the first to print, then forgets the tracked color.
zsh counts cells only in a UTF-8 locale, as for all Unicode art.
There are no drawing loops, redraw widgets, signal traps or command substitutions.
Only the opt-in context widgets use callbacks. zsh's own SIGWINCH prompt expansion immediately recalculates
the gaps, so resizing does not need a cached canvas or a shell subprocess.

The `(e)` flag expands compiler-authored padding expressions stored in strings.
Escape literal dollar signs, backticks, and backslashes for exactly that expansion;
escape percent signs for zsh's subsequent prompt expansion. Shared row expressions
are explicitly expanded once at the leaf. Never insert recipe fields as shell code.
Regression tests compare visible cells and colors against the frozen v0.5.1 zsh
renderer in `test/fixtures`, including overlapping patterns and shell metacharacters.

Drastic shrinking of a terminal showing a long prompt can leave
pieces of its previously printed rows above the active prompt as the terminal
reflows history. The active prompt and editable buffer reflow correctly; Ctrl+L
repaints a clean screen. We deliberately do not clear the user's visible command
output automatically on every resize. Terminal tests check buffer survival before
Ctrl+L and exact scene parity after it. A future redraw strategy should improve
the visual remnants without clearing command output or hijacking signal traps.

Reserve one terminal column to prevent autowrap. Full art starts at 80 columns;
28–79 columns use a two-line compact prompt, and smaller windows get a tiny
input marker. Bound the usable width to 1000 columns. Every drawn glyph must occupy
one terminal cell, without combining marks, emoji sequences, or control characters.
ASCII mode preserves geometry using one-character substitutions.
Unicode mode uses no private-use characters. Optional `--glyphs powerline` maps
the existing `◖`/`◗` end caps to U+E0B6/U+E0B4 during scene lowering, preserving
the same derivation and cell reservations. These full-height half-circles require
font or terminal renderer coverage and are checked in Ghostty separately from
the default Unicode mode.

Local measurement for the user's `a4c43e0e` compact specimen at 120 columns:
v0.5.1 takes about 1.93 ms to source and 0.775 ms per prompt expansion; v0.6 takes
about 0.095 ms and 0.030 ms respectively. These are warm, in-process measurements
over 300 source operations and 1000 `print -rnP` expansions, not total shell startup
times or portable guarantees. The specimen shrank from 8.8 KB / 211 lines to about
2.3 KB / 42 lines. Dense layouts can need several width cases; repeated rows are
shared instead of duplicating an entire frame for every junction change.

Sourcing stores the original `PROMPT`, `RPROMPT`, `PS2`, three prompt expansion
options, and `MULTIBYTE` once. Re-sourcing a different artifact replaces Promptly's
own strings. `promptly_off` restores saved values. Sourcing over a pre-0.6 export
first calls its undo function to retire its old hooks and renderer. Promptly uses
`PROMPT_PERCENT` / `PROMPT_SUBST` / `MULTIBYTE` and disables `PROMPT_BANG` while active.
Other prompt managers actively assigning PROMPT in their own hooks may conflict;
this first version is intended to own the prompt in a shell.

Static inscriptions are validated ASCII text; live roles accept only the compiler's
username/directory tokens, never arbitrary prompt code. Their values come directly
from zsh at prompt expansion, rather than being interpolated into shell expressions.
User seed data is JSON-escaped in a comment. No shell eval. The IR does not accept
arbitrary code or terminal escape sequences. Version 1 recipes retain the classic
grammar fields. Version 2 adds resolved material, alphabet, symmetry, height,
density, and ornament seed for
`graph-rewrite/1`. Version 3 selects `spatial-assembly/1` and adds engine, spread,
fragments, and connectivity. Version 4 uses the same control fields for
`prompt-composition/1`. Version 5 uses `surface-composition/1`. In version 6,
compact engines use `role-relations/1`, and larger engines
retain their art with the shared role band. Version 6 records `weight`; generated
colors store `colors`, `colorSeed`, and `colorProgram`. The required `info`
field records whether to include live fields. Recipes from versions 6–10
store the resolved engine and sampled controls. Regression tests freeze
both the old scenes and the compiled zsh. Version 8 fixtures were captured
on commit `0477b79`.

## Sampling and shared role composition in versions 6 and 7

The user's correction after the freeform experiment: all of these directions are
desirable possibilities, but each iteration must not make one look universal.
Freeform art also does not replace a composition that feels integrated into a
shell prompt. Keep surface, compact, connected, and freeform engines in automatic
sampling.

`auto` filters engines by explicit controls, then selects with a dedicated seeded
RNG stream. Surface and prompt support 1–3 rows, assembly 2–12, and network 4–12.
Explicit spread/fragments/connectivity exclude network because it has different semantics.
Version-6 and version-7 compositions sample omitted complexity uniformly over integers
1–10 using `trait:complexity`. Fresh automatic and explicitly selected engines
both sample their row budget through the independent `trait:auto-height` stream:
surface/prompt use `[1, 2, 2, 3]`, assembly `[2, 3, 4, 6, 8, 12]`, and network
`[4, 4, 5, 6, 8, 12]`. Low complexity therefore does not exclude a large footprint,
and high complexity does not force one. Engine, weight, geometry traits, and color
streams remain independent of this sampling; an explicit complexity override
does not consume or change their random choices.

Explicit controls and saved recipe values always take precedence. Recipes record
the resolved integer complexity, including exports from bare `promptly` and
seed-only invocations. Reloading or mutating a recipe preserves that choice.
Classic styles and explicitly selected version-1–5 generators retain the previous
omitted-complexity default of 3 and their existing footprint rules. A change to
fresh sampling must not reinterpret a saved engine or older generator.

Version-6 compact construction starts with username, directory, optional label,
and input reservations. Ordering, baselines, gaps, alignment, indentation, and
width-relative separation form a relation tree. A role is a protected interval,
not an implicit rectangle. Adjacent roles may share one treatment, remain bare,
or receive independent treatments; large empty corridors remain empty.

Command entry is also a relation: it can follow the final text baseline or start
on a separate line. A following command constrains that baseline to a compact
left-hand footprint; distant width-relative roles are available when command
entry has its own row. `height` is a cap. Rebase the first occupied text row, then
remove every unused display row after painting. `program.rowMap` records this
compaction while `program.derivation` retains the planning coordinates. Neither
weight nor complexity changes role placement, its input relation, or its height
budget. Accepted detail may use a previously empty row within that budget.

Select a partition of the relation tree before proposing treatments, so shared
groups compete at their own level rather than losing to the first decorated
leaf. Atomic proposals add a single-row surface, horizontal rounded caps, an
edge, brackets, a short rule, a bounded join, or a rail. Generate a bounded batch,
reject geometrically invalid candidates, rank eligible candidates by seeded
operator and weight preferences, and then commit within the global budgets.
Each proposal records its priority, acceptance or rejection, and reason. Reject
collisions with text, excursions outside reserved artwork, repeated treatment of
an already-treated role, and excess fill, edge, or treatment cost. A surface may
cover a complete selected role or group; it cannot split a live field. Fresh
compositions do not build filled top/bottom contours around each label. Those
shapes remain in frozen version-5 recipes.

`weight` controls visible paint and edge budgets; zero leaves bare text. Complexity
controls proposal attempts and the extent of nested/repeated thin rules and joins
within those budgets. It does not silently increase the budgets themselves.
`fragments` limits the treatment-group partition and repeat count; `density`
controls thin-rule extent; `connectivity` gates joins and rails. `spread` changes
the chance of width-relative separation, and mirror symmetry pairs local side
edges. These controls retain their established artwork meanings in assembly and
network. Surface and prompt use the same composer, with prompt preferring line
treatments and allocating less of the same weight to fill.
Assembly and network keep their procedural art and use this composer for their
live information band. Line materials are applied after planning; rounded and
square can share a straight stroke, while heavy, double, and dashed differ.
Alphabet and ornament choices decorate existing one-cell join reservations.
They never introduce new intervals or shift command entry. Named streams isolate
placement, proposal generation, ranking preferences, material, ornament, and
color. Material chooses dark or accent-colored surfaces after acceptance;
generated dark surfaces use palette slot 6 and named collections fall back to 0.
Light surfaces use contrasting text. These choices retain the exact derivation.

Mixed galleries draw a candidate pool, select from the least-represented eligible
engine first, then maximize geometric distance within that set. Eight specimens
therefore include two from each available engine when the pool contains all four.
Fixed-engine galleries still explore variations within that engine. Changing color
or ASCII fallback does not change selection. This policy exposes multiple families
without introducing a catalogue of fixed finished prompts.

Distance is measured on the flattened scene, including filled whitespace and
protected text. Multi-scale occupancy, row/column mass, disconnected components,
gaps, span, input position, and fill/stroke/text proportions distinguish actual
composition. Selection starts near the pool's geometric center rather than giving
the first seed special priority. Normalize glyph fallback before measuring;
resolved colors never enter the vector. Proposal validity belongs to the composer,
so gallery curation cannot hide text collisions or compensate for an invalid scene.

## Generated color and live text

Fresh designs use `palette: generated`, including fresh classic designs. Existing
named collections are optional bookmarks rather than the default sampling space.
`generateColors(colorSeed)` returns seven resolved sRGB colors and a color program.
Continuous base hue, hue spread, relative hue balance, chroma, lightness, and
lightness spread define the relationships. Named `color:relationships`,
`color:lightness`, and `color:chroma` streams keep color independent of composition.
Low spread and chroma allow near-monochrome results; broader sampled relationships
produce separated accents without a finite list of harmony names.

Conversion uses [OKLab's published sRGB matrices](https://bottosson.github.io/posts/oklab/).
Out-of-gamut colors reduce chroma at fixed hue and lightness. Contrast checks use
the final eight-bit sRGB values and [relative luminance](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance).
Slots 0 and 1 remain visible structural inks; slots 2–4 are accents and 5 is text.
Slot 6 is a separate dark surface, so subdued lines no longer double as panel
backgrounds. Contrast minima against both slot 6 and the dark reference `#242733`
are 2.4:1 for quiet structure, 3:1 for stronger lines, 4.5:1 for accents, and 7:1
for text. The reference is a generation constraint, not a claim about every user
terminal theme. Light accent fills use the compiler's contrasting foreground.

Generated recipes persist actual `colors`, `colorSeed`, and `colorProgram`, whose
role entries include resolved OKLCH coordinates and hex values. All mutation scopes
preserve these colors. `--color-seed` resamples color independently; an explicit
named palette override also leaves geometry and gallery selection unchanged.

Foreground/background pairs preserve filled spaces through flattening and span
coalescing; the compiler resets background at gaps and before command entry.
The compiler keeps colored text at a contrast ratio of at least 4.5:1; otherwise
`contrastInk` selects black or white from the surface's sRGB luminance, yielding
at least 4.58:1 for that fallback without relying on the terminal's theme.

At 28–79 terminal columns the shared fallback keeps username and directory on a
compact first row with input on the second; smaller widths use only the input marker. `--no-info`
opts out, and `--info` can add live fields when loading an older recipe. This
changes displayed information without adding shell hooks or a runtime renderer.

`docs/defaults.png`, `docs/compact.png`, `docs/systems.png`, and `docs/tall.png`
are Ghostty captures of consecutive, uncurated seeds (the username is replaced by
a stand-in). Keep whole consecutive batches, including random streaks, when
judging a change; check reachability over a wider fixed pool. A short batch need
not contain every engine.
Visual review must compare fixed-color specimens as well as natural colors:
changing hue must not disguise repeated compositions. Check filled-space preservation,
contrasting text, readable paths, balanced empty space, and clear command entry as
well as glyph coverage and silhouette diversity.

## Spatial assembly mechanics

The failure mode of the previous default was structural: every prompt began with
a line crossing the canvas. More rewrites could produce intricate networks, but
could never produce a scattered field or independent sculptures. Keep the old
engine available, but do not reintroduce its global connectivity invariant here.

Plan on 79 columns (the usable cells at the 80-column full-art breakpoint). The
seed independently chooses horizontal extent, focus, region-count target, optional
mirror symmetry, and row budget. Recursive binary partitions keep region bounds
disjoint, with gutters. Pieces occupy variable portions of those regions. A target
can exceed what fits; mirror rounds an odd count upward. Spread maps to a region
12–76 columns wide. These are composition controls, not full-prompt templates.

The geometry vocabulary is sampled independently for every specimen. Zero weights
can exclude strokes, text, or textures completely. Leaves produce straight or
diagonal segments, bounded inscription slots, scattered marks, sampled contours,
waves, bar profiles, or scalar texture fields. These generators lower to a small
AST of strokes, marks, pixels, and text slots. Recursion layers, repeats, reflects,
subdivides, cuts, and insets them. For example, a repeated child can itself contain
a cut reflected contour and an inscription. Integer sampling gives these forms
their intentionally angular appearance.

The AST interpreter merges stroke directions, preserves deliberate overlays, and
applies local masks before affine placement. Text slots receive budgeted ornament
expressions after geometry. A cut through a slot splits it into independent
intervals; decoration cannot silently refill the cut. Negative space can consume
an entire piece. If every piece is empty, a recorded mark keeps the artwork nonempty.

Each piece retains its cell proportions as the terminal widens. Its center moves
with a width-relative anchor; its cells use fixed offsets. Gaps expand monotonically,
so disjoint bounds at 80 columns remain disjoint at larger widths. Connections are
optional straight strokes between facing structural cells on a common row. They
cannot pass through another piece's reserved rectangle. The input inscription is
independent; there is no compulsory vertical rail down to it. RPROMPT may be omitted.

Height is a budget rather than a promise to consume every row. After placement,
remove unused top/bottom rows and collapse multiple blank rows to one. `rowMap`
records planning-to-display coordinates; the derivation retains planning geometry.
This avoids ten-row prompts whose only art is two widely separated tiny marks.
Connectivity, spread, and fragmentation are separate from detail complexity.

`inspect --program` exposes region splits, piece ASTs, links, row mapping, ornament
expressions, vocabulary weights, and measured primitive counts. Geometry and detail
use separate RNG streams. Surface overrides or an ornament mutation retain the
same derivation. Version 3 preserves all resolved controls in its ordinary recipe.

Galleries use the shared final-scene distance described above, including for
assemblies. Measure after masks and overlays; raw derivation size is not a proxy
for the amount or shape of visible art. All displayed seeds remain reproducible.

## Version-8 footprint

After the first version-8 systems, uncurated rolls were too often large
graphics, and the compact ones were bare text. Version 8 now samples
`engines[name].footprint` instead of `heights` (versions 6 and 7 still draw
from `heights`, unchanged). The weights put network at about 9% and keep every
family reachable. Over 500 seed-only rolls the result is roughly 88% at one to
three rows (two rows about 44%), 12% at four or five, and none taller unless
`--height` asks. Assembly's version-8 spread is bounded by `extent` to about
forty cells. Explicit engines draw from the same footprint, so an explicit
engine equal to the automatic choice still yields the same design.

`src/systems/compact.js` is the primary form of every system at one to three
rows. The layout stream chooses an arrangement (`trail`, `lead`, `beside`,
`above`, `through`, or `bed`); the structure stream chooses the system's kind of
art from `texture.js` or its own renderer (Lissajous loops, half-block coral).
Art is bounded and attached to the text; `through` knocks the text out with a
one-cell halo, and `bed` gives each live field the bed's color under it. At four
or five rows, horizons and automata stay within about fifty cells; their
full-width forms need six rows or more.

Username and directory on one row flow as a single `scene.live` run (`stage.js`):
the path follows the name after one space, and the rest of the fixed reservation
is a quiet leader (a texture rhythm, chosen by the detail stream) or the bed's
color. Art starts one cell after the reservation, so it meets the text.

A version-8 network grows in a bounded region: 19–25 of the 41 lattice columns
(about 45–60% of the width), with unchanged cell spacing. Mirror symmetry
reflects about the region's center, free ornaments stay inside it, and a role
band set into the art starts inside it too. Versions 6 and 7 keep the full
lattice and their exact draws.

## Version-8 generative systems

A review of 24 uncurated specimens found that large prompts were sums of many
small independent choices: they differed statistically but looked alike, and art
avoided the text instead of relating to it. The five systems in `src/systems/`
each commit a prompt to one idea with a wide parameter range. They first appeared in version 8 as
engines in `src/engines.js`; with the footprint weights below they make up a
little over half of automatic sampling while every earlier family stays
reachable.

- `raster.js` is the shared medium. A system paints a grid of `{ ch, fg, bg }`
  cells, optionally through sub-cell buffers: half-blocks (two square pixels per
  cell), lower eighths (silhouettes with eight steps per row), or braille (two by
  four square dots). `emit` coalesces equal neighbors into literal text runs for
  fixed placement, or into fills between per-mille anchors for stretched
  placement. A stretched logical column is exactly one cell at 80 columns and
  widens with the terminal; `ceil(k * 1000 / 78)` anchors collapse a column at
  only one terminal width. Ramps interpolate palette colors in OKLCH.
- `texture.js` supplies small textures for compact prompts: `texture(kind, rng,
  { width, rows, colors, ascii, fade, anchor })` returns a raster grid for
  `emit`, and `rhythm(kind, rng, { colors, ascii })` a short periodic pattern
  and ink for responsive pads. Kinds read at 6–40 cells and one or two rows.
  ASCII keeps the exact occupied cells and chooses a glyph for each cell's shape.
- `stage.js` places the live roles and the input marker. Systems read role
  rectangles as windows, obstacles, valleys, or sources, and paint slots last.
- `field`: layered horizons whose valley opens under the text (mirror symmetry
  becomes a dotted reflection), braille ripples from the text, or a sparkline.
- `tiles`: marching-squares contours over smooth fields with the text on a
  plateau (lines ring it, never cross it), optional hypsometric tint, or 10-PRINT.
- `automaton`: elementary rules from the text, the marker, or a random row;
  degenerate rules (a solid bar, or extinction) are rejected from the same stream.
- `growth`: braille vines that glance off the canvas edges, or half-block
  diffusion-limited aggregation that rises toward the text and stops at it.
- `plot`: hidden-line ridgelines, harmonograph orbits, oscilloscope traces.

Streams: `structure:<engine>` (artSeed) owns geometry, `structure:<engine>:layout`
(layoutSeed) owns text placement, `material:<engine>` owns ramps and render
choices, and `ornament:<engine>` owns the marker glyph and blooms, so an ornament
mutation and a color reseed keep the derivation. Pixel art uses an `exact` ink:
the compiler keeps a half-block's two colors instead of forcing text contrast.
ASCII mode maps braille by dot count (`.`, `:`, `#`); all other glyphs reuse the
existing table, so earlier exports are unchanged.

Ghostty draws eighth blocks with fractional pixel heights at some font sizes,
which can leave a one-pixel seam where two colored layers meet. Single-eighth
slivers are snapped to the neighboring row to keep the seams rare.

## Network engine mechanics (version 2)

Plan on a 41-column logical lattice with 3–11 artwork rows and a separate safe
input row. Labels reserve a conservative area at the 80-column full-art breakpoint.
The initial route meanders across the lattice. Every rewrite selects an existing
horizontal segment, declares contact ports, and proposes paths. Commit only if
new cells fit the bounds and avoid reservations and unrelated graph cells. A detour
can remove an old segment only when it would not detach any existing branch.
Loops/reconnections intentionally add cycles; other proposals add branches or
replace routes. Repetition translates small paths; mirror reflects the entire
derived half-graph. Subdivision, enclosure, and nested branching emerge through
successive small operations, including operations on earlier operations' output.

Each specimen samples rule weights, vertical size, occupancy target, and symmetry.
Complexity controls the rewrite budget, attempts, and detail budget. Density is a
stopping target, not a promise of an exact filled percentage: one atomic rewrite
may cross it, or growth may exhaust available space. A hard attempt budget bounds
generation. Connectivity, accepted-proposal validity, ancestry, recursion, and
diversity are covered by replaying 64 seeded derivations in the tests.

Line material is a connection-mask lookup, not geometry. An alphabet is an atom/
delimiter/separator vocabulary, not a layout. Ornament trees recurse under a cell
budget and are placed at terminals, inside simple runs, or in unoccupied regions.
This engine is rectilinear; assembly supplies diagonal and sampled contour geometry.
Reflection in the network engine
applies to topology; inscriptions deliberately need not be symmetric.

RNG streams are separate for structure, detail, palette, and each trait. Explicitly
overriding one trait never consumes another trait's random choices. Recipe values
freeze resolved art direction. `mutate --scope ornament` changes only the detail
seed; the full structural derivation stays identical. `--scope structure` changes
the graph seed while retaining the detail seed (placement still follows available
space in the changed graph). The default `all` varies both seeds.

`inspect --program` emits the recipe plus traits, derivation, ornament ASTs, and
statistics: vertices, edges, cycles, components, junctions, depth, and operation
counts. That diagnostic envelope is separate from the reloadable ordinary recipe.

## Verification

Unit/integration tests cover deterministic recipes, mutation, independent palette
selection, narrow/wide geometry, ASCII parity, literal shell data, runtime with
an empty PATH, source/disable lifecycle, width caching, and CLI file replacement.
Use `npm run examples` to keep `.json` and compiled `.zsh` specimens in sync.

Terminal verification uses the official `tui-test` `0.1.0-beta.5` release
with `--backend ghostty`. All commands for a session run in a single
long-lived test process; in sandboxed tool environments the daemon may be cleaned
up when its owning tool process exits. The daemon needs permission to create local
IPC sockets. A clean `ZDOTDIR` prevents loading the user's zshrc.

Previews honor `NO_COLOR`; the agent execution environment may set it. Clear that
variable in the test terminal when capturing color galleries. Screenshot font
coverage is narrower than some real Ghostty font configurations: the initial
capture could not draw U+27D0/U+27E1, so replace those with supported diamonds.

For current releases, verify a pool of 500 consecutive seeds, then inspect
the unselected Ghostty batches and the corresponding grayscale sheets.
Use `node scripts/showcase.js` with Tuipeek and tui-test installed to capture
the README examples. The terminal suite also exercises real failures,
background jobs, active typing, clock formats, narrow panes, first-run setup,
Git, Python and elapsed command time. `npm run test:edit-terminal` runs the
setup, cancel, save, restore and redo sequence in both shells with deliberately
different login shells. Set `PROMPTLY_BIN=dist/promptly` to test the binary.

Primary references: [zsh prompt expansion](https://zsh.sourceforge.io/Doc/Release/Prompt-Expansion.html)
and [tui-test CLI](https://github.com/microsoft/tui-test#cli-reference).

## Constraints

Geometry is static, terminal-cell based, and resolved at generation time.
Fragments keep fixed local proportions as terminal gaps expand. Tiny terminals
use the shared compact fallback. A drastic shrink can leave old art in terminal
scrollback; active input remains correct. Earlier release baselines and their
captures live in git history.
