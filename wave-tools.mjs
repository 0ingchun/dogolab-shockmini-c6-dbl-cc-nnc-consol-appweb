import {chooseClock} from './clock-planner.mjs';
// Local draft tools only. No transport import and no implicit device commands.
import {userError} from './messages.mjs?v=20261210-demo17-1';
import {validateWave,rawSampleLimit} from './model.mjs?v=20261210-demo17-1';
import {integer,number,roundEven,fmt,formatTime,timing,describeTiming,toTicks,convertPhysical,generateFeatures,featureFields,featureNotes,resample,drawSegment,editorShape,previewRecords,carrierSegments,amAssumption} from './wave-math.mjs?v=20261210-demo17-1';

const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
function button(text,fn,id){const b=el('button',text);b.type='button';b.onclick=fn;if(id)b.id=id;return b;}
function select(parent,label,items,value){const box=el('label',label),s=el('select');for(const item of items){const [v,t]=Array.isArray(item)?item:[item,item];s.add(new Option(t,v));}s.value=value;box.append(s);parent.append(box);return s;}
function input(parent,label,value,min=0,max){const box=el('label',label),i=el('input');i.type='number';i.step='any';i.min=min;if(max!=null)i.max=max;i.value=value;box.append(i);parent.append(box);return i;}
function check(parent,label,checked=false){const box=el('label',null,'check'),i=el('input');i.type='checkbox';i.checked=checked;box.append(i,document.createTextNode(label));parent.append(box);return i;}
const factors={'µs':1,'ms':1000,'µA':1,'mA':1000,'Hz':1,'kHz':1000,'%':1,'点':1};
const units={'µs':['µs','ms'],'µA':['µA','mA'],'mA':['µA','mA'],'Hz':['Hz','kHz'],'%':['%'],'点':['点']};
function quantity(parent,key,label,value,unit){const wrap=el('div',null,'quantity'),i=input(wrap,label,value),u=select(wrap,'单位',units[unit],unit);i.dataset.quantity=key;parent.append(wrap);return {input:i,unit:u,get:()=>number(i.value,label)*factors[u.value],set:(v,unitValue=unit)=>{i.value=fmt(v);u.value=unitValue;},disable:v=>{i.disabled=u.disabled=v;}};}
function svgElement(tag,attrs={}){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);return e;}
function svgText(svg,x,y,text){const t=svgElement('text',{x,y,fill:'#b8ceda','font-size':13});t.textContent=text;svg.append(t);}
function dialog(title,api){
 const d=el('dialog',null,'wave-dialog'),head=el('div',null,'dialog-head'),body=el('div'),error=el('p',null,'tool-error');error.setAttribute('role','alert');
 head.append(el('h2',title),button('关闭 / 取消',()=>d.close()));
 // Explicit emergency control stays accessible even while a modal has focus.
 const stop=button('停止并关闭 END',()=>api.stop());stop.className='danger';head.append(stop);
 d.append(head,body,error);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();
 const guard=fn=>()=>{try{error.textContent='';return fn();}catch(e){error.textContent=userError(e);}};
 return {d,body,error,guard};
}
function snapshot(api){return JSON.stringify({wave:api.get(),clock:api.clock(),peer:api.peer?.()});}
function checkSnapshot(api,original){if(snapshot(api)!==original)throw Error('主窗口波形或时钟已改变，请重新打开，避免旧草稿覆盖新设置');}

