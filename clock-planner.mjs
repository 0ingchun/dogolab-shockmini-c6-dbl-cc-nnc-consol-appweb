import {values} from './model.mjs';
import {schema} from './schema.mjs';
export class TimingConstraintError extends Error {}
const fields={positiveTicks:[1,65535],negativeTicks:[1,65535],restTicks:[0,65535],silentTicks:[0,16777215],phaseDelayTicks:[0,65535],alternatingPeriodTicks:[0,65535],alternatingSilentTicks:[0,65535]};
export function retime(config,from,to){
 const result={...config},rounding=[];
 for(const [key,[lo,hi]] of Object.entries(fields)){
  const requested=config[key]*2**(from-to),actual=Math.max(lo,config[key]?1:0,Math.floor(requested+.5));
  if(actual>hi)throw new TimingConstraintError(`另一路 ${key} 需要${actual} ticks，超过${hi}`);
  result[key]=actual;if(actual!==requested)rounding.push(`${key}: ${requested} → ${actual} ticks`);
 }return {config:result,rounding};
}
export function chooseClock(convert,source,divider,auto=true,peer=null){
 if(!Number.isInteger(source)||source<1||source>10000000||!Number.isInteger(divider)||divider<0||divider>7)throw Error('源时钟或分频无效');
 const failures=[];
 for(const d of auto?[divider,...Array.from({length:8},(_,i)=>i).filter(i=>i!==divider)]:[divider]){
  try{
   const plan=convert(d);let other=peer,rounding=[];
   if(d!==divider){
    if([plan.config,peer].some(c=>c&&(c.dischargePositive||c.dischargeNegative)))throw new TimingConstraintError('放电时钟域未确认，请先关闭两路放电');
    if(peer){const result=retime(peer,divider,d);other=result.config;rounding=result.rounding;values(schema.wave,other);}
   }
   return {...plan,divider:d,peer:other,report:`源时钟模型 ${source}Hz，÷${2**divider} → ÷${2**d}，1 tick=${1e6*2**d/source}µs。${d!==divider?'两路共享时钟；另一路时序已换算，两路需重新上传。':''}\n${rounding.join('；')}\n${plan.report}\n这不是HSI校准，不会改变振荡器修调。`};
  }catch(e){if(!(e instanceof TimingConstraintError))throw e;failures.push(e.message);}
 }
 throw Error(`${auto?'÷1–÷128均不可用':'当前分频不可用'}：${[...new Set(failures)].join('；')}`);
}
export function preparation(begin,clock,initialized,appliedBegin,appliedClock){
 const b=values(schema.begin,begin),c=[clock.divider,clock.output];
 if(!Number.isInteger(c[0])||c[0]<0||c[0]>7||![0,1].includes(c[1]))throw Error('时钟参数无效');
 const reset=!initialized||JSON.stringify(b)!==JSON.stringify(appliedBegin),jobs=[];
 if(reset)jobs.push(['BEGIN',...b],['CALINFO']);
 if(reset||JSON.stringify(c)!==JSON.stringify(appliedClock))jobs.push(['CLOCK',...c]);return jobs;
}
