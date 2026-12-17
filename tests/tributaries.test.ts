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

test('the drawn Tisza reaches the Danube at its downstream end', () => {
  const end = parseSvgPathToPoints(tisza.svgPath!).at(-1)!;
  const danube = parseSvgPathToPoints(getElement('rio-danubio').svgPath!);
  const tolerance = 0.25;
  assert.ok(danube.slice(1).some((next, index) => {
    const start = danube[index];
    const dx = next.x - start.x;
    const dy = next.y - start.y;
    const fraction = ((end.x - start.x) * dx + (end.y - start.y) * dy) / (dx * dx + dy * dy);
    if (fraction < 0 || fraction > 1) return false;
    return Math.hypot(end.x - (start.x + dx * fraction), end.y - (start.y + dy * fraction)) <= tolerance;
  }), 'The downstream endpoint must be within 0.25 SVG units of the Danube');
});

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
