import { Scene, left } from './scene.js';
import { random } from './random.js';
import { assemble } from './assembly.js';
import { Network, point } from './primitives.js';
import { alphabets, materials } from './ornaments.js';

// On a single baseline a connected graph is a path. Grow up to its next
// contact, then carry on from that port. With spare rows, close short loops
// back onto existing contacts. The same graph supplies the connection masks.
function circuit(config, width) {
  const rows = Math.max(1, config.height - 1);
  const graph = new Network(width, rows);
  const grow = random(config.artSeed, 'structure:strand');
  const paint = random(config.ornamentSeed, 'ornament:strand');
  const marks = config.alphabet === 'geometric' ? ['◇', '◆', '○', '◈']
    : config.alphabet === 'granular' ? ['▌', '▪', '▐', '◆'] : alphabets[config.alphabet].atoms;
  const pair = [paint.pick(marks), paint.pick(marks)];
  const vertices = [0], steps = [];
  const add = (paths, ports) => {
    if (!graph.canAdd(paths, ports)) return;
    const id = steps.length;
    graph.add(paths, { owner: id });
    steps.push({ id, op: id ? 'extend' : 'route', paths, ports });
  };
  const limit = config.symmetry === 'mirror' ? Math.floor((width - 1) / 2) : width - 1;
  while (vertices.at(-1) < limit) {
    const x = vertices.at(-1);
    const next = x + grow.int(2, config.complexity > 5 ? 4 : 6);
    vertices.push(next >= limit - 1 ? limit : next);
  }
  if (config.symmetry === 'mirror') {
    for (const x of vertices.slice().reverse()) if (width - 1 - x > limit) vertices.push(width - 1 - x);
  }
  for (const [i, x] of vertices.slice(1).entries()) {
    const a = point(vertices[i], 0), b = point(x, 0);
    add([[a, b]], i ? [a] : []);
    if (rows === 2 && (!i || grow.chance(config.density))) {
      add([[a, point(a.x, 1), point(x, 1), b]], [a, b]);
    }
  }
  const scene = new Scene(rows, config.glyphs);
  const annotations = [];
  const directions = { '0,-1': 1, '1,0': 2, '0,1': 4, '-1,0': 8 };
  for (const { x, y, neighbors } of graph.nodes.values()) {
    let bits = 0;
    for (const key of neighbors) {
      const [u, v] = key.split(',').map(Number);
      bits |= directions[[u - x, v - y]];
    }
    const end = !x || x === width - 1;
    const contact = !y && vertices.includes(x) && (bits === 10 || neighbors.size === 1);
    const ch = contact ? pair[Number(end)] : materials[config.material][bits];
    const ink = contact ? end ? 4 : 2 : y ? 0 : 1;
    if (contact) annotations.push({ x, y, ch, ink });
    scene.text(y, left(x), ch, ink);
  }
  return {
    scene,
    program: { engine: 'graph-strand/1', lattice: { columns: width, rows }, derivation: steps, annotations,
      stats: { components: graph.components(), vertices: graph.nodes.size, edges: graph.edges.size } },
  };
}

// Place a narrow strip on either side of a single flowing type run. Both the
// art and the input cue that follow it move with the real username and path.
export function strand(config) {
  const { engine, label, info, height, glyphs, weight } = config;
  const layout = random(config.layoutSeed, 'structure:strand:layout');
  const detail = random(config.ornamentSeed, 'ornament:strand:type');
  const network = engine === 'network';
  const inline = height === 1;
  const before = layout.chance(0.55);
  const tag = label.length ? label.length + 1 : 0;
  const artWidth = inline ? Math.min(label.length > 8 ? 6 : 10,
    network ? layout.int(5, 10) : 6 + Math.round(config.spread * 8)) : layout.int(13, 24);
  const { scene, program } = network ? circuit(config, artWidth)
    : assemble({ ...config, height: 2, stripWidth: artWidth });
  scene.rows = height;
  const user = !config.user ? 0 : tag > 8 ? 6 : 8;
  const filled = user && weight > 0.7 && tag < 9;
  const gap = !user ? '' : weight && tag < 9 && !filled ? detail.pick([' · ', ' › ', ' ╱ ']) : ' ';
  const padding = filled ? 2 : 0;
  const limit = (label ? 47 : 40) - artWidth - 4;
  const path = inline ? Math.min(layout.int(16, 21), limit - user - tag - gap.length - padding)
    : Math.min(layout.int(20, 26), 78 - artWidth - user - tag - gap.length - padding);
  const width = info ? user + path + gap.length + padding + tag : label.length;
  const textX = before ? artWidth + 1 : 0;
  const artX = before ? 0 : width + 1;
  for (const run of scene.runs) {
    run.x.offset += artX;
    if (run.end) run.end.offset += artX;
  }
  if (info) {
    const ink = filled ? { fg: 6, bg: 2 } : 2;
    scene.live(0, left(textX), width, [
      ...(label ? [{ text: label + ' ', ink: 3 }] : []),
      ...(filled ? [{ text: ' ', ink }] : []),
      ...(user ? [{ role: 'username', width: user, ink }] : []),
      ...(filled ? [{ text: ' ', ink }] : []),
      ...(gap ? [{ text: gap, ink: 1 }] : []),
      { role: 'directory', width: path, ink: 5 },
    ], { flow: inline });
  } else scene.text(0, left(textX), label, 5);
  const input = inline ? width + artWidth + 2 : 0;
  scene.text(height - 1, left(input), detail.pick(['›', '❯', '▸']), 4);
  scene.runs.at(-1).purpose = 'input';
  return { scene, cursor: input + 2, rightPrompt: '',
    program: { ...program, identity: { textX, width, artX, artWidth, input } } };
}
