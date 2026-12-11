import test from 'node:test';
import assert from 'node:assert/strict';
import { retryRead } from '../public/assets/retry-read.js';

const answers=list=>{let calls=0;const query=async()=>list[Math.min(calls++,list.length-1)];return {query,calls:()=>calls}};

test('asks again after an empty or failed answer',async()=>{
  const q=answers([{data:[],error:null},{data:null,error:new Error('x')},{data:[1],error:null}]);
  assert.deepEqual((await retryRead(q.query,{delay:0})).data,[1]);
  assert.equal(q.calls(),3);
});

test('asks once when rows arrive',async()=>{
  const q=answers([{data:{role:'admin'},error:null}]);
  await retryRead(q.query,{delay:0});
  assert.equal(q.calls(),1);
});

test('returns the last answer when all attempts are empty',async()=>{
  const q=answers([{data:[],error:null}]);
  assert.deepEqual((await retryRead(q.query,{delay:0})).data,[]);
  assert.equal(q.calls(),3);
});
