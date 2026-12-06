import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

/**
 * The composition contract has one home: The rules in docs/film-direction.md and the measurable
 * thresholds in config/creative-principles.json `composition`. These tests keep the stage instructions,
 * the quality gates and the shot-author brief pointing at that home instead of restating it.
 */
const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const composition = async () => JSON.parse(await read('config/creative-principles.json')).composition;
const instructionFiles = ['agent/instructions.md', 'agent/subagents/script/instructions.md', 'agent/subagents/editing/instructions.md', 'agent/subagents/assets/instructions.md'];

test('the composition config holds every measurable threshold', async () => {
 const {home, thresholds: t} = await composition();
 assert.equal(home, 'docs/film-direction.md');
 assert.match(t.unit, /1080 px shorter frame side/);
 assert.equal(t.focalPoint.focalElementsPerFrame, 1);
 assert.ok(t.focalPoint.maxDistanceFromPowerPointPx > 0 && t.focalPoint.maxDistanceFromPowerPointPx <= 108);
 for (const kind of ['thirds', 'golden', 'centre']) assert.ok(t.focalPoint.powerPoints.some((p: string) => p.includes(kind)), kind);
 assert.ok(t.eyeTrace.maxUndeclaredTravelPx > 0);
 assert.equal(t.hierarchy.primaryToSecondaryMin, 2);
 assert.equal(t.hierarchy.secondaryToTertiaryMin, 1.5);
 assert.equal(t.overlap.maxUnlisted, 0);
 assert.deepEqual(t.overlap.between, ['type', 'card', 'logo', 'focal object']);
 assert.match(t.overlap.span, /entry and exit/);
 assert.equal(t.strings.endpointMaxPxFromNodeEdge, 2);
 assert.equal(t.strings.interiorCrossingsMax, 0);
 assert.equal(t.croppedType.max, 0);
 assert.deepEqual(t.croppedType.croppedBy, ['card', 'frame']);
 assert.deepEqual(t.storyboardCoverage, {shotsWithoutRowMax: 0, rowsWithoutPurposeMax: 0});
 assert.equal(t.emphasis.emphasisedWordsPerLineMax, 1);
});

test('the storyboard row and the visual language sheet carry what film-direction §7 asks for', async () => {
 const {storyboard, visualLanguageSheet: sheet} = await composition();
 assert.equal(storyboard.owner, 'script');
 for (const field of ['shot', 'frames', 'purpose', 'focal', 'hierarchy', 'template', 'colourRoles', 'contacts', 'allowedOverlaps', 'emphasis', 'eyeTrace', 'wireframe']) assert.ok(storyboard.rowFields.includes(field), field);
 assert.equal(sheet.typeScaleSizes, 3);
 assert.deepEqual(sheet.layoutTemplates, {min: 5, max: 6});
 for (const field of ['typeScale', 'layoutTemplates', 'elementVocabulary', 'contactRules', 'emphasisRule', 'motionAndMaterialPerAct']) assert.ok(sheet.fields.includes(field), field);
});

test('every film-direction section the config names exists under that section number', async () => {
 const {sections} = await composition(), doc = await read('docs/film-direction.md');
 for (const section of sections) {
  const [, number, title] = /^§(\d) (.+)$/.exec(section) ?? assert.fail(`malformed section ${section}`);
  const start = doc.indexOf(`\n## ${number}.`), end = doc.indexOf('\n## ', start + 1);
  assert.ok(start >= 0, `film-direction.md has no section ${number}`);
  assert.ok(doc.slice(start, end < 0 ? undefined : end).includes(title), section);
 }
});

test('script and editing point to the composition contract and no instruction file restates its values', async () => {
 const [root, script, editing] = await Promise.all(instructionFiles.slice(0, 3).map(read));
 for (const text of [script, editing]) {
  assert.match(text, /`config\/creative-principles\.json` `composition/);
  assert.match(text, /`docs\/film-direction\.md` §7/);
 }
 assert.match(script, /composed storyboard has one row per shot/);
 assert.match(editing, /`docs\/shot-author-brief\.md`/);
 assert.match(editing, /a numeric pass is not a composition pass/);
 assert.match(root, /exactly four agents/);
 assert.match(root, /visual language sheet \(`docs\/film-direction\.md` §7\)/);
 assert.match(root, /not a fifth agent/);
 for (const path of instructionFiles) assert.doesNotMatch(await read(path), /\d\s?×|\d\s?px\b|power point/i, path);
});

test('the shot-author brief and the quality gates carry the composition gate', async () => {
 const brief = await read('docs/shot-author-brief.md'), gates = await read('docs/quality-gates.md');
 assert.ok(brief.trimEnd().split('\n').length < 60);
 assert.match(brief, /-2\.\.\+2/);
 assert.match(brief, /`composition\.thresholds`/);
 for (const check of ['Focal point', 'Hierarchy', 'Contacts', 'Overlaps', 'Cropping', 'Emphasis']) assert.match(brief, new RegExp(`\\*\\*${check}:\\*\\*`));
 assert.match(gates, /^\| Composition \| .*`composition`.*\|$/m);
 assert.doesNotMatch(gates, /Unreadable focal hierarchy/);
});
