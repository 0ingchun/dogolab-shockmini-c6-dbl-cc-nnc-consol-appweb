import {currentSettings,validateCurrentWave,currentUpload,calibratedReceipt,modelPeak,currentDescription} from './current-model.mjs';
import {preparation} from './clock-planner.mjs';
import {attachExtended} from './extended-ui.mjs';
import {userError,eventReason} from './messages.mjs?v=20261217-raw14';
import {schema} from './schema.mjs';
import {fixedPlan,fixedDuration,fixedPolarity,fixedDurationLimit,supportsContinuousFixed} from './fixed-model.mjs?v=20261217-raw14';
import {channelFileChecked,effectiveWave} from './channel-model.mjs?v=20261217-raw14';
import {attachLegacyFixed} from './legacy-fixed-ui.mjs?v=20261217-raw14';
import {defaults,values,uint,validateWave,upload,script} from './model.mjs?v=20261217-raw14';
import {Usb,Ble,Client} from './transport.mjs?v=20261217-raw14';
import {attachWaveTools} from './wave-tools.mjs?v=20261217-raw14';
import {attachLeadSettings} from './lead-ui.mjs?v=20261217-raw14';
import {systemSettingsChecked,leadArgs,leadWords} from './lead-model.mjs?v=20261217-raw14';
import {attachBoardPanel} from './board-panel.mjs?v=20261217-raw14';
const $=id=>document.getElementById(id), records=[], waveTools=new Map();
let busy=false, generation=0, initialized=false, lastInfo={}, uploaded=[null,null], leadSettings,boardPanel,legacyFixed;
let fixedState=null, models=[null,null], appliedBegin=null, appliedClock=null, extended;
const currentDraft=ch=>currentSettings({mode:$(`current-mode-${ch}`).value,target_ua:Number($(`current-target-${ch}`).value),allow_clipping:$(`current-clip-${ch}`).checked});
function setCurrent(ch,c={}){c=currentSettings(c);$(`current-mode-${ch}`).value=c.mode;$(`current-target-${ch}`).value=c.target_ua;$(`current-clip-${ch}`).checked=c.allow_clipping;}
async function prepareDevice(check=()=>{}){check();
 if(!$('auto-prepare').checked){if(!initialized)throw Error('请先初始化芯片');await verifyClock();return;}
 const info=await send('INFO');check();if(info.raw)throw Error('请先退出 RAW 模式');
 const state=info.initialized?await send('STATUS'):{};if(state.running1||state.running2)throw Error('请先停止两路输出；自动准备不会复位正在运行的芯片');
 if(!$('auto-prepare').checked){if(!info.initialized)throw Error('请先初始化芯片');await verifyClock();return;}
 const jobs=preparation(readForm('begin-fields',schema.begin),{divider:uint($('divider').value),output:+$('clockout').checked},!!info.initialized,appliedBegin,appliedClock);
 for(const [cmd,...a]of jobs){check();if(cmd==='CALINFO'&&client.hello?.current_pipeline!==1)continue;await send(cmd,...a);}
}
function trustedWave(ch){if(readyChannel(ch)&&models[ch-1])return models[ch-1];const w=effectiveWave(channelFile(ch));if(currentSettings(w.current).mode!=='raw')throw Error(`CH${ch}请先上传并读回电流换算结果`);return w;}
function message(s,error=false){$('message').textContent=error?userError(s):s;$('message').classList.toggle('error',error);}
function log(kind,data){records.push({time:new Date().toISOString(),kind,data});if(records.length>2000)records.shift();$('log').textContent=records.slice(-220).map(x=>`${x.time.slice(11,23)} ${x.kind} ${typeof x.data==='string'?x.data:JSON.stringify(x.data)}`).join('\n');$('log').scrollTop=$('log').scrollHeight;}
function invalidate(){uploaded=[null,null];models=[null,null];fixedState=null;for(const ch of [1,2])if($(`peak-${ch}`))preview(ch);}
function liveView(live){
 const supported=client.connected && client.hello?.lead_live===1;
 const label=['未检测','脱落报警','运行中，未报脱落','双路报警，来源未定'];
 for(const [i,id] of ['live-ch1','live-ch2'].entries()){
  const code=supported?live?.channels?.[i]:undefined;
  $(id).textContent=label[code]??'未检测';
  $(id).dataset.code=String(code??0);
 }
 $('live-policy').textContent=!client.connected?'等待连接':!supported?'旧固件 · 无实时上报':
   !live?'等待读回':(live.stop?'脱落停机':'仅报警')+' · '+(live.auto?'跟随通道':live.mask?'手动检测':'检测关闭');
 $('live-history').textContent=!supported||!live?'暂无记录':!live.trips?'无报警':
   live.trips+' 次 · 最近 '+['未知','CH1','CH2','双路'][live.last_mask]+' · '+(live.last_ms/1000).toFixed(2)+' s';
}
function liveControls(){
 const supported=client.connected && client.hello?.lead_live===1;
 $('lead-stop').disabled=$('lead-policy-apply').disabled=!supported || !initialized || busy;
}
$('lead-policy-apply').onclick=()=>operation(async check=>{
 if(client.hello?.lead_live!==1)throw Error('需要 board-14 固件');
 const wanted=+$('lead-stop').checked;
 await send('LEADSTOP',wanted);check();
 const current=await send('STATUS');check();
 if(current.lead_live?.stop!==wanted)throw Error('脱落停机设置读回不一致');
 message(wanted?'已开启脱落停机，触发后需手动重新启动':'脱落仅报警，运行中自动复查');
});
function offline(e){liveView(null);$('lead-stop').checked=false;initialized=false;appliedBegin=appliedClock=null;invalidate();legacyFixed?.reset();leadSettings?.reset();boardPanel?.reset();$('permit').checked=$('raw-permit').checked=false;$('state').textContent='未连接';$('info').textContent='已断开。先前状态已失效；重新连接后读取设备状态。';message(e?.message||'连接已关闭',!!e);renderEnabled();}
function event(m){
 if(m.event==='lead_live'){liveView(m.lead_live);return;}
 if(m.event==='shutdown'||m.event==='stopped')liveView(null);
 if(m.event==='shutdown'){$('lead-stop').checked=false;initialized=false;invalidate();legacyFixed?.reset();leadSettings?.reset();$('info').textContent=`固件报告已关闭：${eventReason(m.reason)}。可读取状态确认。`;message(`已关闭：${eventReason(m.reason)}`);}else if(m.event==='stopped'){
 const reason={lead_off:'电极脱落',low_voltage:'低压',low_voltage_and_lead_off:'低压及电极脱落'}[m.reason];
 if(reason){$('info').textContent=`保护停止：${reason}；两路输出和BOOST已关闭，初始化及波形配置保留。\n故障快照：${JSON.stringify(m.fault??{})}`;message(`保护停止：${reason}。处理原因并清除对应故障标志后，可手动重新启动，无需重新初始化/上传。`,true);}
 else message(m.reason==='duration_elapsed'?'运行到期，输出已停止，配置保留':`输出已停止：${eventReason(m.reason)}，配置保留`);
 }renderEnabled();}
