import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATEGORY_INFO, GEO_ELEMENTS } from '../src/data/geographyData';
import { buildGeographyFiles } from '../src/utils/exportGeography';
import { availableRiverParents, inheritRiverSlopes, migrateStoredElements } from '../src/utils/riverRelations';
import { parseSvgPathToPoints } from '../src/utils/vectorEditorUtils';

const europeanReceivers = {
  'afl-tisza': 'rio-danubio',
  'afl-sava': 'rio-danubio',
  'afl-drava': 'rio-danubio',
  'afl-prut': 'rio-danubio',
  'afl-esla': 'rio-duero',
  'afl-pisuerga': 'rio-duero',
  'afl-oka': 'rio-volga',
  'afl-donets': 'rio-don',
};

function getElement(id: string) {
  const element = GEO_ELEMENTS.find(candidate => candidate.id === id);
  assert.ok(element, id);
  return element;
}

// The installed catalogue contains direct tributaries. Add a second level for editor tests.
const tisza = getElement('afl-tisza');
const upstream = { ...tisza, id: 'test-afluente-tisza', name: 'Afluente de prueba del Tisza', parentRiverId: tisza.id };
const nestedCatalogue = [...GEO_ELEMENTS, upstream];

test('European tributaries have the expected receivers and valid paths', () => {
  const tributaries = GEO_ELEMENTS.filter(element => element.category === 'afluentes');
  assert.deepEqual(Object.fromEntries(tributaries.map(element => [element.id, element.parentRiverId])), europeanReceivers);
  assert.ok(CATEGORY_INFO.afluentes);
  assert.equal(new Set(GEO_ELEMENTS.map(element => element.id)).size, GEO_ELEMENTS.length);

  for (const element of tributaries) {
    assert.ok(element.parentRiverId, element.name);
    const parent = getElement(element.parentRiverId);
    assert.equal(parent.category, 'rios', parent.name);
    assert.equal(element.vertiente, parent.vertiente, element.name);
    assert.equal(element.svgType, 'polyline', element.name);
    assert.match(element.svgPath ?? '', /^M/, element.name);
    assert.ok(parseSvgPathToPoints(element.svgPath!).length >= 3, element.name);
  }
});

for (const [tributaryId, receiverId] of Object.entries(europeanReceivers)) {
  const tributary = getElement(tributaryId);
  const receiver = getElement(receiverId);

  test(`${tributary.name} shares its downstream endpoint with ${receiver.name}`, () => {
    // Each M starts a separate line. A jump between two lines is not part of the river.
    const outlet = tributary.svgPath!.split(/(?=M)/).at(-1)!;
    const downstream = parseSvgPathToPoints(outlet);
    assert.ok(downstream.length >= 2, 'The outlet must contain a line');
    const mouth = downstream.at(-1)!;
    const receiverSections = receiver.svgPath!.split(/(?=M)/).map(parseSvgPathToPoints);
    const sharesVertex = receiverSections.some(section => section.length >= 2 &&
      section.some(point => point.x === mouth.x && point.y === mouth.y));
    assert.ok(sharesVertex, `The receiver must have a drawn vertex at (${mouth.x}, ${mouth.y})`);
  });
}

test('upgrades old saves without losing edits, and respects deletions after migration', () => {
  const legacy = GEO_ELEMENTS
    .filter(element => element.category !== 'afluentes')
    .map(element => ({ ...element, name: `Editado ${element.name}` }));
  const migrated = migrateStoredElements(legacy, GEO_ELEMENTS);
  assert.deepEqual(migrated.filter(element => element.category === 'afluentes').map(element => element.id).sort(),
    Object.keys(europeanReceivers).sort());
  assert.equal(migrated.find(element => element.id === 'rio-danubio')?.name, 'Editado Danubio');

  const afterDelete = migrated.filter(element => element.id !== tisza.id);
  assert.deepEqual(migrateStoredElements({ version: 3, elements: afterDelete }, GEO_ELEMENTS), afterDelete);

  const withoutVolga = migrateStoredElements(legacy.filter(element => element.id !== 'rio-volga'), GEO_ELEMENTS);
  assert.ok(!withoutVolga.some(element => element.id === 'rio-volga' || element.id === 'afl-oka'));
});

test('a receiver cannot be itself or a descendant', () => {
  const candidates = availableRiverParents(nestedCatalogue, tisza.id);
  assert.ok(!candidates.some(element => element.id === tisza.id));
  assert.ok(!candidates.some(element => element.id === upstream.id));
  assert.ok(candidates.some(element => element.id === 'rio-danubio'));
});

test('exports include the tributary category, geometry and receiver', () => {
  const [catalogue, vectors] = buildGeographyFiles(GEO_ELEMENTS);
  assert.match(catalogue.content, /"id": "afl-tisza"[^}]*"category": "afluentes"[^}]*"parentRiverId": "rio-danubio"/);
  assert.ok(vectors.content.includes(`"afl-tisza": ${JSON.stringify(tisza.svgPath)}`));
});

test('changing a receiver updates the slope of indirect tributaries too', () => {
  const updated = nestedCatalogue.map(element =>
    element.id === 'rio-danubio' ? { ...element, vertiente: 'atlantico' as const } : element);
  const result = inheritRiverSlopes(updated, 'rio-danubio');
  assert.equal(result.find(element => element.id === tisza.id)?.vertiente, 'atlantico');
  assert.equal(result.find(element => element.id === upstream.id)?.vertiente, 'atlantico');
  assert.equal(result.find(element => element.id === 'afl-oka')?.vertiente, getElement('afl-oka').vertiente);
  assert.equal(updated.find(element => element.id === upstream.id)?.vertiente, upstream.vertiente);
});

test('export rejects missing receivers and circular tributary relations', () => {
  const missing = GEO_ELEMENTS.map(element =>
    element.id === tisza.id ? { ...element, parentRiverId: 'missing-river' } : element);
  assert.throws(() => buildGeographyFiles(missing), /Río receptor inválido/);

  const circular = nestedCatalogue.map(element =>
    element.id === tisza.id ? { ...element, parentRiverId: upstream.id } : element);
  assert.throws(() => buildGeographyFiles(circular), /relación circular/);
});
