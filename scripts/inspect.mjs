import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {ensureCli} from './runtime.mjs';
let cli;
const script = fileURLToPath(new URL('./sheet.js', import.meta.url));
const {values:opt, positionals:inputs} = parseArgs({allowPositionals:true,options:{
  part:{type:'string'}, pin:{type:'string'}, net:{type:'string'},
  json:{type:'boolean'}, all:{type:'boolean'}, help:{type:'boolean'}, runtime:{type:'boolean'}
}});
if(opt.help || (!inputs.length && !opt.runtime)){
  console.log('node inspect.mjs FILE.SchDoc|PROJECT.PrjPcb [...] [--part U1,R1] [--pin 1,2] [--net +3V3] [--all] [--json]');
  console.log('Use --runtime alone to prepare Node and Konium CLI and print their paths as JSON.');
  process.exit(opt.help ? 0 : 2);
}
function call(...args){
  const r=spawnSync(process.execPath,[cli,...args],{encoding:'utf8',windowsHide:true,maxBuffer:64<<20,timeout:90000});
  if(r.error) throw r.error;
  if(r.status!==0) throw Error((r.stderr||r.stdout||'Konium failed').slice(0,700));
  if(r.stderr.trim()) console.error(r.stderr.slice(0,700));
  return r.stdout;
}
function decode(log){
  const sheets=[];
  let size=null, data='';
  for(const line of log.split(/\r?\n/)){
    if(line.startsWith('BEGIN_KH ')){
      if(size!==null) throw Error('Incomplete sheet');
      size=Number(line.slice(9)); data='';
    } else if(line.startsWith('DATA_KH ')) data+=JSON.parse(line.slice(8));
    else if(line==='END_KH'){
      if(size!==data.length) throw Error('Truncated Konium data');
      sheets.push(JSON.parse(data)); size=null;
    }
  }
  if(size!==null || !sheets.length) throw Error('Missing or incomplete Konium output');
  return sheets;
}
const filters=['part','pin','net'].filter(k=>opt[k]!==undefined);
function inspect(input){
  const path=resolve(input);
  const info=call('info',path).trim();
  const summary=info.split(/\r?\n/).find(s=>s.startsWith('Schematic:'));
  if(!summary) throw Error('Missing schematic summary: '+info.slice(-400));
  const sheets=decode(call('run',path,script));
  const count=summary.match(/(\d+) sheets?\b/);
  if(count && Number(count[1])!==sheets.length) throw Error('Sheet count mismatch');
  const missing=new Set(filters.flatMap(k=>opt[k].split(',').map(v=>k+'='+v.trim().toUpperCase())));
  const matched=new Set();
  const result={path,summary,sheets:[]};
  for(const s of sheets){
    const nets=new Map(s.nets.map(n=>[n.name,n.pins]));
    const rows=[];
    const byUnit=Map.groupBy(s.parts,p=>JSON.stringify([p.ref,p.unit]));
    const repeated=[...byUnit.values()].filter(group=>group.length>1).map(([p])=>p.ref+'['+p.unit+']');
    for(const p of s.parts){
      const pins=[];
      for(const q of p.pins){
        const tags={part:[p.ref],pin:[q.designator,q.name,...q.name.split(/[^a-z0-9_]+/i)],net:[q.net]};
        const hits=filters.map(k=>tags[k].filter(Boolean).map(t=>k+'='+String(t).toUpperCase()).filter(t=>missing.has(t)));
        if(hits.some(a=>!a.length)) continue;
        hits.flat().forEach(t=>matched.add(t));
        const ends=nets.get(q.net)||[];
        const state=q.net===null?'no-net':!ends.some(e=>e.part===p.ref && e.pin===q.designator)?'unresolved':
          ends.length===1?'single-pin':'linked';
        pins.push({...q,state});
      }
      if(!filters.length||pins.length) rows.push({...p,pins});
    }
    const used=new Set(rows.flatMap(p=>p.pins.map(q=>q.net)));
    const sheet={name:s.name,symbols:s.parts.length,pinNets:s.nets.length,repeated};
    if(filters.length||opt.all) Object.assign(sheet,{parts:rows,nets:s.nets.filter(n=>!filters.length||used.has(n.name))});
    else sheet.refs=s.parts.map(p=>p.ref);
    result.sheets.push(sheet);
  }
  result.unmatched=[...missing].filter(t=>!matched.has(t));
  if(result.unmatched.length) process.exitCode=2;
  return result;
}
function show(r){
  console.log(r.path+'\n'+r.summary);
  for(const s of r.sheets){
    console.log(s.name,'symbols='+s.symbols,'pinNets='+s.pinNets);
    if(s.repeated.length) console.log('REPEATED ref[unit]',s.repeated.join(' '));
    if(s.refs){console.log(s.refs.join(' '));continue;}
    const nets=new Map(s.nets.map(n=>[n.name,n.pins]));
    for(const p of s.parts){
      console.log(p.ref+'['+p.unit+']',p.value??'unresolved '+p.comment,p.lib,p.footprint);
      for(const q of p.pins){
        const peers=(nets.get(q.net)||[]).filter(e=>e.part!==p.ref||e.pin!==q.designator);
        const names=peers.slice(0,10).map(e=>e.part+'-'+e.pin).join(' ');
        console.log(' ',q.designator,q.name,q.net??'-',q.state,names,peers.length>10?'+'+(peers.length-10):'');
      }
    }
  }
  if(r.unmatched.length) console.log('UNMATCHED',r.unmatched.join(' '));
}
try{
  if(Number(process.versions.node.split('.')[0])<22) throw Error('Node.js 22+ required. Use inspect.ps1 or inspect.sh.');
  if(opt.runtime && inputs.length) throw Error('Use --runtime without design files');
  for(const file of inputs) {
    if(!/\.(schdoc|prjpcb)$/i.test(file)||!existsSync(file)) throw Error('Expected existing .SchDoc or .PrjPcb: '+file);
  }
  cli=ensureCli();
  if(opt.runtime){
    const version=call('--help').split(/\r?\n/).find(s=>s.includes('Konium Designer'));
    if(!version) throw Error('Unexpected Konium CLI help output');
    console.log(JSON.stringify({node:process.execPath,nodeVersion:process.version,cli,version}));
    process.exit(0);
  }
  const results=inputs.map(inspect);
  if(opt.json) console.log(JSON.stringify(results));
  else results.forEach(show);
}catch(e){ console.error(e.message); process.exitCode=1; }