const client=new Client(log,event,offline);
function readyChannel(ch){try{return initialized&&uploaded[ch-1]===fingerprint(ch);}catch{return false;}}
function isFixed(ch){return $(`preset-${ch}`).value==='fixed';}
function clockDraft(){const source=readForm('begin-fields',schema.begin).sourceHz,divider=uint($('divider').value);if(divider>7)throw Error('分频编码范围0–7');return {source,divider};}
async function verifyClock(){
 if(client.hello?.wave_unified!==1)return;
 const expected=clockDraft(),info=await send('INFO');
 if(!info.initialized||info.raw)throw Error('请先初始化并退出 RAW 模式');
 if(info.source_hz!==expected.source||info.divider!==expected.divider)throw Error(`共享时钟与设备不一致：界面为 ${expected.source} Hz ÷ ${2**expected.divider}，设备为 ${info.source_hz} Hz ÷ ${2**info.divider}。请先停止两路，在“初始化与校验”明确写入分频（修改源频率需重新初始化），再重新上传两路。`);
}
function renderEnabled(){liveControls();document.querySelectorAll('[data-device]').forEach(b=>b.disabled=!client.connected||(busy&&b.id!=='end'));$('usb').disabled=$('ble').disabled=client.connected||busy;$('disconnect').disabled=!client.connected;
  boardPanel?.render();extended?.render();leadSettings?.capability(client.connected?client.hello:null);
  legacyFixed?.render();
  document.querySelectorAll('[data-start]').forEach(b=>{const mode=+b.dataset.start,chs=mode>2?[1,2]:[mode],ready=chs.every(readyChannel);b.disabled=!client.connected||busy||!ready||!$('permit').checked;b.title=!ready?`先初始化并上传${chs.map(ch=>'CH'+ch).join('、')}的当前波形`:!$('permit').checked?'请先确认假负载并允许输出':'';});
}
// A bad click/input or rejected command is not an END request. Link loss and
// firmware shutdown have their own state handlers; abort only this operation.
async function operation(fn){if(busy)return;busy=true;renderEnabled();const g=generation;try{await fn(()=>{if(g!==generation)throw Error('操作已取消');});}catch(e){message(e.message,true);log('ERROR',e.message);}finally{busy=false;renderEnabled();}}
async function send(cmd,...args){
 if(client.hello?.lead_low!==true){
  if(['READ','WRITE','MASK'].includes(cmd)&&args[0]===0&&[0x33,0x34].includes(args[1]))throw Error('当前固件不支持低阈值寄存器 G33/G34');
  if(cmd==='LEAD'&&(args.length>9||(args[0]&&args[6]!==1)))throw Error('旧固件仅支持九参数高检测或关闭检测');
 }
 if((cmd==='BOOST'&&args[0])||(cmd==='ARM'&&args[0])||(cmd==='RAWARM'&&args[1])||['START','DCSTART','RUN'].includes(cmd)){if(!$('permit').checked)throw Error('请确认假负载并允许输出');}if(cmd==='RAWARM'&&args[1]&&!$('raw-permit').checked)throw Error('未允许专家输出');const r=await client.request(cmd,...args);
 if(r.lead_live)liveView(r.lead_live);
 if(['BEGIN','RESET','END'].includes(cmd)){$('lead-stop').checked=false;liveView(null);}
 if(['BEGIN','END','RESET','RAWARM','CLOCK','WRITE','MASK','DCSET'].includes(cmd))invalidate();if(['BEGIN','END','RESET','RAWARM','WRITE','MASK'].includes(cmd))leadSettings?.reset();if(cmd==='LEAD')leadSettings?.confirmed(args);if(['WRESET','WAVE','DATA','APPLY','CALAPPLY','DCLOAD'].includes(cmd)&&[1,2].includes(args[0])){fixedState=null;uploaded[args[0]-1]=null;models[args[0]-1]=null;preview(args[0]);}if(cmd==='DCSET'){$('divider').value='7';$('clockout').checked=false;for(const ch of [1,2])preview(ch);}if(cmd==='DCSTATUS')fixedState=r;if(cmd==='BEGIN'){initialized=true;appliedBegin=[...args];appliedClock=null;}if(cmd==='CLOCK')appliedClock=[...args];if(cmd==='CALINFO'&&$('cal-info'))$('cal-info').textContent=JSON.stringify(r,null,2);if(['END','RESET'].includes(cmd))initialized=false;legacyFixed?.onCommand(cmd,args,r);return r;}
