import {userError} from './messages.mjs?v=20261203-continuous-1';
import {uint} from './model.mjs?v=20261203-messages-1';
import {attachImuCharts} from './imu-chart.mjs?v=20261202-imu-plot-1';
export const imuChoices={
 acc_range:[[0,'±2 g'],[1,'±4 g'],[2,'±8 g'],[3,'±16 g']],
 acc_odr:Array.from({length:12},(_,i)=>[i+1,`${[.78125,1.5625,3.125,6.25,12.5,25,50,100,200,400,800,1600][i]} Hz`]),
 gyro_range:[[0,'±2000 °/s'],[1,'±1000 °/s'],[2,'±500 °/s'],[3,'±250 °/s'],[4,'±125 °/s']],
 gyro_odr:Array.from({length:8},(_,i)=>[i+6,`${[25,50,100,200,400,800,1600,3200][i]} Hz`])
};
export function imuConfigArgs(config){return Object.entries(imuChoices).map(([key,choices])=>{const v=uint(config[key]);if(!choices.some(([code])=>code===v))throw Error(`无效IMU参数：${({acc_range:'加速度量程',acc_odr:'加速度采样率',gyro_range:'陀螺仪量程',gyro_odr:'陀螺仪采样率'})[key]}。请从对应下拉列表选择支持的值。`);return v;});}
export function chargeView(r){
 if(r.charge_api!==1)return {state:'unknown',label:'固件未提供充电指示',detail:'需要 RAW board-3 或更新版本；电量百分比不能代替充电状态。'};
 const c=r.det_charge_level,o=r.det_ok_level;
 if(![0,1].includes(c)||![0,1].includes(o)||r.det_charge_pin!==20||r.det_ok_pin!==23)return {state:'unknown',label:'充电状态数据不完整',detail:'不沿用旧状态，请重新读取。'};
 const state=c===0?(o===0?'both_active':'charging'):(o===0?'done':'no_indication');
 if(r.charge_state!==state)return {state:'unknown',label:'充电状态应答不一致',detail:`DET_CHARGE=${c}，DET_OK=${o}；请检查固件。`};
 const label={charging:'充电中（CHARGE 指示）',done:'充满 / 待机指示（OK）',no_indication:'无充电指示',both_active:'两路同时有效 · 待核对'}[state];
 const level=v=>v===0?'低电平 0 · 有效':'高电平 1 · 未指示';
 return {state,label,detail:`DET_CHARGE · GPIO20：${level(c)}\nDET_OK · GPIO23：${level(o)}\n当前数字输入快照；未指示不等于未插USB，OK不强制把估算电量改为100%。`};
}
export function boardSummary(r){
 for(const key of ['adc_mv','battery_mv','battery_percent','led1','led2'])if(!Number.isFinite(r[key])||r[key]<0)throw Error(`板级应答缺少有效数据：${key}。请重新读取并核对固件版本；不使用旧值代替。`);
 const hex=v=>'#'+v.toString(16).padStart(6,'0').toUpperCase();
 return `电池 ${(r.battery_mv/1000).toFixed(3)} V · 估算 ${r.battery_percent}%\nADC ${r.adc_mv} mV × 2；分压和电量曲线未做板级标定\n第一颗灯 ${hex(r.led1)} · 第二颗灯 ${hex(r.led2)}（固件请求颜色，非光学反馈）\nIMU ${r.imu_ready?'已初始化':'未初始化'} · I²C ${r.imu_address?'0x'+r.imu_address.toString(16):'待检测'} · SDA${r.sda}/SCL${r.scl}\n按钮 ${r.key_down?'按下':'松开'} · 固件 ${r.revision}`;
}
export function imuSummary(r){
 for(const key of ['accel_g','gyro_dps'])if(!Array.isArray(r[key])||r[key].length!==3||r[key].some(v=>!Number.isFinite(v)))throw Error(`IMU应答缺少有效三轴数据：${key}。请检查传感器初始化和连接，再重新读取；不使用旧值代替。`);
 const values=a=>a.map(v=>v.toFixed(5)).join(' / ');
 return `X / Y / Z\n加速度：${values(r.accel_g)} g\n角速度：${values(r.gyro_dps)} °/s\n传感器时间 ${r.sensor_ms} ms · MCU时间 ${r.uptime_ms} ms`;
}
export function attachBoardPanel(api){
 const $=id=>document.getElementById(id),charts=attachImuCharts();let timer=null,ready=false;
 for(const [key,choices]of Object.entries(imuChoices))for(const [v,label]of choices)$(`board-${key}`).add(new Option(label,String(v)));
 function supported(){return api.connected()&&api.capabilities()?.board_api===1;}
 function stopPoll(){if(timer){clearInterval(timer);charts.stale('自动刷新已停止');}timer=null;$('board-poll').checked=false;}
 function render(){const supportedNow=supported();$('board-support').textContent=!api.connected()?'尚未连接。请先连接 RAW 设备，再读取板载状态；IMU 需另行初始化。':supportedNow?'板级接口可用；下列操作不控制刺激输出。':'当前设备未声明板级接口；需要 RAW 固件 board-1 或更新版本，旧固件仍可使用原来的 NNC 功能。';
  for(const id of ['board-refresh','board-imu-init'])$(id).disabled=!supportedNow||api.busy();
  for(const id of ['board-imu-read','board-config-read','board-config-write'])$(id).disabled=!supportedNow||!ready||api.busy();
  $('board-poll').disabled=!supportedNow;if(!supportedNow)stopPoll();
 }
 function setConfig(r){imuConfigArgs(r);for(const key of Object.keys(imuChoices))$(`board-${key}`).value=String(r[key]);ready=true;}
 function showCharge(r){const v=chargeView(r);$('board-charge-state').textContent=v.label;$('board-charge-state').className=`charge-indicator charge-${v.state}`;$('board-charge-levels').textContent=v.detail;}
 function clearCharge(label='尚未读取充电指示'){$('board-charge-state').textContent=label;$('board-charge-state').className='charge-indicator charge-unknown';$('board-charge-levels').textContent='DET_CHARGE / DET_OK：未知';}
 async function readBoard(){try{const r=await api.send('BOARD');$('board-status').textContent=boardSummary(r);showCharge(r);ready=!!r.imu_ready;if(!ready){$('board-imu-data').textContent='IMU未初始化，先前数据已失效';charts.reset();}return r;}catch(e){$('board-status').textContent=`本次读取失败：${userError(e)}；不显示旧状态`;clearCharge('读取失败，先前充电状态已失效');charts.stale('板载读取失败');throw e;}}
 async function readImu(){try{const r=await api.send('IMU'),summary=imuSummary(r);charts.push(r);$('board-imu-data').textContent=summary;}catch(e){$('board-imu-data').textContent=`本次读取失败：${userError(e)}；不显示旧数据`;charts.stale('本次读取失败');throw e;}}
 $('board-refresh').onclick=()=>api.run(async()=>{await readBoard();api.message('板载状态已读取');});
 $('board-imu-init').onclick=()=>api.run(async()=>{stopPoll();ready=false;charts.reset();setConfig(await api.send('IMUINIT'));await readBoard();await readImu();api.message('IMU初始化完成，未启动刺激输出');});
 $('board-imu-read').onclick=()=>api.run(readImu);
 $('board-config-read').onclick=()=>api.run(async()=>{setConfig(await api.send('IMUCONFIG'));api.message('IMU配置已读回');});
 $('board-config-write').onclick=()=>api.run(async()=>{const args=imuConfigArgs(Object.fromEntries(Object.keys(imuChoices).map(key=>[key,$(`board-${key}`).value])));try{setConfig(await api.send('IMUCONFIG',...args));charts.reset();api.message('IMU配置已写入并读回确认');}catch(e){ready=false;charts.stale('IMU配置写入失败');throw e;}});
 $('board-poll').onchange=()=>{if(!$('board-poll').checked){stopPoll();return;}if(!supported()){stopPoll();return;}
  timer=setInterval(()=>{if(!supported()){stopPoll();return;}if(api.busy())return;api.run(async check=>{try{await readBoard();check();if(ready)await readImu();}catch(e){stopPoll();throw e;}});},1000);
 };
 function reset(){stopPoll();ready=false;charts.reset();clearCharge();$('board-status').textContent='尚未读取板载状态';$('board-imu-data').textContent='尚未读取IMU';render();}
 window.addEventListener('pagehide',stopPoll);reset();return {render,reset};
}
