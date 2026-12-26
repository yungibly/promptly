# Promptly in Bash

Use **Bash 5.1 or later** for all 18 one-row designs. On macOS, the bundled
`/bin/bash` is too old. Put Homebrew Bash first on `PATH` so the picker
uses it too.

```sh
brew install bash
export PATH="$(brew --prefix bash)/bin:$PATH"
bash
```

Check the running shell with `echo "$BASH_VERSION"`.

Try a prompt in the current Bash session and undo it whenever you like.

```bash
promptly doctor
source <(promptly export --widgets dev)
promptly_off
```

## Pick and save

Promptly detects Bash even if your login shell is zsh. Run `promptly` to
open the picker in the current directory. To target Bash from a wrapper or
another shell, add `--shell bash`. Use `promptly setup` to save under your config directory,
usually `~/.config/promptly/prompt.bash`. Press **Space** to reroll, **i** to
edit widgets, **e** to save or **q** to cancel. Run the printed `source` line
to activate it. Add that line to `~/.bashrc` to keep it across sessions.
For Bash login shells, make sure the login profile loads `~/.bashrc` or
put the line in that profile instead. Promptly leaves startup files alone.

![Bash picker showing Documents at full width, a failure at home and Documents in the 40-column split pane.](bash.png)

## Reuse a design

Run `promptly edit` to change your setup prompt. For a file saved in the
current directory, use `promptly edit ./prompt.bash`. Press **e** to save
with one automatic backup. Use `promptly restore` or
`promptly restore ./prompt.bash` to swap the two versions. Run the printed
`source` line to load each change in this session.

The `.bash` output extension selects Bash. Promptly reads the embedded JSON
recipe without executing the input file. Bash supports one-row recipes from
version 9 onward. Add `--height 1` to adapt a taller design.

```bash
promptly export --from prompt.zsh --out prompt.bash
promptly fit --from prompt.bash --status 42
promptly bench --from prompt.bash
source ./prompt.bash
```

`fit` shows room for typing at several widths. `bench` times warm prompt
updates and expansion, excluding startup and terminal drawing.

## How it fits

Bash displays widgets before the input cue. From 48 columns up, errors,
failed pipeline stages and slow commands get first choice of space. Widgets
that fit appear in your chosen order. Below 48 columns, widgets disappear
and a failed command still changes the cue to `!` when `status` is enabled.
Long paths drop parents before shortening the folder. Complex emoji can
measure differently across terminals. If you resize while editing,
Readline may keep the old prompt until the next command.

The standalone export uses Bash builtins. It prepends one `PROMPT_COMMAND`
hook to capture the previous result and refresh `PS1` before each prompt.
Existing hooks still run. Disable other prompt frameworks that replace
`PS1` on every command. The optional `duration` widget uses `PS0` and
leaves `DEBUG` traps alone. Bash needs its default `promptvars` setting.
If you explicitly disabled it, Promptly leaves your shell unchanged to
avoid expanding literal text in existing prompts. Sourcing twice keeps
one hook. `promptly_off` removes it and restores the previous prompts.
