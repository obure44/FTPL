import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCaptaincyStorageKey,
  loadCaptaincySelection,
  saveCaptaincySelection,
} from '../src/captaincy.ts';

function createStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, value); },
  };
}

test('captain and vice-captain survive save and application reload', () => {
  const storage = createStorage();
  saveCaptaincySelection(storage, '@manager_one', { captainPlayerId: 33, viceCaptainPlayerId: 12 });
  // A fresh state initialization reads the saved pair just as a page reload does.
  assert.deepEqual(
    loadCaptaincySelection(storage, '@manager_one'),
    { captainPlayerId: 33, viceCaptainPlayerId: 12 }
  );
});

test('captain and vice-captain are isolated by manager account', () => {
  const storage = createStorage();
  saveCaptaincySelection(storage, '@manager_one', { captainPlayerId: 33, viceCaptainPlayerId: 12 });
  saveCaptaincySelection(storage, '@manager_two', { captainPlayerId: 8, viceCaptainPlayerId: 9 });
  assert.deepEqual(loadCaptaincySelection(storage, '@manager_one'), { captainPlayerId: 33, viceCaptainPlayerId: 12 });
  assert.deepEqual(loadCaptaincySelection(storage, '@manager_two'), { captainPlayerId: 8, viceCaptainPlayerId: 9 });
  assert.notEqual(getCaptaincyStorageKey('@manager_one'), getCaptaincyStorageKey('@manager_two'));
});

test('username matching is case-insensitive and whitespace-safe', () => {
  const storage = createStorage();
  saveCaptaincySelection(storage, '  @Manager_One ', { captainPlayerId: 33, viceCaptainPlayerId: 12 });
  assert.deepEqual(loadCaptaincySelection(storage, '@manager_one'), { captainPlayerId: 33, viceCaptainPlayerId: 12 });
});

test('invalid or corrupt saved values fall back without crashing', () => {
  const storage = createStorage();
  storage.setItem(getCaptaincyStorageKey('@manager_one'), '{bad json');
  assert.deepEqual(loadCaptaincySelection(storage, '@manager_one'), { captainPlayerId: 19, viceCaptainPlayerId: 21 });
  saveCaptaincySelection(storage, '@manager_two', { captainPlayerId: 7, viceCaptainPlayerId: 7 });
  assert.deepEqual(loadCaptaincySelection(storage, '@manager_two'), { captainPlayerId: 19, viceCaptainPlayerId: 21 });
});

test('a later save replaces the previous captain and vice-captain pair', () => {
  const storage = createStorage();
  saveCaptaincySelection(storage, '@manager_one', { captainPlayerId: 33, viceCaptainPlayerId: 12 });
  saveCaptaincySelection(storage, '@manager_one', { captainPlayerId: 8, viceCaptainPlayerId: 9 });
  assert.deepEqual(loadCaptaincySelection(storage, '@manager_one'), { captainPlayerId: 8, viceCaptainPlayerId: 9 });
});
