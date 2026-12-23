import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

test('home cleaning is no longer named anywhere on the website or in the admin',()=>{
  const files=readdirSync('public',{recursive:true}).map(String).filter(name=>/\.(html|js|css|xml|txt|json)$/.test(name)&&!name.endsWith('retired-services.js'));
  assert.ok(files.length>30);
  for(const name of files){
    const text=readFileSync(join('public',name),'utf8').replace(/Ferienwohnung(sreinigung)?/gi,'');
    assert.doesNotMatch(text,/wohnungsreinigung|home[- ]cleaning|['"]?wohnung['"]?\s*:/i,name);
  }
});
