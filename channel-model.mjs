import {currentSettings,validateCurrentWave} from './current-model.mjs';
import {schema} from './schema.mjs';
import {defaults,validateWave} from './model.mjs?v=20261210-demo17-1';
import {fixedPlan,fixedPolarity} from './fixed-model.mjs?v=20261210-demo17-1';

export function channelFileChecked(file){
 if(file?.schema!==1)throw Error('不是兼容的波形文件');
 if(file.kind==='nnc6521-fixed-current')return {schema:1,kind:file.kind,microamps:fixedPlan(file.microamps).ua,polarity:fixedPolarity(file.polarity)};
 if(file.kind!=='nnc6521-waveform')throw Error('不是兼容的波形文件');
 validateCurrentWave(file.config,file.samples,file.current);
 return {schema:1,kind:file.kind,config:{...file.config},samples:[...file.samples],...(file.current?{current:currentSettings(file.current)}:{})};
}

// Effective samples are also used by dynamic lead-off threshold calculations.
export function effectiveWave(file){
 const w=channelFileChecked(file);
 if(w.kind==='nnc6521-waveform')return w;
 const p=fixedPlan(w.microamps),config={...defaults(schema.wave),
  positiveEnabled:w.polarity===0?1:0,negativeEnabled:w.polarity===1?1:0,sourceBEnabled:0,
  positiveTicks:65535,negativeTicks:65535,restTicks:0,silentTicks:0,
  asymmetric:0,alternating:0,phaseDelayTicks:0,dischargeTicks:0,
  dischargePositive:0,dischargeNegative:0,gain:p.gain,maxCurrentMicroamps:100000};
 const samples=Array(128).fill(p.code);validateWave(config,samples);
 return {schema:1,kind:'nnc6521-waveform',config,samples};
}
