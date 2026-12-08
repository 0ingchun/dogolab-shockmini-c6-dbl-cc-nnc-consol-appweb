import test from 'node:test';
import assert from 'node:assert/strict';
import {userError,eventReason} from '../messages.mjs';
import {defaults,validateWave} from '../model.mjs';
import {schema} from '../schema.mjs';
import {generateFeatures,toTicks,timing,describeTiming} from '../wave-math.mjs';

test('firmware errors gain an action but retain the original diagnostic',()=>{
 for(const raw of ['BEGIN required','Stop output first','Output locked: ARM required','Apply waveform first','DCSET required for selected channels','Fixed current configured: use DCSTART or upload waveform','Chip fault present','SPI register readback mismatch; outputs disabled','IMUINIT required','Open a RAWARM session first','Unknown command or argument range/count']){
  const e=new Error(raw),text=userError(e);assert.match(text,/[\u3400-\u9fff]/);assert.ok(text.endsWith('技术信息：'+raw));assert.equal(e.message,raw);
 }
});
test('timeout warns about unknown execution; unknown errors never pretend stopped',()=>{
 assert.match(userError('START #42 应答超时（1500 ms）'),/不能确定设备是否已执行/);
 assert.match(userError('something_new'),/本提示不表示输出已停止/);
 assert.equal(userError('请重新上传该通道。'),'请重新上传该通道。');
});
test('browser cancellation, JSON mistakes and foreign firmware have specific next steps',()=>{
 assert.match(userError('No port selected by the user'),/取消选择/);
 assert.match(userError('Unexpected token x in JSON at position 0'),/不是有效的 JSON/);
 assert.match(userError('固件不匹配，拒绝操作'),/完整郊狼设备固件不能使用/);
 assert.match(userError('GATT operation failed'),/检查设备供电/);
});
test('events use readable causes and retain unknown reasons',()=>{
 assert.match(eventReason('heartbeat_timeout'),/心跳超时/);
 assert.match(eventReason('host_end'),/END/);
 assert.match(eventReason('hardware_reset'),/复位/);
 assert.match(eventReason('future_reason'),/future_reason/);
});
test('100 Hz sine at divide 128 explains frequency, points, clock and remedies',()=>{
 const c=defaults(schema.wave),p={frequency:100,count:128,peak:1000,phase:0},before=structuredClone(c);
 assert.throws(()=>generateFeatures(c,2000000,7,'正弦',p),e=>{
  for(const part of ['100 Hz','128 个点','61.035','5 ms','8.192 ms','降低频率','减少每半周点数','未发送命令'])assert.ok(e.message.includes(part),e.message);
  return true;
 });
 assert.deepEqual(c,before);
 assert.equal(generateFeatures(c,2000000,7,'正弦',{...p,count:64}).samples.length,64);
 assert.equal(generateFeatures(c,2000000,0,'正弦',p).samples.length,128);
});
test('too-slow sine gives opposite advice; time bounds include requested value',()=>{
 assert.throws(()=>generateFeatures(defaults(schema.wave),2000000,0,'正弦',{frequency:.0001,count:128,peak:1000,phase:0}),/提高频率或增加每半周点数/);
 assert.throws(()=>toTicks(5,8,1,65535,'正半周'),/设为 5 µs.*最短时间.*增加/);
 assert.throws(()=>toTicks(20,1,0,10,'死区'),/设为 20 µs.*最长时间.*缩短/);
});
test('amplitude error identifies human point, phase, actual value and cap',()=>{
 assert.throws(()=>validateWave({...defaults(schema.wave),gain:16},[255]),e=>{
  for(const part of ['第 1 个样点','索引 0','正半周','104040 µA','100000 µA','降低'])assert.ok(e.message.includes(part),e.message);
  assert.doesNotMatch(e.message,/positive|negative/);return true;
 });
});
test('timing summary makes intentional silence visible without changing timing',()=>{
 const c={...defaults(schema.wave),asymmetric:1,positiveTicks:8,negativeTicks:8,restTicks:20,silentTicks:19180};
 const t=timing(c,128,2000000,7),s=describeTiming(c,t,2000000,7,10000);
 assert.equal(t.silent_us,1227520);assert.equal(t.period_us,1294336);
 assert.match(s,/静默段 1.22752 s 内不输出波形/);assert.match(s,/÷ 128/);
});
