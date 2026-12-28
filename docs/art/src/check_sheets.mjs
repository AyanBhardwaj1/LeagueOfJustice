// Checks every fighter sheet: one JSON block that parses, id/height/age match data/roster.json,
// signal row == palette[3], covers vocabulary, and that no two signal colours clash.
// usage: node docs/art/src/check_sheets.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const r=JSON.parse(fs.readFileSync(root+'/data/roster.json','utf8'));
const roster=Array.isArray(r)?r:(r.fighters||r.roster||Object.values(r));
const dir=root+'/docs/art/fighters/';
const hsv=h=>{const n=parseInt(h.slice(1),16),R=(n>>16)/255,G=(n>>8&255)/255,B=(n&255)/255;const mx=Math.max(R,G,B),mn=Math.min(R,G,B),d=mx-mn;let hu=0;if(d){if(mx===R)hu=60*(((G-B)/d)%6);else if(mx===G)hu=60*((B-R)/d+2);else hu=60*((R-G)/d+4);}if(hu<0)hu+=360;return {h:hu,s:mx?d/mx:0,v:mx};};
let bad=0; const sig={};
for(const f of roster){
  const p=dir+f.id+'.md'; if(!fs.existsSync(p)){console.log('MISSING',f.id);bad++;continue;}
  const s=fs.readFileSync(p,'utf8'); const m=[...s.matchAll(/```json\n([\s\S]*?)```/g)];
  if(m.length!==1){console.log(f.id,'json blocks:',m.length);bad++;continue;}
  let j; try{j=JSON.parse(m[0][1]);}catch(e){console.log(f.id,'PARSE',e.message);bad++;continue;}
  const errs=[];
  if(j.id!==f.id)errs.push('id');
  if(j.height_cm!==f.height)errs.push(`height ${j.height_cm}!=${f.height}`);
  if(j.age!==f.age)errs.push(`age ${j.age}!=${f.age}`);
  for(const k of ['build','skin','face','costume','palette','outline'])if(!(k in j))errs.push('no '+k);
  if(j.outline&&j.outline.length!==3)errs.push('outline!=3');
  const sigRow=s.match(/\| Signal \| `(#[0-9a-f]{6})`/i);
  if(!sigRow)errs.push('no signal row'); else if(sigRow[1].toLowerCase()!==j.palette[3].toLowerCase())errs.push(`signal row ${sigRow[1]} != palette[3] ${j.palette[3]}`);
  for(const c of j.costume||[]){ if(c.covers)for(const cv of c.covers)if(!['head','neck','torso','upper_arms','forearms','hands','legs','feet'].includes(cv))errs.push('cover '+cv); }
  const hexes=[...m[0][1].matchAll(/"#([0-9a-fA-F]+)"/g)].filter(x=>x[1].length!==6); if(hexes.length)errs.push('bad hex '+hexes.map(x=>x[1]));
  sig[f.id]=j.palette[3];
  console.log(errs.length?'FAIL':'ok  ',f.id.padEnd(18),j.height_cm,j.palette[3],errs.join('; ')); if(errs.length)bad++;
}
console.log('\nsignal clashes (hue<25 and |ds|<0.3 and |dv|<0.3; neutrals compare by value):');
const ids=Object.keys(sig); let cl=0;
for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){const A=hsv(sig[ids[a]]),B=hsv(sig[ids[b]]);
  const ds=Math.abs(A.s-B.s),dv=Math.abs(A.v-B.v); let dh=Math.abs(A.h-B.h); dh=Math.min(dh,360-dh);
  const neutral=A.s<0.1&&B.s<0.1; const clash=neutral?dv<0.3:(dh<25&&ds<0.3&&dv<0.3);
  if(clash){cl++;console.log('  CLASH',ids[a],sig[ids[a]],ids[b],sig[ids[b]],`dh=${dh.toFixed(0)} ds=${ds.toFixed(2)} dv=${dv.toFixed(2)}`);}}
console.log(cl?cl+' clashes':'no clashes'); console.log(bad?bad+' sheet problems':'all sheets ok');
for(const id of ids){const c=hsv(sig[id]);console.log(id.padEnd(18),sig[id],c.h.toFixed(0).padStart(4),c.s.toFixed(2),c.v.toFixed(2));}