async function status(){lastInfo=await send('INFO');let s={};if(lastInfo.initialized&&!lastInfo.raw)s=await send('STATUS');else liveView(null);initialized=!!lastInfo.initialized;$('info').textContent=`${lastInfo.firmware} · ${client.hello?.revision??'旧版'} · 库 ${client.hello?.library_version??'未知'}\nEN GPIO${lastInfo.en}=${lastInfo.en_level} · BOOST=${lastInfo.boost} · 初始化=${lastInfo.initialized} · RAW=${lastInfo.raw}\n${Object.entries(s).filter(([k])=>!['id','ok','lead_live'].includes(k)).map(([k,v])=>`${k}=${v}`).join('  ')}`;return s;}
function form(target,fields,config=defaults(fields)){
  const box=$(target);box.replaceChildren();for(const [key,label,,lo,hi]of fields){const l=document.createElement('label'),leadMode=target==='lead-fields'&&key==='mode',input=document.createElement(key==='asymmetric'||leadMode?'select':'input');l.append(document.createTextNode(label));input.dataset.key=key;
    if(key==='asymmetric'){input.add(new Option('关闭（正负共用样点）','0'));input.add(new Option('开启（正64点＋负64点）','1'));}
    else if(leadMode)['双检测','高检测','低检测（实验）'].forEach((name,i)=>input.add(new Option(name,String(i))));
    else{input.type='number';input.min=lo;input.max=hi;input.step=1;}
    input.value=config[key];l.append(input);box.append(l);}
}
function readForm(target,fields){const c={};$(target).querySelectorAll('input, select').forEach(x=>{try{c[x.dataset.key]=uint(x.value);}catch(e){throw Error(`“${fields.find(f=>f[0]===x.dataset.key)?.[1]??x.dataset.key}”：${e.message}。请修正此输入框。`);}});values(fields,c);return c;}
form('begin-fields',schema.begin);form('lead-fields',schema.lead);
const lvdFields=[['enabled','电路使能 0/1',0,0,1],['code','阈值码 0–4',0,0,4],['irq','中断使能 0/1',0,0,1]];
const irqFields=[['ch','通道 1/2',2,1,2],['enable','中断使能 0/1',1,0,1],['first','第一地址',1,0,127],['second','第二地址',127,0,127],['count','计数门限',2,0,255]];
form('lvd-fields',lvdFields);form('irq-fields',irqFields);
function wave(ch){const config=readForm(`wave-${ch}`,schema.wave),text=$(`samples-${ch}`).value.trim();const samples=text?text.split(/[\s,]+/).map(uint):[];const current=currentDraft(ch);validateCurrentWave(config,samples,current);return {schema:1,kind:'nnc6521-waveform',config,samples,current};}
function channelFile(ch){return isFixed(ch)?channelFileChecked({schema:1,kind:'nnc6521-fixed-current',microamps:$(`dc-ua-${ch}`).value,polarity:$(`dc-polarity-${ch}`).value}):wave(ch);}
function fingerprint(ch){return JSON.stringify({file:channelFile(ch),clock:clockDraft()});}
function preview(ch){
 const fixed=isFixed(ch);$(`normal-${ch}`).hidden=fixed;$(`sample-block-${ch}`).hidden=fixed;$(`fixed-${ch}`).hidden=!fixed;
 $(`generate-${ch}`).textContent=fixed||$(`preset-${ch}`).value==='custom'?'更新预览（不发送）':'生成预设（不发送）';
 try{
 if(fixed){const file=channelFile(ch),p=fixedPlan(file.microamps),clock=clockDraft(),limit=fixedDurationLimit(clock.source,clock.divider,client.hello);
  $(`peak-${ch}`).textContent=`${file.polarity?'反向（芯片负相）':'正向（芯片正相）'} · 标称 ${file.polarity?'−':'+'}${(p.na/1e6).toFixed(6)} mA · 码 ${p.code} ×${p.gain} · ${readyChannel(ch)?'已上传':'尚未上传 / 有修改'}`;
  $(`axis-${ch}`).textContent=`${supportsContinuousFixed(client.hello)?'恒定样点持续运行示意；芯片自行循环，中途不软件重启。循环边界连续性未实测。':'旧固件固定段示意，非实测；受当前时钟限制。'} 当前允许 1–${limit} ms；使用上方公共时长。${client.hello?.wave_unified===1?'':'需 board-9 / wave_unified=1 固件。'}`;
  const y=70-(p.na?45:0)*(file.polarity?-1:1);$(`plot-${ch}`).setAttribute('points',`20,${y} 580,${y}`);
 }else{const w=wave(ch),{config:c,samples}=w,confirmed=readyChannel(ch)?models[ch-1]:null,peak=confirmed?modelPeak(confirmed):validateCurrentWave(c,samples,w.current);$(`peak-${ch}`).textContent=`标称峰值 ${(peak/1000).toFixed(4)} mA · ${samples.length} 点 · ${readyChannel(ch)?'已上传':'尚未上传 / 有修改'} · ${confirmed?currentDescription(confirmed):w.current.mode==='raw'?'原始码模型（非实测）':'目标值，待芯片系数换算'}`;
  $(`axis-${ch}`).textContent='横轴为样点序号，显示保持阶梯；不是时间轴，不模拟 AM 载波，不是实测。';
  let points=[],index=0,steps=samples.length*(c.positiveEnabled+c.negativeEnabled);if(c.asymmetric)steps=128;
  for(const [phase,sign]of [['positive',1],['negative',-1]])if(c[phase+'Enabled'])samples.forEach((s,i)=>{if(c.asymmetric&&((phase==='positive')!==(i<64)))return;const v=((s>>c[phase+'Shift'])+c[phase+'Offset'])/255*52*sign,x=20+index*560/steps;points.push(`${x},${70-v}`,`${20+(index+1)*560/steps},${70-v}`);index++;});
  $(`plot-${ch}`).setAttribute('points',points.join(' '));
 }}catch(e){$(`peak-${ch}`).textContent=userError(e);$(`plot-${ch}`).setAttribute('points','');}if(!fixed)waveTools.get(ch)?.refresh();leadSettings?.refresh();}
