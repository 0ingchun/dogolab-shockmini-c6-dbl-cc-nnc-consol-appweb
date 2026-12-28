import {schema} from './schema.mjs';
export const defaults = fields => Object.fromEntries(fields.map(([k,,v])=>[k,v]));
export function values(fields,c) {
  return fields.map(([k,label,,lo,hi])=>{
    const v=c?.[k]; if(!Number.isInteger(v)||v<lo||v>hi) throw Error(`“${label}”当前为 ${v??'未填写'}；请填写 ${lo}–${hi} 的整数。${lo===0&&hi===1?'0 表示关闭，1 表示开启。':''}`); return v;
  });
}
export function uint(s) {
  if(!/^(?:0x[0-9a-f]+|\d+)$/i.test(String(s))) throw Error('仅接受不小于 0 的整数（例如 100），或 0x 开头的十六进制（例如 0x64）；不要填写小数或单位');
  const n=Number(s); if(!Number.isSafeInteger(n)||n<0||n>0xffffffff) throw Error('整数超出 32 位范围；最大为 4294967295，请检查输入数值和单位'); return n;
}
export function encode(id,command,args=[]) {
  if(!Number.isInteger(id)||id<1||id>0xffffffff||!(/^[A-Z]+$/).test(command)) throw Error('无效命令/ID');
  args.forEach(x=>{if(typeof x!=='number'||uint(x)!==x)throw Error('参数必须为整数');});
  const line=[id,command,...args].join(' ')+'\n'; if(line.length>256)throw Error('命令行超过255字节'); return line;
}
export function checkDischarge(c){
  if(c.dischargePositive&&!c.dischargeNegative&&!c.dischargeTicks)throw Error('仅正相放电且计数为 0（W26/W66 = 0x80）可能无输出。请关闭放电或使用非零计数。');
}
export function validateWave(c,data) {
  values(schema.wave,c);
  checkDischarge(c);
  if(!Array.isArray(data)||!data.length||data.length>128||data.some(x=>!Number.isInteger(x)||x<0||x>255))throw Error('样点需为1–128个0–255整数');
  if(c.asymmetric&&data.length!==128)throw Error('非对称模式需要128点（64+64）');
  if(![1,2,4,8,16].includes(c.gain))throw Error('倍率只能是1/2/4/8/16');
  if(!c.positiveEnabled&&!c.negativeEnabled)throw Error('至少启用一个半周');
  if(c.alternating&&(c.asymmetric||!c.positiveEnabled||c.negativeEnabled||!c.sourceBEnabled||!c.alternatingPeriodTicks))throw Error('AM 配置不兼容：请启用正半周和 Source B，交变周期至少设为 1；关闭负半周与非对称。也可使用“按物理量生成波形”中的 AM 包络生成配置');
  let peak=0;
  data.forEach((s,i)=>{for(const phase of ['positive','negative']) {
    if(!c[phase+'Enabled']||(c.asymmetric&&((phase==='positive')!==(i<64))))continue;
    const code=(s>>c[phase+'Shift'])+c[phase+'Offset'];
    const ua=code*c.gain*25.5;
    if(code>255||ua>c.maxCurrentMicroamps)throw Error(`第 ${i+1} 个样点（索引 ${i}）的${phase==='positive'?'正':'负'}半周超限：右移/偏移后的码值 ${code}（最大 255），标称电流 ${ua} µA（当前上限 ${c.maxCurrentMicroamps} µA）。请降低该点幅值、倍率或偏移，再上传；标称电流不是实测值。`);
    peak=Math.max(peak,ua);
  }}); return peak;
}
// Maximum drawable RAW sample at an address, including enabled phase shifts/offsets.
// -1 means even raw zero exceeds the configured limit; do not silently alter offsets.
export function rawSampleLimit(c,index=0) {
  values(schema.wave,c);
  if(![1,2,4,8,16].includes(c.gain))throw Error('倍率只能是1/2/4/8/16');
  const phases=['positive','negative'].filter(p=>c[p+'Enabled']&&(!c.asymmetric||((p==='positive')===(index<64))));
  for(let s=255;s>=0;s--)if(phases.every(p=>{const code=(s>>c[p+'Shift'])+c[p+'Offset'];return code<=255&&code*c.gain*25.5<=c.maxCurrentMicroamps;}))return s;
  return -1;
}
export function upload(channel,c,data) {
  if(![1,2].includes(channel))throw Error('通道只能是1/2'); validateWave(c,data);
  const jobs=[['WRESET',channel],['WAVE',channel,...values(schema.wave,c)]];
  for(let i=0;i<data.length;i+=16)jobs.push(['DATA',channel,i,...data.slice(i,i+16)]);
  jobs.push(['APPLY',channel,data.length]); return jobs;
}
export function script(text) {
  const arity={READ:2,WRITE:3,MASK:4,WAIT:1,EXPECT:3,IRQ:1}; let wait=0;
  const rows=text.split(/\r?\n/).map(x=>x.split('#')[0].trim()).filter(Boolean).map(line=>{
    const [cmd,...raw]=line.split(/\s+/); const c=cmd.toUpperCase(),a=raw.map(uint);
    if(!(c in arity)||a.length!==arity[c])throw Error(`脚本命令/参数错误：${line}。支持 READ/WRITE/MASK/WAIT/EXPECT/IRQ；请对照参考模板核对参数数量`);
    if(['READ','WRITE','MASK','EXPECT'].includes(c)) {
      if(!schema.registers.some(r=>r.bank===a[0]&&r.address===a[1])||a.slice(2).some(v=>v>255))throw Error('脚本中的寄存器不在目录内，或字节值超过 255；请对照寄存器列表检查地址和数据');
    }
    if(c==='WAIT'){if(a[0]>10000)throw Error('单次等待最多10秒');wait+=a[0];}
    if(c==='IRQ'&&a[0]>1)throw Error('IRQ仅接受0/1'); return [c,...a];
  });
  if(!rows.length||rows.length>200||wait>20000)throw Error('脚本1–200条，总等待最多20秒');return rows;
}
export class Lines {
  constructor(onLine){this.buffer='';this.onLine=onLine;this.decoder=new TextDecoder();}
  push(bytes){this.buffer+=this.decoder.decode(bytes,{stream:true});let n;
    while((n=this.buffer.indexOf('\n'))>=0){const line=this.buffer.slice(0,n).trim();this.buffer=this.buffer.slice(n+1);if(line.length>4096)throw Error('响应行过长');if(line)this.onLine(line);}
    if(this.buffer.length>4096)throw Error('响应缓冲溢出');
  }
}
