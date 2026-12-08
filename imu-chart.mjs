// Sampled telemetry only: timestamps come from MCU uptime, never synthetic data.
export class ImuHistory {
 constructor(){this.clear();}
 clear(){this.samples=[];}
 push(r){
  if(!Number.isFinite(r.uptime_ms)||r.uptime_ms<0||['accel_g','gyro_dps'].some(k=>!Array.isArray(r[k])||r[k].length!==3||r[k].some(v=>!Number.isFinite(v))))throw Error('无效IMU曲线数据');
  const last=this.samples.at(-1);
  if(last&&r.uptime_ms<last.t)this.clear(); // Reset/wrap: never connect different time bases.
  if(last&&r.uptime_ms===last.t)return false;
  this.samples.push({t:r.uptime_ms,accel_g:[...r.accel_g],gyro_dps:[...r.gyro_dps]});
  this.samples=this.samples.filter(s=>s.t>=r.uptime_ms-120000).slice(-600);return true;
 }
 view(seconds){const end=this.samples.at(-1)?.t??0;return this.samples.filter(s=>s.t>=end-seconds*1000);}
}
export function chartGeometry(samples,key,seconds){
 const minimum=key==='accel_g'?1.2:5,peak=Math.max(minimum,...samples.flatMap(s=>s[key].map(Math.abs)))*1.1;
 const power=10**Math.floor(Math.log10(peak)),limit=[1,2,5,10].map(v=>v*power).find(v=>v>=peak);
 const end=samples.at(-1)?.t??0,x=t=>58+(t-end+seconds*1000)/(seconds*1000)*626,y=v=>120-v/limit*92;
 return {limit,paths:[0,1,2].map(axis=>samples.map((s,i)=>`${!i||s.t-samples[i-1].t>2500?'M':'L'}${x(s.t).toFixed(2)},${y(s[key][axis]).toFixed(2)}`).join(' ')),
  points:samples.length?samples.at(-1)[key].map(v=>[x(end),y(v)]):[],y};
}
export function attachImuCharts(){
 const $=id=>document.getElementById(id),history=new ImuHistory(),colors=['#ff897c','#63d8b5','#89b8ff'];let state='尚未采样';
 const make=(tag,attrs={},text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;};
 function draw(){
  const seconds=Number($('board-imu-window').value)||30,samples=history.view(seconds);
  $('board-imu-chart-state').textContent=`${state} · 窗口内 ${samples.length} 点 · 横轴为相对最新采样的秒数`;
  for(const [kind,key,unit]of [['accel','accel_g','g'],['gyro','gyro_dps','°/s']]){
   const svg=$(`board-imu-${kind}-chart`),values=$(`board-imu-${kind}-values`),g=chartGeometry(samples,key,seconds);svg.replaceChildren();
   svg.append(make('title',{},`${kind==='accel'?'加速度':'角速度'} X/Y/Z，单位 ${unit}，最近 ${seconds} 秒`));
   for(const ratio of [-1,-.5,0,.5,1]){const y=g.y(ratio*g.limit);svg.append(make('path',{d:`M58 ${y}H684`,class:ratio===0?'imu-zero':'imu-grid'}),make('text',{x:48,y:y+4,'text-anchor':'end',class:'imu-axis'},Number((ratio*g.limit).toPrecision(3)).toString()));}
   for(const fraction of [0,.25,.5,.75,1]){const x=58+626*fraction;svg.append(make('path',{d:`M${x} 28V212`,class:'imu-grid'}),make('text',{x,y:239,'text-anchor':'middle',class:'imu-axis'},`${Math.round(-seconds*(1-fraction))}s`));}
   for(let axis=0;axis<3;axis++){svg.append(make('path',{d:g.paths[axis],fill:'none',stroke:colors[axis],'stroke-width':2,'stroke-linejoin':'round','vector-effect':'non-scaling-stroke'}));if(g.points.length)svg.append(make('circle',{cx:g.points[axis][0],cy:g.points[axis][1],r:3.5,fill:colors[axis]}));}
   if(!samples.length)svg.append(make('text',{x:371,y:124,'text-anchor':'middle',class:'imu-empty'},'初始化 IMU 后读取数据，或开启每秒刷新'));
   values.replaceChildren();for(let axis=0;axis<3;axis++){const e=document.createElement('span');e.className=`imu-value imu-axis-${axis}`;e.textContent=`${'XYZ'[axis]}  ${samples.length?samples.at(-1)[key][axis].toFixed(3):'—'} ${unit}`;values.append(e);}
  }
 }
 $('board-imu-window').onchange=draw;
 $('board-imu-clear').onclick=()=>{history.clear();state='曲线已清空，等待新采样';draw();};
 return {push(r){history.push(r);state='采样快照（非全速波形）';draw();},stale(reason){state=`历史数据 · ${reason}`;draw();},reset(){history.clear();state='尚未采样';draw();}};
}
