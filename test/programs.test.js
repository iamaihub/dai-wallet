const test = require('node:test');
const assert = require('node:assert/strict');
const { programLaunchNote, datasetMetadata } = require('../src/services/programs.js');

test('a missing Unreal binary is a note with the version', () => {
  assert.deepEqual(programLaunchNote({ need: 'unreal', version: '5.4', ok: false }), {
    kind: 'unreal',
    version: '5.4',
  });
  assert.equal(programLaunchNote({ ok: true, opened: true }), null);
});

test('dataset metadata is a node path and never file bytes', () => {
  const body = datasetMetadata({
    path: '/var/dai/contacts.csv',
    title: 'contacts',
    description: 'people',
    sensitivity: 'leased',
    id: 'contacts',
    columns: ['name'],
  });
  assert.equal(body.path, '/var/dai/contacts.csv');
  assert.equal(body.sensitivity, 'leased');
  assert.equal(body.id, 'contacts');
  assert.deepEqual(Object.keys(body).sort(), ['columns', 'description', 'id', 'path', 'sensitivity', 'title']);
  assert.equal('bytes' in body, false);
  assert.equal('content' in body, false);
  assert.throws(() => datasetMetadata({ path: '/tmp/a', title: 'a', sensitivity: 'secret' }));
});