function save(name,data){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
for(const ch of [1,2]){
 const card=document.createElement('article');card.className='panel channel';card.innerHTML=`<h2>CH${ch} <span class="eyebrow">/ CN${ch}</span></h2>
 <svg viewBox="0 0 600 140" role="img" aria-label="CH${ch}标称波形示意"><path d="M20 70H580" stroke="#365260"/><polyline id="plot-${ch}" fill="none" stroke="#59d7b0" stroke-width="2"/></svg><p id="peak-${ch}" class="peak"></p><small id="axis-${ch}"></small>
 <div id="sample-block-${ch}"><label>8 位原始样点<textarea id="samples-${ch}" rows="3" spellcheck="false">0, 0</textarea></label></div>
 <div class="actions"><label>波形预设<select id="preset-${ch}" aria-label="CH${ch}波形预设"><option value="zero">零样点</option><option value="pulse">双相脉冲</option><option value="fixed">固定电流 · 单极性恒定段</option><option value="sine">正弦包络</option><option value="triangle">三角包络</option><option value="asym">非对称64+64</option><option value="am">AM包络</option><option value="custom">自定义 / 导入（保留草稿）</option></select></label><button id="generate-${ch}">生成预设（不发送）</button></div>
 <div id="fixed-${ch}" hidden><label>方向<select id="dc-polarity-${ch}"><option value="0">正向（芯片正相）</option><option value="1">反向（芯片负相）</option></select></label><label>目标电流大小 µA<input id="dc-ua-${ch}" type="number" min="0" max="100000" step="1" value="0"></label><p>128 个相同样点，仅启用所选半周；无死区、静默、AM或放电。保持当前共享时钟，board-10 允许恒定样点跨周期运行，最长 10 分钟，到时停止，不自动续期。运行中不以 STOP/START 拼接，循环边界是否完全无断流尚未实测；旧固件仍受单段长度和 30 秒限制。正反向是芯片相位标记，端子方向和平直度须实测。</p><small>整数 µA，按码值向下量化；非零输入至少 26 µA。100000 µA 是标称参数上限，并非整板保证值。仅用于电阻假负载台架。</small></div>
 <div id="normal-${ch}"><div class="fields"><label>电流模型<select id="current-mode-${ch}"><option value="raw">原始码 · 25.5µA 标称</option><option value="factory">出厂 OTP · 严格</option><option value="compatible">允许修复／默认系数回退</option></select></label><label>模型目标峰值 µA<input id="current-target-${ch}" type="number" min="1000" max="100000" value="5000"></label><label><input id="current-clip-${ch}" type="checkbox">明确允许码值截顶</label></div><p>系数模式把数组视为形状，上传时由芯片系数换算；严格模式不会静默回退。目标值和模型值均不是实测电流。</p><details><summary>完整波形参数 · 21项</summary><div id="wave-${ch}" class="fields channel-fields"></div></details></div>
 <div class="actions"><button id="upload-${ch}" class="primary" data-device>上传 CH${ch}（不启动）</button><button id="stop-${ch}" data-device>停止 CH${ch}</button><button id="export-${ch}">导出波形</button><button id="import-${ch}">导入波形</button><input id="file-${ch}" type="file" accept=".json,application/json" hidden></div>`;$('channels').append(card);form(`wave-${ch}`,schema.wave);
 $(`preset-${ch}`).value='zero';$(`dc-ua-${ch}`).value='0';$(`dc-polarity-${ch}`).value='0';
 card.addEventListener('input',()=>{preview(ch);renderEnabled();});
 $(`generate-${ch}`).onclick=()=>{let c=defaults(schema.wave),data=[0,0];const name=$(`preset-${ch}`).value;
  if(name==='fixed'||name==='custom'){preview(ch);renderEnabled();message(`CH${ch}草稿预览已更新；未上传，未启动`);return;}
  if(name==='pulse')data=[0,39];
  if(['sine','triangle'].includes(name)){data=Array.from({length:64},(_,i)=>Math.round(39*(name==='sine'?Math.sin(Math.PI*i/63):1-Math.abs(2*i/63-1))));c.positiveTicks=c.negativeTicks=8;}
  if(name==='asym'){data=[...Array(64).fill(39),...Array(64).fill(20)];c.asymmetric=1;c.positiveTicks=4;c.negativeTicks=8;}
  if(name==='am'){data=[0,10,20,30,39,30,20,10];Object.assign(c,{negativeEnabled:0,alternating:1,alternatingPeriodTicks:200,alternatingSilentTicks:20,positiveTicks:2000,restTicks:0,silentTicks:2000});}
  form(`wave-${ch}`,schema.wave,c);$(`samples-${ch}`).value=data.join(', ');preview(ch);renderEnabled();message(`只更新CH${ch}编辑器；请上传CH${ch}后再启动`);};
 $(`preset-${ch}`).onchange=()=>{preview(ch);renderEnabled();message(isFixed(ch)?`CH${ch}已选固定电流；设置大小和方向后上传，不会自动启动`:`CH${ch}保留普通波形草稿；选择预设后点击“生成预设”才覆盖草稿，未发送`);};
 $(`upload-${ch}`).onclick=()=>operation(async check=>{
  const file=channelFile(ch),mark=fingerprint(ch),fixed=file.kind==='nnc6521-fixed-current';
  if(fixed&&client.hello?.wave_unified!==1)throw Error('固定电流统一操作需要 board-9 / wave_unified=1 固件');
  await prepareDevice(check);check();
  if(fixed){await send('DCLOAD',ch,file.microamps,file.polarity);check();const s=await send('DCSTATUS');check();
   if(s[`configured${ch}`]!==1||s[`target_ua${ch}`]!==file.microamps||s[`polarity${ch}`]!==file.polarity)throw Error('固定电流配置读回不一致，请重新上传');
  }else {if(file.current.mode!=='raw'&&client.hello?.current_pipeline!==1)throw Error('此固件不支持电流换算，请升级 board-12');let receipt;for(const [cmd,...a]of currentUpload(ch,file)){check();receipt=await send(cmd,...a);}if(file.current.mode!=='raw'&&receipt.channel!==ch)throw Error('系数读回通道不一致');models[ch-1]=calibratedReceipt(file,receipt);}
  check();uploaded[ch-1]=mark;preview(ch);await status();message(`CH${ch}上传完成，未启动；共享时钟未改变`);
 });
 $(`stop-${ch}`).onclick=()=>operation(async()=>{await send('STOP',ch);await status();message(`CH${ch}停止命令完成`);});
 $(`export-${ch}`).onclick=()=>{try{save(`nnc-ch${ch}.json`,channelFile(ch));}catch(e){message(e.message,true);}};
 $(`import-${ch}`).onclick=()=>$(`file-${ch}`).click();
 $(`file-${ch}`).onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>100000)throw Error('文件过大');const w=channelFileChecked(JSON.parse(await file.text()));if(busy)throw Error('当前操作进行中，请完成后再导入');
  if(w.kind==='nnc6521-fixed-current'){$(`preset-${ch}`).value='fixed';$(`dc-ua-${ch}`).value=w.microamps;$(`dc-polarity-${ch}`).value=w.polarity;}
  else{$(`preset-${ch}`).value='custom';form(`wave-${ch}`,schema.wave,w.config);$(`samples-${ch}`).value=w.samples.join(', ');setCurrent(ch,w.current);}
  preview(ch);renderEnabled();message(`已导入CH${ch}编辑器；请上传CH${ch}后再启动`);
 }catch(err){message(err.message,true);}finally{e.target.value='';}};
 waveTools.set(ch,attachWaveTools($(`normal-${ch}`),{ch,get:()=>{if(isFixed(ch))throw Error('当前已切换为固定电流，请关闭普通波形编辑器');return wave(ch);},clock:clockDraft,peer:()=>channelFile(3-ch),applyClock:plan=>{if(plan.divider!==clockDraft().divider){const peer=3-ch;if(plan.peer&&!isFixed(peer))form(`wave-${peer}`,schema.wave,plan.peer);$('divider').value=plan.divider;invalidate();}},duration:()=>$('duration').value,message,
  stop:()=>$('end').click(),apply:(config,samples,current)=>{if(isFixed(ch))throw Error('当前已切换为固定电流');validateCurrentWave(config,samples,current??currentDraft(ch));if(current)setCurrent(ch,current);form(`wave-${ch}`,schema.wave,config);$(`samples-${ch}`).value=samples.join(', ');preview(ch);renderEnabled();message(`CH${ch}草稿已应用到界面，尚未上传，未启动输出`);}
 }));
 preview(ch);
}
function refreshChannels(){for(const ch of [1,2])preview(ch);renderEnabled();}
$('begin-fields').addEventListener('input',refreshChannels);
for(const id of ['divider','duration'])$(id).addEventListener('input',refreshChannels);
leadSettings=attachLeadSettings({lead:()=>readForm('lead-fields',schema.lead),wave:trustedWave});
boardPanel=attachBoardPanel({connected:()=>client.connected,capabilities:()=>client.hello,busy:()=>busy,send,run:operation,message});
extended=attachExtended({connected:()=>client.connected,capabilities:()=>client.hello,busy:()=>busy,send,run:operation,message,prepare:prepareDevice,loadDC:(ch,polarity)=>{const c=defaults(schema.wave);Object.assign(c,{positiveEnabled:+!polarity,negativeEnabled:+!!polarity,sourceBEnabled:1,positiveTicks:1,negativeTicks:1,restTicks:0,silentTicks:0});form(`wave-${ch}`,schema.wave,c);$(`samples-${ch}`).value='255';$(`preset-${ch}`).value='custom';setCurrent(ch,{mode:'factory',target_ua:1000});preview(ch);renderEnabled();},ready:readyChannel});
legacyFixed=attachLegacyFixed({connected:()=>client.connected,capabilities:()=>client.hello,initialized:()=>initialized,busy:()=>busy,permit:()=>$('permit').checked,send,run:operation,message});