// True time-coordinate display, but nominal current; NOT an instrument capture.
function timeline(parent,getModel){
 const panel=el('section',null,'timeline'),bar=el('div',null,'actions'),scope=select(bar,'预览范围',[['active','有效波形'],['period','完整周期'],['point','选中样点']],'active'),zoom=select(bar,'横向缩放',['1','2','4','8','16','32','64'],'1');
 const carrier=check(bar,'AM载波（名义）',true),scroll=input(bar,'水平位置 %',0,0,100),big=button('大图',()=>{panel.classList.toggle('large');big.textContent=panel.classList.contains('large')?'收起大图':'大图';});bar.append(big);
 const svg=svgElement('svg',{viewBox:'0 0 900 300',role:'img','aria-label':'名义时间轴波形预览'}),detail=el('p'),notice=el('p'),summary=el('pre',null,'tool-report'),tableDetails=el('details'),tableWrap=el('div',null,'point-table'),table=el('table');
 tableDetails.append(el('summary','逐点表 / 点击定位展开'));tableWrap.append(table);tableDetails.append(tableWrap);panel.append(bar,svg,detail,notice,summary,tableDetails);parent.append(panel);
 let model=null,records=[],selected=0;
 function locate(i){selected=i;scope.value='point';zoom.value='1';scroll.value=0;draw();}
 function describe(r){return `${model.config.alternating?'包络':r.phase==='positive'?'正半周':'负半周'} 点${r.index} / 数组[${r.address}]：原码 ${r.code} → 有效码 ${r.effective}；标称 ${fmt(r.current_ua)} µA；${formatTime(r.start_us)}–${formatTime(r.end_us)}；保持 ${formatTime(r.end_us-r.start_us)}`;}
 function clear(message){model=null;records=[];svg.replaceChildren();table.replaceChildren();detail.textContent='参数已改变，旧预览已清除；请重新计算';notice.textContent=message;summary.textContent='';}
 function draw(){
  svg.replaceChildren();if(!model)return;
  const {config:c,timing:t}=model,r=records[selected];
  let first=scope.value==='point'?r.start_us:0,last=scope.value==='point'?r.end_us:scope.value==='period'?t.period_us:records.at(-1).end_us;
  const width=(last-first)/Number(zoom.value),start=first+(last-first-width)*number(scroll.value,'水平位置')/100,end=start+width;
  const peak=Math.max(1,...records.map(r=>Math.abs(r.current_ua)))*1.12,x=v=>60+(v-start)/width*810,y=v=>140-v/peak*105;
  svg.append(svgElement('path',{d:'M60 140H870',stroke:'#607c89',fill:'none'}));
  for(let i=0;i<=4;i++){const px=60+i*810/4,time=start+i*width/4;svg.append(svgElement('path',{d:`M${px} 25V255`,stroke:'#29404c'}));svgText(svg,px-25,280,formatTime(time));}
  svgText(svg,5,30,`${fmt(peak/1.12)} µA`);svgText(svg,5,245,`−${fmt(peak/1.12)} µA`);
  const showCarrier=c.alternating&&carrier.checked;let warning='';
  records.forEach((r,i)=>{if(r.end_us<=start||r.start_us>=end)return;const color=r.phase==='positive'?'#59d7b0':'#ffc36d',a=Math.max(start,r.start_us),b=Math.min(end,r.end_us),previous=records[i-1],next=records[i+1];
   let d=`M${x(a)} ${y(r.current_ua)}H${x(b)}`;
   if(!showCarrier){if(r.start_us>=start)d+=`M${x(r.start_us)} ${y(previous?.end_us===r.start_us?previous.current_ua:0)}V${y(r.current_ua)}`;if(next?.start_us!==r.end_us&&r.end_us<=end)d+=`M${x(r.end_us)} ${y(r.current_ua)}V140`;}
   const line=svgElement('path',{d,stroke:color,fill:'none','stroke-width':2,...(showCarrier?{'stroke-dasharray':'5 4'}:{})});svg.append(line);
   if(showCarrier)svg.append(svgElement('path',{d:`M${x(a)} ${y(-r.current_ua)}H${x(b)}`,stroke:'#ffc36d','stroke-dasharray':'5 4',fill:'none'}));
   if(r.start_us>=start){const dot=svgElement('circle',{cx:x(r.start_us),cy:y(r.current_ua),r:i===selected?5:3,fill:color,stroke:i===selected?'white':color,tabindex:0,'aria-label':describe(r)});dot.addEventListener('pointerenter',()=>detail.textContent=describe(r));dot.addEventListener('click',()=>{selected=i;draw();});dot.addEventListener('keydown',e=>{if(e.key==='Enter')locate(i);});svg.append(dot);}
  });
  if(showCarrier)try{const segments=carrierSegments(records,start,end,t.alternating_us,t.alternating_silent_us);let d='';for(const [a,b,v]of segments)d+=`${d?'L':'M'}${x(a)} ${y(v)}L${x(b)} ${y(v)}`;svg.append(svgElement('path',{d,stroke:'#86bbff',fill:'none','stroke-width':1}));}catch(e){warning=userError(e);}
  detail.textContent=describe(records[selected]);notice.textContent=(c.alternating?amAssumption:'圆点=样点起始；阶梯=保持值；横轴为周期内相对时间，死区/静默为0。')+(warning?' '+warning:'');
 }
 function refresh(){try{
  const m=getModel();if(!m){clear('请先点击“生成预览 / 查看量化误差”');return;}const normalized=m.current&&m.current.mode!=='raw';const p=previewRecords(normalized?{...m.config,gain:1,maxCurrentMicroamps:100000}:m.config,m.samples,m.source,m.divider);if(normalized){const scale=m.current.target_ua/Math.max(...m.samples)/25.5;for(const row of p.records)row.current_ua*=scale;}model={...m,...p};records=p.records;selected=Math.min(selected,records.length-1);
  summary.textContent=(normalized?'形状目标预览，尚未按本芯片系数换算；不是实测。\n':'')+describeTiming(model.config,p.timing,m.source,m.divider,m.duration);
  table.replaceChildren();const header=el('tr');for(const s of ['半周','数组索引','原码','有效码','标称 µA','起始 µs','保持 µs','定位'])header.append(el('th',s));const thead=el('thead');thead.append(header);table.append(thead);const tbody=el('tbody');
  records.forEach((r,i)=>{const row=el('tr');for(const v of [m.config.alternating?'包络':r.phase==='positive'?'正':'负',r.address,r.code,r.effective,fmt(r.current_ua),fmt(r.start_us),fmt(r.end_us-r.start_us)])row.append(el('td',String(v)));const cell=el('td');cell.append(button('展开',()=>locate(i)));row.append(cell);row.addEventListener('dblclick',()=>locate(i));tbody.append(row);});table.append(tbody);draw();
 }catch(e){clear(`预览不可用：${userError(e)}`);}}
 for(const control of [scope,zoom,carrier,scroll])control.addEventListener('input',()=>{try{if(control===scope)scroll.value=0;draw();}catch(e){notice.textContent=userError(e);}});
 refresh();return {refresh,clear};
}

