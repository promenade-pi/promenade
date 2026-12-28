import test from 'node:test';
import assert from 'node:assert/strict';
import { repairArtifact, toJson } from '../../src/host/data/catalogJson.ts';

const dfg = () => ({
  activities: ['a', 'b'],
  edges: Uint32Array.of(0, 1, 7, 1, 1, 2), starts: Uint32Array.of(0, 7),
  ends: new Uint32Array(0), counts: Uint32Array.of(7, 9), stats: { cases: 7 },
});
const plain = {
  activities: ['a', 'b'], edges: [0, 1, 7, 1, 1, 2], starts: [0, 7], ends: [], counts: [7, 9], stats: { cases: 7 },
};
const artifact = (type: string, value: unknown): any => ({ id: 'x', type, storage: { kind: 'inline', value } });

test('typed arrays are saved as lists', () => {
  assert.deepEqual(JSON.parse(toJson(dfg())), plain);
  assert.equal(toJson({ a: [1], b: null }, 2), JSON.stringify({ a: [1], b: null }, null, 2));
});

test('a DFG saved as index-keyed objects gets its lists back', () => {
  const old = JSON.parse(JSON.stringify(dfg()));
  assert.equal(old.edges.length, undefined);
  assert.deepEqual(repairArtifact(artifact('DFG', old)).storage.value, plain);
  const wrapped = { result: JSON.parse(JSON.stringify(dfg())), activities: [] };
  assert.deepEqual(repairArtifact(artifact('DFG', wrapped)).storage.value.result, plain);
});

test('nothing else is touched', () => {
  assert.deepEqual(repairArtifact(artifact('DFG', structuredClone(plain))).storage.value, plain);
  assert.equal(repairArtifact(artifact('DFG', null)).storage.value, null);
  const histogram = { edges: { 0: 3, 1: 4 } };
  assert.deepEqual(repairArtifact(artifact('Survey', structuredClone(histogram))).storage.value, histogram);
});
