# Promptly versus Starship

On this Linux machine, Promptly 0.11.0 had lower median and p95 command
latency than Starship 1.28.1 in all 14 matched cases. The size of the
difference depends on the shell, the modules and the cost of launching
processes. Starship took **11.7–84.5 times as long** at the median on
warm commands and **3.0–5.2 times as long** to show the first prompt.

Both tools displayed the same single-row ribbon, folder and cue. Each case
requested the same live fields in the same order. The harness rejects
wrong values and extra lines. Here is an actual Zsh failure with `dev`,
with whitespace normalized.

```text
◥ sample ◤ ! exit 42 git fast py lab 1 job
```

[Method and fixtures](benchmark-method.md) · [Benchmark code](../scripts/versus.py) · [Zsh raw JSON, gzip](versus-zsh.json.gz) · [Bash raw JSON, gzip](versus-bash.json.gz)

## Interactive timings

All times are **milliseconds, median / 95th percentile**. Each cell covers
24 fresh shells or 576 timed commands. The command timer runs from sending
the command through receiving the entire prompt, including hooks and PTY
I/O. Startup includes shell launch and activation of a saved Promptly export
or the standard Starship initialization. It excludes generating the export,
writing configuration and graphical painting.

- **Quiet** shows the current folder and a fixed cue. **Essentials** adds
  failure feedback and job reporting.
- **Git + clock** shows branch, exit status and time. **Dev** includes
  branch, exit status, Python environment, jobs and duration. A real job
  runs throughout the warm Dev samples. A separate slow-command check
  verifies that both prompts display `2s`.
- **Deep** is 32 folders below the checkout root. **Switch** alternates
  between that depth and the root in separate checkouts. Each `cd` must
  show the new branch. Other cases alternate success with exit 42.

### Zsh 5.9

| Setup | Promptly warm | Starship warm | Promptly startup | Starship startup |
| --- | ---: | ---: | ---: | ---: |
| Quiet | 0.157 / 0.374 | 7.254 / 12.548 | 6.679 / 12.189 | 20.365 / 41.504 |
| Essentials | 0.171 / 0.409 | 7.597 / 13.502 | 6.282 / 12.259 | 20.995 / 31.843 |
| Git + clock | 0.206 / 0.404 | 9.267 / 15.320 | 6.215 / 9.965 | 21.317 / 31.890 |
| Dev | 0.302 / 0.825 | 11.040 / 20.103 | 7.762 / 14.331 | 24.949 / 37.723 |
| Git + clock · deep | 0.275 / 0.667 | 10.825 / 18.830 | 7.543 / 13.019 | 24.896 / 36.462 |
| Dev · deep | 0.290 / 0.564 | 10.488 / 17.118 | 7.423 / 8.958 | 22.738 / 39.172 |
| Dev · switch | 0.438 / 0.780 | 8.768 / 13.035 | 5.947 / 9.119 | 19.777 / 25.478 |

### Bash 5.2.37

| Setup | Promptly warm | Starship warm | Promptly startup | Starship startup |
| --- | ---: | ---: | ---: | ---: |
| Quiet | 0.181 / 0.655 | 15.253 / 33.356 | 6.312 / 16.687 | 33.071 / 65.739 |
| Essentials | 0.307 / 1.249 | 14.825 / 24.861 | 6.864 / 13.659 | 34.266 / 46.099 |
| Git + clock | 0.463 / 0.910 | 10.834 / 18.921 | 5.550 / 9.296 | 23.614 / 43.083 |
| Dev | 0.497 / 0.823 | 10.622 / 17.803 | 5.867 / 11.033 | 21.345 / 36.193 |
| Git + clock · deep | 0.514 / 1.388 | 13.534 / 23.694 | 7.909 / 12.537 | 29.611 / 58.172 |
| Dev · deep | 0.537 / 1.076 | 13.484 / 28.264 | 6.955 / 16.322 | 26.118 / 35.970 |
| Dev · switch | 0.937 / 1.450 | 10.951 / 15.753 | 5.704 / 8.009 | 22.595 / 29.827 |

## What changed since Promptly 0.10.0

