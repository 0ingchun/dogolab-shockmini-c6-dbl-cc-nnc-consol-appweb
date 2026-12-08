import test from 'node:test';
import assert from 'node:assert/strict';
import {schema} from '../schema.mjs';
import {defaults,values,uint,encode,validateWave,rawSampleLimit,upload,script,Lines} from '../model.mjs';
import {Client} from '../transport.mjs';
test('catalogue and output-free selftest',()=>{
 assert.equal(schema.registers.length,84);assert.equal(new Set(schema.registers.map(r=>`${r.bank}:${r.address}`)).size,84);
 assert.equal(schema.selftest.length,204);
 for(const j of schema.selftest){assert(!['START','WRITE','MASK','ARM','RAWARM'].includes(j.command));encode(1,j.command,j.args);}
});
test('wave field order and sample chunking',()=>{
 const c=defaults(schema.wave);assert.equal(values(schema.wave,c).length,21);
 const jobs=upload(2,c,Array(128).fill(0));assert.equal(jobs.length,11);
 assert.deepEqual(jobs[0],['WRESET',2]);assert.deepEqual(jobs.at(-1),['APPLY',2,128]);
 assert.equal(jobs.filter(x=>x[0]==='DATA').length,8);jobs.forEach(x=>encode(4294967295,x[0],x.slice(1)));
});
test('wave limits, shifts and AM',()=>{
 let c=defaults(schema.wave);assert.equal(validateWave(c,[0,39]),994.5);
 assert.equal(c.maxCurrentMicroamps,100000);assert.equal(validateWave(c,[255]),6502.5);
 assert.throws(()=>validateWave({...c,gain:16},[255])); // 104040 µA still exceeds driver ceiling.
 assert.throws(()=>validateWave({...c,maxCurrentMicroamps:5000},[255])); // Imported lower limits remain effective.
 assert.throws(()=>validateWave(c,[256]));assert.throws(()=>validateWave({...c,gain:3},[1]));
 assert.throws(()=>validateWave({...c,asymmetric:1},[1]));assert.throws(()=>validateWave({...c,positiveOffset:250},[20]));
 assert.throws(()=>validateWave({...c,maxCurrentMicroamps:100},[39]));assert.throws(()=>validateWave({...c,alternating:1},[39]));
 assert.equal(validateWave({...c,positiveShift:1,negativeShift:1},[40]),510);
});
test('drawable sample limits match validation across gains, shifts, offsets and enabled phases',()=>{
 for(const gain of [1,2,4,8,16])for(const shift of [0,1,4,7])for(const offset of [0,10,250,255])for(const maxCurrentMicroamps of [100,5000,100000])for(const negativeEnabled of [0,1]){
  const c={...defaults(schema.wave),gain,positiveShift:shift,positiveOffset:offset,negativeOffset:10,negativeEnabled,maxCurrentMicroamps},limit=rawSampleLimit(c);
  for(let code=0;code<=255;code++){let valid=true;try{validateWave(c,[code]);}catch{valid=false;}assert.equal(code<=limit,valid,JSON.stringify({gain,shift,offset,maxCurrentMicroamps,negativeEnabled,code,limit}));}
 }
 const c={...defaults(schema.wave),asymmetric:1,gain:16,positiveOffset:100};assert.equal(rawSampleLimit(c,0),145);assert.equal(rawSampleLimit(c,64),245);
 assert.equal(rawSampleLimit({...c,negativeEnabled:0},64),255);
});
test('unsigned parsing and frame boundaries',()=>{
 assert.equal(uint('0x31'),49);for(const s of ['','-1','1.5','1e2','Infinity','4294967296'])assert.throws(()=>uint(s));
 assert.throws(()=>encode(0,'HB'));assert.throws(()=>encode(1,'READ\nSTART'));assert.throws(()=>encode(1,'DATA',Array(100).fill(255)));
});
test('raw script limits and assertions',()=>{
 assert.deepEqual(script('READ 0 0x31\nEXPECT 0 0x31 32\nWAIT 100'),[['READ',0,49],['EXPECT',0,49,32],['WAIT',100]]);
 for(const text of ['START 2 500','WRITE 0 255 1','WAIT 10001','WRITE 0 2 256','IRQ 2'])assert.throws(()=>script(text));
 Object.values(schema.recipes).forEach(script);
});
test('fragmentation, coalescing, overflow',()=>{
 const lines=[],p=new Lines(s=>lines.push(s)),bytes=new TextEncoder().encode('{"id":1}\n{"id":0}\n');
 for(const b of bytes)p.push(Uint8Array.of(b));assert.deepEqual(lines,['{"id":1}','{"id":0}']);
 assert.throws(()=>p.push(new TextEncoder().encode('x'.repeat(4097))));
});
class Mock {
 async open(receive){this.receive=receive;this.sent=[];}
 async write(bytes){const [id,c]=new TextDecoder().decode(bytes).trim().split(' ');this.sent.push(c);
 const r={id:Number(id),ok:c!=='FAIL',...(c==='HELLO'?{firmware:'dogolab-c6-raw-1.0',protocol:1,...this.hello}:{})};
 if(c==='FAIL')r.error='rejected';await new Promise(r=>setTimeout(r,1));
 const data=new TextEncoder().encode(JSON.stringify(r)+'\n');for(let i=0;i<data.length;i+=7)this.receive(data.slice(i,i+7));}
 async close(){}
}
test('client response matching, serialisation, failure, close',async()=>{
 const t=new Mock(),c=new Client(()=>{},()=>{},()=>{});await c.connect(t);
 assert.equal(c.hello.board_api,undefined);
 await Promise.all([c.request('INFO'),c.request('HB')]);assert.deepEqual(t.sent.slice(0,3),['HELLO','INFO','HB']);
 await assert.rejects(c.request('FAIL'),/rejected/);await c.close();assert.deepEqual(t.sent.slice(-2),['END','RELEASE']);assert.equal(c.connected,false);
 t.hello={board_api:1,revision:'board-1'};await c.connect(t);assert.equal(c.hello.board_api,1);assert.equal(c.hello.revision,'board-1');await c.close();
 t.hello={};await c.connect(t);assert.equal(c.hello.board_api,undefined);await c.close();
});
test('cancel queued operations before END',async()=>{
 const t=new Mock(),c=new Client(()=>{},()=>{},()=>{});await c.connect(t);
 const a=c.request('INFO'),b=c.request('STATUS');const results=Promise.allSettled([a,b]);await c.end();
 assert((await results).every(x=>x.status==='rejected'));assert(!t.sent.includes('STATUS'));await c.close();
});
test('heartbeat is interleaved during slow sequential uploads',async()=>{
 class Slow extends Mock {async write(bytes){await new Promise(r=>setTimeout(r,220));await super.write(bytes);}}
 const t=new Slow(),c=new Client(()=>{},()=>{},()=>{});await c.connect(t);
 for(let i=0;i<7;i++)await c.request('DATA',1,0,0);
 const first=t.sent.indexOf('DATA'),last=t.sent.lastIndexOf('DATA');
 assert(t.sent.slice(first,last).includes('HB'));await c.close();
});
test('notification before GATT completion never overlaps the next write',async()=>{
 class Early extends Mock {
  async write(bytes){assert(!this.writing,'overlapping GATT write');this.writing=true;
   await super.write(bytes);await new Promise(r=>setTimeout(r,25));this.writing=false;}
 }
 const t=new Early(),c=new Client(()=>{},()=>{},()=>{});await c.connect(t);clearInterval(c.heartbeat);
 await Promise.all([c.request('INFO'),c.request('STATUS'),c.request('HB')]);
 await c.close();assert.equal(t.writing,false);
});
test('END waits for an in-flight GATT write while cancelling queued jobs',async()=>{
 class Early extends Mock {
  async write(bytes){assert(!this.writing,'overlapping END');this.writing=true;
   await super.write(bytes);await new Promise(r=>setTimeout(r,30));this.writing=false;}
 }
 const t=new Early(),c=new Client(()=>{},()=>{},()=>{});await c.connect(t);clearInterval(c.heartbeat);
 const info=c.request('INFO');await new Promise(r=>setTimeout(r,5));
 const status=c.request('STATUS').catch(e=>e.message);await c.end();await info;
 assert.match(await status,/取消/);assert(!t.sent.includes('STATUS'));await c.close();
});
test('hidden heartbeat failure is logged and retained for queued operations',async()=>{
 class DropHB extends Mock {async write(bytes){if(new TextDecoder().decode(bytes).includes(' HB'))return;await super.write(bytes);}}
 const logs=[],t=new DropHB(),c=new Client((...x)=>logs.push(x),()=>{},()=>{});await c.connect(t);clearInterval(c.heartbeat);
 const hb=c.request('HB').catch(e=>e.message),status=c.request('STATUS').catch(e=>e.message);
 const cause=await hb;assert.match(cause,/HB #\d+ 应答超时/);assert.equal(await status,cause);
 assert(logs.some(([kind,data])=>kind==='LINK_ERROR'&&data.command==='HB'));await c.close();
});
test('response does not cancel timeout for a stuck write completion',async()=>{
 class Stuck extends Mock {async write(bytes){await super.write(bytes);if(new TextDecoder().decode(bytes).includes(' INFO'))await new Promise(()=>{});}}
 const t=new Stuck(),c=new Client(()=>{},()=>{},()=>{});await c.connect(t);clearInterval(c.heartbeat);
 await assert.rejects(c.request('INFO'),/INFO #\d+ 写入完成超时/);assert.equal(c.connected,false);await c.close();
});
