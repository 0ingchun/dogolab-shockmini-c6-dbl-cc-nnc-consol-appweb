import {userError} from './messages.mjs?v=20261203-continuous-1';
import {schema} from './schema.mjs';
import {leadDefaults,settingsChecked,calculateLead} from './lead-model.mjs?v=20261203-continuous-1';
const display=n=>Number(n.toPrecision(7)).toString();
export function attachLeadSettings(api){
 const $=id=>document.getElementById(id),controls={};
 for(const key of Object.keys(leadDefaults))controls[key]=$(`lead-${key}`);
 function get(){return settingsChecked(Object.fromEntries(Object.keys(leadDefaults).map(key=>[key,typeof leadDefaults[key]==='boolean'?controls[key].checked:controls[key].value])));}
 function set(data){const s=settingsChecked(data);for(const [key,v]of Object.entries(s))if(typeof v==='boolean')controls[key].checked=v;else controls[key].value=v??'';for(const ch of [1,2])syncPreset(ch);refresh();}
 function syncPreset(ch){const v=Number(controls[`sr${ch}`].value);$(`lead-sr-preset-${ch}`).value=v===1?'1':v===33?'33':'custom';}
 function previewConfig(){const settings=get(),lead=api.lead(),waves={};for(const ch of [1,2])if(lead.mask&(1<<(ch-1)))try{waves[ch]=api.wave(ch);}catch(e){if(settings.dynamic)throw e;}return calculateLead(lead,settings,waves);}
 function refresh(){try{const {config:c,estimates,peaks}=previewConfig(),lines=[`界面预览（未发送）：检测通道 ${['不检测','仅 CH1','仅 CH2','CH1 + CH2'][c.mask]}（掩码 ${c.mask}）；数字阈值 ${c.threshold} → 参考电流 ${display(c.threshold/32)} mA`];
  for(const ch of [1,2])lines.push(`CH${ch} VDAC=${c[`vdac${ch}`]}：${estimates[ch]===null?'未标定，无法换算电流':`估算模拟门槛 ${display(estimates[ch])} µA（非实测）`}${peaks[ch]===undefined?'；未取得参与通道的波形峰值':`；波形峰值 ${display(peaks[ch])} µA`}`);
  if(new Set(Object.values(peaks)).size>1)lines.push('两路峰值不同，数字阈值只有一组；请选择来源并分别验证检测。');
  if(!get().dynamic&&get().track_vdac)lines.push('动态数字阈值未启用，动态VDAC不生效，使用手填码值。');$('lead-preview').textContent=lines.join('\n');
 }catch(e){$('lead-preview').textContent=`阈值预览：${userError(e)}`;}}
 function beforeStart(mode,uploaded){
  // Match original: manual mode does not inject LEAD or require calibration.
  if(!controls.dynamic.checked)return null;
  return calculateLead(api.lead(),get(),uploaded,mode===1?1:mode===2?2:3).config;
 }
 function confirmed(args){const c=Object.fromEntries(schema.lead.map(([key],i)=>[key,args[i]]));$('lead-confirmed').textContent=`设备已接受最近一次检测配置（LEAD）：检测通道 ${['不检测','仅 CH1','仅 CH2','CH1 + CH2'][c.mask]}（掩码 ${c.mask}），数字阈值 ${c.threshold}，VDAC1/2=${c.vdac1}/${c.vdac2}（不是独立读回）`;}
 function reset(){ $('lead-confirmed').textContent='芯片检测配置：尚未由本窗口确认写入，或先前确认已失效'; }
 for(const key of Object.keys(controls))controls[key].addEventListener('input',()=>{if(key==='sr1'||key==='sr2')syncPreset(Number(key.at(-1)));refresh();});
 for(const ch of [1,2])$(`lead-sr-preset-${ch}`).addEventListener('change',()=>{const v=$(`lead-sr-preset-${ch}`).value;if(v!=='custom')controls[`sr${ch}`].value=v;refresh();});
 $('lead-settings-refresh').onclick=refresh;$('lead-fields').addEventListener('input',refresh);
 set(leadDefaults);reset();return {get,set,refresh,previewConfig,beforeStart,confirmed,reset};
}
