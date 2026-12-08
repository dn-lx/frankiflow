import test from 'node:test';
import assert from 'node:assert/strict';
import { onReturn } from '../public/assets/on-return.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('one return to the tab reloads once, and a hidden tab not at all', async () => {
  const win = new EventTarget(), doc = new EventTarget();
  let calls = 0;
  onReturn(() => calls++, { win, doc, delay: 5 });

  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
  await wait(20);
  assert.equal(calls, 0);

  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  win.dispatchEvent(new Event('focus'));
  await wait(20);
  assert.equal(calls, 1);
});
