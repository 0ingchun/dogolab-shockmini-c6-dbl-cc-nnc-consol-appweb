import {schema} from './schema.mjs';
import {validateWave,values} from './model.mjs';
export function currentSettings(value={}){
 const mode=value.mode??'raw',target=Number(value.target_ua??5000),clip=value.allow_clipping??false;
 if(!['raw','factory','compatible'].includes(mode)||!Number.isInteger(target)||target<1000||target>100000||typeof clip!=='boolean')throw Error('电流模式无效；目标须为1000–100000整数µA，截顶须明确选择');
 return {mode,target_ua:target,allow_clipping:clip};
}
export function validateCurrentWave(config,samples,setting){
 const current=currentSettings(setting);
 if(current.mode==='raw')return validateWave(config,samples);
 if(config.positiveShift||config.negativeShift||config.positiveOffset||config.negativeOffset)throw Error('按系数换算需要正负移位和偏移为0');
 if(current.target_ua>config.maxCurrentMicroamps)throw Error('目标电流超过配置的模型电流上限');
 validateWave({...config,gain:1,maxCurrentMicroamps:100000},samples);
 return current.target_ua;
}
export function currentUpload(ch,wave){
 const current=currentSettings(wave.current);validateCurrentWave(wave.config,wave.samples,current);
 if(current.mode!=='raw'&&!wave.samples.some(v=>v>0))throw Error('非零目标不能上传全零形状');
 const jobs=[['WRESET',ch],['WAVE',ch,...values(schema.wave,wave.config)]];
 for(let i=0;i<wave.samples.length;i+=16)jobs.push(['DATA',ch,i,...wave.samples.slice(i,i+16)]);
 jobs.push(current.mode==='raw'?['APPLY',ch,wave.samples.length]:['CALAPPLY',ch,wave.samples.length,current.target_ua,+(current.mode==='compatible'),+current.allow_clipping]);return jobs;
}
export function calibratedReceipt(wave,r){
 const current=currentSettings(wave.current);
 if(current.mode==='raw')return wave;
 if(!r.ok||typeof r.calibrated!=='boolean'||![1,2].includes(r.channel)||!Array.isArray(r.samples)||r.samples.length!==wave.samples.length||r.samples.some(x=>!Number.isInteger(x)||x<0||x>255)||![1,2,4,8,16].includes(r.gain)||!Number.isInteger(r.coefficient_na)||r.coefficient_na<=0||r.coefficient_na>65535||![1,2,3].includes(r.source)||typeof r.clipped!=='boolean'||r.peak_ua!==current.target_ua)throw Error('固件电流换算读回不完整');
 if(r.calibrated!==(r.source===1))throw Error('系数来源与校准标记不一致');
 if(current.mode==='factory'&&r.source!==1)throw Error('严格模式未取得有效出厂系数');
 if(r.clipped&&!current.allow_clipping)throw Error('固件发生未经允许的截顶');
 const modeled=Math.max(...r.samples)*r.gain*r.coefficient_na;
 if(modeled!==r.modeled_peak_na||modeled>wave.config.maxCurrentMicroamps*1000)throw Error('电流模型峰值读回不一致或超限');
 return {...wave,config:{...wave.config,gain:r.gain},samples:[...r.samples],model:{coefficient_na:r.coefficient_na,source:r.source,clipped:r.clipped,modeled_peak_na:modeled,target_ua:r.peak_ua}};
}
export function modelPeak(wave){return wave.model?wave.model.modeled_peak_na/1000:validateWave(wave.config,wave.samples);}
export function currentDescription(wave){
 if(!wave.model)return '原始码标称模型（非实测）';
 const m=wave.model;return `${({1:'出厂系数',2:'修复系数回退',3:'默认系数回退'})[m.source]} · ${m.coefficient_na} nA/码 · 目标 ${m.target_ua} µA · 模型峰值 ${m.modeled_peak_na/1000} µA · ${m.clipped?'已截顶':'未截顶'}（非实测）`;
}
