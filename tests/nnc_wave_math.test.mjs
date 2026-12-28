import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {schema} from '../schema.mjs';
import {defaults} from '../model.mjs';
import {timing,convertPhysical,generateFeatures,featureFields,previewRecords,carrierSegments,resample,drawSegment,editorShape,roundEven} from '../wave-math.mjs';
const base=defaults(schema.wave);
test('discharge rejection and empirical timings do not rewrite the requested period',async()=>{
 const {describeTiming}=await import('../wave-math.mjs');
 const {upload}=await import('../model.mjs');
 const bad={...base,dischargePositive:1,dischargeTicks:0};
 assert.throws(()=>timing(bad,2,2e6,0),/0x80/);
 for(const ch of [1,2])assert.throws(()=>upload(ch,bad,[0,1]),/0x80/);
 for(const [pos,neg,n,extra] of [[1,0,7,7],[0,1,0,64],[0,1,7,71],[1,1,0,128],[1,1,7,142]]){
  const c={...base,dischargePositive:pos,dischargeNegative:neg,dischargeTicks:n};
  const t=timing(c,2,2e6,0);
  assert.ok(describeTiming(c,t,2e6,0).includes('增加约 '+extra+' ticks'));
  assert.equal(t.period_us,timing(base,2,2e6,0).period_us);
 }
});
function params(name){return Object.fromEntries(featureFields[name].map(([k,,v,u])=>[k,v*(u==='mA'?1000:1)]));}
const request={time_mode:'phase',positive_us:200,negative_us:200,rest_us:10,phase_us:0,repetition_mode:'frequency',repetition:100,amplitude_ua:[1000]};
test('physical pulse generates nominal 1mA / 200us / 100Hz without changing inputs',()=>{
 const before=JSON.stringify(base),r=generateFeatures(base,2e6,0,'双相脉冲',params('双相脉冲'));
 assert.deepEqual(r.samples,[39]);assert.equal(r.config.positiveTicks,400);assert.equal(r.config.silentTicks,19180);
 assert.equal(timing(r.config,1,2e6,0).frequency_hz,100);assert.equal(JSON.stringify(base),before);assert.match(r.report,/误差/);
});
test('current scaling optional; asymmetric peaks independent; no impossible period or zero scaling',()=>{
 const c={...base,positiveShift:1,negativeOffset:2},r=convertPhysical(c,[0,20],2e6,0,{...request,amplitude_ua:null});
 assert.deepEqual(r.samples,[0,20]);assert.equal(r.config.positiveShift,1);assert.equal(r.config.negativeOffset,2);
 const a=generateFeatures(base,2e6,0,'非对称',params('非对称'));assert.equal(a.samples.length,128);assert.equal(a.samples[0],39);assert.equal(a.samples[64],20);
 assert.throws(()=>convertPhysical(base,[0],2e6,0,request),/全零/);
 assert.throws(()=>generateFeatures(base,2e6,0,'双相脉冲',{...params('双相脉冲'),frequency:1e6}),/目标周期/);
 assert.throws(()=>generateFeatures(base,2e6,0,'正弦',{...params('正弦'),frequency:NaN}),/有限/);
});
test('AM time/reference flags, bounded carrier detail, discharge reference',()=>{
 const r=generateFeatures(base,2e6,0,'AM 包络',params('AM 包络')),p=previewRecords(r.config,r.samples,2e6,0);
 assert.equal(p.timing.reference_only,true);assert.throws(()=>convertPhysical(r.config,r.samples,2e6,0,request),/周期定义/);
 assert.ok(carrierSegments(p.records,0,p.records[0].end_us,p.timing.alternating_us,0).length>0);
 assert.throws(()=>carrierSegments(p.records,0,p.timing.positive_us,.1,0),/载波过密/);
 assert.throws(()=>carrierSegments(p.records,0,100,10,5),/交变间隔/);
 assert.equal(timing({...base,dischargePositive:1,dischargeTicks:1},2,2e6,0).reference_only,true);
});
test('preview is chronological with rest/silent, addresses, shift and gain',()=>{
 const c={...base,positiveTicks:2,negativeTicks:4,restTicks:6,silentTicks:8,positiveShift:1,negativeOffset:1,gain:2};
 const {records:r,timing:t}=previewRecords(c,[0,10],2e6,0);
 assert.equal(r[1].current_ua,255);assert.equal(r[2].start_us,5);assert.equal(r[3].current_ua,-561);assert.equal(t.period_us,13);
});
test('editor shapes, resampling and fast reverse drags use Python rounding',()=>{
 assert.deepEqual([.5,1.5,2.5,3.5].map(roundEven),[0,2,2,4]);
 assert.deepEqual(resample([0,255],3),[0,128,255]);assert.deepEqual(resample([39],3),[39,39,39]);
 assert.deepEqual(editorShape('矩形脉冲',4,100,50),[100,100,0,0]);assert.deepEqual(editorShape('三角',5,100),[0,50,100,50,0]);
 const data=[0,0,0,0,0];drawSegment(data,[4,100],[0,0]);assert.deepEqual(data,[0,25,50,75,100]);assert.throws(()=>resample(data,129));
});

