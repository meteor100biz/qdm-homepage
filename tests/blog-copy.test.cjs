const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function fixture(extra={}){
  const source={title:'충격해석',slug:'shock-test',category:'analysis',publishedAt:'2026-11-29',tags:['충격'],summary:'요약',metaDescription:'검색 설명',published:true,featured:true,url:'/blog/shock-test/',image:'/blog/shock-test/main.gif',relatedPortfolioUrl:'/assets/portfolio/project/portfolio.html',sections:[{heading:'해석',body:'본문',bullets:'검토',image:'/blog/shock-test/section.png',imageAlt:'변형',caption:'결과'},{heading:'반복 이미지',image:'/blog/shock-test/main.gif'}]};
  const files=new Map(),dirs=new Set(['']);
  function seed(p,value){files.set(p,new Blob([value]));const parts=p.split('/');for(let i=1;i<parts.length;i++)dirs.add(parts.slice(0,i).join('/'));}
  seed('data/ja/blog-posts.json',JSON.stringify(extra.posts||[]));seed('data/blog-posts.json',JSON.stringify([source]));
  seed('data/ja/portfolios.json',JSON.stringify([{title:'解析実績',url:'/ja/assets/portfolio/project/portfolio.html'}]));
  seed('blog/shock-test/main.gif',new Uint8Array([71,73,70,0,255]));seed('blog/shock-test/section.png',new Uint8Array([137,80,78,71]));
  dirs.add('ja');dirs.add('ja/blog');
  const missing=()=>Object.assign(new Error('Missing file'),{name:'NotFoundError'});
  const directory=(prefix='')=>({async getDirectoryHandle(name,{create=false}={}){const p=prefix?prefix+'/'+name:name;if(!dirs.has(p)){if(!create)throw missing();dirs.add(p);}return directory(p);},async getFileHandle(name,{create=false}={}){const p=prefix?prefix+'/'+name:name;if(!files.has(p)&&!create)throw missing();return{async getFile(){if(!files.has(p))throw missing();return files.get(p);},async createWritable(){return{async write(blob){files.set(p,blob instanceof Blob?blob:new Blob([blob]));},async close(){}};}};}});
  const context=vm.createContext({Blob,URL,Date});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../local-admin/blog-copy.js'),'utf8'),context);
  return{source,files,dirs,seed,copy:()=>context.QdmBlogCopy.copyToJapanese(directory(),source),json:async()=>JSON.parse(await files.get('data/ja/blog-posts.json').text())};
}
test('copy creates an independent unpublished Japanese draft with binary images and translated portfolio link',async()=>{
  const f=fixture(),original=await f.files.get('data/blog-posts.json').text();
  const result=await f.copy(),post=result.post;
  assert.equal(result.created,true);assert.equal(post.published,false);assert.equal(post.featured,false);
  assert.equal(post.url,'/ja/blog/shock-test/');assert.equal(post.categoryLabel,'構造解析');assert.equal(post.title,f.source.title);
  assert.equal(post.relatedPortfolioUrl,'/ja/assets/portfolio/project/portfolio.html');assert.equal(post.relatedPortfolioTitle,'解析実績');
  assert.equal(post.sections[0].body,'본문');assert.equal(post.sections[0].imageAlt,'변형');assert.equal(post.sections[1].image,post.image);
  assert.deepEqual(Buffer.from(await f.files.get('ja/blog/shock-test/main.gif').arrayBuffer()),Buffer.from(await f.files.get('blog/shock-test/main.gif').arrayBuffer()));
  assert.deepEqual(Buffer.from(await f.files.get('ja/blog/shock-test/section-1.png').arrayBuffer()),Buffer.from([137,80,78,71]));
  assert.equal(f.files.has('ja/blog/shock-test/index.html'),false);assert.equal((await f.json()).length,1);
  assert.equal(await f.files.get('data/blog-posts.json').text(),original);assert.equal(f.source.published,true);
  for(const key of [...f.files.keys()])if(key.startsWith('blog/shock-test/'))f.files.delete(key);
  assert.equal((await f.files.get('ja/blog/shock-test/main.gif').arrayBuffer()).byteLength,5);
  assert.ok([...f.files.keys()].some(key=>key.startsWith('data/ja/blog-posts.backup-')));
});
test('repeated copy preserves an existing translation and makes no writes',async()=>{
  const f=fixture();await f.copy();const posts=await f.json();posts[0].title='翻訳済み';posts[0].published=true;f.seed('data/ja/blog-posts.json',JSON.stringify(posts));
  const before=[...f.files.entries()];const result=await f.copy();
  assert.equal(result.created,false);assert.equal(result.post.title,'翻訳済み');assert.deepEqual([...f.files.entries()],before);
});
test('slug collisions in Japanese metadata and unlisted folders never overwrite existing content',async()=>{
  const f=fixture({posts:[{slug:'shock-test',title:'既存記事'}]});f.seed('ja/blog/shock-test-02/main.gif','existing');
  const result=await f.copy();assert.equal(result.post.slug,'shock-test-03');assert.equal(await f.files.get('ja/blog/shock-test-02/main.gif').text(),'existing');assert.equal((await f.json())[0].title,'충격해석');
  assert.ok((await f.json()).some(post=>post.title==='既存記事'));
});
test('missing images and external sources fail before draft metadata is changed',async()=>{
  const f=fixture();f.files.delete('blog/shock-test/section.png');const before=await f.files.get('data/ja/blog-posts.json').text();
  await assert.rejects(f.copy(),{name:'NotFoundError'});assert.equal(await f.files.get('data/ja/blog-posts.json').text(),before);assert.equal(f.files.has('ja/blog/shock-test/main.gif'),false);
  f.source.type='external';await assert.rejects(f.copy(),/자체 게시물/);
  delete f.source.type;f.source.image='https://example.com/image.png';await assert.rejects(f.copy(),/외부 이미지/);
});
