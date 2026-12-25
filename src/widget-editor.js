import { widgetsFor, isClock } from './widgets.js';

const descriptions = {
  status: 'Exit code on failure',
  jobs: 'While shell jobs run',
  clock: 'Local time, 24-hour',
  clock12: 'Local time, 12-hour',
  host: 'Always show the host name',
  history: 'Current history number',
  level: 'Inside a nested shell',
  git: 'Branch in a Git checkout',
  duration: 'Commands taking 2s or more',
  venv: 'Active Python environment',
  ssh: 'Host during SSH sessions',
  root: 'When running as root',
  operation: 'Git rebase, merge or pick',
  stash: 'Saved Git stashes',
  project: 'Nearest project folder',
  runtime: 'Language or pinned version',
  env: 'Inside direnv or Nix',
  container: 'Container session',
  write: 'Read-only directory',
  pipeline: 'Failed pipeline stages',
  date: 'Local date, month and day',
  seconds: 'Time including seconds',
};

// Navigation follows a stable list. Reordering changes only the right side
// of the prompt. Keep all changes local until the user presses Enter.
export function editWidgets(draft, key) {
  const widgets = widgetsFor(draft.version);
  const { index, active } = draft;
  if (key === 'up' || key === 'down') {
    const step = key === 'down' ? 1 : -1;
    return { ...draft, index: (index + step + widgets.length) % widgets.length };
  }
  const name = widgets[index];
  const order = active.indexOf(name);
  const next = [...active];
  if (key === 'space') {
    if (order >= 0) next.splice(order, 1);
    else {
      // Switching clock format keeps the clock in its existing position.
      const clock = isClock(name) ? active.findIndex(isClock) : -1;
      if (clock < 0) next.push(name);
      else next[clock] = name;
    }
  } else if (key === 'left' || key === 'right') {
    const to = order + (key === 'left' ? -1 : 1);
    if (order < 0 || to < 0 || to >= next.length) return draft;
    [next[order], next[to]] = [next[to], next[order]];
  } else return draft;
  return { ...draft, active: next };
}

export function widgetFrame({ index, active, version }, rows, width, ui, shell = 'zsh') {
  const widgets = widgetsFor(version);
  const { title, line, divider, bindings, key, quiet, page } = ui;
  const capacity = Math.min(widgets.length, rows - 7);
  const start = Math.max(0, Math.min(index - Math.floor(capacity / 2), widgets.length - capacity));
  const order = (shell === 'bash' ? 'Inline   ' : 'Right side   ') + active.join(' > ');
  const lines = [
    title('Widget editor   /   ' + (index + 1) + ' of ' + widgets.length),
    line(!active.length ? 'No widgets enabled' : order.length <= width ? order : 'Order   ' + active.join(' '), quiet),
    divider,
  ];
  for (let i = start; i < start + capacity; i++) {
    const name = widgets[i];
    const position = active.indexOf(name) + 1;
    const check = position ? '[x] ' + String(position).padStart(2) : '[ ]   ';
    const label = check + '  ' + name.padEnd(10) + descriptions[name];
    lines.push(i === index ? '  ' + key('> ' + label) : line('  ' + label, position ? undefined : quiet));
  }
  lines.push(divider,
    bindings([['Up/Down', 'select'], ['Space', 'toggle'], ['Left/Right', 'move']]),
    bindings([['Enter', 'apply'], ['Esc', 'cancel']]));
  return { text: page(lines), previewRows: widgets.length, visibleRows: capacity };
}
