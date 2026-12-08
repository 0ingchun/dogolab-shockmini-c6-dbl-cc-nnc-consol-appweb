import test from 'node:test';
import assert from 'node:assert/strict';
import {ImuHistory,chartGeometry} from '../imu-chart.mjs';
const row=(t,x=1)=>({uptime_ms:t,accel_g:[x,0,-x],gyro_dps:[0,x,0]});
test('IMU history copies samples, ignores duplicate timestamps and resets on uptime wrap',()=>{
 const h=new ImuHistory(),r=row(1000);h.push(r);r.accel_g[0]=99;assert.equal(h.samples[0].accel_g[0],1);assert.equal(h.push(row(1000)),false);h.push(row(2000));assert.equal(h.samples.length,2);h.push(row(20));assert.equal(h.samples.length,1);
});
test('history is bounded and visible window uses actual timestamps',()=>{
 const h=new ImuHistory();for(let t=0;t<150000;t+=100)h.push(row(t));assert.equal(h.samples.length,600);assert.equal(h.view(30).length,301);assert.equal(h.view(60).length,600);
 h.push(row(300000));assert.equal(h.samples.length,1);h.clear();assert.deepEqual(h.view(30),[]);
});
test('invalid IMU samples never contaminate history',()=>{
 const h=new ImuHistory();h.push(row(100));for(const r of [{...row(200),uptime_ms:NaN},{...row(200),accel_g:[0,1]},{...row(200),gyro_dps:[0,Infinity,0]}])assert.throws(()=>h.push(r));assert.equal(h.samples.length,1);
});
test('chart geometry has zero-centered auto scale, true time spacing and gaps',()=>{
 const h=new ImuHistory();for(const t of [0,1000,5000])h.push(row(t,100));const g=chartGeometry(h.samples,'accel_g',30);
 assert(g.limit>=100);assert.equal(g.y(0),120);assert.equal((g.paths[0].match(/M/g)||[]).length,2);assert.equal(g.points[0][0],684);assert(!g.paths[0].includes('NaN'));
 const empty=chartGeometry([],'gyro_dps',30);assert(empty.limit>=5);assert.deepEqual(empty.points,[]);assert.deepEqual(empty.paths,['','','']);
});
