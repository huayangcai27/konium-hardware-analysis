import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {cliHash,ensureCli} from '../scripts/runtime.mjs';

const bytes=Buffer.from('// test fixture');
const digest=createHash('sha256').update(bytes).digest('hex');
const html='<code>'+'0'.repeat(64)+'</code><section id="cli"><a href="konium-cli.mjs"></a><code>'+digest+'</code></section>';
const offline=()=>{throw Error('offline');};
function sandbox(t) {
  const home=mkdtempSync(join(tmpdir(),'konium test-'));
  t.after(()=>rmSync(home,{force:true,recursive:true}));
  return {home,configured:'',get:offline};
}

test('only the CLI checksum is accepted',()=>{
  assert.equal(cliHash(html),digest);
  for(const invalid of [html.replace('id="cli"','id="app"'),html.replace(digest,''),
    html.replace('</section>',' '+digest+'</section>')]) assert.throws(()=>cliHash(invalid),/checksum/);
});

test('configured CLI is reused without network or modification',t=>{
  const options=sandbox(t);
  const configured=join(options.home,'existing.mjs');
  writeFileSync(configured,bytes);
  assert.equal(ensureCli({...options,configured}),configured);
  assert.deepEqual(readFileSync(configured),bytes);
});

test('first install, offline reuse, stale config and damaged cache recovery',t=>{
  const options=sandbox(t);
  const urls=[];
  const get=url=>{urls.push(url);return url.endsWith('/') ? html : bytes;};
  const file=ensureCli({...options,get,configured:join(options.home,'missing.mjs')});
  assert.deepEqual(urls,['https://konium.app/download/','https://konium.app/download/konium-cli.mjs']);
  assert.equal(ensureCli(options),file);
  writeFileSync(file,'broken');
  assert.throws(()=>ensureCli(options),/offline/);
  assert.equal(ensureCli({...options,get}),file);
  assert.deepEqual(readFileSync(file),bytes);
});

test('network errors and mismatched downloads leave no runnable file',t=>{
  const options=sandbox(t);
  assert.throws(()=>ensureCli(options),/offline/);
  const get=url=>url.endsWith('/') ? html : Buffer.from('bad payload');
  assert.throws(()=>ensureCli({...options,get}),/mismatch/);
  assert(!existsSync(join(options.home,'konium-cli.mjs')));
});