const reference=process.env.NNC_BRINGUP_PC??'';
test('differential parity against original Python Bringup algorithms',{skip:!reference||!existsSync(reference)},()=>{
 const cases=[];
 for(const source of [2e6,1234567])for(const divider of [0,1,4])for(const name of Object.keys(featureFields))for(const peak of [0,1000,4999]){
  const p={...params(name),peak,positive_peak:peak,negative_peak:peak/2};cases.push({op:'generate',args:[base,source,divider,name,p]});
 }
 for(const n of [4,7,32,127,128])for(const rise of [100,333.3,800])cases.push({op:'generate',args:[base,2e6,0,'三角',{...params('三角'),count:n,rise,fall:777.7}]});
 for(const positive_shape of ['矩形','半正弦','三角'])for(const negative_shape of ['矩形','半正弦','三角'])cases.push({op:'generate',args:[base,2e6,0,'非对称',{...params('非对称'),positive_shape,negative_shape}]});
 for(const depth of [0,25,50,99,100])for(const count of [7,32,127])cases.push({op:'generate',args:[base,2e6,0,'AM 包络',{...params('AM 包络'),depth,count}]});
 for(const amplitude_ua of [null,[0],[1000],[4999]])for(const time_mode of ['phase','point'])for(const repetition_mode of ['silent','period','frequency']){
  const c={...base,positiveShift:1,negativeOffset:1};cases.push({op:'convert',args:[c,[0,10,20,39],2e6,1,{...request,amplitude_ua,time_mode,repetition_mode,repetition:repetition_mode==='frequency'?50:10000}]});
 }
 for(const data of [[0],[0,1],[0,255],[0,21,45,22,0]])for(const n of [1,2,3,64,128])cases.push({op:'resample',args:[data,n]});
 cases.push({op:'draw',args:[Array(9).fill(0),[8,255],[0,0]]});
 for(const name of Object.keys(featureFields)){const r=generateFeatures(base,2e6,0,name,params(name));cases.push({op:'preview',args:[r.config,r.samples,2e6,0]});if(name==='AM 包络'){const p=previewRecords(r.config,r.samples,2e6,0);cases.push({op:'carrier',args:[p.records,0,p.timing.positive_us,p.timing.alternating_us,3]});}}
 cases.push({op:'generate',args:[base,2e6,0,'双相脉冲',{...params('双相脉冲'),frequency:1e6}]},{op:'convert',args:[base,[0],2e6,0,request]});
 const proc=spawnSync(process.env.PYTHON??'python',[fileURLToPath(new URL('nnc_wave_reference.py',import.meta.url)),reference],{input:JSON.stringify(cases),encoding:'utf8',maxBuffer:8e6});
 assert.equal(proc.status,0,proc.stderr);const expected=JSON.parse(proc.stdout);
 function near(a,b,path=''){if(typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),`${path}: ${a} != ${b}`);}else if(b&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(b))near(a[k],b[k],`${path}.${k}`);}else assert.equal(a,b,path);}
 cases.forEach(({op,args},i)=>{let actual,error;try{if(op==='generate'||op==='convert'){const r=(op==='generate'?generateFeatures:convertPhysical)(...args);actual={config:r.config,samples:r.samples};}else if(op==='preview')actual=previewRecords(...args);else if(op==='carrier')actual=carrierSegments(...args);else if(op==='resample')actual=resample(...args);else{actual=[...args[0]];drawSegment(actual,args[1],args[2]);}}catch(e){error=e;}
  assert.equal(!error,expected[i].ok,`case ${i} ${op}: JS ${error?.message}, PY ${expected[i].error}`);if(!error){if(actual?.samples)assert.deepEqual(actual.samples,expected[i].value.samples,`case ${i} sample codes`);near(actual,expected[i].value,`case ${i}`);}
 });console.log(`Python parity: ${cases.length} cases matched`);
});
