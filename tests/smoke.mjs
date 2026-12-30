import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const input = process.argv[2];
assert(input, 'Pass the path to Konium demo/Demo.SchDoc');
const inspect = fileURLToPath(new URL('../scripts/inspect.mjs', import.meta.url));
const before = readFileSync(input);

function run(expected, ...filters) {
  const result = spawnSync(process.execPath, [inspect, input, '--json', ...filters],
    { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  assert.ifError(result.error);
  assert.equal(result.status, expected, result.stderr);
  return JSON.parse(result.stdout)[0];
}

const [page] = run(0, '--part', 'r1', '--pin', '1,2').sheets;
assert.equal(page.parts.length, 1);
const [resistor] = page.parts;
assert.equal(resistor.ref, 'R1');
assert.deepEqual(resistor.pins.map(p => [p.designator,p.net,p.state]).sort(),
  [['1','+3V3','linked'],['2','NetD1_A','linked']]);
const [net] = run(0, '--net', 'NetD1_A').sheets[0].nets;
assert(net.pins.some(p => p.part === 'D1' && p.pin === 'A'));
assert(net.pins.some(p => p.part === 'R1' && p.pin === '2'));
const partial = run(2, '--part', 'R1', '--pin', '1,999');
assert.deepEqual(partial.unmatched, ['pin=999']);
assert.equal(partial.sheets[0].parts[0].pins.length, 1);
assert(before.equals(readFileSync(input)), 'Demo input changed');
console.log('PASS: pins, network endpoints, unmatched queries and input integrity');
