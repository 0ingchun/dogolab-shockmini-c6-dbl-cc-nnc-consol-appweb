import {Lines,encode} from './model.mjs?v=20261210-demo17-1';
export const UUID={service:'6e400001-b5a3-f393-e0a9-e50e24dcca9e',rx:'6e400002-b5a3-f393-e0a9-e50e24dcca9e',tx:'6e400003-b5a3-f393-e0a9-e50e24dcca9e'};
export class Usb {
  async open(receive,lost){
    this.port=await navigator.serial.requestPort();
    await this.port.open({baudRate:115200});
    await this.port.setSignals({dataTerminalReady:true,requestToSend:false});
    this.writer=this.port.writable.getWriter();this.reader=this.port.readable.getReader();
    this.readTask=(async()=>{try{while(true){const {value,done}=await this.reader.read();if(done)break;receive(value);}}catch(e){if(!this.closing)lost(e);}finally{this.reader.releaseLock();if(!this.closing)lost(Error('USB已断开'));}})();
  }
  async write(data){await this.writer.write(data);}
  async close(){this.closing=true;try{await this.reader?.cancel();await this.readTask;this.writer?.releaseLock();await this.port?.setSignals({dataTerminalReady:false,requestToSend:false});}finally{await this.port?.close();}}
}
export class Ble {
  async open(receive,lost){
    this.device=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'NNC6521-C6-RAW'}],optionalServices:[UUID.service]});
    this.device.addEventListener('gattserverdisconnected',()=>{if(!this.closing)lost(Error('BLE已断开'));});
    const server=await this.device.gatt.connect(),service=await server.getPrimaryService(UUID.service);
    this.rx=await service.getCharacteristic(UUID.rx);this.tx=await service.getCharacteristic(UUID.tx);
    this.tx.addEventListener('characteristicvaluechanged',e=>{try{receive(new Uint8Array(e.target.value.buffer,e.target.value.byteOffset,e.target.value.byteLength));}catch(err){lost(err);}});
    await this.tx.startNotifications();
  }
  async write(data){for(let i=0;i<data.length;i+=20)await this.rx.writeValueWithResponse(data.slice(i,i+20));}
  async close(){this.closing=true;this.device?.gatt.disconnect();}
}
export class Client {
  constructor(log,event,lost){this.log=log;this.event=event;this.onLost=lost;this.id=0;this.tail=Promise.resolve();this.epoch=0;this.pending=null;}
  async connect(transport){
    this.transport=transport;this.lastFailure=null;this.hello=null;this.lines=new Lines(s=>this.receive(s));
    try {
      await transport.open(bytes=>this.lines.push(bytes),e=>this.fail(e));this.connected=true;
      const hello=await this.request('HELLO');
      if(hello.firmware!=='dogolab-c6-raw-1.0'||hello.protocol!==1)throw Error('固件不匹配，拒绝操作');
      this.hello=hello;
      this.heartbeat=setInterval(()=>{
        if(this.connected&&!this.hbQueued){this.hbQueued=true;
          this.request('HB').then(r=>{
            if(this.connected&&this.hello?.lead_live===1&&r.lead_live)this.event({event:'lead_live',lead_live:r.lead_live});
          }).catch(e=>{if(e.message!=='连接已断开或操作已取消')this.fail(e);}).finally(()=>{this.hbQueued=false;});
        }
      },350);
      return hello;
    }catch(e){await this.close();throw e;}
  }
  receive(line){
    let msg;try{msg=JSON.parse(line);}catch{this.log('BOOT',line);return;}
    if(this.pending?.id===msg.id&&!this.pending.response){const p=this.pending;p.response=msg;if(p.command!=='HB')this.log('RX',msg);this.finishPending();}
    else {this.log('EVENT',msg);this.event(msg);}
  }
  finishPending(){
    const p=this.pending;if(!p?.written||!p.response)return;
    this.pending=null;clearTimeout(p.timer);
    p.response.ok?p.resolve(p.response):p.reject(Error(p.response.error||'设备拒绝命令'));
  }
  request(command,...args){
    const epoch=this.epoch;
    const task=this.tail.then(async()=>{
      if(!this.connected)throw this.lastFailure||Error('连接已断开或操作已取消');
      if(epoch!==this.epoch)throw Error('连接已断开或操作已取消');
      this.id=this.id%0xffffffff+1; const id=this.id,line=encode(id,command,args);
      if(command!=='HB')this.log('TX',line.trim());
      return await new Promise((resolve,reject)=>{
        const p={id,command,resolve,reject,written:false,response:null};
        const timeout=command==='BEGIN'?5000:1500;
        p.timer=setTimeout(()=>{if(this.pending===p)this.fail(Error(`${command} #${id} ${p.response?'写入完成':'应答'}超时（${timeout} ms）`));},timeout);
        this.pending=p;
        // A notification can arrive BEFORE writeValueWithResponse resolves.
        // Keep the queue locked until BOTH the write and matching response finish.
        Promise.resolve().then(()=>this.transport.write(new TextEncoder().encode(line))).then(()=>{
          if(this.pending===p){p.written=true;this.finishPending();}
        }).catch(e=>{if(this.pending===p)this.fail(Error(`${command} #${id} 写入失败：${e.message||e}`));});
      });
    });this.tail=task.catch(()=>{});return task;
  }
  async end(){this.epoch++;return this.request('END');}
  fail(e){if(!this.connected)return;this.lastFailure=e;this.log('LINK_ERROR',{message:e.message,command:this.pending?.command,id:this.pending?.id});this.connected=false;clearInterval(this.heartbeat);if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(e);this.pending=null;}this.epoch++;this.transport?.close().catch(()=>{});this.onLost(e);}
  async close(){clearInterval(this.heartbeat);if(this.connected){try{await this.end();await this.request('RELEASE');}catch{}}this.connected=false;this.epoch++;await this.transport?.close().catch(()=>{});}
}
