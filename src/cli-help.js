import { engines } from './engines.js';

export const families = {
  ticket: 'Perforated edges, stamped fields and printed stubs',
  transit: 'Metro lines, stops and interchanges',
  garden: 'Stems, blooms and miniature gardens',
  prism: 'Facets and refracted light',
  tide: 'Crests, ripples and moving water',
  surface: 'Color panels, softened edges and divided fields',
  prompt: 'Fine rules, brackets, beads and joins',
  ribbon: 'Folded, stepped and joined color bands',
  skyline: 'Rooflines and tiny city lights',
  lunar: 'Moon phases, stars and orbital marks',
  weave: 'Braided lines and woven threads',
  field: 'Ridges, silhouettes and gradients',
  tiles: 'Interlocking geometry and prisms',
  automaton: 'Evolving cellular patterns in blocks and dots',
  growth: 'Vines, leaves and flowers',
  plot: 'Waves, pulses and orbits',
  assembly: 'Independent fragments you can pin and reroll',
  network: 'Connected circuits with contact points',
};

export const help = `
  P R O M P T L Y
  Design a one-line zsh or Bash prompt. Try Space to reroll and ? for controls.

  Start here
    promptly                         Open the interactive picker in a terminal
    promptly setup                   Pick and save under your config directory
    promptly edit [FILE]             Edit your setup prompt or a saved file in place
    promptly restore [FILE]          Recover the previous save. Run again to swap back
    promptly gallery --clock         Compare five designs with a clock
    promptly preview --seed spore    See one design in the current directory
    promptly fit --git --clock       Check typing space at 40, 60, 80 and 120 columns
    promptly bench --widgets dev     Time redraws with your project context
    promptly doctor                  Check the detected shell, Unicode and terminal

  In the picker
    Space   Roll again       g   Choose from six       a   Browse styles and colors
    t       Cycle clocks     w   Widget presets        i   Edit widgets
    u / U   Undo / redo      e   Save                  q   Quit

  Use it
    source <(promptly --short)       Try a compact prompt in this session
    promptly_off                     Disable it for this session
    promptly --out prompt.zsh        Save a fresh design for later
    source ./prompt.zsh              Activate a saved prompt
    promptly edit ./prompt.zsh       Press e to save with a backup or q to cancel
    promptly explore --from FILE     Start a fresh copy from an export or recipe
    promptly export                  Print shell code, including in a terminal
    promptly | pbcopy                Copy source on macOS

  Customize
    --shell zsh|bash                 Override automatic shell detection
    --short                          Just the current folder, without the username
    --no-user                        Hide the username and keep the path
    --path-depth N                   Last N path components, 0 for the full path
    --label TEXT                     Add a short inscription, up to 20 characters
    --no-info / --info               Hide or restore live text
    --clock                          Add a 24-hour clock
    --git                            Show the local Git branch in a checkout
    --stash                          Show stashed changes in a checkout
    --duration                       Time commands that take at least two seconds
    --widgets LIST                   essentials (default), dev, remote, workbench, ops,
                                     quiet or a comma-separated list in display order
                                     status, jobs, git, duration, venv, ssh, root,
                                     operation, stash, project, runtime, pipeline, write,
                                     env, container, host, history, level, date,
                                     clock, clock12, seconds or none
    --widgets dev --clock            Git, slow commands, Python, jobs, errors, time
    --widgets remote                 SSH host, root, shell depth, jobs and errors
    --widgets workbench              Dev plus pipelines, Git operations, runtime, access
    --widgets ops                    Remote plus containers, environment, access, duration

  Appearance
    --seed TEXT                      Reproduce a design with the same options
    --engine NAME                    Choose one family, or auto to mix
    --height N                       One row by default, more only on request
    --background dark|light          Tune the palette for the terminal
    --glyphs unicode|ascii|powerline Choose characters that fit your font
    --palette NAME                   Use generated colors or a named palette
    --color-seed TEXT                Change just the colors
    --weight 0..1                    Adjust how much ink a design uses
    --complexity 1..10               Change the level of detail
    --material NAME                  rounded, square, heavy, double, dashed
    --alphabet NAME                  geometric, punctuation, technical, granular, runic
    --symmetry none|mirror           Reflect the artwork
    --spread 0..1                    Set the horizontal extent
    --fragments 1..12                Target a number of separate pieces
    --connectivity 0..1              Link eligible neighbors
    --density 0.15..0.85             Adjust the density of details
    promptly styles                  Browse engines, palettes and materials

  Preview and save
    --status N                       Simulate exit code 0–255 in preview, gallery or fit
    --width N                        Preview width in columns
    --cwd PATH                       Test preview, gallery, fit or bench in a directory
    --json                           Write machine-readable fit or bench results
    --iterations N                   Time 20–10000 expansions in bench (default 1000)
    --count N                        Gallery size, 1–24
    --preview                        Shortcut for the preview command
    --no-color                       Plain preview or explorer
    --from FILE                      Start with a .json recipe, .zsh or .bash export
    --favorites FILE                 Keep explorer favorites across sessions
    --out FILE                       Save to a specific file
    --force                          Replace a file. Prompt exports keep one backup

  Recipes
    promptly inspect                 Write a reloadable JSON recipe
    promptly inspect --program       Show drawing details and quality checks
    promptly mutate --from FILE      Vary a recipe while retaining its colors
    --scope all|structure|ornament    Select which part to vary
    --variation TEXT                 Give the mutation a repeatable seed
    --help / --version               Show help or the CLI version

  Piping or redirecting promptly always produces shell code by default.
  A .zsh or .bash filename selects the shell. Otherwise Promptly checks the
  calling shell, then $SHELL, and falls back to zsh. Use --shell in scripts.
  Use zsh 5.8+ or Bash 5.1+. Bash keeps widgets inline on a single row.
  Run the printed source line after saving or restoring. Startup files stay as they are.
`;

export function engineGuide() {
  return Object.entries(families).map(([key, description]) => {
    const [min, max] = engines[key].rows;
    return `  ${key.padEnd(12)} ${min}–${String(max).padEnd(2)}  ${description}`;
  }).join('\n');
}
