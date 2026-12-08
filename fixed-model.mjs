// Integer uA requests; integer nA nominal result. No claim of measured accuracy.
export function fixedPlan(value){
 const text=String(value).trim();
 if(!/^\d+$/.test(text))throw Error('固定电流大小请填写整数，单位 µA（1 mA = 1000 µA）；方向请用正向/反向选择框，不要填写负数');
 const ua=Number(text);
 if(!Number.isSafeInteger(ua)||ua>100000)throw Error('固定电流范围 0–100000 µA（标称参数上限）');
 let code=0,gain=1,na=0;
 for(const g of [1,2,4,8,16]){
  const c=Math.min(255,Math.floor(ua*1000/(25500*g))),candidate=c*25500*g;
  if(candidate>na){code=c;gain=g;na=candidate;}
 }
 if(ua>0&&code===0)throw Error('非零设定至少 26 µA；低于此值无法表示');
 return {ua,code,gain,na};
}
export function fixedDuration(value){
 const text=String(value).trim(),ms=Number(text);
 if(!/^\d+$/.test(text)||!Number.isInteger(ms)||ms<1||ms>600000)throw Error('固定电流时长请填写 1–600000 的整数，单位 ms（600000 ms = 10 分钟）；长时运行需要 board-10 或更新兼容固件，循环边界连续性未实测');
 return ms;
}
export function fixedPolarity(value){
 if(value!==0&&value!==1&&value!=='0'&&value!=='1')throw Error('请选择正向或反向');
 return Number(value);
}
// Match firmware's configured-clock estimate, not a measured clock guarantee.
export function supportsContinuousFixed(capabilities){return capabilities?.dc_continuous===1&&capabilities?.fixed_max_duration_ms===600000;}
export function fixedDurationLimit(source,divider,capabilities){
 source=Number(source);divider=Number(divider);
 if(!Number.isInteger(source)||source<1||source>10000000||!Number.isInteger(divider)||divider<0||divider>7)throw Error('共享时钟参数无效：源时钟须为 1–10000000 Hz，分频指数须为 0–7 的整数；请到“初始化与校验”核对');
 if(supportsContinuousFixed(capabilities))return 600000;
 return Math.max(0,Math.min(30000,Math.floor(128*65535*2**divider*100000/(source*105))-100));
}
