import * as currentModel from '../current-model.mjs';
import {preparation} from '../clock-planner.mjs';
// Execute the actual UI handlers with a minimal DOM and fake client. No hardware.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {schema} from '../schema.mjs';
import * as model from '../model.mjs';
import * as leadModel from '../lead-model.mjs';
import * as fixedModel from '../fixed-model.mjs';
import * as channelModel from '../channel-model.mjs';
import * as messages from '../messages.mjs';

async function setup(){
 const nodes=new Map();
 class Element {
  constructor(){this.children=[];this.dataset={};this.value='';this.checked=false;this.classList={toggle(){}};}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  querySelectorAll(){return this.children.flatMap(x=>x.children??[]).filter(x=>x instanceof Element);}
  add(option){this.children.push(option);} addEventListener(){} setAttribute(){}
  click(){return this.onclick?.();}
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
 const starts=[1,2,3,4].map(mode=>{const e=new Element();e.dataset.start=String(mode);return e;});
 const document={getElementById:get,createElement:tag=>Object.assign(new Element(),{tagName:tag.toUpperCase()}),createTextNode:s=>s,
  querySelectorAll:s=>s==='[data-start]'?starts:[]};
 let client;
 class Client {
  constructor(){client=this;this.connected=true;this.commands=[];this.initialized=0;}
  async request(cmd,...args){this.commands.push([cmd,...args]);if(this.onRequest)await this.onRequest(cmd,args);if(this.reject===cmd){this.reject=null;throw Error('rejected');}
   if(cmd==='BEGIN'){this.initialized=1;this.source=args[1];this.divider=0;this.dc={};}if(cmd==='END')this.initialized=0;
   if(cmd==='CLOCK'){this.divider=args[0];this.dc={};}
   if(['WRESET','WAVE','DATA','APPLY'].includes(cmd)&&this.dc)delete this.dc[args[0]];
   if(cmd==='DCSET'||cmd==='DCLOAD'){if(cmd==='DCSET'&&this.divider!==7)this.dc={};this.dc??={};this.pol??={};this.dc[args[0]]=args[1];this.pol[args[0]]=args[2]??0;if(cmd==='DCSET')this.divider=7;}
   if(cmd==='DCSTATUS')return {ok:true,dc_continuous:this.hello?.dc_continuous,divider:this.divider,max_duration_ms:fixedModel.fixedDurationLimit(this.source,this.divider,this.hello),configured1:1 in (this.dc??{})?1:0,configured2:2 in (this.dc??{})?1:0,target_ua1:this.dc?.[1],target_ua2:this.dc?.[2],polarity1:this.pol?.[1]??0,polarity2:this.pol?.[2]??0};
   return {ok:true,initialized:this.initialized,raw:0,source_hz:this.source,divider:this.divider};
  }
  end(){return this.request('END');}
 }
 get('reg-select').value='0';get('duration').value='500';get('divider').value='0';get('us').value='100';
 for(const ch of [1,2]){get(`samples-${ch}`).value='0, 0';get(`current-mode-${ch}`).value='raw';get(`current-target-${ch}`).value='5000';}
 const context=vm.createContext({schema,preparation,...currentModel,attachExtended:()=>({render(){}}),...model,...leadModel,...fixedModel,...channelModel,...messages,Client,Usb:class{},Ble:class{},document,attachWaveTools:()=>({refresh(){}}),attachBoardPanel:()=>({render(){},reset(){}}),
  Option:class{constructor(text,value){this.text=text;this.value=value;}},window:{addEventListener(){}},navigator:{},isSecureContext:true,
  confirm:()=>true,performance,setTimeout,clearInterval,Blob,URL});
 const source=await readFile(new URL('../app.mjs',import.meta.url),'utf8');
 const leadSource=await readFile(new URL('../lead-ui.mjs',import.meta.url),'utf8');
 vm.runInContext(leadSource.replace(/^import .*;\r?\n/gm,'').replace('export function attachLeadSettings','function attachLeadSettings'),context);
 const legacySource=await readFile(new URL('../legacy-fixed-ui.mjs',import.meta.url),'utf8');
 vm.runInContext(legacySource.replace(/^import .*;\r?\n/gm,'').replace('export function attachLegacyFixed','function attachLegacyFixed'),context);
 vm.runInContext(source.replace(/^import .*;\r?\n/gm,''),context);
 await get('begin').click();await get('upload-2').click();
 get('permit').checked=true;get('permit').onchange();
 assert.equal(starts[1].disabled,false);client.commands=[];
 const field=(form,key)=>get(form).querySelectorAll('input').find(x=>x.dataset.key===key);
 return {get,starts,client,field,context};
}

async function fixedSetup(){
 const ctx=await setup();ctx.client.hello={dc_api:1,dc_polarity:1,wave_unified:1};
 ctx.get('preset-1').value='fixed';ctx.get('preset-2').value='fixed';
 ctx.get('dc-ua-1').value='1000';ctx.get('dc-ua-2').value='2000';ctx.get('duration').value='1000';
 ctx.get('dc-polarity-1').value=ctx.get('dc-polarity-2').value='0';
 return ctx;
}

test('continuous preset fixed runs send a single ARM/RUN for 600000, no renewal',async()=>{
 for(const mode of [1,2,3,4]){
  const {get,client,starts}=await fixedSetup();Object.assign(client.hello,{dc_continuous:1,fixed_max_duration_ms:600000});
  get('dc-polarity-2').value='1';await get('upload-1').click();await get('upload-2').click();
  get('duration').value='600000';client.commands=[];await starts[mode-1].click();
  assert.deepEqual(client.commands,[['INFO'],['ARM',1],['RUN',mode,600000]]);assert.equal(get('divider').value,'0');
  client.commands=[];get('duration').value='600001';await starts[mode-1].click();assert.deepEqual(client.commands,[]);
 }
});

test('ordinary and mixed 10 minute runs are blocked even on continuous firmware',async()=>{
 const {get,client,starts}=await fixedSetup();Object.assign(client.hello,{dc_continuous:1,fixed_max_duration_ms:600000});
 await get('upload-1').click();get('preset-2').value='custom';await get('upload-2').click();
 get('duration').value='600000';client.commands=[];
 for(const index of [1,2,3]){await starts[index].click();assert.deepEqual(client.commands,[]);assert.match(get('message').textContent,/混合运行仍限/);}
});

test('independent continuous mode requires capability plus fresh DCSTATUS before a single start',async()=>{
 const {get,client}=await fixedSetup();Object.assign(client.hello,{dc_continuous:1,fixed_max_duration_ms:600000});
 get('legacy-ua-1').value='1000';get('legacy-polarity-1').value='1';await get('legacy-set-1').click();await get('legacy-set-2').click();
 get('legacy-duration').value='600000';client.commands=[];await get('legacy-start-3').click();
 assert.deepEqual(client.commands,[['INFO'],['DCSTATUS'],['ARM',1],['DCSTART',3,600000]]);
 get('legacy-duration').value='600001';client.commands=[];await get('legacy-start-3').click();assert.deepEqual(client.commands,[]);
 get('legacy-duration').value='600000';client.onRequest=async cmd=>{if(cmd==='DCSTATUS')delete client.hello.dc_continuous;};
 await get('legacy-start-3').click();assert.deepEqual(client.commands,[['INFO'],['DCSTATUS']]);assert.match(get('message').textContent,/未确认长时/);
});

test('fixed duration error shows requested time and limit without starting or changing clock',async()=>{
 const {get,client,starts}=await fixedSetup();await get('upload-1').click();client.commands=[];
 get('duration').value='10000';await starts[0].click();
 assert.match(get('message').textContent,/10000 ms.*3894 ms/);assert.match(get('message').textContent,/独立固定电流/);
 assert.deepEqual(client.commands,[]);assert.equal(get('divider').value,'0');
});

test('UI translates firmware failures while the communication log keeps raw diagnostics',async()=>{
 const {get,client,context}=await setup();client.onRequest=async cmd=>{if(cmd==='CLOCK')throw Error('Stop output first');};
 await get('clock').click();assert.match(get('message').textContent,/设备正在输出或处于 RAW/);
 assert.match(get('log').textContent,/Stop output first/);assert.doesNotMatch(get('log').textContent,/技术信息/);
 assert.deepEqual(client.commands,[['CLOCK',0,0]]);
 vm.runInContext("event({event:'shutdown',reason:'heartbeat_timeout'})",context);
 assert.match(get('message').textContent,/心跳超时/);assert.equal(client.commands.length,1);
});

test('fixed preset selection stays local, remains selectable and preserves both drafts',async()=>{
 const {get,client,starts}=await setup();
 get('samples-2').value='0, 39';get('dc-ua-2').value='1000';get('dc-polarity-2').value='1';
 get('preset-2').value='fixed';get('preset-2').onchange();
 assert.equal(get('sample-block-2').hidden,true);assert.equal(get('fixed-2').hidden,false);assert.equal(starts[1].disabled,true);
 await get('generate-2').click();assert.equal(get('samples-2').value,'0, 39');assert.equal(get('dc-ua-2').value,'1000');
 get('preset-2').value='zero';get('preset-2').onchange();assert.equal(get('sample-block-2').hidden,false);assert.equal(get('samples-2').value,'0, 39');
 await get('generate-2').click();assert.equal(get('samples-2').value,'0, 0');
 get('preset-2').value='pulse';await get('generate-2').click();assert.equal(get('samples-2').value,'0, 39');
 get('preset-2').value='fixed';get('preset-2').onchange();assert.equal(get('dc-polarity-2').value,'1');assert.equal(get('dc-ua-2').value,'1000');
 assert.deepEqual(client.commands,[]);
});

test('legacy independent config switches /128, preserves both legacy channels, uses DCSTART',async()=>{
 const {get,client,starts}=await fixedSetup();get('preset-2').value='custom';
 get('legacy-ua-1').value='1000';get('legacy-ua-2').value='2000';get('legacy-polarity-2').value='1';
 await get('legacy-set-1').click();assert.deepEqual(client.commands,[['DCSET',1,1000,0],['DCSTATUS']]);
 assert.equal(get('divider').value,'7');assert.equal(starts[1].disabled,true);assert.equal(get('preset-2').value,'custom');
 await get('legacy-set-2').click();assert.equal(get('legacy-start-3').disabled,false);
 client.commands=[];get('legacy-duration').value='30000';await get('legacy-start-3').click();
 assert.deepEqual(client.commands,[['INFO'],['DCSTATUS'],['ARM',1],['DCSTART',3,30000]]);
});

test('legacy inputs and rejected live config never inject END STOP ARM or alter confirmed polarity',async()=>{
 const {get,client}=await fixedSetup();get('legacy-ua-1').value='25';await get('legacy-set-1').click();assert.deepEqual(client.commands,[]);
 get('legacy-ua-1').value='1000';await get('legacy-set-1').click();client.commands=[];
 client.reject='DCSET';get('legacy-polarity-1').value='1';await get('legacy-set-1').click();
 assert.deepEqual(client.commands,[['DCSET',1,1000,1]]);assert.equal(client.pol[1],0);assert.equal(get('legacy-start-1').disabled,true);
 get('legacy-polarity-1').value='0';get('legacy-duration').value='30001';client.commands=[];await get('legacy-start-1').click();assert.deepEqual(client.commands,[]);
});

test('legacy STOP and protection preserve config; preset upload and CLOCK invalidate relevant state',async()=>{
 const {get,client,context}=await fixedSetup();await get('legacy-set-1').click();await get('legacy-set-2').click();
 await get('legacy-stop').click();assert.equal(get('legacy-start-3').disabled,false);
 vm.runInContext("event({event:'stopped',reason:'lead_off'})",context);assert.equal(get('legacy-start-3').disabled,false);
 client.commands=[];await get('upload-1').click();assert.ok(client.commands.some(c=>c[0]==='DCLOAD'));assert.equal(get('legacy-start-1').disabled,true);
 await get('legacy-read').click();assert.equal(get('legacy-start-2').disabled,false);
 get('divider').value='0';await get('clock').click();assert.equal(get('legacy-start-2').disabled,true);
 await get('legacy-set-1').click();await get('end').click();assert.equal(get('legacy-start-1').disabled,true);
});

test('legacy starts require their own confirmed config and fresh device clock/readback',async()=>{
 const {get,client}=await fixedSetup();get('divider').value='7';await get('clock').click();get('dc-ua-1').value='0';await get('upload-1').click();
 await get('legacy-read').click();assert.equal(get('legacy-start-1').disabled,true);
 await get('legacy-set-1').click();client.dc[1]=123;client.commands=[];await get('legacy-start-1').click();
 assert.deepEqual(client.commands,[['INFO'],['DCSTATUS']]);assert.equal(get('legacy-start-1').disabled,true);
 await get('legacy-set-1').click();client.divider=0;client.commands=[];await get('legacy-start-1').click();assert.deepEqual(client.commands,[['INFO'],['DCSTATUS']]);
});

test('legacy END cancellation during configuration or ARM never starts or restores ready state',async()=>{
 const {get,client}=await fixedSetup();client.onRequest=async cmd=>{if(cmd==='DCSET'){client.onRequest=null;await get('end').click();}};
 await get('legacy-set-1').click();assert.equal(get('legacy-start-1').disabled,true);
 await get('begin').click();await get('legacy-set-1').click();client.commands=[];
 client.onRequest=async cmd=>{if(cmd==='ARM'){client.onRequest=null;await get('end').click();}};
 await get('legacy-start-1').click();assert.ok(client.commands.some(c=>c[0]==='END'));assert.ok(!client.commands.some(c=>c[0]==='DCSTART'));
});

test('legacy direction capability rejects unsupported reverse and accepts old positive syntax',async()=>{
 const {get,client}=await fixedSetup();client.hello={dc_api:1};get('legacy-polarity-1').value='1';await get('legacy-set-1').click();assert.deepEqual(client.commands,[]);
 get('legacy-polarity-1').value='0';await get('legacy-set-1').click();assert.deepEqual(client.commands[0],['DCSET',1,0]);
 assert.equal(get('legacy-start-1').disabled,false);
});
test('unified polarity is per channel, survives readback, and edits invalidate readiness',async()=>{
 const {get,client,context,starts}=await fixedSetup();
 get('dc-polarity-2').value='1';await get('upload-1').click();await get('upload-2').click();
 assert.ok(client.commands.some(x=>JSON.stringify(x)===JSON.stringify(['DCLOAD',1,1000,0])));
 assert.ok(client.commands.some(x=>JSON.stringify(x)===JSON.stringify(['DCLOAD',2,2000,1])));
 assert.equal(starts[2].disabled,false);assert.match(get('peak-2').textContent,/反向/);
 client.commands=[];get('dc-polarity-1').value='1';vm.runInContext('renderEnabled()',context);
 assert.equal(starts[0].disabled,true);await starts[0].click();assert.deepEqual(client.commands,[]);
 await get('upload-1').click();client.commands=[];await starts[2].click();assert.deepEqual(client.commands,[['INFO'],['ARM',1],['RUN',3,1000]]);
});
test('old firmware rejects merged fixed mode before writing but retains ordinary support',async()=>{
 const {get,client}=await fixedSetup();client.hello={dc_api:1,dc_polarity:1};
 for(const pol of ['0','1']){get('dc-polarity-1').value=pol;await get('upload-1').click();assert.deepEqual(client.commands,[]);assert.match(get('message').textContent,/board-9/);}
 get('preset-1').value='custom';await get('upload-1').click();assert.equal(client.commands[0][0],'WRESET');
});
test('failed live polarity change does not send STOP END or START and keeps confirmed direction',async()=>{
 const {get,client,starts}=await fixedSetup();await get('upload-1').click();
 client.commands=[];client.reject='DCLOAD';get('dc-polarity-1').value='1';await get('upload-1').click();
 assert.deepEqual(client.commands,[['INFO'],['DCLOAD',1,1000,1]]);assert.equal(starts[0].disabled,true);
 assert.equal(client.pol[1],0);
});
test('fixed upload preserves shared clock and other channel; mixed dual modes use RUN',async()=>{
 const {get,client,starts}=await fixedSetup();get('preset-2').value='custom';await get('upload-1').click();
 assert.deepEqual(client.commands.map(x=>x[0]),['INFO','DCLOAD','DCSTATUS','INFO','STATUS']);
 assert.equal(get('divider').value,'0');assert.equal(starts[1].disabled,false);assert.equal(starts[2].disabled,false);
 for(const mode of [3,4]){client.commands=[];await starts[mode-1].click();assert.deepEqual(client.commands,[['INFO'],['ARM',1],['RUN',mode,1000]]);}
 client.commands=[];await starts[1].click();assert.deepEqual(client.commands,[['INFO'],['ARM',1],['START',2,1000]]);
});
test('fixed old firmware, bad input and changed drafts reject before any write, no END',async()=>{
 const {get,client,starts}=await fixedSetup();client.hello={};await get('upload-1').click();assert.deepEqual(client.commands,[]);
 client.hello={wave_unified:1};get('dc-ua-1').value='100001';await get('upload-1').click();assert.deepEqual(client.commands,[]);
 get('dc-ua-1').value='1000';await get('upload-1').click();client.commands=[];
 for(const duration of ['30001','3895']){get('duration').value=duration;await starts[0].click();assert.deepEqual(client.commands,[]);}
 get('duration').value='1000';get('dc-ua-1').value='2000';await starts[0].click();assert.deepEqual(client.commands,[]);
});
test('fixed rejection and END cancellation never proceed to start',async()=>{
 const {get,client,starts}=await fixedSetup();client.reject='DCLOAD';await get('upload-1').click();assert.deepEqual(client.commands,[['INFO'],['DCLOAD',1,1000,0]]);
 await get('upload-1').click();client.commands=[];client.reject='ARM';await starts[0].click();assert.deepEqual(client.commands,[['INFO'],['ARM',1]]);
 client.commands=[];client.onRequest=async cmd=>{if(cmd==='ARM'){client.onRequest=null;await get('end').click();}};
 await starts[0].click();assert.ok(client.commands.some(x=>x[0]==='END'));assert.ok(!client.commands.some(x=>x[0]==='RUN'));
});
test('fixed protection stop retains config, type edits and shutdown invalidate readiness',async()=>{
 const {get,client,context,starts}=await fixedSetup();await get('upload-1').click();client.commands=[];
 vm.runInContext("event({event:'stopped',reason:'lead_off',fault:{lead:1}})",context);
 assert.equal(starts[0].disabled,false);assert.deepEqual(client.commands,[]);
 get('preset-1').value='custom';get('preset-1').onchange();assert.equal(starts[0].disabled,true);await get('upload-1').click();assert.equal(starts[0].disabled,false);
 get('preset-1').value='fixed';get('preset-1').onchange();assert.equal(starts[0].disabled,true);
 await get('upload-1').click();vm.runInContext("event({event:'shutdown',reason:'heartbeat_timeout'})",context);assert.equal(starts[0].disabled,true);
});

test('clock drafts and hardware mismatches block uploads/start without auto CLOCK or END',async()=>{
 const {get,client,context,starts}=await fixedSetup();await get('upload-1').click();
 get('divider').value='3';vm.runInContext('refreshChannels()',context);assert.equal(starts[0].disabled,true);
 client.commands=[];await get('upload-1').click();assert.deepEqual(client.commands,[['INFO']]);assert.match(get('message').textContent,/时钟与设备不一致/);
 await get('clock').click();assert.equal(starts[0].disabled,true);await get('upload-1').click();
 get('duration').value='30000';client.commands=[];await starts[0].click();assert.deepEqual(client.commands,[['INFO'],['ARM',1],['RUN',1,30000]]);
 client.source=1000000;client.commands=[];await starts[0].click();assert.deepEqual(client.commands,[['INFO']]);assert.match(get('message').textContent,/时钟与设备不一致/);
});

test('fixed file import is atomic, retains normal draft, sends nothing and restores type',async()=>{
 const {get,client,context}=await setup();get('samples-1').value='0, 39';
 const load=async data=>{const f=get('file-1');f.files=[{size:1000,text:async()=>JSON.stringify(data)}];await f.onchange({target:f});};
 const fixed={schema:1,kind:'nnc6521-fixed-current',microamps:1000,polarity:1};await load(fixed);
 assert.equal(get('preset-1').value,'fixed');assert.equal(get('normal-1').hidden,true);assert.equal(get('fixed-1').hidden,false);
 assert.equal(get('samples-1').value,'0, 39');assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify(channelFile(1))',context)),fixed);
 await load({...fixed,polarity:2});assert.equal(get('dc-polarity-1').value,1);assert.deepEqual(client.commands,[]);
 get('preset-1').value='custom';get('preset-1').onchange();assert.equal(get('normal-1').hidden,false);assert.equal(get('samples-1').value,'0, 39');
});

test('mixed dynamic thresholds use fixed actual samples, not hidden ordinary draft',async()=>{
 const {get,client,starts,field}=await fixedSetup();
 get('samples-1').value='0, 196';get('dc-ua-1').value='1000';get('dc-polarity-1').value='1';
 get('preset-2').value='custom';get('samples-2').value='0, 20';
 await get('upload-1').click();await get('upload-2').click();field('lead-fields','mask').value='3';get('lead-dynamic').checked=true;
 client.commands=[];await starts[2].click();assert.deepEqual(client.commands.map(c=>c[0]),['INFO','LEAD','ARM','RUN']);
 // Default shared min: CH2 = 510 µA, floor(0.510 × 32) = 16.
 assert.equal(client.commands[1][2],16);
});

test('fixed readback mismatch and END during upload never mark configuration ready',async()=>{
 const {get,client,starts}=await fixedSetup();client.onRequest=async cmd=>{if(cmd==='DCSTATUS')client.pol[1]=1;};
 await get('upload-1').click();assert.equal(starts[0].disabled,true);assert.match(get('message').textContent,/读回不一致/);
 client.onRequest=async cmd=>{if(cmd==='DCLOAD'){client.onRequest=null;await get('end').click();}};
 client.commands=[];await get('upload-1').click();assert.equal(starts[0].disabled,true);assert.ok(!client.commands.some(c=>c[0]==='ARM'||c[0]==='RUN'));
});

test('protection stop events preserve uploads, identify fault and send no automatic commands',async()=>{
 const {get,starts,client,context}=await setup();
 for(const reason of ['lead_off','low_voltage','low_voltage_and_lead_off']){
  vm.runInContext(`event({event:'stopped',reason:'${reason}',fault:{lead:17}})`,context);
  assert.equal(starts[1].disabled,false);assert.match(get('message').textContent,/保护停止/);assert.match(get('message').textContent,/无需重新初始化/);assert.match(get('info').textContent,/17/);assert.deepEqual(client.commands,[]);
 }
 vm.runInContext("event({event:'stopped',reason:'duration_elapsed'})",context);assert.match(get('message').textContent,/运行到期/);
 vm.runInContext("event({event:'shutdown',reason:'protection_stop_failed'})",context);assert.equal(starts[1].disabled,true);assert.match(get('message').textContent,/已关闭/);assert.deepEqual(client.commands,[]);
});
test('input mistakes preserve initialized/uploaded state and send no END or ARM',async()=>{
 const {get,starts,client}=await setup();
 for(const [field,value,button]of [['us','','ticks'],['samples-1','999','upload-1'],['raw-duration','99','raw-open'],['script','BAD','script-run']]){
  get(field).value=value;get('raw-permit').checked=true;await get(button).click();
  assert.deepEqual(client.commands,[]);assert.equal(starts[1].disabled,false);
 }
});

test('rejected BEGIN/CLOCK do not send END or clear uploaded channel',async()=>{
 const {get,starts,client}=await setup();get('divider').value='0';
 for(const cmd of ['BEGIN','CLOCK']){
  client.commands=[];client.reject=cmd;await get(cmd.toLowerCase()).click();
  assert.deepEqual(client.commands.map(x=>x[0]),[cmd]);assert.equal(starts[1].disabled,false);
 }
});

test('partial upload invalidates only its channel and aborts remaining commands',async()=>{
 const {get,starts,client}=await setup();await get('upload-1').click();
 assert.equal(starts[0].disabled,false);client.commands=[];client.reject='DATA';
 await get('upload-1').click();
 assert.deepEqual(client.commands.map(x=>x[0]),['WRESET','WAVE','DATA']);
 assert.equal(starts[0].disabled,true);assert.equal(starts[1].disabled,false);
});

test('explicit END and revoking output permission still stop the device',async()=>{
 const {get,client}=await setup();await get('end').click();
 assert.equal(client.commands[0][0],'END');client.commands=[];
 get('permit').checked=false;get('permit').onchange();
 assert.equal(client.commands[0][0],'END');
});

test('asymmetric uses two select choices and preserves numeric protocol/import semantics',async()=>{
 const {get,client,field,context}=await setup(),select=field('wave-1','asymmetric');
 assert.equal(select.tagName,'SELECT');assert.deepEqual(select.children.map(o=>o.value),['0','1']);assert.match(select.children[1].text,/正64/);
 assert.equal(field('wave-1','positiveTicks').tagName,'INPUT');
 select.value='1';await get('upload-1').click();assert.deepEqual(client.commands,[]);assert.match(get('message').textContent,/128/);
 get('samples-1').value=Array(128).fill(0).join(',');await get('upload-1').click();assert.equal(client.commands.find(c=>c[0]==='WAVE')[2],1);
 vm.runInContext("form('wave-1',schema.wave,{...defaults(schema.wave),asymmetric:1})",context);assert.equal(String(field('wave-1','asymmetric').value),'1');
 vm.runInContext("form('wave-1',schema.wave,defaults(schema.wave))",context);assert.equal(String(field('wave-1','asymmetric').value),'0');
});

async function dynamicSetup(){const t=await setup();for(const [ch,code]of [[1,196],[2,98]]){t.get(`samples-${ch}`).value=`0, ${code}`;await t.get(`upload-${ch}`).click();}t.field('lead-fields','mask').value='3';t.get('lead-dynamic').checked=true;t.client.commands=[];return t;}
test('dynamic start writes LEAD before ARM/START using uploaded selected-channel snapshot',async()=>{
 const {get,starts,client}=await dynamicSetup();await starts[1].click();
 assert.deepEqual(client.commands.map(x=>x[0]),['LEAD','ARM','START']);assert.equal(client.commands[0][1],2);assert.equal(client.commands[0][2],79);assert.match(get('lead-confirmed').textContent,/数字阈值 79/);
});
test('both dual start modes share threshold and calculate independent VDACs',async()=>{
 const {get,starts,client}=await dynamicSetup();get('lead-track_vdac').checked=true;get('lead-sr2').value='33';get('lead-lsb1').value=get('lead-lsb2').value='1';
 for(const index of [2,3]){client.commands=[];await starts[index].click();const c=client.commands[0];assert.equal(c[0],'LEAD');assert.equal(c[1],3);assert.equal(c[2],79);assert.equal(c[5],18);assert.equal(c[6],297);assert.equal(client.commands.at(-1)[1],index+1);}
});
test('missing calibration and mismatched draft fail before any device command, no END',async()=>{
 const {get,starts,client}=await dynamicSetup();get('lead-track_vdac').checked=true;await starts[1].click();assert.deepEqual(client.commands,[]);assert.match(get('message').textContent,/每码电压/);
 get('lead-track_vdac').checked=false;get('samples-2').value='0, 97';await starts[1].click();assert.deepEqual(client.commands,[]);assert.match(get('message').textContent,/未上传/);
});
test('rejected LEAD aborts start without ARM, START or automatic END',async()=>{
 const {get,starts,client}=await dynamicSetup();client.reject='LEAD';await starts[1].click();assert.deepEqual(client.commands.map(x=>x[0]),['LEAD']);assert.match(get('message').textContent,/rejected/);assert.doesNotMatch(get('lead-confirmed').textContent,/最近成功/);
});
test('manual mode does not inject LEAD; preview and export have no device commands',async()=>{
 const {get,starts,client,context}=await dynamicSetup();get('lead-dynamic').checked=false;get('lead-track_vdac').checked=true;
 get('lead-settings-refresh').click();assert.deepEqual(client.commands,[]);assert.match(get('lead-preview').textContent,/未标定/);
 const settings=vm.runInContext('systemSettings()',context);assert.equal(settings.lead_settings.lsb1,null);assert.deepEqual(client.commands,[]);
 await starts[1].click();assert.deepEqual(client.commands.map(x=>x[0]),['ARM','START']);
});
test('explicit END while awaiting LEAD cancels remaining start sequence',async()=>{
 const {get,starts,client}=await dynamicSetup();client.onRequest=async cmd=>{if(cmd==='LEAD'){client.onRequest=null;await get('end').click();}};await starts[1].click();
 assert.ok(client.commands.some(x=>x[0]==='END'));assert.ok(!client.commands.some(x=>x[0]==='ARM'||x[0]==='START'));
});
test('system import updates all settings atomically without commands or wave/permit changes',async()=>{
 const {get,client,field,context}=await dynamicSetup(),before=get('samples-2').value;
 const config=JSON.parse(JSON.stringify(vm.runInContext('systemSettings()',context)));config.lead_settings.sr2=33;config.lead_settings.lsb1=4.5;config.clock.divider=1;config.lvd.threshold=3;config.irq.channel=2;
 const importFile=async data=>{get('system-file').files=[{size:1000,text:async()=>JSON.stringify(data)}];await get('system-file').onchange({target:get('system-file')});};
 await importFile(config);assert.deepEqual(client.commands,[]);assert.equal(get('lead-sr2').value,33);assert.equal(field('lvd-fields','code').value,3);assert.equal(field('irq-fields','ch').value,2);assert.equal(get('samples-2').value,before);assert.equal(get('permit').checked,true);
 config.lead_settings.sr2=0;config.clock.divider=7;await importFile(config);assert.equal(get('divider').value,1);assert.equal(get('lead-sr2').value,33);assert.deepEqual(client.commands,[]);
});

test('board-14 shows live lead codes, shared ambiguity, recovery and legacy fallback',async()=>{
 const {client,context,get}=await setup();
 client.hello={lead_live:1};
 const live={active:1,stop:0,auto:1,mask:1,channels:[1,0],trips:1,last_mask:1,last_ms:1200};
 const update=()=>context.event({event:'lead_live',lead_live:live});
 update();assert.match(get('live-policy').textContent,/仅报警/);
 assert.equal(get('live-ch1').textContent,'脱落报警');assert.equal(get('live-ch2').textContent,'未检测');
 live.active=0;live.channels=[2,0];update();
 assert.match(get('live-ch1').textContent,/未报脱落/);
 assert.match(get('live-history').textContent,/1 次.*CH1/);
 live.channels=[3,3];live.active=1;update();
 assert.match(get('live-ch2').textContent,/未定/);
 live.stop=1;update();assert.match(get('live-policy').textContent,/脱落停机/);
 client.hello={};update();assert.match(get('live-policy').textContent,/旧固件/);
 assert.deepEqual(client.commands,[]);
});

test('board-14 stop is opt-in with a fresh readback, no implicit restart',async()=>{
 const {client,get}=await setup();
 client.hello={lead_live:1};
 assert.equal(get('lead-stop').checked,false);
 client.request=async(cmd,...args)=>{
   client.commands.push([cmd,...args]);
   return cmd==='STATUS'?{lead_live:{stop:1,channels:[0,0],trips:0}}:{};
 };
 get('lead-stop').checked=true;
 await get('lead-policy-apply').click();
 assert.deepEqual(client.commands,[['LEADSTOP',1],['STATUS']]);
 assert.match(get('live-policy').textContent,/脱落停机/);
});
