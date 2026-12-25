import { readFileSync } from 'node:fs';
import { recipe } from './design.js';
import { flatten, spanLiteral } from './flatten.js';
import { contrastInk } from './palettes.js';
import { widthPlan } from './reflow.js';

const template = typeof __PROMPTLY_BASH__ === 'string' ? __PROMPTLY_BASH__ : readFileSync(new URL('./runtime.bash', import.meta.url), 'utf8');
const quote = (text) => "'" + text.replaceAll("'", "'\\''") + "'";
const reset = '\\[\\e[0m\\]';

function rgb(color) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Invalid Bash prompt color.');
  return color.slice(1).match(/../g).map((pair) => parseInt(pair, 16)).join(';');
}

// Readline must know which bytes are invisible. Reset on a change of ink
// so a background or bold face can never spill into the command buffer.
function paint(design, ink) {
  const resolve = (color) => typeof color === 'number' ? design.colors[color] : color;
  const style = typeof ink === 'object' ? ink : { fg: ink };
  const bg = resolve(style.bg), preferred = style.fg === 'contrast' ? undefined : resolve(style.fg ?? 2);
  const fg = bg && !(style.exact && preferred) ? contrastInk(bg, preferred) : preferred ?? contrastInk('#000000');
  return '\\[\\e[0;' + (style.bold ? '1;' : '') + '38;2;' + rgb(fg) + (bg ? ';48;2;' + rgb(bg) : '') + 'm\\]';
}

// Bash decodes prompt escapes before expanding parameters. Literal art that
// could introduce an escape or substitution follows the same data-only path
// as the username, working directory and widget values.
const literal = (text) => text.replace(/[\\$`!]/g, (ch) => '${_promptly_literal[' + '\\$`!'.indexOf(ch) + ']}');

function frame(design, composition, folder) {
  const [row] = flatten(composition, 80);
  const marker = row.findIndex((s) => s.purpose === 'input');
  if (marker < 0) throw new Error('Bash needs a single input cue.');
  let line = '', current = '', fixed = 2, user = 0, path = 0;
  for (const span of row.slice(0, marker)) {
    for (const part of span.parts ?? [{ text: spanLiteral(span), ink: span.ink }]) {
      const color = paint(design, part.ink);
      if (color !== current && (part.role || part.ink?.bg != null || part.text.trim())) {
        line += color;
        current = color;
      } else if (color !== current && current) {
        line += reset;
        current = '';
      }
      if (part.role === 'username') {
        user = part.width;
        line += '${_promptly_name}';
      } else if (part.role === 'directory') {
        path = part.width;
        line += '${_promptly_path}';
      } else {
        line += literal(part.text);
        fixed += [...part.text].length;
      }
    }
  }
  const cue = paint(design, row[marker].ink) + literal(row[marker].text) + reset + ' ';
  return '    _promptly_line=' + quote(line) + '\n    _promptly_cue=' + quote(cue) +
    `\n    _promptly_base=${fixed} name_width=${user} path_width=${path} folder=${Number(!!folder)}`;
}

// Match the zsh width plan, including the compact alternative that releases
// a few more cells for a long folder. No terminal art is drawn in Bash.
function layouts(design) {
  const frames = [];
  for (const { min, composition, folder, path, extended } of widthPlan(design).reverse()) {
    const condition = `cols >= ${min + 1}`;
    if (extended) {
      frames.push([`${condition} && leaf_cells > ${path}`, frame(design, extended, true)]);
    }
    frames.push([condition, frame(design, composition, folder)]);
  }
  const tiny = paint(design, 4) + '>' + reset;
  frames.push(['cols >= 3', "    _promptly_line='' _promptly_cue=" + quote(tiny + ' ') + ' _promptly_base=2']);
  return frames.map(([condition, body], i) => `  ${i ? 'elif' : 'if'} (( ${condition} )); then\n${body}\n`).join('') +
    "  else\n    _promptly_line='' _promptly_cue=" + quote(tiny) + ' _promptly_base=1\n  fi';
}

export function compileBash(design) {
  if (design.version < 9 || design.height !== 1 || design.scene.rows !== 1) {
    throw new Error('Bash requires a one-row design from recipe version 9 or later. Use --height 1.');
  }
  const keys = design.widgets;
  const options = new Set(keys);
  if (design.info) {
    options.add('path');
    if (design.user) options.add('user');
    if (design.pathDepth) options.add('depth');
  }
  if (keys.length) options.add('widgets');
  const warning = design.background === 'light' ? '#ad1743' : '#ff8399';
  const styles = keys.map((key, i) => {
    const ink = ['root', 'status'].includes(key) ? warning :
      ['clock', 'clock12', 'seconds', 'date', 'git', 'stash', 'project', 'container', 'history'].includes(key) ? 2 : 3;
    return quote(paint(design, ink) + '${_promptly_values[' + i + ']}  ');
  });
  const fields = {
    RECIPE: JSON.stringify(recipe(design)), LAYOUTS: layouts(design), STYLES: styles.join('\n  '),
    PIPELINE_CAPTURE: options.has('pipeline') ? ' results=("${PIPESTATUS[@]}")' : '',
    // The test builtin keeps case-sensitive cache keys under nocasematch.
    INVALIDATE: (design.info ? ' || [ "${PWD:-/}" != "$_promptly_pwd" ] || [ "${HOME-}" != "$_promptly_home" ]' : '') +
      (design.info && design.user ? ' || [ "${USER:-${LOGNAME:-?}}" != "$_promptly_user" ]' : ''),
    FAILURE: quote(paint(design, warning) + '${_promptly_literal[3]}' + reset),
    PS2: quote(paint(design, 1) + '... ' + reset),
    ELLIPSIS: design.glyphs === 'ascii' ? '..' : '…', DEPTH: design.pathDepth,
    ...Object.fromEntries(keys.map((key, i) => [key.toUpperCase(), i])),
  };
  return template.replace(/^# @if ([\w|]+)\n([\s\S]*?)^# @end\n/gm,
    (_, names, body) => names.split('|').some((name) => options.has(name)) ? body : '')
    .replace(/@@([A-Z0-9_]+)@@/g, (_, key) => {
      if (!Object.hasOwn(fields, key)) throw new Error(`Unknown Bash template field: ${key}`);
      return fields[key];
    });
}