function openEditor(api){
 const original=snapshot(api),w=api.get(),c=w.config,asymmetric=!!c.asymmetric;
 let data=asymmetric?(w.samples.length===128?[...w.samples]:[...resample(w.samples,64),...resample(w.samples,64)]):resample(w.samples,128),history=[],selected=0,last=null;
 const normalized=w.current&&w.current.mode!=='raw',validation=normalized?{...c,gain:1,maxCurrentMicroamps:100000}:c;
 const limits=normalized?[255,255]:[rawSampleLimit(c,0),rawSampleLimit(c,64)];
 const {d,body,guard}=dialog(`CH${api.ch} 自定义波形编辑器`,api);
 body.append(el('p',(normalized?'当前为系数模式，绘图是0–255形状；目标在上传时换算。':'')+'按住鼠标或触控笔绘制；跨点自动插值，触及虚线上限后不能继续向上画。上限包含当前倍率、移位、偏移和标称电流设置；原始码值不是实测电流，应用不发送。'));
 const bar=el('div',null,'actions'),phase=select(bar,'编辑范围',asymmetric?[['0','正半周（前64点）'],['1','负半周（后64点）']]:[['0','整组样点']],'0'),count=input(bar,'点数',asymmetric?64:data.length,1,128),peak=input(bar,'目标峰值码',Math.max(...data),0,255);
 const start=()=>asymmetric?Number(phase.value)*64:0,current=()=>asymmetric?data.slice(start(),start()+64):[...data];
 const limit=(offset=start())=>limits[asymmetric&&offset>=64?1:0];
 let clipped=false;
 const bounded=(part,offset=start())=>{const max=limit(offset);if(max<0)throw Error('当前偏移使零样点也超限，请关闭编辑器调整偏移、倍率或标称上限');clipped=part.some(v=>v>max);return part.map(v=>Math.min(v,max));};
 const remember=()=>{history.push([...data]);if(history.length>50)history.shift();};
 const replace=part=>{part=bounded(part);remember();data.splice(start(),current().length,...part);selected=Math.min(selected,part.length-1);render();};
 const resize=button('重采样',guard(()=>replace(resample(current(),integer(count.value,1,128,'点数')))));
 count.disabled=resize.disabled=asymmetric;
 bar.append(resize,button('缩放本段',guard(()=>{const p=integer(peak.value,0,255,'峰值码'),old=Math.max(...current());if(!old)throw Error('全零曲线无法缩放，请先绘制或生成形状');replace(current().map(v=>roundEven(v*p/old)));})));
 const shapes=el('div',null,'actions'),shape=select(shapes,'快速形状',['半正弦','三角','矩形脉冲','上升斜坡','下降斜坡','恒定值'],'半正弦'),duty=input(shapes,'脉冲占空比 %',50,0,100),undo=button('撤销',()=>{if(history.length){data=history.pop();selected=Math.min(selected,current().length-1);render();}});
 shapes.append(button('生成本段',guard(()=>replace(editorShape(shape.value,current().length,integer(peak.value,0,255,'峰值码'),shape.value==='矩形脉冲'?integer(duty.value,0,100,'占空比'):50)))),button('本段清零',()=>replace(Array(current().length).fill(0))),undo);
 if(asymmetric)shapes.append(button('本段复制到另一半周',guard(()=>{const target=start()?0:64,part=bounded(current(),target);remember();data.splice(target,64,...part);render();})));
 const svg=svgElement('svg',{viewBox:'0 0 900 300',class:'draw-editor',role:'img','aria-label':'拖动绘制原始样点，可用下方索引和值准确编辑'}),pointBar=el('div',null,'actions'),index=input(pointBar,'本段样点索引',0,0,127),value=input(pointBar,'码值',0,0,255),status=el('p'),time=el('pre',null,'tool-report');
 pointBar.append(button('选中 / 读取',guard(()=>{selected=integer(index.value,0,current().length-1,'样点索引');render();})),button('设置该点',guard(()=>{const i=integer(index.value,0,current().length-1,'样点索引'),v=integer(value.value,0,255,'码值'),part=current();part[i]=v;selected=i;replace(part);})));body.append(bar,shapes,svg,pointBar,status,time);
 const apply=button('应用到采样数组（不发送）',guard(()=>{checkSnapshot(api,original);validateWave(validation,data);api.apply(c,data);d.close();}),`editor-apply-${api.ch}`);body.append(apply);
 function render(){const part=current();svg.replaceChildren();for(const v of [0,64,128,192,255]){const y=255-v/255*230;svg.append(svgElement('path',{d:`M50 ${y}H875`,stroke:'#29404c'}));svgText(svg,5,y+4,String(v));}
  const max=limit(),boundary=255-Math.max(0,max)/255*230;
  if(max<255)svg.append(svgElement('rect',{x:50,y:25,width:825,height:boundary-25,fill:'#ef667d','fill-opacity':.13}));
  svg.append(svgElement('path',{d:`M50 ${boundary}H875`,stroke:'#ef667d','stroke-dasharray':'6 4'}));svgText(svg,530,Math.max(18,boundary-7),max<0?'当前配置无可绘制码值':`本段可绘制上限 ${max}`);
  const points=part.map((v,i)=>[50+i/Math.max(1,part.length-1)*825,255-v/255*230]),color=asymmetric&&start()?'#ffc36d':'#59d7b0';
  svg.append(svgElement('polyline',{points:points.map(p=>p.join(',')).join(' ')+(part.length===1?` 875,${points[0][1]}`:''),fill:'none',stroke:color,'stroke-width':2}));
  points.forEach(([x,y],i)=>svg.append(svgElement('circle',{cx:x,cy:y,r:i===selected?5:2,fill:color,stroke:i===selected?'white':color})));svgText(svg,50,285,'0');svgText(svg,845,285,String(part.length-1));
  count.value=part.length;index.value=selected;index.max=part.length-1;value.value=part[selected];undo.disabled=!history.length;status.textContent=`当前段 ${part.length} 点；峰值码 ${Math.max(...part)}；选中 [${selected}]=${part[selected]}；草稿未应用`;
  value.max=peak.max=Math.max(0,max);status.textContent+=`；可绘制范围 ${max<0?'无':'0–'+max}${clipped?'；本次编辑已限制在允许边界':''}`;
  try{validateWave(validation,data);apply.disabled=false;}catch(e){apply.disabled=true;status.textContent+=`；草稿需修正：${userError(e)}`;}
  try{const clock=api.clock();time.textContent=describeTiming(c,timing(c,data.length,clock.source,clock.divider),clock.source,clock.divider,api.duration());}catch(e){time.textContent=userError(e);}
 }
 function point(e){const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return [roundEven(Math.max(0,Math.min(1,(p.x-50)/825))*(current().length-1)),roundEven(Math.max(0,Math.min(1,(255-p.y)/230))*255)];}
 const draw=e=>{const next=point(e),part=current();clipped=next[1]>limit();next[1]=Math.min(next[1],limit());drawSegment(part,last,next);data.splice(start(),part.length,...part);selected=next[0];last=next;render();};
 svg.addEventListener('pointerdown',e=>{if(e.button!==0||limit()<0)return;e.preventDefault();svg.setPointerCapture(e.pointerId);remember();last=point(e);last[1]=Math.min(last[1],limit());draw(e);});
 svg.addEventListener('pointermove',e=>{if(last)draw(e);});for(const event of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(event,()=>last=null);
 phase.onchange=()=>{selected=0;last=null;clipped=false;peak.value=Math.max(...current());render();};render();
}

function openPhysical(api,generate){
 const original=snapshot(api),w=api.get(),clock=api.clock(),{source,divider}=clock;
 const {d,body,guard}=dialog(`CH${api.ch} ${generate?'按物理量生成波形':'调整当前数组的物理量'}`,api);
 body.append(el('p',generate?'替换当前通道形状、点数、模式和时序；右移/偏移归零、放电关闭。保留系统时钟、电流上限和单次输出时长。':'保留形状、点数和模式；半周总时长包含零样点，不一定等于非零脉宽。不缩放幅值时保留倍率、右移和偏移。'));
 body.append(el('p',`仅按网页当前设置计算（不是设备读回）：源时钟 ${source} Hz ÷ ${2**divider} 换算；峰值为标称电流，并非实测。`));
 const controls=el('div',null,'actions'),fields=el('div',null,'physical-fields'),note=el('p'),report=el('pre',null,'tool-report'),buttons=el('div',null,'actions');body.append(controls,note,fields,report,buttons);
 let candidate=null,readRequest,kind;const apply=button('应用到当前通道（不发送）',guard(()=>{checkSnapshot(api,original);if(!candidate)throw Error('请先点击本窗口的计算按钮生成预览，核对目标值与芯片可表示值后再应用到网页');api.apply(candidate.config,candidate.samples,candidate.current);api.applyClock?.(candidate);d.close();}),`physical-apply-${api.ch}`);
 apply.disabled=true;
 const chart=timeline(body,()=>candidate?{...clock,...candidate,duration:api.duration()}:null);
 const auto=check(controls,'自动选择可表示目标时间的共享分频',true);
 function invalidate(){candidate=null;apply.disabled=true;report.textContent='参数已改变，旧预览不再适用。请重新计算预览，检查目标值与芯片可表示值的差别；尚未修改主窗口，也未发送给设备。';chart.clear(generate?'请先点击“生成预览 / 查看量化误差”':'请先点击“计算 / 查看量化误差”');}
 for(const root of [fields,controls]){root.addEventListener('input',invalidate);root.addEventListener('change',invalidate);}
 if(generate){
  kind=select(controls,'波形类型',Object.keys(featureFields),'双相脉冲');kind.id=`feature-kind-${api.ch}`;let active=null,map={},shapeMap={},cache={};
  function build(){if(active)cache[active]={quantities:Object.fromEntries(Object.entries(map).map(([k,q])=>[k,[q.input.value,q.unit.value]])),shapes:Object.fromEntries(Object.entries(shapeMap).map(([k,s])=>[k,s.value]))};
   active=kind.value;fields.replaceChildren();map={};shapeMap={};note.textContent=featureNotes[active];
   for(const [key,label,value,unit]of featureFields[active]){const saved=cache[active]?.quantities[key];map[key]=quantity(fields,key,label,saved?.[0]??value,unit);if(saved)map[key].unit.value=saved[1];}
   if(active==='非对称')for(const [key,label]of [['positive_shape','正半周形状'],['negative_shape','负半周形状']])shapeMap[key]=select(fields,label,['矩形','半正弦','三角'],cache[active]?.shapes[key]??'矩形');
   invalidate();}
  kind.onchange=build;build();readRequest=()=>Object.fromEntries([...Object.entries(map).map(([k,q])=>[k,q.get()]),...Object.entries(shapeMap).map(([k,s])=>[k,s.value])]);
 }else{
  const c=w.config,t=timing(c,w.samples.length,source,divider),mode=select(controls,'时间输入方式',[['phase','半周总时长'],['point','点间隔']],'phase'),repetition=select(controls,'重复方式',t.reference_only?[['silent','静默时间']]:[['silent','静默时间'],['period','周期'],['frequency','频率']],'silent'),scale=check(controls,'按目标峰值缩放样点',false),map={};
  for(const [key,label,v]of [['positive','正半周时间',t.positive_us],['negative','负半周时间',t.negative_us],['rest','死区',t.rest_us],['phase','同步相位延时',t.phase_us],['repetition','静默 / 周期 / 频率',t.silent_us],['alternating','AM交变周期',t.alternating_us],['alternating_silent','AM交变间隔',t.alternating_silent_us]]){
   map[key]=quantity(fields,key,label,v,'µs');if((['positive','negative'].includes(key)&&!c[key+'Enabled'])||(key.startsWith('alternating')&&!c.alternating))map[key].disable(true);
  }
  const peaks=[];for(let i=0;i<(c.asymmetric?2:1);i++){const part=c.asymmetric?w.samples.slice(i*64,(i+1)*64):w.samples,p=i?'negative':c.positiveEnabled?'positive':'negative',peak=w.current&&w.current.mode!=='raw'?Math.max(...part)/Math.max(...w.samples)*w.current.target_ua:Math.max(...part.map(v=>((v>>c[p+'Shift'])+c[p+'Offset'])*c.gain*25.5));peaks.push(quantity(fields,`peak${i}`,c.asymmetric?(i?'负':'正')+'半周峰值':'共用峰值',peak,'µA'));}
  function amplitudeState(){peaks.forEach((q,i)=>q.disable(!scale.checked||(c.asymmetric&&!c[i?'negativeEnabled':'positiveEnabled'])));}scale.onchange=amplitudeState;amplitudeState();
  let oldMode=mode.value,oldRepetition=repetition.value;
  mode.onchange=()=>{for(const key of ['positive','negative'])if(map[key].input.value!==''){const v=Number(map[key].input.value);if(Number.isFinite(v))map[key].input.value=fmt(mode.value==='point'?v/t.points:v*t.points);}oldMode=mode.value;};
  repetition.onchange=guard(()=>{try{
   let active=toTicks(map.rest.get(),t.tick_us,0,65535,'死区')[1];for(const p of ['positive','negative'])if(c[p+'Enabled'])active+=toTicks(map[p].get(),t.tick_us*(oldMode==='phase'?t.points:1),1,65535,p==='positive'?'正半周':'负半周')[0]*t.points*t.tick_us;
   const val=map.repetition.get(),period=oldRepetition==='frequency'?1e6/number(val,'频率',true):oldRepetition==='silent'?val+active:val;
   const result=repetition.value==='silent'?number(period-active,'静默时间'):repetition.value==='period'?number(period,'周期',true):1e6/number(period,'周期',true);
   map.repetition.unit.replaceChildren();for(const unit of repetition.value==='frequency'?['Hz','kHz']:['µs','ms'])map.repetition.unit.add(new Option(unit,unit));map.repetition.set(result,repetition.value==='frequency'?'Hz':'µs');oldRepetition=repetition.value;
  }catch(e){repetition.value=oldRepetition;throw e;}});
  readRequest=()=>{const req={time_mode:mode.value,repetition_mode:repetition.value,repetition:map.repetition.get()};for(const key of ['positive','negative','rest','phase','alternating','alternating_silent'])req[key+'_us']=map[key].input.disabled?0:map[key].get();if(scale.checked)req.amplitude_ua=peaks.map(q=>q.input.disabled?0:q.get());return req;};
 }
 buttons.append(button(generate?'生成预览 / 查看量化误差':'计算 / 查看量化误差',guard(()=>{
  invalidate();checkSnapshot(api,original);const req=readRequest();req.normalized_current=!!w.current&&w.current.mode!=='raw';candidate=chooseClock(d=>generate?generateFeatures(w.config,source,d,kind.value,req):convertPhysical(w.config,w.samples,source,d,req),source,divider,auto.checked,api.peer?.()?.config??null);
  if(req.normalized_current){const target=generate?Math.max(req.peak??0,req.positive_peak??0,req.negative_peak??0):req.amplitude_ua?Math.max(...req.amplitude_ua):w.current.target_ua;candidate.current={...w.current,target_ua:target};if(!Number.isInteger(target)||target<1000||target>100000)throw Error('系数模式目标须为1000–100000整数µA');}
  report.textContent=candidate.report+`\n\n预览包含 ${candidate.samples.length} 个样点。下一步点“应用到当前通道”只更新网页；再点主窗口的“上传”才写入设备，仍需手动启动。`;apply.disabled=false;chart.refresh();
 }),`physical-calculate-${api.ch}`),apply);invalidate();
}

export function attachWaveTools(card,api){
 const bar=el('div',null,'actions wave-tools'),summary=el('pre',null,'tool-report compact');card.append(bar,summary);
 const launch=fn=>()=>{try{fn();}catch(e){api.message(e.message,true);}};
 bar.append(button('自定义绘图',launch(()=>openEditor(api)),`editor-${api.ch}`),button('按物理量生成',launch(()=>openPhysical(api,true)),`features-${api.ch}`),button('调整当前物理量',launch(()=>openPhysical(api,false)),`physical-${api.ch}`),button('时间轴 / 逐点预览',launch(()=>{
  const {d,body}=dialog(`CH${api.ch} 时间轴 / 逐点预览（非实测）`,api);const chart=timeline(body,()=>({...api.get(),...api.clock(),duration:api.duration()}));
  const refresh=()=>{if(d.open)chart.refresh();};document.addEventListener('input',refresh);d.addEventListener('close',()=>document.removeEventListener('input',refresh));
 }),`timeline-${api.ch}`));
 return {refresh(){try{const w=api.get(),clock=api.clock();summary.textContent=describeTiming(w.config,timing(w.config,w.samples.length,clock.source,clock.divider),clock.source,clock.divider,api.duration());}catch(e){summary.textContent=`时间参数不可用：${userError(e)}`;}}};
}
