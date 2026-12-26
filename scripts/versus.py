"""Optional end-to-end benchmark. See docs/benchmark-method.md for the protocol."""
import argparse
import fcntl
import itertools
import json
import math
import os
from pathlib import Path
import platform
import pty
import re
import select
import shutil
from statistics import median
import struct
import subprocess
import tempfile
import termios
import time
import venv

ROOT = Path(__file__).resolve().parents[1]
DESIGN = ['--seed', 'atelier/33', '--engine', 'ribbon', '--short', '--no-user']
MODULES = {
    'quiet': [],
    'essentials': ['status', 'jobs'],
    'status,git,clock': ['status', 'git_branch', 'time'],
    'dev': ['status', 'git_branch', 'cmd_duration', 'python', 'jobs'],
}
CASES = [(preset, 'root') for preset in MODULES] + [
    ('status,git,clock', 'deep'), ('dev', 'deep'), ('dev', 'cd'),
]
WIDTH = 120


# Match the actual ribbon, one-component directory, cue, and context. No default
# module list, dirty-file scan, Python interpreter version or second line.
def starship_config(shell, preset):
    fields = ''.join('$' + name for name in MODULES[preset])
    left = '$directory' + (fields if shell == 'bash' else '') + '$character'
    right = fields if shell == 'zsh' else ''
    success = '[❯](#f3bf8f)'
    error = success if preset == 'quiet' else '[!](#ff8399)'
    config = f"""add_newline = false
format = '{left}'
right_format = '{right}'

[directory]
format = '[◥](#7ec7dc)[ $path ](fg:#223237 bg:#7ec7dc)[◤ ](#7ec7dc)'
truncation_length = 1
truncate_to_repo = false

[character]
success_symbol = '{success}'
error_symbol = '{error}'
"""
    # Limit each TOML file to the modules in this particular fixture.
    modules = {
        'status': ('[exit $status](#ff8399)', 'disabled = false'),
        'jobs': ('[$number job](#6eb69a)', 'number_threshold = 1'),
        'git_branch': ('[git $branch](#7ec7dc)', ''),
        'time': ('[$time](#7ec7dc)', "disabled = false\ntime_format = '%H:%M'"),
        'cmd_duration': ('[$duration](#6eb69a)', 'min_time = 2000'),
        'python': ('[py $virtualenv](#6eb69a)', ''),
    }
    for name in MODULES[preset]:
        text, options = modules[name]
        label = '  ' + text if shell == 'zsh' else text + '  '
        config += f"\n[{name}]\nformat = '{label}'\n{options}\n"
    return config


def check_prompt(line, shell, preset, folder, failed, job, slow, clocks, branch):
    failure = failed and preset != 'quiet'
    cue = '!' if failure else '❯'
    fields = ['exit 42'] if failure else []
    if 'git_branch' in MODULES[preset]:
        fields.append(f'git {branch}')
    if slow:
        fields.append('2s')
    if preset == 'dev':
        fields.append('py lab')
    if job:
        fields.append('1 job')
    if 'time' in MODULES[preset]:
        # The minute may have changed while the shell was working.
        fields.append(clocks[0] if clocks[0] in line else clocks[1])
    path = f'◥ {folder} ◤'
    expected = [path, cue, *fields] if shell == 'zsh' else [path, *fields, cue]
    if line != ' '.join(expected):
        raise RuntimeError(f'{shell} {preset}: expected {" ".join(expected)!r}, got {line!r}')


def read_prompt(fd, end):
    deadline = time.monotonic() + 10
    data = b''
    while end not in data:
        if not select.select([fd], [], [], max(0, deadline - time.monotonic()))[0]:
            raise RuntimeError(f'Timed out waiting for prompt: {data!r}')
        try:
            chunk = os.read(fd, 8192)
        except OSError as err:
            raise RuntimeError(f'Could not read shell output ({err}): {data!r}') from err
        if not chunk:
            raise RuntimeError(f'Shell exited: {data!r}')
        data += chunk
    return data


