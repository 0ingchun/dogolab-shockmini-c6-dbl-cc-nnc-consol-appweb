import {chooseClock} from '../clock-planner.mjs';
// Actual wave-tools handlers in a minimal event/DOM model; no browser or hardware.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import * as math from '../wave-math.mjs';
import {userError} from '../messages.mjs';
import {validateWave,defaults,rawSampleLimit} from '../model.mjs';
import {schema} from '../schema.mjs';
const source=await readFile(new URL('../wave-tools.mjs',import.meta.url),'utf8');
function all(root,tag){return (root.children??[]).flatMap(c=>[...(c.tag===tag||!tag?[c]:[]),...all(c,tag)]);}
function setup(initial={config:defaults(schema.wave),samples:[0,39]}){
 class Element {
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.listeners={};this._value='';this._text='';this.classes=new Set();this.classList={toggle:c=>{this.classes.has(c)?this.classes.delete(c):this.classes.add(c);},contains:c=>this.classes.has(c)};}
  get value(){return this._value;}set value(v){this._value=String(v);}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}set textContent(v){this._text=String(v);this.children=[];}
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  add(o){this.append(o);}setAttribute(k,v){this[k]=String(v);}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  removeEventListener(type,fn){this.listeners[type]=(this.listeners[type]??[]).filter(f=>f!==fn);}
  dispatchEvent(e){e.target??=this;for(const f of this.listeners[e.type]??[])f(e);this['on'+e.type]?.(e);if(e.bubbles)this.parent?.dispatchEvent(e);return true;}
  click(){if(!this.disabled)return this.dispatchEvent({type:'click',target:this});}
  showModal(){this.open=true;}close(){this.open=false;this.dispatchEvent({type:'close'});}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);}
  setPointerCapture(){}getScreenCTM(){return {inverse:()=>null};}
 }
 const document=new Element('document');document.body=new Element('body');document.append(document.body);document.createElement=t=>new Element(t);document.createElementNS=(_,t)=>new Element(t);document.createTextNode=s=>{const t=new Element('#text');t.textContent=s;return t;};
 const Option=class extends Element{constructor(t,v){super('option');this.textContent=t;this.value=v;}};
 const context=vm.createContext({chooseClock,...math,userError,validateWave,rawSampleLimit,document,Option,DOMPoint:class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return this;}}});
 vm.runInContext(source.replace(/^import .*;\r?\n/gm,'').replace('export function attachWaveTools','function attachWaveTools')+'\nglobalThis.attach=attachWaveTools;',context);
 const state={wave:structuredClone(initial),clock:{source:2e6,divider:0},applied:0,stops:0,messages:[]};
 const card=new Element('article');document.body.append(card);
 context.attach(card,{ch:1,get:()=>structuredClone(state.wave),clock:()=>({...state.clock}),duration:()=>500,message:(...a)=>state.messages.push(a),stop:()=>state.stops++,apply:(config,samples)=>{validateWave(config,samples);state.wave=structuredClone({config,samples});state.applied++;}});
 const byId=id=>all(document).find(e=>e.id===id),dialog=()=>all(document,'dialog').find(e=>e.open),button=text=>all(dialog(),'button').find(e=>e.textContent===text),label=text=>all(dialog(),'label').find(e=>e._text===text)?.children[0];
 const change=(e,v,type='input')=>{e.value=v;e.dispatchEvent({type,bubbles:true});};
 const error=()=>all(dialog(),'p').find(e=>e.className==='tool-error')?.textContent;
 return {state,document,byId,dialog,button,label,change,error};
}
test('sine error is actionable and never applies or stops; corrected preview stays local',()=>{
 const t=setup();t.state.clock.divider=7;t.byId('features-1').click();
 t.change(t.label('波形类型'),'正弦','change');const auto=all(t.dialog(),'input').find(x=>x.type==='checkbox'&&x.checked);auto.checked=false;t.byId('physical-calculate-1').click();
 assert.match(t.error(),/100 Hz.*61\.035/);assert.match(t.error(),/减少每半周点数/);
 assert.equal(t.byId('physical-apply-1').disabled,true);assert.equal(t.state.applied,0);assert.equal(t.state.stops,0);
 t.change(t.label('每半周样点数'),'64');t.byId('physical-calculate-1').click();
 assert.equal(t.error(),'');assert.equal(t.byId('physical-apply-1').disabled,false);assert.equal(t.state.applied,0);assert.equal(t.state.stops,0);
});

