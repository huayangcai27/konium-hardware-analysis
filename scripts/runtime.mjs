import {createHash, randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync, unlinkSync} from 'node:fs';
import {homedir} from 'node:os';
import {isAbsolute, join, resolve} from 'node:path';

const origin = 'https://konium.app/download/';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function download(url, limit) {
  const curl = process.platform === 'win32' ? join(process.env.SystemRoot,'System32','curl.exe') : 'curl';
  try {
    return execFileSync(curl, ['-q','-fsS','--proto','=https','--retry','2','--connect-timeout','15',
      '--max-time','120','--max-filesize',String(limit),url], {maxBuffer:limit,windowsHide:true,stdio:['ignore','pipe','pipe']});
  } catch(e) {
    throw Error('Unable to download '+url+' with curl: '+(e.stderr?.toString().trim() || e.message).slice(0,500));
  }
}

export function cliHash(html) {
  // The first digest on this page belongs to the browser app.
  const section = html.match(/<section\b[^>]*\bid=["']cli["'][^>]*>([\s\S]*?)<\/section>/i)?.[1];
  const hashes = section?.match(/\b[a-f0-9]{64}\b/gi);
  if (!section?.includes('konium-cli.mjs') || hashes?.length !== 1) {
    throw Error('Cannot identify a unique Konium CLI checksum on '+origin+'; no install performed.');
  }
  return hashes[0].toLowerCase();
}

function atomicWrite(file, bytes) {
  const temp = file+'.'+randomUUID();
  try {
    writeFileSync(temp,bytes,{flag:'wx',mode:0o600});
    renameSync(temp,file);
  } finally {
    if (existsSync(temp)) unlinkSync(temp);
  }
}

function localCli(){
  const file=new URL('./konium-path.txt',import.meta.url);
  if(!existsSync(file)) return;
  const path=readFileSync(file,'utf8').trim();
  if(!isAbsolute(path)) throw Error('konium-path.txt must contain an absolute path');
  return path;
}

export function ensureCli({home=process.env.KONIUM_SKILL_HOME || join(homedir(),'.konium-hardware-analysis'),
                           configured=process.env.KONIUM_CLI || localCli(), get=download}={}) {
  if (configured) {
    const file=resolve(configured);
    if(existsSync(file) && statSync(file).isFile()) return file;
    console.error('Configured Konium CLI not found. Using private Konium CLI.');
  }
  if (!isAbsolute(home)) throw Error('KONIUM_SKILL_HOME must be an absolute path');
  const file=join(home,'konium-cli.mjs');
  const checksum=file+'.sha256';
  if (existsSync(file) && existsSync(checksum) &&
      hash(readFileSync(file))===readFileSync(checksum,'utf8').trim()) return file;
  console.error('Installing private Konium CLI from '+origin);
  const expected=cliHash(get(origin,2<<20).toString('utf8'));
  const bytes=get(origin+'konium-cli.mjs',48<<20);
  if(hash(bytes)!==expected) throw Error('Konium CLI checksum mismatch. Download discarded; retry after the official files agree.');
  mkdirSync(home,{recursive:true,mode:0o700});
  atomicWrite(file,bytes);
  atomicWrite(checksum,expected+'\n');
  return file;
}
