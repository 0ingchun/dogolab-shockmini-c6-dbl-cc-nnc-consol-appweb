import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {uint} from '../model.mjs';
import {userError} from '../messages.mjs';
import {imuChoices,imuConfigArgs,boardSummary,imuSummary,chargeView} from '../board-panel.mjs';

const config={acc_range:0,acc_odr:8,gyro_range:0,gyro_odr:8};
const board={adc_mv:1850,battery_mv:3700,battery_percent:50,led1:0x0c0c0c,led2:0,imu_ready:0,imu_address:0,sda:4,scl:5,key_down:false,revision:'board-1'};
const imu={accel_g:[0,0,1],gyro_dps:[0,-1,2],sensor_ms:25,uptime_ms:500};
async function setup(capabilities={board_api:1}){
 const nodes=new Map(),timers=new Map(),calls=[],errors=[],messages=[];let connected=true,busy=false,ready=false,panel,nextTimer=1;
 const element=()=>({value:'',checked:false,disabled:false,options:[],children:[],add(o){this.options.push(o);if(this.value==='')this.value=o.value;},append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},setAttribute(k,v){this[k]=String(v);}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 const api={connected:()=>connected,capabilities:()=>capabilities,busy:()=>busy,message:s=>messages.push(s),
  async send(cmd,...args){calls.push([cmd,...args]);if(api.reject===cmd)throw Error('device rejected');if(cmd==='IMUINIT')ready=true;
   return cmd==='BOARD'?{...board,imu_ready:+ready}:cmd==='IMU'?imu:{...config};},
  async run(fn){if(busy)return;busy=true;panel.render();try{await fn(()=>{});}catch(e){errors.push(e.message);}finally{busy=false;panel.render();}}
 };
 const context=vm.createContext({uint,userError,document:{getElementById:get,createElement:element,createElementNS:element},Option:class{constructor(text,value){this.text=text;this.value=value;}},window:{addEventListener(){}},
  setInterval:fn=>{const id=nextTimer++;timers.set(id,fn);return id;},clearInterval:id=>timers.delete(id)});
 const source=await readFile(new URL('../board-panel.mjs',import.meta.url),'utf8');
 const charts=await readFile(new URL('../imu-chart.mjs',import.meta.url),'utf8');vm.runInContext(charts.replace(/export /g,''),context);
 vm.runInContext(source.replace(/^import .*;\r?\n/gm,'').replace(/export /g,''),context);
 panel=context.attachBoardPanel(api);
 return {get,calls,errors,messages,panel,api,timers,setBusy:v=>{busy=v;panel.render();},disconnect:()=>{connected=false;panel.reset();},
  async poll(){for(const fn of [...timers.values()])await fn();await new Promise(resolve=>setImmediate(resolve));}};
}

test('IMU enums validate only supported integer codes in protocol order',()=>{
 assert.deepEqual(imuConfigArgs(config),[0,8,0,8]);
 for(const [key,choices]of Object.entries(imuChoices))for(const [code]of choices)assert.doesNotThrow(()=>imuConfigArgs({...config,[key]:code}));
 for(const [key,value]of [['acc_range',4],['acc_odr',0],['gyro_range',5],['gyro_odr',5],['acc_odr',1.5]])assert.throws(()=>imuConfigArgs({...config,[key]:value}));
});
test('battery and LED text is explicitly estimated/requested; invalid data rejected',()=>{
 assert.match(boardSummary(board),/3\.700 V · 估算 50%/);assert.match(boardSummary(board),/#0C0C0C/);assert.match(boardSummary(board),/非光学反馈/);
 assert.throws(()=>boardSummary({...board,battery_mv:NaN}));assert.match(imuSummary(imu),/-1\.00000/);assert.throws(()=>imuSummary({...imu,accel_g:[1,2]}));
});
test('old firmware disables board controls and makes no automatic requests',async()=>{
 const t=await setup({});assert.equal(t.get('board-refresh').disabled,true);assert.equal(t.get('board-poll').disabled,true);assert.deepEqual(t.calls,[]);
 t.get('board-poll').checked=true;t.get('board-poll').onchange();assert.equal(t.timers.size,0);
});
test('initialization sends only IMU init and diagnostic reads, no BEGIN/END/ARM',async()=>{
 const t=await setup();assert.equal(t.get('board-config-write').disabled,true);await t.get('board-imu-init').onclick();
 assert.deepEqual(t.calls.map(c=>c[0]),['IMUINIT','BOARD','IMU']);assert.equal(t.get('board-config-write').disabled,false);assert.equal(t.get('board-acc_odr').value,'8');assert.match(t.get('board-imu-data').textContent,/1\.00000/);
});
test('rejected IMU init does not auto-END and keeps IMU controls disabled',async()=>{
 const t=await setup();t.api.reject='IMUINIT';await t.get('board-imu-init').onclick();assert.deepEqual(t.calls,[['IMUINIT']]);assert.equal(t.get('board-config-write').disabled,true);assert.equal(t.errors.length,1);
});
test('IMU writes use typed settings and readback, no output commands',async()=>{
 const t=await setup();await t.get('board-imu-init').onclick();t.calls.length=0;await t.get('board-config-write').onclick();
 assert.deepEqual(t.calls,[['IMUCONFIG',0,8,0,8]]);assert.match(t.messages.at(-1),/读回确认/);
 t.calls.length=0;t.get('board-gyro_range').value='99';await t.get('board-config-write').onclick();assert.deepEqual(t.calls,[]);
});
test('write rejection invalidates configuration readiness without END',async()=>{
 const t=await setup();await t.get('board-imu-init').onclick();t.calls.length=0;t.api.reject='IMUCONFIG';await t.get('board-config-write').onclick();
 assert.deepEqual(t.calls.map(c=>c[0]),['IMUCONFIG']);assert.equal(t.get('board-config-write').disabled,true);
});
test('polling is opt-in, skips busy transactions and stops on disconnect',async()=>{
 const t=await setup();assert.equal(t.timers.size,0);await t.get('board-imu-init').onclick();t.calls.length=0;
 t.get('board-poll').checked=true;t.get('board-poll').onchange();t.setBusy(true);await t.poll();assert.deepEqual(t.calls,[]);
 t.setBusy(false);await t.poll();assert.deepEqual(t.calls.map(c=>c[0]),['BOARD','IMU']);t.disconnect();assert.equal(t.timers.size,0);assert.equal(t.get('board-poll').checked,false);assert.match(t.get('board-status').textContent,/尚未读取/);
});
test('poll/read errors clear stale readings and disable polling without END',async()=>{
 const t=await setup();await t.get('board-imu-init').onclick();t.calls.length=0;t.api.reject='IMU';t.get('board-poll').checked=true;t.get('board-poll').onchange();await t.poll();
 assert.deepEqual(t.calls.map(c=>c[0]),['BOARD','IMU']);assert.equal(t.timers.size,0);assert.match(t.get('board-imu-data').textContent,/不显示旧数据/);
 t.api.reject='BOARD';await t.get('board-refresh').onclick();assert.match(t.get('board-status').textContent,/不显示旧状态/);
});
test('HTML contains every board panel element exactly once',async()=>{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
 for(const id of ['board','board-support','board-status','board-charge-state','board-charge-levels','board-refresh','board-poll','board-imu-data','board-imu-init','board-imu-read','board-config-read','board-config-write','board-imu-window','board-imu-clear','board-imu-chart-state','board-imu-accel-chart','board-imu-gyro-chart','board-imu-accel-values','board-imu-gyro-values',...Object.keys(imuChoices).map(k=>'board-'+k)])assert.equal(html.split(`id="${id}"`).length-1,1,id);
});
test('real charts render received data; clear/window changes never send device commands',async()=>{
 const t=await setup();await t.get('board-imu-init').onclick();assert.match(t.get('board-imu-chart-state').textContent,/1 点/);assert.equal(t.get('board-imu-accel-values').children[2].textContent,'Z  1.000 g');
 const paths=t.get('board-imu-accel-chart').children.filter(e=>e.stroke);assert.equal(paths.length,3);assert(paths.every(p=>p.d.startsWith('M')));
 t.calls.length=0;t.get('board-imu-window').value='60';t.get('board-imu-window').onchange();t.get('board-imu-clear').onclick();assert.match(t.get('board-imu-chart-state').textContent,/0 点/);assert.deepEqual(t.calls,[]);
});
test('charts mark read failure as historical and clear at disconnect or config change',async()=>{
 const t=await setup();await t.get('board-imu-init').onclick();t.api.reject='IMU';await t.get('board-imu-read').onclick();assert.match(t.get('board-imu-chart-state').textContent,/历史数据.*读取失败/);
 t.api.reject=null;await t.get('board-config-write').onclick();assert.match(t.get('board-imu-chart-state').textContent,/0 点/);
 await t.get('board-imu-read').onclick();t.disconnect();assert.match(t.get('board-imu-chart-state').textContent,/尚未采样.*0 点/);
});

const charge=(c,o,state)=>({charge_api:1,det_charge_pin:20,det_ok_pin:23,det_charge_level:c,det_ok_level:o,charge_state:state});
test('charge indicator covers all active-low combinations without inferring USB absence or capacity',()=>{
 for(const [c,o,state,label]of [[0,1,'charging',/充电中/],[1,0,'done',/充满 \/ 待机/],[1,1,'no_indication',/无充电指示/],[0,0,'both_active',/待核对/]]){
  const v=chargeView(charge(c,o,state));assert.equal(v.state,state);assert.match(v.label,label);
  assert.match(v.detail,/GPIO20/);assert.match(v.detail,/GPIO23/);assert.match(v.detail,/未指示不等于未插USB/);
 }
});
test('old, malformed and inconsistent charging telemetry is unknown',()=>{
 for(const r of [{},charge(2,0,'done'),charge('0',1,'charging'),{...charge(0,1,'charging'),det_ok_pin:22},charge(0,1,'done'),{...charge(0,1,'charging'),charge_api:2}])assert.equal(chargeView(r).state,'unknown');
});
test('charge refresh uses only BOARD; error and disconnect invalidate prior indication',async()=>{
 const t=await setup(),send=t.api.send;t.api.send=async(cmd,...args)=>({...await send(cmd,...args),...(cmd==='BOARD'?charge(0,1,'charging'):{})});
 await t.get('board-refresh').onclick();assert.match(t.get('board-charge-state').textContent,/充电中/);assert.deepEqual(t.calls,[['BOARD']]);
 assert.match(t.get('board-charge-levels').textContent,/GPIO20：低电平 0/);
 t.api.reject='BOARD';await t.get('board-refresh').onclick();assert.match(t.get('board-charge-state').textContent,/失效/);assert.match(t.get('board-charge-state').className,/unknown/);
 t.api.reject=null;await t.get('board-refresh').onclick();t.disconnect();assert.match(t.get('board-charge-state').textContent,/尚未读取/);assert.match(t.get('board-charge-levels').textContent,/未知/);
});
test('legacy board firmware retains battery display without fabricated charging state',async()=>{
 const t=await setup();await t.get('board-refresh').onclick();assert.match(t.get('board-charge-state').textContent,/固件未提供/);assert.match(t.get('board-status').textContent,/估算 50%/);
});
