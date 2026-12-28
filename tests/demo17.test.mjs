import test from 'node:test';
import assert from 'node:assert/strict';
import {schema} from '../schema.mjs';
import {defaults} from '../model.mjs';
import {currentUpload,calibratedReceipt,currentSettings,validateCurrentWave,modelPeak} from '../current-model.mjs';
import {chooseClock,retime,preparation,TimingConstraintError} from '../clock-planner.mjs';
import {generateFeatures} from '../wave-math.mjs';
import {channelFileChecked} from '../channel-model.mjs';
const wave=()=>({schema:1,kind:'nnc6521-waveform',config:defaults(schema.wave),samples:[0,255],current:{mode:'factory',target_ua:5000,allow_clipping:false}});
test('calibrated upload is explicit and rejects zero shapes before sending',()=>{
 const w=wave();assert.deepEqual(currentUpload(1,w).at(-1),['CALAPPLY',1,2,5000,0,0]);
 w.current.mode='compatible';w.current.allow_clipping=true;assert.deepEqual(currentUpload(2,w).at(-1),['CALAPPLY',2,2,5000,1,1]);
 w.samples=[0];assert.equal(validateCurrentWave(w.config,w.samples,w.current),5000);assert.throws(()=>currentUpload(1,w),/全零/);
 w.current.mode='raw';assert.deepEqual(currentUpload(1,w).at(-1),['APPLY',1,1]);
});
test('current metadata cannot silently enable fallback or clipping',()=>{
 for(const c of [{mode:'unknown'},{target_ua:999},{target_ua:100001},{allow_clipping:1}])assert.throws(()=>currentSettings(c));
 const w=wave();w.config.positiveShift=1;assert.throws(()=>currentUpload(1,w),/移位/);
});
test('receipt validates source, modeled peak and clipping; imports discard board confirmation',()=>{
 const w=wave(),r={ok:true,channel:1,calibrated:true,samples:[0,200],gain:1,coefficient_na:25000,peak_ua:5000,source:1,clipped:false,modeled_peak_na:5000000};
 const confirmed=calibratedReceipt(w,r);assert.equal(modelPeak(confirmed),5000);assert.equal(channelFileChecked(confirmed).model,undefined);
 for(const bad of [{source:3,calibrated:false},{clipped:true},{modeled_peak_na:1},{gain:3},{samples:[0,256]},{calibrated:false}])assert.throws(()=>calibratedReceipt(w,{...r,...bad}));
 w.current.mode='compatible';assert.equal(calibratedReceipt(w,{...r,source:3,calibrated:false}).model.source,3);
});
test('automatic clock searches timing failures only and retimes the other channel',()=>{
 const base=defaults(schema.wave),params={frequency:100,count:128,peak:1000,phase:0};
 const p=chooseClock(d=>generateFeatures(base,2e6,d,'正弦',params),2e6,7,true,base);
 assert.equal(p.divider,0);assert.equal(p.peer.positiveTicks,base.positiveTicks*128);
 assert.throws(()=>chooseClock(()=>{throw Error('current invalid');},2e6,7),/current invalid/);
 assert.throws(()=>chooseClock(d=>generateFeatures(base,2e6,d,'正弦',params),2e6,7,false),/当前分频不可用/);
 assert.throws(()=>chooseClock(d=>{if(d===7)throw new TimingConstraintError('time');return {config:base};},2e6,7,true,{...base,dischargePositive:1}),/放电/);
});
test('retiming rounds without silently zeroing nonzero phase or gaps',()=>{
 const c=defaults(schema.wave);c.phaseDelayTicks=1;c.silentTicks=1;
 const p=retime(c,0,7);assert.equal(p.config.phaseDelayTicks,1);assert.equal(p.config.silentTicks,1);assert.ok(p.rounding.length);
 assert.throws(()=>retime({...c,positiveTicks:65535},7,0),TimingConstraintError);
});
test('initialization planning is lazy and never arms or starts output',()=>{
 const b=defaults(schema.begin),clock={divider:0,output:0};
 const first=preparation(b,clock,false,null,null);assert.deepEqual(first.map(x=>x[0]),['BEGIN','CALINFO','CLOCK']);
 const args=first[0].slice(1);assert.deepEqual(preparation(b,clock,true,args,[0,0]),[]);
 assert.deepEqual(preparation(b,{divider:2,output:0},true,args,[0,0]),[['CLOCK',2,0]]);
 assert.equal(preparation({...b,sourceHz:b.sourceHz+1},clock,true,args,[0,0])[0][0],'BEGIN');
});
test('normalized physical generator preserves asymmetric target ratio, independent of raw 25.5 model',()=>{
 const p=generateFeatures(defaults(schema.wave),2e6,0,'非对称',{positive:200,negative:400,rest:10,frequency:100,phase:0,positive_peak:5000,negative_peak:2500,normalized_current:true});
 assert.equal(Math.max(...p.samples.slice(0,64)),255);assert.equal(Math.max(...p.samples.slice(64)),128);assert.equal(p.config.gain,1);
 assert.match(p.report,/芯片系数/);
});