function systemSettings(){const lvd=readForm('lvd-fields',lvdFields),irq=readForm('irq-fields',irqFields);return systemSettingsChecked({schema:1,kind:'nnc6521-system-settings',
 begin:readForm('begin-fields',schema.begin),clock:{divider:uint($('divider').value),output:+$('clockout').checked,us:uint($('us').value)},
 lead:readForm('lead-fields',schema.lead),lead_settings:leadSettings.get(),lvd:{enabled:lvd.enabled,threshold:lvd.code,irq:lvd.irq},
 irq:{channel:irq.ch,enabled:irq.enable,first:irq.first,second:irq.second,count:irq.count},auto_prepare:$('auto-prepare').checked,duration_ms:uint($('duration').value)});}
function applySystemSettings(data){
 // Validate the entire file before touching any editor. Import never sends commands.
 const s=systemSettingsChecked(data);$('auto-prepare').checked=s.auto_prepare??true;form('begin-fields',schema.begin,s.begin);form('lead-fields',schema.lead,s.lead);
 form('lvd-fields',lvdFields,{enabled:s.lvd.enabled,code:s.lvd.threshold,irq:s.lvd.irq});form('irq-fields',irqFields,{ch:s.irq.channel,enable:s.irq.enabled,first:s.irq.first,second:s.irq.second,count:s.irq.count});
 $('divider').value=s.clock.divider;$('clockout').checked=!!s.clock.output;$('us').value=s.clock.us;$('duration').value=s.duration_ms;leadSettings.set(s.lead_settings);
 refreshChannels();message('系统设置已导入界面；波形和输出许可不变，未发送至芯片');
}
$('system-export').onclick=()=>{try{save('nnc-system-settings.json',systemSettings());message('系统设置已导出（不含波形和输出许可）');}catch(e){message(e.message,true);}};
$('system-import').onclick=()=>$('system-file').click();
$('system-file').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>100000)throw Error('文件过大');const data=JSON.parse((await file.text()).replace(/^\uFEFF/,''));if(busy)throw Error('当前操作进行中，请完成后再导入');applySystemSettings(data);}catch(err){message(err.message,true);}finally{e.target.value='';}};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('.workspace').forEach(p=>p.hidden=p.id!==b.dataset.tab);document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('selected',x===b));});
async function connect(type){if(busy)return;busy=true;renderEnabled();try{await client.connect(type==='USB'?new Usb():new Ble());$('state').textContent=`${type} 已连接`;await status();message('已连接。请到“初始化与校验”初始化芯片。');}catch(e){offline(e);}finally{busy=false;renderEnabled();}}
$('usb').onclick=()=>connect('USB');$('ble').onclick=()=>connect('BLE');
$('disconnect').onclick=async()=>{generation++;await client.close();offline();};
$('end').onclick=async()=>{generation++;try{await client.end();initialized=false;invalidate();legacyFixed?.reset();leadSettings?.reset();message('END完成，芯片与升压关闭');await status();}catch(e){message(e.message,true);}finally{renderEnabled();}};
$('permit').onchange=()=>{renderEnabled();if(!$('permit').checked&&client.connected)$('end').click();};
$('raw-permit').onchange=()=>{if(!$('raw-permit').checked&&client.connected)$('end').click();};
$('refresh').onclick=()=>operation(async()=>{await status();message('状态已刷新');});
$('reset').onclick=()=>operation(async()=>{await send('RESET');await status();message('芯片已复位，需重新初始化');});
$('begin').onclick=()=>operation(async()=>{await send('BEGIN',...values(schema.begin,readForm('begin-fields',schema.begin)));await status();message('初始化完成，输出未启动');});
$('clock').onclick=()=>operation(async()=>{await send('CLOCK',uint($('divider').value),+$('clockout').checked);message(`共享分频已写入：÷${2**uint($('divider').value)}，影响两路波形及检测延时。请重新生成/核对时序并上传两路；未自动启动。`);});
$('ticks').onclick=()=>operation(async()=>message(JSON.stringify(await send('TICKS',uint($('us').value)))));
document.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>operation(async check=>{
 if(!$('permit').checked)throw Error('请先确认假负载并允许输出');if(!initialized)throw Error('请先初始化');
 const mode=+b.dataset.start,chs=mode>2?[1,2]:[mode],snapshots={};
 for(const ch of chs){if(uploaded[ch-1]!==fingerprint(ch))throw Error(`CH${ch}未上传或参数已修改。请先点击该通道“上传”，等上传完成再启动；本次未发送启动命令，也未自动执行 END。`);snapshots[ch]=trustedWave(ch);}
 const duration=fixedDuration($('duration').value),fixed=chs.some(isFixed);
 if(!chs.every(isFixed)&&duration>30000)throw Error('普通波形或普通/固定混合运行仍限 1–30000 ms；只有本次启动的通道全部为固定电流时才支持 10 分钟。');
 if(fixed){if(client.hello?.wave_unified!==1)throw Error('需要 board-9 / wave_unified=1 固件');
  const clock=clockDraft(),limit=fixedDurationLimit(clock.source,clock.divider,client.hello);if(duration>limit)throw Error(`运行时长设为 ${duration} ms，但当前时钟 ${clock.source} Hz ÷ ${2**clock.divider} 下固定电流最多持续 ${limit} ms。旧固件请缩短上方运行时长；10 分钟需更新到 board-10。也可改用下方“独立固定电流”模式（会将两路时钟改为 ÷128）。如手动修改共享时钟，需重新上传两路。本次未启动。`);
 }
 // Preflight all math before ARM. Only confirmed uploaded snapshots drive thresholds.
 const lead=leadSettings.beforeStart(mode,snapshots);check();await verifyClock();check();
 if(lead){await send('LEAD',...leadArgs(lead,client.hello));check();}
 await send('ARM',1);check();await send(fixed?'RUN':'START',mode,duration);message(`设备已接受${({1:'CH1',2:'CH2',3:'双路同步',4:'双路独立'})[mode]}启动命令，设定运行 ${duration} ms；这不是实际电流测量，停止/故障以设备事件为准。`);
}));
$('lead-apply').onclick=()=>operation(async()=>{const {config}=leadSettings.previewConfig();await send('LEAD',...leadArgs(config,client.hello));message('检测配置已写入，不代表检测性能已验证');});
$('lead-read').onclick=()=>operation(async check=>{
 const bytes=[],out=$('lead-readout');out.textContent='正在读取阈值…';
 try{
  for(const address of client.hello?.lead_low===true?[49,50,51,52]:[49,50]){
   check();const r=await send('READ',0,address);check();
   if(r.bank!==0||r.address!==address)throw Error('阈值回读地址不符');
   bytes.push(r.value);
  }
  const {high,low}=leadWords(bytes);
  out.textContent=`寄存器快照：高阈值 ${high} · 低阈值 ${low??'旧固件不读取'}。未修改草稿。`;
 }catch(e){out.textContent='未取得完整快照。请确认芯片已初始化。';throw e;}
});
$('lvd-apply').onclick=()=>operation(async()=>{await send('LVD',...values(lvdFields,readForm('lvd-fields',lvdFields)));message('低压检测配置已写入；不是电池电压测量，也不表示低压故障已清除。');});
$('irq-apply').onclick=()=>operation(async()=>{await send('WIRQ',...values(irqFields,readForm('irq-fields',irqFields)));message('波形中断配置已写入');});
$('irq-clear').onclick=()=>operation(async()=>{await send('CLEAR',2,readForm('irq-fields',irqFields).ch,1,1);message('波形中断已清除');});
document.querySelectorAll('[data-command]').forEach(b=>b.onclick=()=>operation(async()=>{const [c,...a]=b.dataset.command.split(' ');await send(c,...a.map(uint));message(`${b.textContent}：命令已完成。${c==='IRQ'?`读回结果请看通信记录。`:'清除中断不等于消除故障原因，也不会自动恢复输出。'}`);}));
schema.registers.forEach((r,i)=>{const o=new Option(`${r.bank?'W':'G'}${r.address.toString(16).padStart(2,'0').toUpperCase()} · ${r.name}`,i);$('reg-select').add(o);});
function selectedReg(){return schema.registers[+$('reg-select').value];}
function regForm(value=0){const r=selectedReg();$('reg-note').textContent=(r.experimental?'实验字段 · ':'')+r.note;$('reg-fields').replaceChildren();r.fields.forEach(([name,shift,width,max],i)=>{const l=document.createElement('label');l.textContent=name;const input=document.createElement('input');input.type='number';input.min=0;input.max=max;input.value=(value>>shift)&((1<<width)-1);input.id=`rf-${i}`;l.append(input);$('reg-fields').append(l);});}
$('reg-select').onchange=()=>regForm();regForm();
$('reg-read').onclick=()=>operation(async()=>{const r=selectedReg(),v=(await send('READ',r.bank,r.address)).value;$('reg-value').value=`0x${v.toString(16).padStart(2,'0')}`;regForm(r.bank===1&&[0x28,0x68].includes(r.address)?(v>>3)&1:v);message(`读回 ${v} (0x${v.toString(16)})`);});
$('reg-write').onclick=()=>operation(async()=>{const r=selectedReg();await send('WRITE',r.bank,r.address,uint($('reg-value').value));invalidate();message('字节写入完成；注意部分状态寄存器读写语义不同');});
$('reg-mask').onclick=()=>operation(async()=>{const r=selectedReg();let mask=0,value=0;r.fields.forEach(([,shift,width,max],i)=>{const v=uint($(`rf-${i}`).value);if(v>max)throw Error('字段值超范围');mask|=((1<<width)-1)<<shift;value|=v<<shift;});await send('MASK',r.bank,r.address,mask,value);invalidate();message('寄存器字段写入完成；两路上传确认已失效，普通运行前需重新上传。');});
$('raw-open').onclick=()=>operation(async()=>{const duration=uint($('raw-duration').value);if(duration<100||duration>30000)throw Error('RAW时长100–30000ms');if($('raw-permit').checked)await send('ARM',1);await send('RAWARM',duration,+$('raw-permit').checked);message('RAW会话已开启，截止不会被后续写入延长');});
Object.keys(schema.recipes).forEach(k=>$('recipe').add(new Option(k,k)));$('recipe').onchange=()=>$('script').value=schema.recipes[$('recipe').value];$('recipe').onchange();
async function wait(ms,check){const until=performance.now()+ms;while(performance.now()<until){check();await new Promise(r=>setTimeout(r,Math.min(50,until-performance.now())));}}
$('script-run').onclick=()=>operation(async check=>{const jobs=script($('script').value);for(const [c,...a]of jobs){check();if(c==='WAIT'){await wait(a[0],check);continue;}const r=await send(c==='EXPECT'?'READ':c,...(c==='EXPECT'?a.slice(0,2):a));if(c==='EXPECT'&&r.value!==a[2])throw Error(`脚本 EXPECT 校验失败：实际读到 ${r.value}，预期 ${a[2]}。脚本在此中止，后续命令未执行；请核对寄存器和设备状态，本错误不会自动 END。`);}await send('END');message('脚本完成，已 END');});
$('otp-read').onclick=()=>operation(async()=>message(JSON.stringify(await send('OTP',uint($('otp-channel').value),uint($('otp-index').value)))));
$('otp-all').onclick=()=>operation(async check=>{const rows=[];for(let i=0;i<25;i++){check();rows.push(await send('OTP',uint($('otp-channel').value),i));}save('nnc-otp-readonly.json',rows);message('25点只读完成，未应用校准');});
$('selftest').onclick=()=>operation(async check=>{if(!confirm('配置自检会覆盖芯片配置，不启动输出。继续？'))return;for(const [i,j]of schema.selftest.entries()){check();const r=await send(j.command,...j.args);if(j.expect)for(const [k,v]of Object.entries(j.expect))if(r[k]!==v)throw Error(`配置自检第 ${i+1} 项未通过：字段 ${k} 读到 ${r[k]}，预期 ${v}。请保存通信记录并检查配置；后续检查未执行。`);message(`配置自检 ${i+1}/${schema.selftest.length}`);}await status();message(`${schema.selftest.length}条配置/读回检查通过；输出和升压已关闭，不代表电气性能验收`);});
$('terminal').onsubmit=e=>{e.preventDefault();operation(async()=>{const parts=$('command').value.trim().split(/\s+/),c=parts[0].toUpperCase(),a=parts.slice(1).map(uint);const r=await send(c,...a);message(JSON.stringify(r));});};
$('log-save').onclick=()=>save(`nnc-log-${Date.now()}.json`,{schema:1,info:lastInfo,records});$('log-clear').onclick=()=>{records.length=0;$('log').textContent='';};
window.addEventListener('pagehide',()=>{generation++;clearInterval(client.heartbeat);client.close();});
$('support').textContent=!isSecureContext?'请通过 localhost 或 HTTPS 打开此页面。':!navigator.serial&&!navigator.bluetooth?'当前浏览器没有 Web Serial / Web Bluetooth，请使用支持这些接口的 Chrome 或 Edge。':'首次连接需要在浏览器设备选择框授权。USB 与 BLE 一次只能由一个会话控制。';
renderEnabled();
