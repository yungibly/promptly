// All widgets use native prompt escapes. The shell reads the previous
// command status, running jobs and clock when it expands the prompt.
export const defaults = ['status', 'jobs'];
export const widgets = [...defaults, 'clock', 'clock12', 'host', 'history', 'level'];

export function widgetList(value = defaults) {
  const list = typeof value === 'string' ? value === 'none' ? [] : value.split(',') : value;
  if (!Array.isArray(list) || !list.every((key) => widgets.includes(key))) {
    throw new Error(`Widgets must be none or a comma-separated list of ${widgets.join(', ')}.`);
  }
  if (new Set(list).size !== list.length) throw new Error('Choose each widget once.');
  if (list.includes('clock') && list.includes('clock12')) throw new Error('Choose either clock or clock12.');
  return [...list];
}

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
    host: '  ' + ink(3, '@%16>..>%m%>>'),
    history: '  ' + ink(2, '#%h'),
    level: `%(2L.  ${ink(3, 'sh %L')}.)`,
  };
  return widgets.map((key) => fragments[key]).join('');
}
