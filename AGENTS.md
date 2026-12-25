# Working on Promptly

Promptly generates one-line zsh prompts. Every new automatic roll, gallery
specimen and free reroll must use exactly one row, including in a split pane.
Keep all thirteen procedural families available on that row. Preserve the larger
forms for explicit `--height` requests and older recipes. Versions 6–9 must
retain their exact exports. Complexity adds detail independently of height.

Keep the username and directory readable, let shorter paths release space
to the command buffer and keep one space after the input cue. Failure feedback
must remain visible when ZLE hides the right prompt. Use native zsh escapes for
optional information such as jobs or the clock.

- No runtime agent, Node process, network, or external command in exported prompts.
- Previews must exercise the exported zsh renderer. Keep one source of rendering truth.
- Compile geometry into text in the CLI. Exports use native parameter expansion
  for responsive padding; do not reintroduce shell drawing loops or prompt-time
  subprocesses. Keep the legacy renderer in test/fixtures only as a parity oracle.
- Use width-relative anchors, curated one-cell glyphs, and a reserved input anchor.
- Do not implement decoration with cursor movement escape sequences. ZLE owns editing.
- Preserve other hooks; source twice and disable should be safe. Do not edit user rc files.
- The default and clock presets stay hook-free. Only the optional Git, duration
  and Python widgets need zsh hooks. Keep environment values and branch names
  out of executable expressions. A pipe must receive only the exported code.
- Reopening a .zsh export reads its recipe header as JSON. Never source a file
  to import it. Preserve hidden fields, glyph choices and labels across rerolls.
- Keep recipe generation deterministic. Use named RNG streams for independent concerns.
- Test true terminal behavior with `microsoft/tui-test --backend ghostty`, then inspect PNGs.
  A text snapshot alone cannot detect missing glyphs or poor color. See docs for setup.
- `npm test`, regenerate examples, and run the terminal suite after runtime changes.
- Default composition must not require a connected graph or a full-width spine.
  Keep scale, placement, independent fragments, and connections separate choices.
  Add reusable cell-art operators rather than whole-prompt templates. Preserve
  fragment reservations; empty space is part of the composition.
- In the network engine, add growth rules as atomic proposals with explicit
  attachment ports. Preserve connectivity within that graph; descendants can grow.
- Keep topology, material, alphabet, and detail RNG streams independent. An ornament
  mutation must preserve the exact structural derivation.
- Increase complexity through nested structure and detail while preserving legibility.
- Judge variety through actual shape and occupied medium, not seeds or colors alone.
  Check sparse, dense, short, tall, unlinked, and linked specimens in Ghostty.
- Check one-row defaults over 500 seeds and inspect uncurated Ghostty batches.
  At 80 columns the left prompt including the input cue uses at most 40 cells
  by default, or 47 with a label. Check short, deep and wide-character paths.
- Keep tall designs and earlier recipe versions covered by regression tests.

See `docs/architecture.md` for decisions, constraints, and possible next steps.