The previous release ran in the same Zsh rotation. Negative changes mean
less time per command. Bash support is new in 0.11.0.

| Setup | 0.10.0 warm | 0.11.0 warm | Median change |
| --- | ---: | ---: | ---: |
| Quiet | 0.149 / 0.330 | 0.157 / 0.374 | +5.5% |
| Essentials | 0.164 / 0.329 | 0.171 / 0.409 | +4.0% |
| Git + clock | 0.224 / 0.462 | 0.206 / 0.404 | -8.3% |
| Dev | 0.359 / 1.019 | 0.302 / 0.825 | -15.9% |
| Git + clock · deep | 0.282 / 0.719 | 0.275 / 0.667 | -2.6% |
| Dev · deep | 0.330 / 0.633 | 0.290 / 0.564 | -12.2% |
| Dev · switch | 0.480 / 0.852 | 0.438 / 0.780 | -8.9% |

The Zsh context hook checks the raw Git HEAD before formatting it again,
reuses environment and width data, and avoids clearing already empty event
slots. The biggest median improvement was Dev at the root. Quiet and
Essentials took 8.2 and 6.5 microseconds more per command respectively.
Their p95 also rose. Startup varied in both directions. These measurements
include scheduling noise on a shared host.

This release spends more work on the current folder. A width table chooses
between the requested path, a complete folder and smaller art for a long
name. In a separate 40-column test under a long parent, 0.10.0 clipped
`Documents` in 330 of 500 designs. Version 0.11.0 kept it intact in all
500. The [regression test](../test/path-fit.test.js) covers all 18 families.

### Export cost and fit

To isolate the installed Zsh code, I also ran `promptly bench` at 80
columns with the same ribbon, `--short` and `--iterations 1200`. Each number
is the median of nine runs, alternating release order. Both ran in a
folder named `sample` with a synthetic Git HEAD on `fast`, a `.node-version`
file containing `22` and `VIRTUAL_ENV` pointing to `lab`.

| Installed work per prompt | 0.10.0, µs | 0.11.0, µs |
| --- | ---: | ---: |
| Quiet | 12.17 | 14.42 |
| Essentials | 14.16 | 15.39 |
| Git + clock | 65.93 | 61.27 |
| Dev | 124.21 | 91.17 |
| Workbench | 181.87 | 124.03 |

For the separate CLI command `fit --widgets workbench --status 42 --json`,
I timed the entire executable including startup and all four widths. The
median over 15 alternating runs was 60.48 ms for 0.10.0 and 59.34 ms for
0.11.0. That difference is small relative to run-to-run variation.
[Local timing samples](tuning.json) use microseconds for `bench` and
milliseconds for `fit`.

## Where the comparison stops

Promptly uses shell builtins after installation. Starship's standard
integrations invoke an executable for prompt work. That startup cost is
part of interactive use and can vary greatly across machines.

Both Git checkouts contain modified and untracked files. The equivalent
setups display only the branch. Starship also supports working-tree
counts, ahead/behind information and installed tool versions. Promptly
does not scan the worktree or launch interpreters. Its runtime widget
reads project markers and version pins. These results say nothing about
the cost of those additional Starship features. In Bash, Promptly places
widgets inline and recalculates width on the next prompt after a resize.

## Reproduce

Run from this repository with Starship 1.28.1 on `PATH`. The baseline
below is a local 0.10.0 executable built from the release tag with the
same Bun 1.4.2 toolchain. Omit `--baseline` for a two-tool run.

```sh
npm run build
python3 scripts/versus.py --shell zsh --promptly dist/promptly \
  --baseline artifacts/before-011/promptly --rounds 24 --samples 24 \
  --json artifacts/versus-zsh.json
python3 scripts/versus.py --shell bash --promptly dist/promptly \
  --rounds 24 --samples 24 --json artifacts/versus-bash.json
```

Test environment was Linux x86-64, AMD EPYC 9V74, five visible logical
CPUs with a four-CPU quota, Git 2.56.1, Python 3.12.14 and a 120-column
pseudoterminal. Launch order cycled through all tool permutations.
The compressed JSON files include every duration, startup sample,
per-command breakdown, checked example rows and Starship configuration.
