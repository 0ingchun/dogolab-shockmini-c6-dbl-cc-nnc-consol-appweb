import test from 'node:test';
import assert from 'node:assert/strict';
import {fixedPlan,fixedDuration,fixedPolarity,fixedDurationLimit} from '../fixed-model.mjs';
import {channelFileChecked,effectiveWave} from '../channel-model.mjs';
import {validateWave,defaults} from '../model.mjs';
import {schema} from '../schema.mjs';
test('fixed nominal quantization floors every integer uA and chooses closest available code',()=>{
 for(let ua=0;ua<=100000;ua++){
  if(ua>0&&ua<26){assert.throws(()=>fixedPlan(ua));continue;}
  const p=fixedPlan(ua);assert.ok(p.na<=ua*1000);assert.equal(p.na,p.code*p.gain*25500);
  for(const g of [1,2,4,8,16])assert.ok(Math.min(255,Math.floor(ua*1000/(g*25500)))*g*25500<=p.na);
 }
 assert.deepEqual(fixedPlan(1000),{ua:1000,code:39,gain:1,na:994500});
 assert.equal(fixedPlan(100000).na,99960000);
});
test('fixed inputs and duration reject invalid values, do not infer units',()=>{
 for(const v of ['',-1,'1.5','NaN','Infinity','1e3','0x10',100001,null,undefined])assert.throws(()=>fixedPlan(v));
 for(const v of ['',0,-1,600001,1.5,'1e3',NaN])assert.throws(()=>fixedDuration(v));
 assert.equal(fixedDuration('600000'),600000);assert.equal(fixedDuration('30001'),30001);assert.equal(fixedDuration(1),1);
});
test('polarity is an explicit choice, not signed magnitude or truthiness',()=>{
 for(const v of [0,'0',1,'1'])assert.equal(fixedPolarity(v),Number(v));
 for(const v of ['',null,undefined,true,false,-1,2,'positive','-1'])assert.throws(()=>fixedPolarity(v));
});
test('fixed plateau budget follows shared clock, includes margin and existing 30s cap',()=>{
 assert.equal(fixedDurationLimit(2000000,0),3894);assert.equal(fixedDurationLimit(2000000,3),30000);
 assert.equal(fixedDurationLimit(10000000,0),698);assert.equal(fixedDurationLimit(1,7),30000);
 for(const pair of [[0,0],[2000000,8],[10000001,0],[NaN,0],[2000000,0.5]])assert.throws(()=>fixedDurationLimit(...pair));
});

test('continuous capability lifts fixed duration only for explicitly supported firmware',()=>{
 for(const divider of [0,3,7])assert.equal(fixedDurationLimit(2000000,divider,{dc_continuous:1,fixed_max_duration_ms:600000}),600000);
 for(const caps of [undefined,{}, {dc_continuous:1},{dc_continuous:1,fixed_max_duration_ms:600001},{fixed_max_duration_ms:600000}])assert.equal(fixedDurationLimit(2000000,0,caps),3894);
});
test('fixed files roundtrip and effective samples describe actual configured half-cycle',()=>{
 for(const polarity of [0,1])for(const ua of [0,26,1000,100000]){
  const file={schema:1,kind:'nnc6521-fixed-current',microamps:ua,polarity};
  assert.deepEqual(channelFileChecked(JSON.parse(JSON.stringify(file))),file);
  const w=effectiveWave(file),p=fixedPlan(ua);
  assert.equal(validateWave(w.config,w.samples),p.na/1000);
  assert.equal(w.samples.length,128);assert.ok(w.samples.every(x=>x===p.code));
  assert.equal(w.config.positiveEnabled,1-polarity);assert.equal(w.config.negativeEnabled,polarity);
  for(const key of ['sourceBEnabled','restTicks','silentTicks','asymmetric','alternating','dischargeTicks','positiveOffset','negativeOffset'])assert.equal(w.config[key],0);
 }
 const ordinary={schema:1,kind:'nnc6521-waveform',config:defaults(schema.wave),samples:[0,39]};assert.deepEqual(channelFileChecked(ordinary),ordinary);
 for(const file of [null,{}, {...ordinary,schema:2},{schema:1,kind:'nnc6521-fixed-current',microamps:1000,polarity:2}])assert.throws(()=>channelFileChecked(file));
});
