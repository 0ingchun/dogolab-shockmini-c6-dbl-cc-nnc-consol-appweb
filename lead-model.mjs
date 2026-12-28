import {modelPeak} from './current-model.mjs';
// Port of ESP32C6Bringup/pc/lead_settings.py. Offline estimates, not calibration.
import {schema} from './schema.mjs';
import {values,validateWave} from './model.mjs?v=20261203-messages-1';
export const leadDefaults=Object.freeze({sr1:1,sr2:1,lsb1:null,lsb2:null,offset1:0,offset2:0,dynamic:false,track_vdac:false,ratio:20,shared:'min'});
export function leadArgs(config,hello){
 const args=values(schema.lead,config);
 if(hello?.lead_low===true)return args;
 if(config.mask&&config.mode!==1)throw Error('当前固件不支持独立低阈值。请选择高检测，或更新到声明 lead_low 的 RAW 固件。');
 return args.slice(0,9);
}
export function leadWords(bytes){
 if(![2,4].includes(bytes.length)||bytes.some(b=>!Number.isInteger(b)||b<0||b>255))throw Error('阈值读回不完整');
 return {high:bytes[0]+256*bytes[1],low:bytes.length===4?bytes[2]+256*bytes[3]:null};
}
const leadLabels={sr1:'CH1 实装 SR 阻值（Ω）',sr2:'CH2 实装 SR 阻值（Ω）',lsb1:'CH1 VDAC 每码电压（mV/码）',lsb2:'CH2 VDAC 每码电压（mV/码）',offset1:'CH1 零码电压（mV）',offset2:'CH2 零码电压（mV）',ratio:'模拟门槛占峰值的比例（%）',dynamic:'动态数字阈值开关',track_vdac:'动态 VDAC 开关'};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function settingsChecked(data){
 if(!object(data))throw Error('SR / 动态阈值设置必须是对象');
 const result={...leadDefaults,...data};
 for(const key of ['dynamic','track_vdac'])if(typeof result[key]!=='boolean')throw Error(`${leadLabels[key]}必须为 true/false；请检查导入文件`);
 for(const key of ['sr1','sr2','lsb1','lsb2','offset1','offset2','ratio']){
  const raw=result[key];if(key.startsWith('lsb')&&(raw===null||raw==='')){result[key]=null;continue;}
  if(!['number','string'].includes(typeof raw)||(typeof raw==='string'&&!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim())))throw Error(`${leadLabels[key]}必须是有限数值；请填写数字并核对单位`);
  const n=Number(raw);if(!Number.isFinite(n))throw Error(`${leadLabels[key]}必须是有限数值；请填写数字并核对单位`);if(n>1e6)throw Error(`${leadLabels[key]}超出计算输入范围（最大1000000）；请核对数值和单位`);
  if((key.startsWith('sr')||key.startsWith('lsb'))&&n<=0)throw Error('SR阻值和VDAC每码电压必须大于0');
  if(key.startsWith('offset')&&n<0)throw Error('VDAC零码电压不能小于0');
  if(key==='ratio'&&!(n>0&&n<100))throw Error('模拟门槛比例必须大于0且小于100%');result[key]=n;
 }
 if(!['max','min','ch1','ch2'].includes(result.shared))throw Error('未知共享数字阈值来源');
 return Object.fromEntries(Object.keys(leadDefaults).map(key=>[key,result[key]]));
}
export function peakUA(wave){return modelPeak(wave);}
export function thresholdUA(code,sr,lsb,offset=0){return lsb===null?null:(offset+code*lsb)*1000/(18*sr);}
export function calculateLead(lead,settings,waves,startMask=null){
 values(schema.lead,lead);const config={...lead},s=settingsChecked(settings),peaks={};
 if(startMask!==null){if(!Number.isInteger(startMask)||startMask<0||startMask>3)throw Error('无效启动通道掩码');config.mask&=startMask;}
 const channels=[1,2].filter(ch=>config.mask&(1<<(ch-1)));
 for(const ch of channels){if(waves[ch])peaks[ch]=peakUA(waves[ch]);else if(s.dynamic)throw Error(`CH${ch}缺少已上传波形，无法计算动态阈值`);}
 if(s.dynamic){
  if(config.mode===2)throw Error('仅低检测不支持动态高阈值，请取消动态高阈值或改选双检测。');
  if(!channels.length)throw Error('动态检测未选中本次启动的通道。请核对检测通道掩码：0=不检测，1=CH1，2=CH2，3=两路；也可取消动态阈值，沿用手动检测配置');
  if(channels.some(ch=>peaks[ch]<=0))throw Error('零电流波形不能用于动态脱落检测，请关闭动态阈值或修改波形');
  let reference;
  if(s.shared.startsWith('ch')){const ch=Number(s.shared.at(-1));if(!channels.includes(ch))throw Error('共享数字阈值来源通道未参与本次检测。请在“共享数字阈值来源”选择本次检测通道或较大/较小峰值');reference=peaks[ch];}
  else reference=(s.shared==='max'?Math.max:Math.min)(...Object.values(peaks));
  const code=Math.floor(32*reference/1000);if(!(code>=1&&code<=4095))throw Error('动态高阈值向下取整后超出1..4095，请使用手动设置');config.threshold=code;
  if(s.track_vdac)for(const ch of channels){
   const lsb=s[`lsb${ch}`];if(lsb===null)throw Error(`CH${ch}尚未填写VDAC每码电压，不能自动换算VDAC。请填写可靠标定值，不要猜测；未标定时可取消动态VDAC，保留手动码值`);
   const target=peaks[ch]*s.ratio/100,mv=target*18*s[`sr${ch}`]/1000,code=Math.floor((mv-s[`offset${ch}`])/lsb+.5);
   if(!(code>=0&&code<=1023))throw Error(`CH${ch}动态VDAC超出0..1023，请核对门槛比例和标定值；SR 必须填写实际阻值，不能为了通过校验随意修改`);
   const current=thresholdUA(code,s[`sr${ch}`],lsb,s[`offset${ch}`]);
   if(!(current>0&&current<peaks[ch]))throw Error(`CH${ch}VDAC取整后门槛为零或不低于峰值，请调整设置`);config[`vdac${ch}`]=code;
  }
 }
 const estimates=Object.fromEntries([1,2].map(ch=>[ch,thresholdUA(config[`vdac${ch}`],s[`sr${ch}`],s[`lsb${ch}`],s[`offset${ch}`])]));
 if(Object.values(estimates).some(v=>v!==null&&!Number.isFinite(v)))throw Error('模拟门槛计算溢出，请核对SR及标定值');
 return {config,estimates,peaks};
}
// Exact Python system-settings keys for round-trip interoperability.
export const systemFields={begin:schema.begin,lead:schema.lead,
 clock:[['divider','分频指数',0,0,7],['output','时钟输出',0,0,1],['us','换算时间',100,0,0xffffffff]],
 lvd:[['enabled','LVD使能',0,0,1],['threshold','LVD阈值',0,0,4],['irq','LVD中断',0,0,1]],
 irq:[['channel','中断通道',1,1,2],['enabled','中断使能',1,0,1],['first','第一地址',1,0,127],['second','第二地址',127,0,127],['count','计数',2,0,255]]};
