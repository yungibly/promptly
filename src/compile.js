import { readFileSync } from 'node:fs';
import { widthPlan, planAt } from './reflow.js';
import { contextWidgets, inputCue, rightWidgets, isClock } from './widgets.js';
import { recipe } from './design.js';
import { flatten, distance, coordinate, spanLiteral, spanKey } from './flatten.js';
import { contrastInk } from './palettes.js';

// Keep the templates paired with this compiler for the whole picker session.
const runtime = typeof __PROMPTLY_RUNTIME__ === 'string' ? __PROMPTLY_RUNTIME__ : readFileSync(new URL('./runtime.zsh', import.meta.url), 'utf8');
const contextSource = typeof __PROMPTLY_CONTEXT__ === 'string' ? __PROMPTLY_CONTEXT__ : readFileSync(new URL('./context.zsh', import.meta.url), 'utf8');
const currentContext = typeof __PROMPTLY_CONTEXT_V11__ === 'string' ? __PROMPTLY_CONTEXT_V11__ : readFileSync(new URL('./context-v11.zsh', import.meta.url), 'utf8');

export const quoteZsh = (text) => `'${String(text).replaceAll("'", "'\\''")}'`;
const promptText = (text) => text.replaceAll('%', '%%');
const expansionText = (text) => promptText(text).replace(/[\\$`]/g, '\\$&');

// An ink is a palette slot or a literal color derived from the palette (for
// gradients). Nothing else may reach a %F{...} or %K{...} escape.
const HEX = /^#[0-9a-f]{6}$/i;
// Encode known RGB values once. Group adjacent color changes so every
// redraw avoids parsing hex and running terminfo for each painted cell.
function prepaint(text) {
  const styles = { B: 1, b: 0, k: 49, f: 39 };
  const painted = text.replace(/%%|(?:%[Bbkf]|%[FK]\{#[0-9a-fA-F]{6}\})+/g, (group) => {
    if (group === '%%') return group;
    const sgr = [];
    for (const [, key, hex] of group.matchAll(/%([BbkfFK])(?:\{#([0-9a-fA-F]{6})\})?/g)) {
      if (hex) sgr.push(key === 'F' ? 38 : 48, 2, ...hex.match(/../g).map((n) => parseInt(n, 16)));
      else if (key === 'b') sgr.splice(0, sgr.length, 0);
      else if (sgr.length !== 1 || sgr[0] !== 0 || key === 'B') sgr.push(styles[key]);
    }
    return '%{\x1b[' + sgr.join(';') + 'm%}';
  });
  // Keep the source printable and quote the whole frame only once.
  return "$'" + painted.replace(/[\\']/g, '\\$&').replaceAll('\x1b', '\\e') + "'";
}
function resolveInk(design, ink) {
  const color = typeof ink === 'string' ? ink : design.colors[ink];
  if (typeof color !== 'string' || !HEX.test(color)) throw new Error(`Invalid ink: ${JSON.stringify(ink)}`);
  return color;
}

// Reserve the exit code and clock first. Exceptional events take priority
// over ambient details. Git and runtime widths change only when their cached
// values change. Each widget gets a short arithmetic gate on resize.
// Display order is always the user's order.
function fitWidgets(design) {
  const keys = design.widgets;
  const priority = { status: 10, clock: 7, clock12: 10, seconds: 10,
    git: '_promptly_git_width', ssh: 22, runtime: '_promptly_runtime_width',
    stash: '_promptly_stash_width', venv: 17, project: 24, container: 16, env: 8, host: 19, date: 7, history: 12, level: 8 };
  const cuts = {};
  const live = keys.some((k) => ['pipeline', 'operation', 'duration', 'write'].includes(k)) ? ['_promptly_events'] : [];
  let width = design.cursor + 2;
  for (const [key, cells] of Object.entries(priority)) {
    if (!keys.includes(key)) continue;
    if (typeof cells === 'number') width += cells;
    else live.push(cells);
    if (key === 'status' || keys.length === 1) continue;
    if (!live.length || isClock(key)) cuts[key] = Math.max(48, width);
    else cuts[key] = (width < 48 ? '48&&COLUMNS>=' : '') + [width, ...live].join('+');
  }
  return cuts;
}

// Fixed widgets share a string. Live context gets separate array entries.
// RPROMPT expands each entry exactly once, keeping shell-looking branch and
// environment names out of executable expressions, even under PROMPT_SUBST.
function rightPlan(design, inkColor, ellipsis) {
  const slots = design.widgets ?? [];
  const live = contextWidgets;
  const index = (key) => slots.indexOf(key) + 2;
  const needsContext = slots.some((key) => live.includes(key));
  const modern = design.version >= 11;
  const select = (i, width) => modern ? '${_promptly_rights[COLUMNS>=' + width + '?' + i + ':1]}'
    : '${_promptly_rights[$(( ${COLUMNS:-80} >= ' + width + ' ? ' + i + ' : 1 ))]}';
  if (modern && !slots.length) return { entries: "''", prompt: '', context: '' };
  const simple = slots.every((key) => key === 'status' || key === 'jobs' || isClock(key));
  if (!needsContext && !slots.includes('ssh') && (!modern || simple)) {
    const fixed = design.version >= 9 ? rightWidgets(design) : design.rightRuns?.length
      ? design.rightRuns.map((run) => `%F{${inkColor(run.ink)}}${promptText(run.text)}%f`).join('')
      : design.rightPrompt ? `%F{${design.colors[1]}}${promptText(design.rightPrompt)}%f` : '';
    return { entries: quoteZsh(fixed), prompt: select(2, design.version >= 9 ? 48 : 80), context: '' };
  }
  const entries = slots.map((key) => quoteZsh(live.includes(key) ? '' : rightWidgets({ ...design, widgets: [key] })));
  // Reserve the shorter panes for status/clock. ZLE also clears the entire
  // right side whenever a long command reaches it.
  const threshold = modern ? fitWidgets(design) : { git: 60, venv: 68, host: 60, level: 60, history: 60 };
  const prompt = slots.map((key) => select(index(key), modern || slots.length > 2 ? threshold[key] ?? 48 : 48)).join('');
  let context = '';
  if (slots.includes('ssh')) context = `[[ -n \${SSH_CONNECTION-}\${SSH_TTY-}\${SSH_CLIENT-} ]] || _promptly_rights[${index('ssh')}]=''\n`;
  if (needsContext) {
    const template = design.version >= 11 ? currentContext : contextSource;
    context += template.replace(/^# @if ([\w|]+)\n([\s\S]*?)^# @end\n/gm, (_, keys, body) => keys.split('|').some((key) => slots.includes(key)) ? body : '')
      .replaceAll('@@INK@@', inkColor(2)).replaceAll('@@ACCENT@@', inkColor(3)).replaceAll('@@ELLIPSIS@@', ellipsis)
      .replace(/@@([A-Z]+)@@/g, (_, key) => {
        const slot = index(key.toLowerCase());
        if (slot < 2) throw new Error(`Missing widget for template slot: ${key}`);
        return String(slot);
      });
  }
  return { entries: entries.join(' '), prompt, context, needsContext };
}

// Adjacent slots hold the full path, the last folder and a compact
// rendering for a long name. Index them by the terminal's column count.
// The shell does the width tests once, independent of the number of
// breakpoints. Names are rendered by native escapes, never evaluated.
function widthLookup(variants, directory) {
  const sizes = [], limits = [], order = [];
  const full = variants.some((v) => v.folder !== v.index);
  const compact = variants.some((v) => v.alternate !== v.folder);
  for (const v of variants) {
    const first = order.length + 1;
    const count = v === variants.at(-1) ? 1 : v.end + 1 - sizes.length;
    sizes.push(...Array(count).fill(first));
    order.push(v.index);
    if (full) order.push(v.folder);
    if (compact) order.push(v.alternate);
    if (full || compact) limits.push(v.room, ...Array(order.length - first).fill(0));
  }
  const n = sizes.length;
  const lookup = `_promptly_sizes[COLUMNS>${n}?${n}:COLUMNS<1?1:COLUMNS]`;
  const tables = [`typeset -ga _promptly_sizes=(${sizes.join(' ')})`];
  if (!limits.length) return { selector: lookup, tables, order };
  tables.push(`typeset -ga _promptly_limits=(${limits.join(' ')})`);
  // A fitting %~ (including ~ at home) always wins. With --short there
  // are only two choices, sized using the actual %1~ expansion.
  const room = '_promptly_limits[_promptly_w]';
  const path = '${(m)#${(%):-' + directory + '}}';
  const leaf = full ? '${(m)#PWD:t}' : '${(m)#${(%):-%1~}}';
  const extra = compact ? '(' + leaf + '>' + room + ')' : '0';
  const offset = full ? '(' + path + '>' + room + ')' + (compact ? '*(1+' + extra + ')' : '') : extra;
  return { selector: '(_promptly_w=' + lookup + ',_promptly_w+' + offset + ')', tables, order };
}

export function compile(design) {
  const ellipsis = design.version >= 9 && design.glyphs !== 'ascii' ? '…' : '..';
  const directory = `%${design.pathDepth || ''}~`;
  const inkColor = (ink) => resolveInk(design, ink);
  const constants = new Map(), frames = [], variants = [], cache = new Map();
  const constant = (text) => {
    if (!constants.has(text)) constants.set(text, `_promptly_text${constants.size + 1}`);
    return constants.get(text);
  };
  // Native truncation counts terminal cells (including wide characters).
  // Unroll padding conditions in the CLI; there is no prompt-time loop.
  // `%N(l..X)` prints X only while fewer than N cells precede it, so the
  // condition for column N draws exactly that cell, whatever the value length.
  const reservation = (span) => {
    const width = span.to.offset - span.from.offset;
    if (span.from.at !== span.to.at || span.from.at !== span.origin.at || span.from.offset !== span.origin.offset || width !== span.text.length) {
      throw new Error('Live role reservation was clipped or overpainted.');
    }
    return width;
  };
  const column = (span, cells) => {
    const end = { ...span.from, offset: span.from.offset + cells };
    return end.at ? '$(( ' + coordinate(end) + ' ))' : end.offset;
  };
  function spanExpression(span) {
    if (span.role) {
      const width = reservation(span);
      const padding = Array.from({ length: width }, (_, i) => `%${column(span, i + 1)}(l.. )`).join('');
      return `%${width}<..<${span.role === 'username' ? '%n' : directory}%<<${padding}`;
    }
    const literal = spanLiteral(span);
    if (literal !== null) {
      const text = expansionText(literal);
      return span.purpose === 'input' ? inputCue(design, text) : text;
    }
    const length = distance(span.to, span.from);
    let expression;
    if ([...span.text].length === 1 && !/[\\$`:%]/.test(span.text)) {
      expression = '${(l:' + length + '::' + span.text + ':)}';
    } else {
      const name = constant(span.text), size = [...span.text].length;
      const phase = size === 1 ? '0' : `((${distance(span.from, span.origin)})%${size}+${size})%${size}`;
      expression = '${(pr:(' + length + ')+(' + phase + ')::$' + name + ':)}';
      if (size > 1) expression = '${' + expression + ':(' + phase + '):(' + length + ')}';
      if (span.text.includes('%')) expression = '${' + expression + '//\\%/%%}';
    }
    return expression;
  }
  // Unconditional color for one textured cell, as used inside a condition.
  const escapes = (value, visible) => {
    const style = typeof value === 'object' ? value : { fg: value, bg: null };
    const bg = style.bg == null ? null : inkColor(style.bg);
    const preferred = style.fg === 'contrast' ? undefined : inkColor(style.fg ?? 2);
    const fg = bg && !(style.exact && preferred) ? contrastInk(bg, preferred) : preferred ?? contrastInk('#000000');
    return (bg ? `%K{${bg}}` : '%k') + (visible || bg ? `%F{${fg}}` : '');
  };
  // Hugging decoration follows the value, then the pad completes the fixed
  // reservation. Every part prints at least one cell, so earlier columns
  // never need a condition. Pad glyphs are escaped for the conditional; a
  // bare `(` is literal there, while `%(` would open a nested one.
  function huggingExpression(span, paint, trailing, folder) {
    const width = reservation(span);
    let minimum = 0, text = '';
    for (const part of span.parts) {
      // A long name keeps its start; a long path keeps its end.
      const code = part.role === 'username' ? `%${part.width}>${ellipsis}>%n%>>`
        : part.role ? `%${part.width}<${ellipsis}<${folder ? '%1~' : directory}%<<` : expansionText(part.text);
      text += paint(part.ink, part.role || /[^ ]/.test(part.text)) + code;
      minimum += part.role ? 1 : [...part.text].length;
    }
    // Nothing follows a blank pad at the end of an art row: omit it.
    const textured = Array.isArray(span.pad.ink);
    const blank = !textured && !/[^ ]/.test(span.pad.text) && (typeof span.pad.ink !== 'object' || span.pad.ink.bg == null);
    if (span.flow || trailing && blank) return text;
    const glyphs = [...span.pad.text].map((glyph) => expansionText(glyph).replace(')', '%)'));
    // A textured pad colors each revealed cell inside its own condition: any
    // of them may be the first to print, so none can rely on its neighbor.
    if (!textured) text += paint(span.pad.ink, !blank);
    for (let cells = minimum + 1; cells <= width; cells++) {
      const i = (cells - 1) % glyphs.length, glyph = glyphs[i];
      const separator = glyph === '.' ? ',' : '.';
      text += `%${column(span, cells)}(l${separator}${separator}${textured ? escapes(span.pad.ink[i], glyph !== ' ') : ''}${glyph})`;
    }
    if (textured) paint.forget();
    return text;
  }
  function frame(composition, width, folder = false) {
    const rows = flatten(composition, width);
    const signature = (folder ? 'leaf:' : '') + rows.map((row) => row.map(spanKey).join('|')).join('\n');
    if (cache.has(signature)) return cache.get(signature);
    const result = rows.map((row, y) => {
      let ink = -1, background = null, bold = false;
      const paint = (value, visible) => {
        let color = '';
        const style = typeof value === 'object' ? value : { fg: value, bg: null };
        if (design.version >= 11 && !!style.bold !== bold) {
          bold = !!style.bold;
          color += bold ? '%B' : '%b';
          // sgr0 on some terminals also resets both colors.
          if (!bold) { ink = -1; background = null; }
        }
        const bg = style.bg == null ? null : inkColor(style.bg);
        const preferred = style.fg === 'contrast' ? undefined : inkColor(style.fg ?? 2);
        // Text on a surface keeps a readable foreground. `exact` marks pixel
        // art (a half-block's two colors), where the foreground is not text.
        const fg = bg && !(style.exact && preferred) ? contrastInk(bg, preferred) : preferred ?? contrastInk('#000000');
        if (bg !== background) {
          color += bg ? `%K{${bg}}` : '%k';
          background = bg;
        }
        if ((visible || bg) && fg !== ink) {
          color += `%F{${fg}}`;
          ink = fg;
        }
        return color;
      };
      // After conditional colors the current state is unknown: restate it.
      paint.forget = () => { ink = -1; background = undefined; };
      return row.map((span, i) => span.parts ? huggingExpression(span, paint, y < rows.length - 1 && i === row.length - 1, folder)
        : paint(span.ink, span.role || /[^ ]/.test(span.text)) + spanExpression(span)).join('') + '%f%b%k';
    }).join('\n');
    cache.set(signature, result);
    return result;
  }
  // Resolve each supported cell width during generation. Adjacent widths usually
  // share one string plan; only overlay/topology changes add another case.
  const plans = widthPlan(design);
  const direct = design.version >= 11 && plans.every((plan) => plan.fixed);
  const store = (text) => {
    const index = frames.indexOf(text);
    return index < 0 ? frames.push(text) : index + 1;
  };
  for (let width = 1; width <= 1000; width++) {
    const plan = planAt(plans, width);
    // A fixed scene is compiled once with room past its last cell. Otherwise
    // an edge coincident with the viewport can turn a literal into a stretch.
    const text = !plan ? `%F{${design.colors[4]}}${inputCue(design, '>')}${width > 1 ? ' ' : ''}%f%b%k`
      : plan.fixed ? frame(plan.composition, 80, plan.folder) : frame(plan.composition, width);
    // Fixed plans span a whole width range. Visit each once and skip the
    // rest of its interval. Keep enumerating dynamic overlay transitions.
    if (!plan && width > 1) width = plans[0].min - 1;
    if (plan?.fixed) width = (plans[plans.indexOf(plan) + 1]?.min ?? 1001) - 1;
    const index = store(text);
    const folder = direct && plan?.path && !plan.folder && design.pathDepth !== 1
      ? store(frame(plan.composition, 80, true)) : index;
    const alternate = direct && plan?.extended ? store(frame(plan.extended, 80, true)) : folder;
    const previous = variants.at(-1);
    if (previous?.index === index && previous.folder === folder && previous.alternate === alternate) previous.end = width;
    else variants.push({ end: width, index, folder, alternate, room: plan?.path ?? 0 });
  }
  // Width-relative occlusion can create many transitions. A balanced arithmetic
  // decision tree avoids zsh's recursion limit while preserving native expansion.
  // Older recipes retain their exact exported source.
  const choose = (lo, hi) => {
    if (lo === hi) return String(variants[lo].index);
    const mid = Math.floor((lo + hi) / 2);
    const cut = `_promptly_w<=${variants[mid].end}`;
    return `(${cut}?${choose(lo, mid)}:${choose(mid + 1, hi)})`;
  };
  const selection = direct ? '' : design.version >= 7 ? choose(0, variants.length - 1)
    : variants.map(({ end, index }, i) => i === variants.length - 1 ? `${index}` : `_promptly_w<=${end}?${index}:`).join('');
  // Width-specific junction changes often affect just one row. Share the other
  // rows only when doing so actually makes the export smaller.
  const counts = new Map();
  for (const text of frames) for (const row of text.split('\n')) counts.set(row, (counts.get(row) ?? 0) + 1);
  const shared = [...counts].filter(([row, count]) => row.length * (count - 1) > count * 28 + 32).map(([row]) => row);
  const factored = frames.map((text) => text.split('\n').map((row) => {
    const index = shared.indexOf(row);
    return index < 0 ? row : '${(e)_promptly_rows[' + (index + 1) + ']}';
  }).join('\n'));
  const dynamic = factored.some((text) => text.includes('${'));
  // (e) expands only compiler-authored expressions. Literal text is escaped for
  // that one expansion; color and percent escapes are interpreted by zsh itself.
  // Only numeric cell counts enter arithmetic. Names, including shell
  // syntax and literal percent signs, are rendered by native %~ escapes.
  const { selector, tables, order } = direct ? widthLookup(variants, directory) : {
    selector: '$((_promptly_w=(${COLUMNS:-80}<2?1:${COLUMNS:-80}>1001?1000:${COLUMNS:-80}-1),' + selection + '))',
    tables: [],
  };
  const prompt = '${' + (dynamic ? '(e)' : '') + '_promptly_frames[' + selector + ']}';
  const chosen = dynamic ? factored : factored.map((text) => text.replace(/\\([\\$`])/g, '$1'));
  const right = rightPlan(design, inkColor, ellipsis);
  const parts = {
    RECIPE: JSON.stringify(recipe(design)),
    PREFLIGHT: design.version >= 11
      ? "[[ ! -o ksharrays ]] || { print -u2 'Promptly requires native zsh indexing. Run unsetopt ksharrays first.'; return 1; }\n(( ${+COLUMNS} )) || COLUMNS=80\n" : '',
    EMPTY_OK: design.version >= 11 ? ' || true' : '',
    LEFT_BEFORE: design.version >= 11 ? '${PROMPT-}' : '$PROMPT',
    PS2_BEFORE: design.version >= 11 ? '${PS2-}' : '$PS2',
    RIGHT_BEFORE: design.version >= 10 ? '${RPROMPT-}' : '$RPROMPT',
    DETACH: design.version >= 10 ? '(( ${+functions[_promptly_detach]} )) && _promptly_detach\n' : '',
    CLEANUP: right.needsContext
      ? '  (( ${+functions[_promptly_detach]} )) && _promptly_detach\n' : '',
    PATH_CLEANUP: design.version >= 11 ? ' _promptly_sizes _promptly_limits' : '',
    TEXTS: [...tables, ...[...constants].map(([text, name]) => `typeset -g ${name}=${quoteZsh(text)}`)].join('\n'),
    ROWS: shared.length ? `typeset -ga _promptly_rows=(\n  ${shared.map(quoteZsh).join('\n  ')}\n)\n` : '',
    FRAMES: (order ? order.map((i) => chosen[i - 1]) : chosen).map(direct && design.height === 1 ? prepaint : quoteZsh).join('\n  '),
    PROMPT: quoteZsh(prompt), RIGHT: right.entries, RIGHT_PROMPT: quoteZsh(right.prompt),
    PS2: quoteZsh(`%F{${design.colors[1]}}... %f`),
    CONTEXT: right.context ? '\n' + right.context.trimEnd() : '',
  };
  // A seed may itself contain a placeholder. Never scan substitutions twice.
  return runtime.replace(/@@([A-Z0-9_]+)@@/g, (_, key) => {
    if (!Object.hasOwn(parts, key)) throw new Error(`Unknown zsh template field: ${key}`);
    return parts[key];
  });
}
