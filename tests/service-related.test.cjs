const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
function renderer(locale='ko',service='structural-analysis'){
  const grids={portfolio:{innerHTML:'',classList:{add(){}}},blog:{innerHTML:'',classList:{add(){}}}};
  const context=vm.createContext({document:{documentElement:{lang:locale},querySelector:s=>s.includes('portfolio')?grids.portfolio:s.includes('blog')?grids.blog:null},location:{pathname:`/${locale==='ja'?'ja/':''}services/${service}/`},URL,Intl});
  vm.runInContext(fs.readFileSync(path.join(root,'assets/site.js'),'utf8').split('initKoreanServicePriority();')[0],context);
  return{run:code=>vm.runInContext(code,context),context,grids};
}
test('service related content selects two latest published items of each kind and category',()=>{
  const e=renderer();e.context.posts=[{title:'old',category:'analysis',order:2,publishedAt:'2026-10-01'},{title:'new',category:'analysis',order:8,publishedAt:'2026-11-29'},{title:'middle',category:'analysis',order:4,publishedAt:'2026-11-25'},{title:'draft',category:'analysis',order:99,publishedAt:'2026-12-01',published:false},{title:'other field',category:'mechanical',order:100,publishedAt:'2026-12-02'}];
  assert.equal(e.run('serviceRelatedItems(posts,"portfolio").map(p=>p.title).join(",")'),'new,middle');
  assert.equal(e.run('serviceRelatedItems(posts,"blog").map(p=>p.title).join(",")'),'new,middle');
  assert.equal(e.run('posts.length'),5);
});
test('press includes forming; product includes reverse; forming service stays within its field',()=>{
  const e=renderer();e.context.posts=[{title:'forming',category:'forming',order:3},{title:'die',category:'press-die',order:2},{title:'design',category:'mechanical',order:3},{title:'reverse',category:'reverse',order:2}];
  assert.equal(e.run('serviceRelatedItems(posts,"portfolio","/ja/services/press-die-design/").map(p=>p.title).join(",")'),'forming,die');
  assert.equal(e.run('serviceRelatedItems(posts,"portfolio","/services/product-design/index.html").map(p=>p.title).join(",")'),'design,reverse');
  assert.equal(e.run('serviceRelatedItems(posts,"portfolio","/services/sheet-metal-forming-analysis/").map(p=>p.title).join(",")'),'forming');
});
test('Japanese and Korean render empty and single-result groups without unrelated filler',()=>{
  for(const locale of ['ko','ja']){
    const e=renderer(locale);e.run('renderServiceRelatedContent([],"blog")');assert.match(e.grids.blog.innerHTML,locale==='ja'?/公開記事はまだありません/:/공개 기술블로그가 아직 없습니다/);
    e.context.posts=[{title:'해석 <사례>',category:'analysis',url:'/blog/test/',image:'/image.png',publishedAt:'2026-11-29'}];e.run('renderServiceRelatedContent(posts,"blog")');
    assert.equal((e.grids.blog.innerHTML.match(/class="related-card"/g)||[]).length,1);assert.match(e.grids.blog.innerHTML,/해석 &lt;사례&gt;/);
    e.run('serviceRelatedLoadError("portfolio")');assert.match(e.grids.portfolio.innerHTML,locale==='ja'?/再読み込み/:/새로고침/);
  }
});
test('all eight service pages contain separate portfolio and blog groups',()=>{
  for(const language of ['','ja/'])for(const service of ['product-design','structural-analysis','press-die-design','sheet-metal-forming-analysis']){
    const html=fs.readFileSync(path.join(root,language+'services/'+service+'/index.html'),'utf8');
    for(const type of ['portfolio','blog'])assert.equal((html.match(new RegExp('data-related-type="'+type+'"','g'))||[]).length,1);
  }
});