test('editor generates, resamples, sets points, undoes and applies only explicitly',()=>{
 const t=setup();t.byId('editor-1').click();assert.equal(t.state.applied,0);
 t.change(t.label('点数'),'4');t.button('重采样').click();
 t.change(t.label('快速形状'),'恒定值','change');t.change(t.label('目标峰值码'),'100');t.button('生成本段').click();
 t.change(t.label('本段样点索引'),'2');t.change(t.label('码值'),'50');t.button('设置该点').click();t.button('撤销').click();
 t.byId('editor-apply-1').click();assert.equal(t.state.applied,1);assert.deepEqual([...t.state.wave.samples],[100,100,100,100]);assert.equal(t.state.stops,0);
});
test('fast pointer drag interpolates samples and cancel leaves original untouched',()=>{
 const t=setup({config:{...defaults(schema.wave),maxCurrentMicroamps:5000},samples:[0,39]}),before=JSON.stringify(t.state.wave);t.byId('editor-1').click();
 const svg=all(t.dialog(),'svg')[0];svg.dispatchEvent({type:'pointerdown',button:0,pointerId:1,clientX:50,clientY:255,preventDefault(){}});svg.dispatchEvent({type:'pointermove',clientX:875,clientY:25});svg.dispatchEvent({type:'pointerup'});
 t.button('关闭 / 取消').click();assert.equal(JSON.stringify(t.state.wave),before);assert.equal(t.state.applied,0);assert.equal(t.state.stops,0);
 t.byId('editor-1').click();const s=all(t.dialog(),'svg')[0];s.dispatchEvent({type:'pointerdown',button:0,pointerId:1,clientX:50,clientY:255,preventDefault(){}});s.dispatchEvent({type:'pointermove',clientX:875,clientY:25});s.dispatchEvent({type:'pointerup'});
 // The draft is already capped while drawing, before Apply is pressed.
 assert.equal(t.label('码值').value,'196');assert.match(t.dialog().textContent,/本次编辑已限制/);
 t.byId('editor-apply-1').click();assert.equal(t.state.applied,1);assert.equal(Math.max(...t.state.wave.samples),196);assert.equal(t.state.wave.samples[0],0);assert.equal(t.state.stops,0);
});
function stroke(t,x=875,y=25){const svg=all(t.dialog(),'svg')[0];svg.dispatchEvent({type:'pointerdown',button:0,pointerId:1,clientX:x,clientY:y,preventDefault(){}});svg.dispatchEvent({type:'pointerup'});}
test('drawing applies phase-specific bounds and keeps the lower and zero boundary',()=>{
 const c={...defaults(schema.wave),asymmetric:1,gain:16,positiveOffset:100},t=setup({config:c,samples:Array(128).fill(0)});t.byId('editor-1').click();
 stroke(t,875,-100);assert.equal(t.label('码值').value,'145');assert.equal(t.label('码值').max,145);
 t.change(t.label('编辑范围'),'1','change');stroke(t,875,-100);assert.equal(t.label('码值').value,'245');
 stroke(t,50,1000);assert.equal(t.label('码值').value,'0');t.byId('editor-apply-1').click();assert.equal(t.state.wave.samples[63],145);assert.equal(t.state.wave.samples[127],245);assert.equal(t.state.wave.samples[64],0);assert.equal(t.state.applied,1);
});
test('point/shape/copy edits respect the destination limit and remain undoable',()=>{
 const t=setup({config:{...defaults(schema.wave),asymmetric:1,gain:16,positiveOffset:100},samples:Array(128).fill(0)});t.byId('editor-1').click();t.change(t.label('编辑范围'),'1','change');
 t.change(t.label('快速形状'),'恒定值','change');t.change(t.label('目标峰值码'),'255');t.button('生成本段').click();assert.equal(t.label('码值').value,'245');
 t.button('本段复制到另一半周').click();t.change(t.label('编辑范围'),'0','change');assert.equal(t.label('码值').value,'145');
 t.change(t.label('码值'),'255');t.button('设置该点').click();assert.equal(t.label('码值').value,'145');t.byId('editor-apply-1').click();assert.equal(t.state.applied,1);assert.equal(Math.max(...t.state.wave.samples.slice(0,64)),145);
});
test('impossible offset is reported immediately; drawing cannot invent a valid zero',()=>{
 const t=setup({config:{...defaults(schema.wave),positiveOffset:250,maxCurrentMicroamps:5000},samples:[0]});t.byId('editor-1').click();
 assert.match(t.dialog().textContent,/当前配置无可绘制码值/);assert.equal(t.byId('editor-apply-1').disabled,true);stroke(t);assert.equal(t.label('码值').value,'0');assert.equal(t.state.applied,0);assert.equal(t.state.stops,0);
});
test('asymmetric half copy/undo and stale draft protection',()=>{
 const t=setup({config:{...defaults(schema.wave),asymmetric:1},samples:[...Array(64).fill(10),...Array(64).fill(20)]});
 t.byId('editor-1').click();assert.equal(t.label('点数').disabled,true);t.button('本段复制到另一半周').click();t.button('撤销').click();t.byId('editor-apply-1').click();assert.equal(t.state.wave.samples[64],20);
 t.byId('editor-1').click();t.button('本段复制到另一半周').click();t.byId('editor-apply-1').click();assert.equal(t.state.wave.samples[64],10);
 t.byId('editor-1').click();t.state.clock.divider=1;t.byId('editor-apply-1').click();assert.match(t.error(),/已改变/);assert.equal(t.state.applied,2);assert.equal(t.state.stops,0);
});
test('feature preview does not apply; edits invalidate candidates; units convert',()=>{
 const t=setup();t.byId('features-1').click();const apply=t.byId('physical-apply-1'),calc=t.byId('physical-calculate-1');
 assert.equal(apply.disabled,true);calc.click();assert.equal(apply.disabled,false);assert.equal(t.state.applied,0);
 const peak=all(t.dialog(),'input').find(e=>e.dataset.quantity==='peak');t.change(peak,'2000');t.change(all(peak.parent.parent,'select')[0],'µA','change');assert.equal(apply.disabled,true);apply.click();assert.equal(t.state.applied,0);
 calc.click();apply.click();assert.equal(t.state.wave.samples[0],78);assert.equal(t.state.applied,1);assert.equal(t.state.stops,0);
});
test('all feature forms render and compute with editable shapes and cached values',()=>{
 const t=setup();t.byId('features-1').click();const kind=t.byId('feature-kind-1');
 for(const name of Object.keys(math.featureFields)){t.change(kind,name,'change');t.byId('physical-calculate-1').click();assert.equal(t.error(),'');assert.equal(t.byId('physical-apply-1').disabled,false,name);}
 t.change(kind,'双相脉冲','change');const peak=all(t.dialog(),'input').find(e=>e.dataset.quantity==='peak');t.change(peak,'3');t.change(kind,'正弦','change');t.change(kind,'双相脉冲','change');assert.equal(all(t.dialog(),'input').find(e=>e.dataset.quantity==='peak').value,'3');
});
test('physical adjustment preserves shape; phase/point and repetition modes preserve intent',()=>{
 const t=setup();t.byId('physical-1').click();const phase=all(t.dialog(),'input').find(e=>e.dataset.quantity==='positive'),before=Number(phase.value);
 t.change(t.label('时间输入方式'),'point','change');assert.equal(Number(phase.value),before/2);
 t.change(t.label('时间输入方式'),'phase','change');assert.equal(Number(phase.value),before);
 t.change(t.label('重复方式'),'frequency','change');assert.equal(t.error(),'');t.byId('physical-calculate-1').click();assert.equal(t.error(),'');
 t.byId('physical-apply-1').click();assert.deepEqual([...t.state.wave.samples],[0,39]);assert.equal(t.state.applied,1);assert.equal(t.state.stops,0);
});
test('timeline shows table, locates point, expands and retains explicit END access',()=>{
 const t=setup();t.byId('timeline-1').click();assert.equal(all(t.dialog(),'tbody')[0].children.length,4);t.button('展开').click();assert.equal(t.label('预览范围').value,'point');t.button('大图').click();assert.ok(t.button('收起大图'));
 assert.equal(t.state.stops,0);t.button('停止并关闭 END').click();assert.equal(t.state.stops,1);
});
