import {userError} from './messages.mjs?v=20261203-continuous-1';
import {fixedPlan,fixedDuration,fixedPolarity,supportsContinuousFixed} from './fixed-model.mjs?v=20261203-continuous-1';

// Original DCSET / DCSTART workflow. Does not change the preset editor's drafts.
export function attachLegacyFixed(api){
 const $=id=>document.getElementById(id);
 let state=null,confirmed=[null,null];
 function draft(ch){return {ua:fixedPlan($(`legacy-ua-${ch}`).value).ua,polarity:fixedPolarity($(`legacy-polarity-${ch}`).value)};}
 function matches(ch,p){return state?.divider===7&&state[`configured${ch}`]===1&&state[`target_ua${ch}`]===p.ua&&(state[`polarity${ch}`]??0)===p.polarity;}
 function ready(ch){try{const p=draft(ch),mark=confirmed[ch-1];return api.initialized()&&!!mark&&mark.ua===p.ua&&mark.polarity===p.polarity&&matches(ch,p);}catch{return false;}}
 function reset(){state=null;confirmed=[null,null];}
 function onCommand(cmd,args,result){
  if(['BEGIN','END','RESET','RAWARM','CLOCK','WRITE','MASK'].includes(cmd))reset();
  if(['DCSET','DCLOAD','WRESET','WAVE','DATA','APPLY'].includes(cmd)&&[1,2].includes(args[0])){confirmed[args[0]-1]=null;state=null;}
  if(cmd==='DCSTATUS'){
   state=result;
   for(const ch of [1,2])if(confirmed[ch-1]&&!matches(ch,confirmed[ch-1]))confirmed[ch-1]=null;
  }
  if(cmd==='INFO'&&(!result.initialized||result.raw))reset();
 }
 function render(){
  const supported=api.connected()&&api.capabilities()?.dc_api===1;
  $('legacy-duration').max=supportsContinuousFixed(api.capabilities())?'600000':'30000';
  $('legacy-capability').textContent=!api.connected()?'尚未连接。请先连接 RAW 设备并初始化，再配置本面板。':supported?'独立 DCSET / DCSTART 模式可用；与上方预设模式共用同一芯片、两路共享时钟。':'当前固件未声明独立固定电流功能（dc_api=1）；请核对固件版本。反向功能另需 dc_polarity=1。';
  for(const ch of [1,2]){
   $(`legacy-set-${ch}`).disabled=!supported||!api.initialized()||api.busy();
   try{const p=fixedPlan($(`legacy-ua-${ch}`).value),pol=fixedPolarity($(`legacy-polarity-${ch}`).value);
    $(`legacy-preview-${ch}`).textContent=`${pol?'反向':'正向'} · 标称 ${pol?'−':'+'}${(p.na/1e6).toFixed(6)} mA · 码 ${p.code} ×${p.gain} · ${ready(ch)?'独立配置已确认':'需独立配置 / 参数已修改'}`;
   }catch(e){$(`legacy-preview-${ch}`).textContent=userError(e);}
  }
  for(const mode of [1,2,3])$(`legacy-start-${mode}`).disabled=!supported||api.busy()||!api.permit()||!(mode===3?[1,2]:[mode]).every(ready);
  $('legacy-read').disabled=!supported||api.busy();$('legacy-stop').disabled=!api.connected()||api.busy();
 }
 for(const ch of [1,2]){
  $(`legacy-ua-${ch}`).value='0';$(`legacy-polarity-${ch}`).value='0';
  $(`legacy-ua-${ch}`).addEventListener('input',render);$(`legacy-polarity-${ch}`).addEventListener('change',render);
  $(`legacy-set-${ch}`).onclick=()=>api.run(async check=>{
   if(api.capabilities()?.dc_api!==1||!api.initialized())throw Error('请连接支持独立固定电流的固件并初始化');
   const p=draft(ch),direction=api.capabilities()?.dc_polarity===1;
   if(p.polarity&&!direction)throw Error('当前固件不支持反向固定电流');
   check();await api.send('DCSET',ch,p.ua,...(direction?[p.polarity]:[]));check();
   await api.send('DCSTATUS');check();
   if(!matches(ch,p))throw Error('独立固定电流读回不一致，请重新配置');
   confirmed[ch-1]=p;
   api.message(`CH${ch}独立固定电流已配置，未启动；共享时钟已设 ÷128，影响两路。切回上方普通波形时，请先停止两路，到“初始化与校验”写入所需分频并重新上传两路；例如分频指数 0 是 ÷1。`);
  });
 }
 $('legacy-duration').value='1000';
 for(const mode of [1,2,3])$(`legacy-start-${mode}`).onclick=()=>api.run(async check=>{
  if(api.capabilities()?.dc_api!==1||!api.initialized())throw Error('请先连接并初始化');
  if(!api.permit())throw Error('请先确认上方假负载输出许可');
  const duration=fixedDuration($('legacy-duration').value),chs=mode===3?[1,2]:[mode];
  if(duration>30000&&!supportsContinuousFixed(api.capabilities()))throw Error('当前固件未声明 10 分钟固定电流功能，请升级 board-10；旧版本独立模式仍限 30000 ms。');
  if(!chs.every(ready))throw Error('所选通道的独立配置未确认或已修改，请重新配置');
  check();const info=await api.send('INFO');check();
  if(!info.initialized||info.raw)throw Error('请先初始化并退出 RAW 模式');
  await api.send('DCSTATUS');check();
  if(!chs.every(ready))throw Error('独立固定电流或 /128 时钟已改变，请重新配置');
  if(duration>30000&&(state.dc_continuous!==1||state.max_duration_ms!==600000))throw Error('设备未确认长时固定电流能力；请重新连接并核对固件。未发送启动命令。');
  if(Number.isFinite(state.max_duration_ms)&&duration>state.max_duration_ms)throw Error(`独立模式运行时长为 ${duration} ms，超过设备读回上限 ${state.max_duration_ms} ms。请缩短本面板时长后再启动。`);
  await api.send('ARM',1);check();await api.send('DCSTART',mode,duration);
  api.message(`已请求独立固定电流运行 ${duration} ms；到期停止，不自动续期；芯片循环边界连续性未实测。`);
 });
 $('legacy-read').onclick=()=>api.run(async()=>{$('legacy-state').textContent=JSON.stringify(await api.send('DCSTATUS'),null,2);});
 $('legacy-stop').onclick=()=>api.run(async()=>{await api.send('STOP',0);api.message('两路已停止，保留芯片配置；不会自动恢复输出');});
 render();return {render,reset,onCommand};
}
