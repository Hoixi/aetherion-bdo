// Offline preview of the real Discord party-card route. Never sends to Discord or reads the DB.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const assert = require('node:assert/strict');
function load(file, mocks = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX}}).outputText;
  const m = {exports: {}};
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, {filename: file})(name => name in mocks ? mocks[name] : require(name), m, m.exports);
  return m.exports;
}
(async () => {
  const ogPath = path.resolve('node_modules/next/dist/compiled/@vercel/og/index.node.js');
  // Test-only workaround for Next 14's Windows import.meta.url + path.join bug.
  const source = fs.readFileSync(ogPath, 'utf8').replace(/fileURLToPath\(join\(import\.meta\.url, "\.\.\/([^"]+)"\)\)/g, (_, name) => JSON.stringify(path.join(path.dirname(ogPath), name)));
  const {ImageResponse} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  const custom = load('src/lib/party-customization.ts');
  const icon = load('src/components/party-icon.tsx', {'@/lib/party-customization': custom});
  const war = {id: 1, title: '[Node War] Cuma', type: 'NODE_WAR', date: '2026-11-27T18:00:00Z', tier: 'T1', maxParticipants: 40, participants: [], parties: custom.PARTY_PRESETS.map((preset, i) => ({...preset, id: i + 1, isDefense: preset.role === 'DEFENSE', members: Array.from({length: 5}, (_, j) => ({userId: i * 5 + j + 1, asClass: null, user: {familyName: ['GreenFairyy', 'RylesGrey', 'PowérpuffGirls', 'Ryudexira', 'Xiuu'][j], class: 'Warrior', ap: 430, dp: 506, guild: {tag: 'AET', color: '#d4a030'}}}))}))};
  let captured;
  class PreviewImageResponse extends ImageResponse {
    constructor(element, options) {captured = element; super(element, options);}
  }
  const route = load('src/app/api/party-card/[warId]/route.tsx', {'next/og': {ImageResponse: PreviewImageResponse}, '@/components/party-icon': icon, '@/lib/party-customization': custom, '@/lib/prisma': {prisma: {war: {findUnique: async () => war}}}, '@/lib/classes': {getClassByID: () => null, getTypeName: () => 'Node War'}});
  const response = await route.GET(new Request('http://localhost'), {params: {warId: '1'}});
  const png = Buffer.from(await response.arrayBuffer());
  assert.equal(png.subarray(1,4).toString(), 'PNG');
  const elements = [];
  function visit(node) {if (!node || typeof node !== 'object') return; elements.push(node); const children = node.props?.children; (Array.isArray(children) ? children.flat(Infinity) : [children]).forEach(visit);}
  visit(captured);
  const images = elements.filter(el => el.type === 'img' && el.props.src.startsWith('data:image/svg+xml;base64,'));
  assert.equal(images.length, 8);
  for (let i = 0; i < images.length; i++) {
    const svg = Buffer.from(images[i].props.src.split(',')[1], 'base64').toString();
    assert.ok(svg.includes(war.parties[i].color));
    assert.ok(svg.includes('<path') || svg.includes('<circle') || svg.includes('<polygon') || svg.includes('<polyline') || svg.includes('<line'));
  }
  const output = process.argv[2] || path.join(require('node:os').tmpdir(), 'party-discord-preview.png');
  fs.mkdirSync(path.dirname(path.resolve(output)), {recursive: true}); fs.writeFileSync(output, png);
  console.log(`PASS: 8 preset SVGs and colors embedded in real party-card PNG (${png.length} bytes). Preview: ${path.resolve(output)}`);
})().catch(error => {console.error(String(error).slice(0, 2000)); process.exitCode = 1;});

