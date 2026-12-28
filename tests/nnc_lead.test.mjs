import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {schema} from '../schema.mjs';
import {defaults} from '../model.mjs';
import {leadArgs,leadWords} from '../lead-model.mjs';
import {leadDefaults,settingsChecked,peakUA,thresholdUA,calculateLead,systemFields,systemSettingsChecked} from '../lead-model.mjs';
const lead={...defaults(schema.lead),mask:3},wave=defaults(schema.wave),waves={1:{config:{...wave},samples:[0,196]},2:{config:{...wave},samples:[0,98]}};
function system(){return {schema:1,kind:'nnc6521-system-settings',...Object.fromEntries(Object.entries(systemFields).map(([k,f])=>[k,defaults(f)])),duration_ms:500,lead_settings:{...leadDefaults}};}
test('system settings retain a ten-minute draft but reject larger durations',()=>{
 const s=system();s.duration_ms=600000;assert.equal(systemSettingsChecked(s).duration_ms,600000);
 s.duration_ms=600001;assert.throws(()=>systemSettingsChecked(s),/1–600000/);
});

test('Manual 1.9 capability: preserve nine legacy arguments; never silently drop low detection',()=>{
 const low={...lead,low:291,mode:2};
 assert.equal(leadDefaults.shared,'min');
 assert.equal(leadArgs(lead,{}).length,9);
 assert.deepEqual(leadArgs(low,{lead_low:true}),[3,240,240,2,2,2,2,1,1,291]);
 assert.throws(()=>leadArgs({...low,mode:0},{}),/低阈值/);
 assert.throws(()=>leadArgs(low,{lead_low:1}),/低阈值/);
 assert.equal(leadArgs({...low,mask:0},{}).length,9);
 assert.throws(()=>leadArgs({...low,low:4096},{lead_low:true}),/4095/);
 assert.throws(()=>calculateLead(low,{dynamic:true},waves),/仅低检测/);
 const result=calculateLead({...low,mode:0},{dynamic:true},waves);
 assert.equal(result.config.low,291);assert.equal(result.config.threshold,79);
 assert.deepEqual(leadWords([160,0,35,1]),{high:160,low:291});
 assert.deepEqual(leadWords([255,15]),{high:4095,low:null});
 for(const b of [[1],[1,2,3],[0,256],[1,2,null,4]])assert.throws(()=>leadWords(b));
});
test('old low-only files use threshold; other old modes use 16, without mutating inputs',()=>{
 for(const mode of [0,1,2]){
  const file=system();file.lead.mode=mode;delete file.lead.low;file.lead_settings.shared='max';
  const read=systemSettingsChecked(file);
  assert.equal(read.lead.low,mode===2?240:16);
  assert.equal(read.lead_settings.shared,'max');assert.ok(!('low' in file.lead));
  read.lead.low=0;assert.equal(systemSettingsChecked(read).lead.low,0);
 }
});
test('SR inverse resistance and unknown VDAC calibration',()=>{
 assert.equal(thresholdUA(2,1,null),null);assert.equal(thresholdUA(2,1,4.5),500);assert.equal(thresholdUA(2,33,4.5),500/33);assert.equal(thresholdUA(2,1,4.5,9),1000);
});
test('manual mode preserves raw registers and inputs',()=>{
 const before=JSON.stringify({lead,waves}),r=calculateLead(lead,{},{});assert.deepEqual(r.config,lead);assert.deepEqual(r.estimates,{1:null,2:null});assert.deepEqual(r.peaks,{});assert.equal(JSON.stringify({lead,waves}),before);
 assert.deepEqual(calculateLead(lead,{track_vdac:true},{1:waves[1],2:waves[2]}).config,lead);
});
test('dynamic shared threshold policies and start-channel masking',()=>{
 for(const [shared,threshold]of [['max',159],['min',79],['ch1',159],['ch2',79]]){const r=calculateLead(lead,{dynamic:true,shared},waves);assert.equal(r.config.threshold,threshold);assert.equal(r.config.vdac1,2);}
 const r=calculateLead(lead,{dynamic:true},waves,2);assert.equal(r.config.mask,2);assert.equal(r.config.threshold,79);assert.deepEqual(Object.keys(r.peaks),['2']);
});
test('dynamic VDAC uses each channel calibration and SR, retains untouched channel',()=>{
 const s={dynamic:true,track_vdac:true,sr1:1,sr2:33,lsb1:1,lsb2:1,ratio:20};
 const r=calculateLead(lead,s,waves);assert.equal(r.config.vdac1,18);assert.equal(r.config.vdac2,297);assert.equal(r.estimates[1],1000);assert.equal(r.estimates[2],500);
 const single=calculateLead(lead,s,waves,1);assert.equal(single.config.vdac2,lead.vdac2);
});
test('peak covers asymmetric disabled phase, shift, offset and gain',()=>{
 const c={...wave,asymmetric:1,gain:2,positiveShift:1,positiveOffset:3,negativeShift:2,negativeOffset:1},samples=[...Array(64).fill(40),...Array(64).fill(200)];
 assert.equal(peakUA({config:c,samples}),51*2*25.5);c.negativeEnabled=0;assert.equal(peakUA({config:c,samples}),23*2*25.5);
});
test('dynamic errors never clip or pretend an uncalibrated threshold exists',()=>{
 for(const s of [{},{lsb1:.000001,lsb2:1},{lsb1:1e6,lsb2:1},{lsb1:1,lsb2:1,offset1:1000}])assert.throws(()=>calculateLead(lead,{dynamic:true,track_vdac:true,...s},waves));
 assert.throws(()=>calculateLead({...lead,mask:0},{dynamic:true},waves),/未选中/);
 assert.throws(()=>calculateLead(lead,{dynamic:true},{1:waves[1]}),/CH2缺少/);
 assert.throws(()=>calculateLead(lead,{dynamic:true},{...waves,1:{config:wave,samples:[0]}}),/零电流/);
 assert.throws(()=>calculateLead(lead,{dynamic:true,shared:'ch1'},waves,2),/未参与/);
 assert.throws(()=>calculateLead({...lead,mask:1},{dynamic:true},{1:{config:{...wave,positiveShift:8,negativeShift:8},samples:[1]}}));
});
test('settings validate types, calibration, ranges; normalize optional blanks',()=>{
 for(const change of [{sr1:0},{sr2:-1},{sr1:true},{sr1:[]},{lsb1:NaN},{offset2:Infinity},{ratio:100},{ratio:0},{dynamic:'true'},{track_vdac:1},{shared:'invalid'},{offset1:-1},{sr1:1000001},{lsb1:' '}])assert.throws(()=>settingsChecked(change));
 assert.throws(()=>settingsChecked(null));assert.throws(()=>settingsChecked([]));assert.equal(settingsChecked({lsb1:''}).lsb1,null);assert.equal(settingsChecked({sr2:'33'}).sr2,33);
});
test('system export/import canonical Python keys and no waveform/permission state',()=>{
 const s=system();s.lead_settings={dynamic:true,track_vdac:true,sr1:33,lsb1:1,lsb2:2};s.waves=['ignored'];s.permit=true;
 const r=systemSettingsChecked(JSON.parse(JSON.stringify(s)));assert.equal(r.lead_settings.sr1,33);assert.equal(r.lead_settings.lsb1,1);assert.ok(!('waves'in r));assert.ok(!('permit'in r));assert.ok('threshold'in r.lvd);assert.ok('channel'in r.irq);
 const old=system();delete old.lead_settings;assert.deepEqual(systemSettingsChecked(old).lead_settings,leadDefaults);
 delete old.kind;old.waves=[{},{}];assert.equal(systemSettingsChecked(old).kind,'nnc6521-system-settings');
});
test('invalid system files rejected before applying, optional missing lead settings only',()=>{
 for(const modify of [s=>s.clock.divider=8,s=>s.duration_ms=0,s=>s.irq.channel=0,s=>s.lead_settings={lsb1:0},s=>delete s.begin,s=>s.kind='nnc6521-waveform']){const s=system();modify(s);assert.throws(()=>systemSettingsChecked(s));}
});
const reference=process.env.NNC_BRINGUP_PC??'';
test('Python original lead calculation differential parity',{skip:!reference||!existsSync(reference+'/lead_settings.py')},()=>{
 const cases=[];
 for(const shared of ['max','min','ch1','ch2'])for(const mask of [null,1,2,3,0])for(const sr2 of [1,33,10])for(const lsb of [null,.001,1,4.5,1e6]){
  cases.push({op:'lead',args:[lead,{dynamic:true,track_vdac:true,shared,sr2,lsb1:lsb,lsb2:lsb},waves,mask]});
 }
 for(const settings of [{},{dynamic:true},{dynamic:true,shared:'min'},{dynamic:false,track_vdac:true}])cases.push({op:'lead',args:[lead,settings,waves,null]});
 const p=spawnSync(process.env.PYTHON??'python',[fileURLToPath(new URL('nnc_wave_reference.py',import.meta.url)),reference],{input:JSON.stringify(cases),encoding:'utf8',maxBuffer:4e6});assert.equal(p.status,0,p.stderr);const expected=JSON.parse(p.stdout);
 cases.forEach((c,i)=>{let r,error;try{r=calculateLead(...c.args);}catch(e){error=e;}assert.equal(!error,expected[i].ok,`case ${i}: ${error?.message} / ${expected[i].error}`);if(!error)assert.deepEqual(r,expected[i].value,`case ${i}`);});
 const profile=JSON.parse(readFileSync(reference+'/profiles/system_defaults.json','utf8'));assert.equal(systemSettingsChecked(profile).kind,'nnc6521-system-settings');
 console.log(`Lead Python parity: ${cases.length} cases matched; original system_defaults.json imported`);
});
