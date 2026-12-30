// Konium sheet runtime. Keep each log line below the CLI limit.
const parts = sheet.parts.map(p => ({
  id:p.id, ref:p.designator, unit:p.unit, lib:p.libRef, footprint:p.footprint,
  comment:p.comment, value:p.comment.startsWith('=') ? p.parameter(p.comment.slice(1)) ?? null : p.comment,
  parameters:p.parameters, pins:p.pins
}));
const nets = sheet.nets.map(name => ({name, pins:sheet.net(name).pins}));
const data = JSON.stringify({name:sheet.name,parts,nets});
print('BEGIN_KH', data.length);
for(let i=0; i<data.length; i+=8000) print('DATA_KH', JSON.stringify(data.slice(i,i+8000)));
print('END_KH');
