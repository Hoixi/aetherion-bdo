const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX}}).outputText;
  const module = {exports: {}};
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, {filename: file})(name => name in mocks ? mocks[name] : require(name), module, module.exports);
  return module.exports;
}
const custom = load('src/lib/party-customization.ts');
const {PartyIcon} = load('src/components/party-icon.tsx', {'@/lib/party-customization': custom});
const {renderToStaticMarkup} = require('react-dom/server');
const React = require('react');
let checks = 0;
function check(fn) {fn(); checks++;}
for (const preset of custom.PARTY_PRESETS) check(() => {assert.equal(custom.validateParty(preset), null); assert.equal(preset.capacity, 5); assert.ok(custom.ICON_IDS.includes(preset.icon));});
for (const bad of [{icon: '<svg/>'}, {color: 'red'}, {color: '#fff'}, {name: ''}, {name: ' '.repeat(4)}, {capacity: 0}, {capacity: 21}, {capacity: 5.5}, {role: 'INVALID'}, {description: 'a'.repeat(1001)}]) check(() => assert.ok(custom.validateParty(bad)));
check(() => assert.equal(custom.partyColor({color: 'invalid', isDefense: true}), '#4BB98B'));
check(() => assert.match(renderToStaticMarkup(React.createElement(PartyIcon, {icon: 'obsolete', color: '#579CE4'})), /lucide-swords/));
check(() => assert.match(renderToStaticMarkup(React.createElement(PartyIcon, {icon: 'obsolete', isDefense: true})), /lucide-shield/));
check(() => assert.match(renderToStaticMarkup(React.createElement(PartyIcon, {icon: 'constructor'})), /lucide-swords/));
let session = {user: {canManageWars: true}};
let current = {id: 7, warId: 3, capacity: 5, _count: {members: 4}};
let updateData, createdData, defense = false, mutations = 0;
const prisma = {
  party: {
    findFirst: async args => args.where.role ? (defense ? {id: 8} : null) : args.where.id ? current : null,
    update: async args => {mutations++; updateData = args.data; return {...current, ...args.data};},
    create: async args => {mutations++; createdData = args.data; return {...args.data, members: []};},
    deleteMany: async args => {mutations++; assert.deepEqual(args.where, {id: 7, warId: 3}); return {count: 1};},
    updateMany: async () => ({}), findUnique: async () => current,
  },
  partyMember: {findMany: async () => [], deleteMany: () => ({}), createMany: () => ({})},
  $transaction: async () => {mutations++;},
};
const mocks = {'next-auth': {getServerSession: async () => session}, '@/lib/auth': {authOptions: {}}, '@/lib/prisma': {prisma}, '@/lib/party-customization': custom};
const update = load('src/app/api/wars/[id]/parties/[partyId]/route.ts', mocks);
const create = load('src/app/api/wars/[id]/parties/route.ts', mocks);
const members = load('src/app/api/wars/[id]/parties/[partyId]/members/route.ts', mocks);
const ctx = {params: {id: '3', partyId: '7'}};
const req = body => new Request('http://localhost', {method: 'PUT', body: JSON.stringify(body)});
async function status(handler, body, expected) {const res = await handler(req(body),ctx); assert.equal(res.status,expected, await res.text()); checks++;}
(async () => {
  await status(update.PUT, {capacity: 3}, 400);
  await status(update.PUT, {icon: '<svg/>'}, 400);
  await status(update.PUT, {color: '#fff'}, 400);
  await status(members.PUT, {memberIds: [1,2,3,4,5,6]}, 400);
  await status(members.PUT, {memberIds: [1,1]}, 400);
  await status(members.PUT, {memberIds: 'invalid'}, 400);
  assert.equal(mutations,0);
  current = null; await status(update.PUT, {name: 'wrong war'}, 404); await status(members.PUT, {memberIds: [1]}, 404);
  current = {id: 7, warId: 3, capacity: 5, _count: {members: 4}};
  session = null; await status(update.PUT, {name: 'blocked'}, 403); await status(create.POST, {name: 'blocked'}, 403); await status(members.PUT, {memberIds: []}, 403);
  session = {user: {canManageWars: true}};
  defense = true; await status(update.PUT, {role: 'DEFENSE'}, 400); defense = false;
  await status(update.PUT, custom.PARTY_PRESETS[3], 200); assert.equal(updateData.icon, 'Crosshair'); assert.equal(updateData.isDefense,false);
  await status(create.POST, custom.PARTY_PRESETS[5], 201); assert.equal(createdData.isDefense,true); assert.equal(createdData.capacity,5);
  await status(create.POST, {name: 'Legacy',role:'MAIN'}, 201); assert.equal(createdData.capacity,20);
  await status(members.PUT, {memberIds: [1,2,3,4,5]}, 200);
  await status(update.DELETE, {}, 200);
  console.log(`${checks} party customization checks passed (validation, presets, fallback SVG, authorization, war scope, capacity, persistence payloads).`);
})().catch(error => {console.error(error); process.exitCode = 1;});