def session(env, shell, preset, location, slow_check, samples):
    cwd = env['DEEP'] if location == 'deep' else env['REPO']
    zsh = shell == 'zsh'
    argv = ['zsh', '-di'] if zsh else ['bash', '--noprofile', '--rcfile', env['HOME'] + '/.bashrc', '-i']
    # ZLE enables bracketed paste AFTER printing both sides. Readline enables
    # it before printing PS1, so both Bash setups append the same OSC marker.
    paste = b'\033[?2004h'
    end = paste if zsh else b'\033]133;B\007'
    job = False
    stop_job = 'kill $!; wait $! 2>/dev/null; true'
    proof = {}

    def turn(command='', failed=False, slow=False, folder=cwd, branch='fast'):
        if command:
            payload = (command + '\n').encode()
            before = time.time()
            start = time.perf_counter_ns()
            os.write(fd, payload)
        else:
            before, start = opened, launch
        data = read_prompt(fd, end)
        us = (time.perf_counter_ns() - start) / 1000
        clocks = [time.strftime('%H:%M', time.gmtime(t)) for t in (before, time.time())]
        # Discard command echo and ZLE's partial-line marker. Ignore only
        # terminal controls and differences in the width of decorative spaces.
        frame = data.split(end, 1)[0].rsplit(b'\033[J' if zsh else paste, 1)[-1]
        if b'\n' in frame:
            raise RuntimeError(f'Unexpected multiline prompt: {frame!r}')
        plain = re.sub(rb'\033\[[0-9;?]*[a-zA-Z]', b'', frame).decode()
        line = ' '.join(plain.split())
        check_prompt(line, shell, preset, Path(folder).name, failed, job, slow, clocks, branch)
        proof.setdefault(command or 'launch', line)
        return us

    opened = time.time()
    launch = time.perf_counter_ns()
    pid, fd = pty.fork()
    if not pid:
        try:
            fcntl.ioctl(1, termios.TIOCSWINSZ, struct.pack('HHHH', 24, WIDTH, 0, 0))
            os.chdir(cwd)
            os.execvpe(shell, argv, env)
        finally:
            os._exit(127)
    try:
        first = turn()
        if preset == 'dev':
            job = True
            turn('sleep 60 &')
        if slow_check:
            turn('sleep 2.1', slow=True)
        turn('fail', failed=True)
        turn('true')
        warm = []
        for _ in range(samples // 2):
            if location == 'cd':
                warm.append(turn('cd "$DEEP"', folder=env['DEEP'], branch='next'))
                warm.append(turn('cd "$REPO"', folder=env['REPO']))
            else:
                warm.append(turn('true'))
                warm.append(turn('fail', failed=True))
        if job:
            job = False
            turn(stop_job)
        return {'first_us': first, 'warm_us': warm, 'prompts': proof}
    finally:
        if job:
            # Even a failed assertion should let the shell reap its own job.
            try:
                os.write(fd, (stop_job + '\n').encode())
                read_prompt(fd, end)
            except (OSError, RuntimeError):
                pass  # The shell may already have exited.
        os.close(fd)
        os.waitpid(pid, 0)


def cli(path):
    if path.endswith('.js'):
        return ['node', str(Path(path).resolve())]
    return [path]


def stats(values):
    return {'median': round(median(values), 1), 'p95': round(sorted(values)[math.ceil(len(values) * .95) - 1], 1)}


def startup(home, shell, export):
    rc = 'fail() { return 42; }\n'
    if export is None:
        rc += f'eval "$("$STARSHIP" init {shell})"\n'
    else:
        (home / 'prompt').write_bytes(export)
        rc += 'source "$EXPORT_FILE"\n'
    if shell == 'bash':
        rc += r"""PROMPT_COMMAND+=('PS1+="\[\e]133;B\a\]"')""" + '\n'
    (home / f'.{shell}rc').write_text(rc)


def run(args, home):
    shell = args.shell
    starship = shutil.which(args.starship)
    shell_path = shutil.which(shell)
    if not starship or not shell_path:
        raise SystemExit(f'Need {args.starship} and {shell} on PATH.')
    programs = {'promptly': cli(args.promptly), 'starship': [starship]}
    if args.baseline:
        programs['baseline'] = cli(args.baseline)
    versions = {key: subprocess.check_output([*cmd, '--version'], text=True).splitlines()[0]
                for key, cmd in {**programs, 'shell': [shell], 'git': ['git']}.items()}
    print(' | '.join(versions.values()), flush=True)
    repo, other = home / 'sample', home / 'mirror'
    deep = repo.joinpath(*(['src'] * 31), 'leaf')
    # A same-repository cd would let stale branch data pass unnoticed.
    alternate = other / deep.relative_to(repo)
    deep.mkdir(parents=True)
    alternate.mkdir(parents=True)
    locale = 'en_US.UTF-8' if platform.system() == 'Darwin' else 'C.UTF-8'
    env = dict(PATH=os.environ['PATH'], HOME=str(home), ZDOTDIR=str(home), TZ='UTC0',
               HISTFILE=os.devnull, INPUTRC=os.devnull,
               TERM='xterm-256color', COLORTERM='truecolor', LC_ALL=locale,
               REPO=str(repo), DEEP=str(deep), STARSHIP=str(Path(starship).resolve()),
               STARSHIP_CONFIG=str(home / 'starship.toml'), EXPORT_FILE=str(home / 'prompt'))
    for path, branch, leaf in [(repo, 'fast', deep), (other, 'next', alternate)]:
        # Use real, non-empty checkouts, including a tracked deep path.
        # Each tool is asked for the branch only, even in a dirty tree.
        def git(*args):
            subprocess.run(['git', *args], env=env, cwd=path, check=True)

        git('init', '-q', '-b', branch)
        (path / 'README.md').write_text('Prompt benchmark\n')
        (leaf / 'sample.txt').write_text('tracked\n')
        git('add', '.')
        git('-c', 'user.name=Promptly fixture', '-c', 'user.email=fixture@example.invalid',
            'commit', '-q', '-m', 'Seed the benchmark checkout')
        (leaf / 'sample.txt').write_text('edited\n')
        (path / 'notes.txt').write_text('untracked\n')
    venv.EnvBuilder(with_pip=False, symlinks=True).create(home / 'lab')
    orders = list(itertools.permutations(programs))
    report = dict(versions=versions, platform=platform.platform(), shell=shell, width=WIDTH,
                  python=platform.python_version(), logical_cpus=os.cpu_count(),
                  rounds=args.rounds, samples=args.samples, design=DESIGN, cases=[])
    print('fresh shell through first prompt and warm command round trip, µs median / p95')
    print(f'{"widgets":18} {"cwd":5} {"tool":10} {"first":>20} {"warm":>20}', flush=True)
    # Python is the immediate parent. Pin the requested login shell for exports,
    # keeping zsh compatible with v0.10.0, which has no --shell option.
    export_env = dict(os.environ, SHELL=shell_path)
    exports = {}
    for preset, location in CASES:
        config = starship_config(shell, preset)
        Path(env['STARSHIP_CONFIG']).write_text(config)
        case = dict(widgets=preset, cwd=location, starship_config=config, runs=[], summary={})
        report['cases'].append(case)
        session_env = env.copy()
        if location == 'cd':
            session_env['DEEP'] = str(alternate)
        if preset == 'dev':
            session_env.update(VIRTUAL_ENV=str(home / 'lab'), PATH=str(home / 'lab/bin') + ':' + env['PATH'])
        for key, cmd in programs.items():
            if key != 'starship' and (key, preset) not in exports:
                flags = ['--shell', 'bash'] if shell == 'bash' else []
                exports[key, preset] = subprocess.check_output(
                    [*cmd, 'export', *DESIGN, '--widgets', preset, *flags], env=export_env)
        for index in range(args.rounds):
            for key in orders[index % len(orders)]:
                startup(home, shell, None if key == 'starship' else exports[key, preset])
                slow = preset == 'dev' and location == 'root' and index == 0
                try:
                    result = session(session_env, shell, preset, location, slow, args.samples)
                except RuntimeError as err:
                    raise SystemExit(f'{key} {preset} {location} round {index + 1}: {err}') from err
                case['runs'].append(dict(tool=key, **result))
        for key in programs:
            runs = [r for r in case['runs'] if r['tool'] == key]
            first = stats([r['first_us'] for r in runs])
            turns = [us for r in runs for us in r['warm_us']]
            warm = stats(turns)
            labels = ['cd deep', 'cd root'] if location == 'cd' else ['true', 'fail']
            split = {label: stats(turns[i::2]) for i, label in enumerate(labels)}
            case['summary'][key] = {'first_us': first, 'warm_us': warm, 'by_command_us': split}
            print(f'{preset:18} {location:5} {key:10} {first["median"]:10.1f}/{first["p95"]:9.1f} '
                  f'{warm["median"]:10.1f}/{warm["p95"]:9.1f}', flush=True)
    if args.json:
        args.json.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--shell', choices=['zsh', 'bash'], default='zsh')
    parser.add_argument('--promptly', default=str(ROOT / 'bin/promptly.js'))
    parser.add_argument('--baseline', help='optional previous Promptly binary or .js CLI')
    parser.add_argument('--starship', default='starship')
    parser.add_argument('--rounds', type=int, default=6)
    parser.add_argument('--samples', type=int, default=12, help='even number of timed commands per session')
    parser.add_argument('--json', type=Path, help='save individual samples, configurations and checked prompts')
    args = parser.parse_args()
    if args.rounds < 1 or args.samples < 2 or args.samples % 2:
        parser.error('Choose at least one round and an even sample count of at least two.')
    scratch = ROOT / 'artifacts'
    scratch.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='versus-', dir=scratch) as tmp:
        run(args, Path(tmp))


if __name__ == '__main__':
    main()
