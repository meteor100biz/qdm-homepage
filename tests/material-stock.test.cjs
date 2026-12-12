const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const stock = require('../assets/material-stock');
const db = stock.validate(JSON.parse(fs.readFileSync(path.join(__dirname,'../data/material-stock.json'),'utf8')));

test('real catalog: missing SKD11 180 width advances to supplied 200; thickness advances from 32 to 35',()=>{
  const m={grade:'SKD11',x:176,y:100,t:32};
  const r=stock.recommend(db,m);
  assert.deepEqual([r.rawX,r.rawY,r.rawT],[200,105,35]);
  assert.equal(r.sourceId,'misumi-skd');
  assert.equal(r.priceReview,true);
  assert.equal(stock.identifies(db,{...m,...r},r.recordId),true);
  assert.equal(stock.recommend(db,{...m,x:180}).rawX,200);
});
test('strict boundary rules and decimal finished sizes always produce integer stock allowances',()=>{
  assert.deepEqual(stock.minimums({x:180,y:200,t:32}),{rawX:185,rawY:205,rawT:33});
  assert.deepEqual(stock.minimums({x:176.2,y:99.9,t:32.1}),{rawX:180,rawY:100,rawT:34});
  assert.equal(stock.dimensionError({x:100,y:100,t:10,rawX:100,rawY:105,rawT:11}),'allowance');
  assert.equal(stock.dimensionError({x:100,y:100,t:10,rawX:105,rawY:105,rawT:10}),'allowance');
  assert.equal(stock.dimensionError({x:100,y:100,t:10,rawX:105.3,rawY:105,rawT:11}),'integer');
  assert.equal(stock.dimensionError({x:100,y:100,t:10,rawX:106,rawY:105,rawT:11}),'step');
});
test('blank catalog cells, decimal products and unknown material aliases are not invented',()=>{
  assert.equal(stock.recommend(db,{grade:'S45C',x:176,y:100,t:31}).status,'reference');
  assert.equal(stock.recommend(db,{grade:'SKD11',x:500,y:6100,t:32}).status,'no-match');
  for(const grade of ['SB41P','UNKNOWN'])assert.equal(stock.recommend(db,{grade,x:100,y:100,t:10}).status,'unknown-grade');
  assert.equal(db.unresolvedGrades.find(r=>r.grade==='SB41P').status,'on-hold');
  assert.ok(!db.records.some(r=>r.grades.includes('SB41P')));
  assert.equal(stock.recommend(null,{grade:'S45C',x:100,y:100,t:10}).status,'unavailable');
  assert.equal(stock.recommend(db,{grade:'S45C',x:100,y:0,t:10}).status,'incomplete');
  assert.ok(db.records.some(r=>!r.autoRecommend && !Number.isInteger(r.thicknessMm)));
  assert.ok(db.records.some(r=>!r.autoRecommend && r.lengthMaxMm===null));
});
test('S45C follows supplier thickness/width pairs instead of an unconditional allowance',()=>{
  const r=stock.recommend(db,{grade:'S45C',x:100,y:100,t:10});
  assert.deepEqual([r.rawX,r.rawY,r.rawT],[105,105,11]);
  const long=stock.recommend(db,{grade:'S45C',x:80,y:2100,t:16});
  assert.deepEqual([long.rawX,long.rawY,long.rawT],[85,2105,20]);
  assert.equal(long.sourceId,'shinjin-long');
});
test('random recommendations satisfy every rule and belong to a complete source combination',()=>{
  let matched=0;
  for(const grade of ['S45C','SS400','SKD11','STD11'])for(let i=1;i<=250;i++){
    const m={grade,x:(i*17)%350+0.2,y:(i*31)%1400+0.1,t:(i*7)%75+0.3};
    const r=stock.recommend(db,m);
    if(!['matched','reference'].includes(r.status))continue;
    matched++;
    assert.equal(stock.dimensionError({...m,...r}),'');
    assert.equal(stock.identifies(db,{...m,...r},r.recordId),true);
    assert.ok(db.sources.some(s=>s.id===r.sourceId));
    const record=db.records.find(item=>item.id===r.recordId);
    assert.equal(record.autoRecommend,r.status==='matched');
    if(r.status==='reference')assert.equal(r.confirmationRequired,true);
  }
  assert.ok(matched>50);
});
test('domestic STD11 hardened products are recorded but never substituted for untreated raw stock',()=>{
  const rows=db.records.filter(r=>r.sourceId==='ilkang-std11');
  assert.equal(rows.length,38);
  assert.ok(rows.every(r=>r.grades.includes('STD11') && r.heatTreated && !r.autoRecommend));
  assert.ok(rows.some(r=>r.thicknessMm===12 && r.widthsMm.includes(60) && r.lengthMm===150));
  const r=stock.recommend(db,{grade:'STD11',x:50,y:100,t:10});
  assert.equal(r.status,'reference');assert.equal(r.sourceId,'wonil-tool-order');
  const unsafe=structuredClone(db);unsafe.records.find(r=>r.heatTreated).autoRecommend=true;
  assert.throws(()=>stock.validate(unsafe),/열처리 완제품/);
});
test('large order-cut references stay distinct from verified catalog combinations and within published envelopes',()=>{
  for(const [grade,t] of [['S45C',35],['STD11',33],['SKD11',33]]){
    const m={grade,x:500,y:2100,t:32},r=stock.recommend(db,m);
    assert.equal(r.status,'reference');assert.equal(r.confirmationRequired,true);
    assert.deepEqual([r.rawX,r.rawY,r.rawT],[505,2105,t]);
    assert.equal(stock.identifies(db,{...m,...r},r.recordId),true);
    assert.equal(stock.identifies(db,{...m,...r,rawY:6105},r.recordId),false);
    assert.equal(db.records.find(row=>row.id===r.recordId).autoRecommend,false);
  }
  assert.equal(stock.recommend(db,{grade:'STD11',x:1010,y:2100,t:32}).status,'no-match');
  assert.equal(stock.recommend(db,{grade:'STD11',x:500,y:2100,t:65}).status,'no-match');
  const corrupted=structuredClone(db);corrupted.records.find(r=>r.kind==='order-cut').confirmationRequired=false;
  assert.throws(()=>stock.validate(corrupted),/참고 범위/);
});
test('invalid automatic records are rejected instead of silently normalizing source dimensions',()=>{
  const fractional=structuredClone(db);fractional.records[0].thicknessMm=6.3;
  assert.throws(()=>stock.validate(fractional),/소수점/);
  const unlimited=structuredClone(db);unlimited.records[0].lengthMaxMm=null;
  assert.throws(()=>stock.validate(unlimited),/길이 범위/);
});
