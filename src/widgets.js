// The default widgets use native prompt escapes. Optional context comes
// from zsh builtins and is kept separate from the drawing instructions.
export const defaults = ['status', 'jobs'];
const nativeWidgets = [...defaults, 'clock', 'clock12', 'host', 'history', 'level'];
const v10Widgets = [...nativeWidgets, 'git', 'duration', 'venv', 'ssh', 'root'];
export const contextWidgets = ['git', 'duration', 'venv', 'operation', 'project', 'runtime', 'env', 'container', 'write', 'pipeline', 'stash'];
export const widgets = [...v10Widgets, ...contextWidgets.slice(3), 'date', 'seconds'];
export const widgetsFor = (version) => version < 10 ? nativeWidgets : version === 10 ? v10Widgets : widgets;
export const legacyPresets = {
  quiet: [], essentials: defaults,
  dev: ['status', 'git', 'duration', 'venv', 'jobs'],
  remote: ['status', 'ssh', 'root', 'level', 'jobs'],
};
export const widgetPresets = {
  ...legacyPresets,
  workbench: ['status', 'pipeline', 'git', 'operation', 'duration', 'runtime', 'venv', 'write', 'jobs'],
  ops: ['status', 'ssh', 'root', 'container', 'env', 'write', 'level', 'duration', 'jobs'],
};

export function widgetList(value = defaults, version = 11) {
  const allowed = widgetsFor(version);
  const presets = version < 11 ? legacyPresets : widgetPresets;
  const list = typeof value !== 'string' ? value
    : value === 'none' ? []
    : version >= 10 && Object.hasOwn(presets, value) ? presets[value]
    : value.split(',').map((key) => key.trim());
  if (!Array.isArray(list) || !list.every((key) => allowed.includes(key))) {
    throw new Error(`Widgets must be none or a comma-separated list of ${allowed.join(', ')}.`);
  }
  if (new Set(list).size !== list.length) throw new Error('Choose each widget once.');
  if (list.filter(isClock).length > 1) throw new Error('Choose one clock format: clock, clock12 or seconds.');
  return [...list];
}

export const isClock = (name) => name === 'clock' || name === 'clock12' || name === 'seconds';

const failureColor = (design) => design.background === 'light' ? '#ad1743' : '#ff8399';

export function inputCue(design, text) {
  if (!design.widgets?.includes('status')) return text;
  return `%(?.${text}.%F{${failureColor(design)}}!)`;
}

export function rightWidgets(design) {
  const { colors, widgets = [] } = design;
  const ink = (index, text) => `%F{${colors[index]}}${text}%f`;
  const fragments = {
    status: `%(?..  %F{${failureColor(design)}}exit %?%f)`,
    jobs: `%(1j.  ${ink(3, '%j job%(2j.s.)')}.)`,
    clock: '  ' + ink(2, '%D{%H:%M}'),
    clock12: '  ' + ink(2, '%D{%I:%M %p}'),
    seconds: '  ' + ink(2, '%D{%H:%M:%S}'),
    date: '  ' + ink(2, '%D{%m-%d}'),
    host: '  ' + ink(3, '@%16>..>%m%>>'),
    history: '  ' + ink(2, '#%h'),
    root: `%(!.  %F{${failureColor(design)}}root%f.)`,
    ssh: '  ' + ink(3, 'ssh %16>..>%m%>>'),
    level: `%(2L.  ${ink(3, 'sh %L')}.)`,
  };
  return widgets.map((key) => fragments[key]).join('');
}
