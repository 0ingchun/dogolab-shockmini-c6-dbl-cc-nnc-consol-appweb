import {TimingConstraintError} from './clock-planner.mjs';
// Offline port of ESP32C6Bringup/pc wave_* and physical_config, 2026-12-02.
// Units: microseconds, microamps, Hz. Nominal calculations, never device I/O.
import {schema} from './schema.mjs';
import {values,validateWave,checkDischarge} from './model.mjs?v=20261217-raw14';
export function number(value,label='数值',positive=false){
 if(String(value).trim()==='')throw Error(`请填写“${label}”，不能留空。`);
 const n=Number(value);if(!Number.isFinite(n)||n<0||(positive&&n===0))throw Error(`“${label}”须为有限的${positive?'正':'非负'}数：请填写${positive?'大于 0':'不小于 0'}的数字，单位使用旁边的选择框。`);return n;
}
export function integer(v,lo,hi,label='整数'){v=number(v,label);if(!Number.isInteger(v)||v<lo||v>hi)throw Error(`${label}范围为${lo}–${hi}的整数`);return v;}
// Python's round uses ties-to-even; retain this for arrays/editor parity.
export function roundEven(v){const a=Math.floor(v),f=v-a;return f===.5?a+(a%2):Math.floor(v+.5);}
export const fmt=v=>Number(v.toPrecision(9)).toString();
export const formatTime=us=>us>=1e6?`${fmt(us/1e6)} s`:us>=1000?`${fmt(us/1000)} ms`:`${fmt(us)} µs`;
export function timing(c,count,source,divider){
 checkDischarge(c);
 values(schema.wave,c);integer(source,1,1e7,'源时钟');integer(divider,0,7,'分频指数');integer(count,1,128,'样点数');
 if(c.asymmetric&&count!==128)throw Error('非对称模式需128点（正负各64点）');
 if(!c.positiveEnabled&&!c.negativeEnabled)throw Error('至少启用一个半周');
 if(c.alternating&&(c.asymmetric||!c.positiveEnabled||c.negativeEnabled||!c.alternatingPeriodTicks))throw Error('AM 配置不兼容：启用正半周，关闭负半周和非对称，交变周期至少为 1 tick；可用 AM 生成器重新生成');
 const tick=1e6*2**divider/source,points=c.asymmetric?64:count;
 const positive=c.positiveEnabled?points*c.positiveTicks:0,negative=c.negativeEnabled?points*c.negativeTicks:0,total=positive+negative+c.restTicks+c.silentTicks;
 return {pclk_hz:source/2**divider,tick_us:tick,points,positive_interval_us:c.positiveTicks*tick,negative_interval_us:c.negativeTicks*tick,
  positive_us:positive*tick,negative_us:negative*tick,rest_us:c.restTicks*tick,silent_us:c.silentTicks*tick,phase_us:c.phaseDelayTicks*tick,
  period_us:total*tick,frequency_hz:source/2**divider/total,alternating_us:c.alternatingPeriodTicks*tick,alternating_silent_us:c.alternatingSilentTicks*tick,
  reference_only:!!(c.alternating||c.dischargePositive||c.dischargeNegative||!(c.positiveEnabled&&c.negativeEnabled))};
}
export function describeTiming(c,t,source,divider,duration='—'){
 const lines=[`${t.reference_only?'各段时间合计（参考）':'一个完整周期'} ${formatTime(t.period_us)}；${t.reference_only?'合计时间倒数（非实测频率）':'每秒重复次数'} ${fmt(t.frequency_hz)} Hz。静默段 ${formatTime(t.silent_us)} 内不输出波形。`, `按界面时钟 ${source} Hz ÷ ${2**divider} 计算；芯片工作时钟 PCLK ${fmt(t.pclk_hz)} Hz；1 tick（最小时钟步长）= ${formatTime(t.tick_us)}`];
 for(const [p,label]of [['positive','正半周'],['negative','负半周']])lines.push(c[p+'Enabled']?`${label} ${t.points} 点 × ${formatTime(t[p+'_interval_us'])} = ${formatTime(t[p+'_us'])}`:`${label}已禁用`);
 lines.push(`死区 ${formatTime(t.rest_us)}；静默 ${formatTime(t.silent_us)}；${t.reference_only?'分段合计（参考）':'周期'} ${formatTime(t.period_us)} / ${fmt(t.frequency_hz)} Hz`,
  `同步相位延时 ${formatTime(t.phase_us)}（不计入周期）；单次输出 ${duration} ms`);
 if(c.alternating)lines.push(`AM包络 ${formatTime(t.positive_us)}；交变周期设置 ${formatTime(t.alternating_us)}；交变间隔 ${formatTime(t.alternating_silent_us)}；实际载波频率待实测。`);
 if(c.dischargePositive||c.dischargeNegative){
  lines.push(`放电设置 ${c.dischargeTicks} ticks，未计入上述合计。`);
  if(!c.alternating&&c.positiveEnabled&&c.negativeEnabled){
   const extra=c.dischargeNegative?(c.dischargeTicks+64)*(c.dischargePositive?2:1):c.dischargeTicks;
   const period=t.period_us+extra*t.tick_us;
   lines.push(`新片台架估计：放电增加约 ${extra} ticks，含放电周期约 ${formatTime(period)} / ${fmt(1e6/period)} Hz。非实测，不自动补偿。`);
  }
 }
 if(t.reference_only)lines.push('参考合计=启用半周+死区+静默；单半周/AM/放电实际重复周期需测量。');
 return lines.join('\n');
}
export function toTicks(us,quantum,lo,hi,label){us=number(us,label);if(us<lo*quantum||us>hi*quantum)throw new TimingConstraintError(`${label}设为 ${formatTime(us)}，${us<lo*quantum?'短于最短时间':'长于最长时间'}。当前设置可表示 ${formatTime(lo*quantum)}–${formatTime(hi*quantum)}，每步 ${formatTime(quantum)}。请${us<lo*quantum?'增加':'缩短'}该时间；如需改变时钟，先停止两路，在“初始化与校验”写入新分频后重新上传两路。这里只计算预览，未修改设备。`);const ticks=Math.floor(us/quantum+.5);return [ticks,ticks*quantum];}
function difference(label,target,actual,unit){return `${label}：目标 ${fmt(target)} ${unit} → ${fmt(actual)} ${unit}；量化误差（芯片取整后的差值）${actual-target>=0?'+':''}${fmt(actual-target)} ${unit}`;}
export function convertPhysical(config,samples,source,divider,req){
 const base=timing(config,samples.length,source,divider);
 if(samples.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('样点须为0–255整数');
 const c={...config},data=[...samples],report=[],tick=base.tick_us,count=base.points;
 if(!['phase','point'].includes(req.time_mode))throw Error('时间输入方式无效；请选择“半周总时长”或“点间隔”');
 for(const [phase,label]of [['positive','正半周'],['negative','负半周']])if(c[phase+'Enabled']){
  const desired=number(req[phase+'_us'],label),[v,actual]=toTicks(desired,tick*(req.time_mode==='phase'?count:1),1,65535,label+(req.time_mode==='phase'?'总时长':'样点间隔'));
  c[phase+'Ticks']=v;report.push(difference(label+(req.time_mode==='phase'?'总时长':'点间隔'),desired,actual,'µs')+`；点间隔 ${v} ticks`);
 }
 for(const [key,r,label]of [['restTicks','rest_us','死区'],['phaseDelayTicks','phase_us','相位延时']]){
  const desired=number(req[r],label),[v,actual]=toTicks(desired,tick,0,65535,label);c[key]=v;report.push(difference(label,desired,actual,'µs'));
 }
 let desired;const repetition=req.repetition_mode;
 if(repetition==='silent')desired=number(req.repetition,'静默时间');
 else if(['period','frequency'].includes(repetition)){
  if(base.reference_only)throw Error('单半周、AM或放电的周期定义未确认，请直接设置静默时间');
  const target=number(req.repetition,'周期/频率',true),period=repetition==='frequency'?1e6/target:target;
  desired=period-count*(c.positiveTicks+c.negativeTicks)*tick-c.restTicks*tick;
  if(desired<0)throw new TimingConstraintError(`目标周期 ${formatTime(period)} 短于取整后正负半周及死区合计 ${formatTime(period-desired)}，没有足够时间容纳波形。请降低重复频率（延长周期），或缩短正负脉宽/死区，再计算预览。`);
 }else throw Error('重复方式无效；请选择静默时间、周期或频率');
 const [silent,actual]=toTicks(desired,tick,0,0xffffff,'静默时间');c.silentTicks=silent;report.push(difference('静默时间',desired,actual,'µs'));
 if(c.alternating)for(const [key,r,lo,label]of [['alternatingPeriodTicks','alternating_us',1,'交变周期设置'],['alternatingSilentTicks','alternating_silent_us',0,'交变间隔']]){
  const desired=number(req[r],label),[v,actual]=toTicks(desired,tick,lo,65535,label);c[key]=v;report.push(difference(label,desired,actual,'µs'));
 }
 if(req.amplitude_ua!=null){
  if(req.amplitude_ua.length!==(c.asymmetric?2:1))throw Error('峰值数量与波形模式不匹配：非对称波形需分别填写正、负半周峰值，其他模式只填写一个共用峰值');
  const targets=req.amplitude_ua.map(v=>number(v,'目标峰值电流')),enabled=c.asymmetric?[!!c.positiveEnabled,!!c.negativeEnabled]:[true];
  targets.forEach((t,i)=>{if(enabled[i]&&t>c.maxCurrentMicroamps)throw Error(`目标峰值 ${t} µA 超过当前标称电流上限 ${c.maxCurrentMicroamps} µA。请降低峰值再计算；此值不是测得的实际电流`);});
  const peak=Math.max(...targets.filter((_,i)=>enabled[i])),gain=req.normalized_current?1:[1,2,4,8,16].find(g=>peak<=255*25.5*g);
  if(!gain)throw Error('目标峰值超出芯片码值与倍率范围；请降低目标峰值再计算');const step=req.normalized_current&&peak?peak/255:25.5*gain;
  targets.forEach((target,i)=>{if(!enabled[i])return;const start=c.asymmetric?i*64:0,end=c.asymmetric?(i+1)*64:data.length,shape=samples.slice(start,end),maximum=Math.max(...shape);
   if(!maximum&&target>0)throw Error('全零数组无法按比例放大，请先生成或绘制形状');
   const cap=req.normalized_current?255:Math.min(255,Math.floor(c.maxCurrentMicroamps/step));
   data.splice(start,end-start,...shape.map(v=>maximum?Math.min(cap,Math.floor((req.normalized_current?v/maximum*(target/peak)*255:v/maximum*target/step)+.5)):0));
   report.push(difference((c.asymmetric?(i?'负':'正'):'共用')+'标称峰值',target,Math.max(...data.slice(start,end))*step,'µA'));
  });
  Object.assign(c,{gain,positiveShift:0,negativeShift:0,positiveOffset:0,negativeOffset:0});
  report.push(req.normalized_current?'数组只表示归一化形状；目标峰值在上传时由芯片系数换算，预览不是实际电流。':`幅值倍率 ×${gain}，每码 ${step} µA；右移和偏移归零，按原始形状比例缩放。`);
 }
 validateWave(req.normalized_current?{...c,gain:1,maxCurrentMicroamps:100000}:c,data);const result=timing(c,data.length,source,divider);
 if(['period','frequency'].includes(repetition))report.push(difference('重复'+(repetition==='frequency'?'频率':'周期'),Number(req.repetition),result[repetition==='frequency'?'frequency_hz':'period_us'],repetition==='frequency'?'Hz':'µs'));
 return {config:c,samples:data,report:report.join('\n')};
}
const common=[['peak','峰值电流',1,'mA'],['phase','同步相位延时',0,'µs']];
export const featureFields={
 '双相脉冲':[['positive','正脉冲宽度',200,'µs'],['negative','负脉冲宽度',200,'µs'],['rest','相间死区',10,'µs'],['frequency','脉冲重复频率',100,'Hz'],...common],
 '正弦':[['frequency','完整正弦频率',100,'Hz'],['count','每半周样点数',128,'点'],...common],
 '三角':[['rise','每半周上升时间',500,'µs'],['fall','每半周下降时间',500,'µs'],['frequency','完整双相重复频率',100,'Hz'],['rest','相间死区',0,'µs'],['count','每半周样点数',128,'点'],...common],
 '非对称':[['positive','正半周时长',200,'µs'],['negative','负半周时长',400,'µs'],['positive_peak','正半周峰值',1,'mA'],['negative_peak','负半周峰值',.5,'mA'],['rest','相间死区',10,'µs'],['frequency','双相重复频率',100,'Hz'],['phase','同步相位延时',0,'µs']],
 'AM 包络':[['envelope','有效包络频率（不含静默）',100,'Hz'],['carrier','载波频率设置（名义）',10000,'Hz'],['depth','调制度 (Imax−Imin)/(Imax+Imin)',100,'%'],['silent','包络间静默',0,'µs'],['carrier_gap','交变间隔',0,'µs'],['count','包络样点数',128,'点'],...common]
};
export const featureNotes={
 '双相脉冲':'正负半周均为矩形，没有前置零样点；共用峰值，宽度独立。',
 '正弦':'连续完整正弦；正负半周等长，死区和静默为0。',
 '三角':'每半周为0→峰值→0，负半周镜像；联合量化上升/下降时间，频率反算静默。',
 '非对称':'正64+负64点，各自选择形状、时长和峰值；矩形的半周时长就是脉宽。',
 'AM 包络':'余弦包络；Imin=Imax×(1−m)/(1+m)。载波Hz仅按手册周期寄存器换算，实际待实测。'
};
export function sampleShape(name,count){return Array.from({length:count},(_,i)=>{
 if(name==='矩形')return 255;if(name==='半正弦')return roundEven(255*Math.sin(Math.PI*i/count));if(name==='三角')return roundEven(255*(1-Math.abs(2*i/count-1)));throw Error('不支持的半周形状');
});}
export function generateFeatures(base,source,divider,name,params){
 if(!(name in featureFields))throw Error('不支持的波形类型');
 const c={...base,asymmetric:0,positiveEnabled:1,negativeEnabled:1,sourceBEnabled:1,alternating:0,alternatingPeriodTicks:0,alternatingSilentTicks:0,
  dischargePositive:0,dischargeNegative:0,dischargeTicks:0,positiveShift:0,negativeShift:0,positiveOffset:0,negativeOffset:0,gain:1,positiveTicks:1,negativeTicks:1,restTicks:0,silentTicks:0,phaseDelayTicks:0};
 const tick=timing(c,1,source,divider).tick_us,v=(key,pos=false)=>number(params[key],featureFields[name].find(f=>f[0]===key)?.[1]??key,pos),count=()=>integer(params.count,4,128,'每半周/包络样点数');
 const req={time_mode:'phase',positive_us:1,negative_us:1,rest_us:0,phase_us:v('phase'),repetition_mode:'silent',repetition:0},extra=[];let data;
 if(['双相脉冲','非对称'].includes(name)){
  let peaks;if(name==='双相脉冲'){data=[255];peaks=[v('peak')];}else{c.asymmetric=1;data=[...sampleShape(params.positive_shape??'矩形',64),...sampleShape(params.negative_shape??'矩形',64)];peaks=[v('positive_peak'),v('negative_peak')];}
  Object.assign(req,{positive_us:v('positive',true),negative_us:v('negative',true),rest_us:v('rest'),repetition_mode:'frequency',repetition:v('frequency',true),amplitude_ua:peaks});
 }else if(name==='正弦'){
  const n=count(),freq=v('frequency',true),half=5e5/freq,min=n*tick,max=n*65535*tick;
  if(half<min||half>max)throw new TimingConstraintError(`无法生成 ${fmt(freq)} Hz 正弦：当前源时钟 ${source} Hz ÷ ${2**divider}、每半周 ${n} 个点，${half<min?'最高':'最低'}约 ${Number((5e5/(half<min?min:max)).toPrecision(6))} Hz。\n你要求的半周是 ${formatTime(half)}，${half<min?`但最短需要 ${formatTime(min)}。请降低频率或减少每半周点数`:`但最长只能 ${formatTime(max)}。请提高频率或增加每半周点数`}。\n如需改变分频，先停止两路、关闭本窗口，到“初始化与校验”写入所需分频，再重新打开生成器并上传两路；分频指数 0 为 ÷1，7 为 ÷128。本次未应用波形，也未发送命令。`);
  data=sampleShape('半正弦',n);Object.assign(req,{positive_us:half,negative_us:half,amplitude_ua:[v('peak')]});
 }else if(name==='三角'){
  const n=count(),rise=v('rise',true),fall=v('fall',true);if(rise+fall<n*tick||rise+fall>n*65535*tick)throw new TimingConstraintError(`三角半周的上升＋下降时间为 ${formatTime(rise+fall)}；当前 ${n} 点、时钟 ${source} Hz ÷ ${2**divider} 可表示 ${formatTime(n*tick)}–${formatTime(n*65535*tick)}。请调整上升/下降时间或每半周点数，再计算预览。`);
  let best;
  for(let k=1;k<n;k++){const ideal=(k*rise+(n-k)*fall)/((k*k+(n-k)**2)*tick);
   for(const step of new Set([Math.floor(ideal),Math.ceil(ideal)])){if(step<1||step>65535)continue;const error=(k*step*tick-rise)**2+((n-k)*step*tick-fall)**2;
    if(!best||error<best.error||(error===best.error&&(k<best.k||(k===best.k&&step<best.step))))best={error,k,step};}}
  if(!best)throw new TimingConstraintError('当前点数与时钟不能表示这些三角斜坡时间');const {k,step}=best;
  data=Array.from({length:n},(_,i)=>roundEven(255*(i<=k?i/k:(n-i)/(n-k))));
  Object.assign(req,{positive_us:n*step*tick,negative_us:n*step*tick,rest_us:v('rest'),repetition_mode:'frequency',repetition:v('frequency',true),amplitude_ua:[v('peak')]});
  extra.push(difference('上升',rise,k*step*tick,'µs'),difference('下降',fall,(n-k)*step*tick,'µs'),`每半周 ${n} 点，峰值索引 ${k}，点间隔 ${step} ticks；下降终点为下一段零值边界。`);
 }else{
  const n=count(),depth=v('depth');if(depth>100)throw Error('调制度须为0–100%');const minimum=(1-depth/100)/(1+depth/100),raw=Array.from({length:n},(_,i)=>.5*(1-Math.cos(2*Math.PI*i/n))),maximum=Math.max(...raw);
  data=raw.map(x=>roundEven(255*(minimum+(1-minimum)*x/maximum)));
  Object.assign(c,{negativeEnabled:0,alternating:1,alternatingPeriodTicks:1});
  Object.assign(req,{positive_us:1e6/v('envelope',true),negative_us:1,amplitude_ua:[v('peak')],repetition:v('silent'),alternating_us:1e6/v('carrier',true),alternating_silent_us:v('carrier_gap')});
 }
 req.normalized_current=!!params.normalized_current;
 const result=convertPhysical(c,data,source,divider,req),t=timing(result.config,result.samples.length,source,divider);
 if(name==='正弦')extra.push(difference('完整正弦频率',v('frequency',true),t.frequency_hz,'Hz'));
 if(name==='AM 包络'){
  for(const [key,label,us]of [['envelope','有效包络频率',t.positive_us],['carrier','载波频率设置（名义）',t.alternating_us]])extra.push(difference(label,v(key,true),1e6/us,'Hz'));
  const low=Math.min(...result.samples),high=Math.max(...result.samples),scale=params.normalized_current&&high?v('peak')/high:25.5*result.config.gain;
  extra.push(high?`谷值 ${fmt(low*scale)} µA；峰值 ${fmt(high*scale)} µA；${difference('量化后调制度',v('depth'),100*(high-low)/(high+low),'%')}`:'峰值为零，调制度无定义');
 }
 result.report=[featureNotes[name],...extra,result.report].join('\n');return result;
}
export function resample(data,count){integer(count,1,128,'点数');if(data.length===1)return Array(count).fill(data[0]);if(count===1)return data.slice(0,1);return Array.from({length:count},(_,i)=>{const p=i*(data.length-1)/(count-1),l=Math.floor(p),r=Math.min(l+1,data.length-1);return roundEven(data[l]+(data[r]-data[l])*(p-l));});}
export function drawSegment(data,[a,av],[b,bv]){if(a===b){data[b]=bv;return;}for(let i=Math.min(a,b);i<=Math.max(a,b);i++)data[i]=roundEven(av+(bv-av)*(i-a)/(b-a));}
export function editorShape(name,count,peak,duty=50){integer(count,1,128,'点数');integer(peak,0,255,'峰值码');integer(duty,0,100,'占空比');
 if(['半正弦','三角'].includes(name)&&count<3)throw Error('半正弦和三角至少3点');
 const fractions=Array.from({length:count},(_,i)=>{const x=i/Math.max(1,count-1);const shapes={'半正弦':Math.sin(Math.PI*x),'三角':1-Math.abs(2*x-1),'矩形脉冲':+(i<roundEven(count*duty/100)),'上升斜坡':x,'下降斜坡':1-x,'恒定值':1};if(!(name in shapes))throw Error('未知形状');return shapes[name];});
 const max=Math.max(...fractions);return fractions.map(v=>max?roundEven(peak*v/max):0);
}
export function previewRecords(c,data,source,divider){validateWave(c,data);const t=timing(c,data.length,source,divider),records=[];
 for(const [phase,sign,start]of [['positive',1,0],['negative',-1,t.positive_us+t.rest_us]]){if(!c[phase+'Enabled'])continue;
  const offset=c.asymmetric&&phase==='negative'?64:0,part=c.asymmetric?data.slice(offset,offset+64):data,interval=t[phase+'_interval_us'];
  part.forEach((code,i)=>{const effective=(code>>c[phase+'Shift'])+c[phase+'Offset'];records.push({phase,index:i,address:offset+i,code,effective,current_ua:sign*effective*c.gain*25.5,start_us:start+i*interval,end_us:start+(i+1)*interval});});}
 return {records,timing:t};
}
export const amAssumption='AM名义示意：交变周期作完整周期，正负各半周期，每半周期末插入一次交变间隔；样点间载波相位连续，起始为正。实际时序待实测。';
export function carrierSegments(records,start,end,period,gap,limit=2000){
 if(period<=0||gap<0||gap>=period/2)throw Error('按示意假设，交变间隔须小于半周期；仍可查看包络');
 const activeStart=records.length?Math.max(start,records[0].start_us):end,activeEnd=records.length?Math.min(end,records.at(-1).end_us):start;
 if(activeStart>=activeEnd)return [[start,end,0]];
 const half=period/2,lo=Math.floor(activeStart/half),hi=Math.ceil(activeEnd/half);
 if((hi-lo+1)*2+records.length*2>limit)throw Error('载波过密，请放大或选中样点展开；未抽点绘制载波');
 const events=new Set([start,end]);for(let k=lo;k<=hi;k++)for(const t of [k*half,(k+1)*half-gap])if(t>activeStart&&t<activeEnd)events.add(t);
 for(const r of records)for(const t of [r.start_us,r.end_us])if(t>start&&t<end)events.add(t);
 const sorted=[...events].sort((a,b)=>a-b);return sorted.slice(0,-1).map((a,i)=>{const b=sorted[i+1],mid=(a+b)/2,r=records.find(r=>mid>=r.start_us&&mid<r.end_us);let value=0;
  if(r){const k=Math.floor(mid/half);if(mid<(k+1)*half-gap)value=Math.abs(r.current_ua)*(k%2===0?1:-1);}return [a,b,value];});
}
