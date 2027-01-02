import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSameDatabase } from '../scripts/same-database.mjs';

const data = name => `https://ep-${name}.apirest.c-9.eu-central-1.aws.neon.tech/frankiflow/rest/v1`;
const database = host => `postgresql://owner@ep-${host}.c-9.eu-central-1.aws.neon.tech/frankiflow?sslmode=require`;

test('the email function and the browser use the same Neon branch', () => {
  assert.doesNotThrow(() => assertSameDatabase(data('live-site-1'), database('live-site-1')));
  assert.doesNotThrow(() => assertSameDatabase(data('live-site-1'), database('live-site-1-pooler')));
});

test('a build with the database of another branch stops, without showing the address', () => {
  assert.throws(() => assertSameDatabase(data('live-site-1'), database('develop-site-2')), error => {
    assert.match(error.message, /different Neon branches/);
    assert.doesNotMatch(error.message, /postgresql|develop-site-2/);
    return true;
  });
});

test('a build without a usable database address stops', () => {
  assert.throws(() => assertSameDatabase(data('live-site-1'), undefined), /DATABASE_URL is not set/);
  assert.throws(() => assertSameDatabase(data('live-site-1'), 'not an address'), /different Neon branches/);
});