export function systemSettingsChecked(data){
 if(!object(data)||data.schema!==1)throw Error('不支持的系统设置格式或版本');
 const legacy=!Object.hasOwn(data,'kind')&&Array.isArray(data.waves)&&data.waves.length===2;
 if(!legacy&&data.kind!=='nnc6521-system-settings')throw Error('请选择系统设置JSON，不是波形文件');
 if(object(data.lead)&&!Object.hasOwn(data.lead,'low')){
  data={...data,lead:{...data.lead,low:data.lead.mode===2?data.lead.threshold:16}};
 }
 const result={schema:1,kind:'nnc6521-system-settings'};
 for(const [name,fields]of Object.entries(systemFields)){if(!object(data[name]))throw Error(`系统设置缺少有效的${({begin:'初始化',lead:'脱落检测',clock:'时钟',lvd:'低压检测',irq:'中断'})[name]}参数（${name}）；请重新导出完整系统设置文件`);values(fields,data[name]);result[name]=Object.fromEntries(fields.map(([key])=>[key,data[name][key]]));}
 if(!Number.isInteger(data.duration_ms)||data.duration_ms<1||data.duration_ms>600000)throw Error('系统设置中的输出时长无效；duration_ms 必须是 1–600000 的整数，单位为 ms');
 if(data.auto_prepare!==undefined&&typeof data.auto_prepare!=='boolean')throw Error('auto_prepare须为布尔值');if(data.auto_prepare!==undefined)result.auto_prepare=data.auto_prepare;
 result.duration_ms=data.duration_ms;result.lead_settings=settingsChecked(Object.hasOwn(data,'lead_settings')?data.lead_settings:{});return result;
}
