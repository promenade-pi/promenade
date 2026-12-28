import test from 'node:test';
import assert from 'node:assert/strict';
import { PM4PY_DEPS, pypiRequirement } from '../../src/worker/pyodide-shared.ts';

test('pm4py is installed at an exact version; unpinned packages keep their plain name', () => {
  assert.ok(PM4PY_DEPS.includes('pm4py'));
  assert.match(pypiRequirement('pm4py'), /^pm4py==\d+(\.\d+)+$/);
  assert.equal(pypiRequirement('graphviz'), 'graphviz');
  assert.equal(pypiRequirement('constructor'), 'constructor');
});
