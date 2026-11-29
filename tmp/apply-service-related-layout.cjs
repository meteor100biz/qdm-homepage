const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),backup=path.join(__dirname,'blog-copy-services-backup-20261129');
let changed=0;
function update(file,transform){const target=path.join(root,file),original=fs.readFileSync(target,'utf8'),result=transform(original);if(result===original)return;const saved=path.join(backup,file);fs.mkdirSync(path.dirname(saved),{recursive:true});if(!fs.existsSync(saved))fs.writeFileSync(saved,original);fs.writeFileSync(target,result);changed++;}
function replace(source,before,after){if(!source.includes(before))throw new Error('Missing: '+before.slice(0,100));return source.replace(before,after);}
const services=['product-design','structural-analysis','press-die-design','sheet-metal-forming-analysis'];
for(const locale of ['ko','ja'])for(const service of services){
  const ja=locale==='ja',base=ja?'/ja':'',file=`${ja?'ja/':''}services/${service}/index.html`;
  const category={'product-design':'mechanical','structural-analysis':'analysis','press-die-design':'press','sheet-metal-forming-analysis':'forming'}[service];
  update(file,source=>source.replace(/<section class="service-section about"><div class="wrap"><div class="section-kicker">Related Projects<\/div>[\s\S]*?<\/section>/,section=>{
    const cards=section.match(/<div class="related-grid(?: is-ready)?">([\s\S]*)<\/div><\/div><\/section>/)?.[1];
    if(!cards)throw new Error('Related cards missing: '+file);
    return `<section class="service-section about"><div class="wrap"><div class="section-kicker">Related Content</div><h2>${ja?'関連する実績と技術ブログ':'관련 포트폴리오와 기술블로그'}</h2><div class="service-related-group"><div class="service-related-heading"><h3>${ja?'最新の実績':'최근 포트폴리오'}</h3><a href="${base}/portfolio.html?category=${category}">${ja?'実績一覧を見る':'전체 포트폴리오 보기'}</a></div><div class="related-grid" data-related-type="portfolio">${cards}</div></div><div class="service-related-group"><div class="service-related-heading"><h3>${ja?'最新の技術ブログ':'최근 기술블로그'}</h3><a href="${base}/blog.html">${ja?'技術ブログ一覧を見る':'전체 기술블로그 보기'}</a></div><div class="related-grid" data-related-type="blog" aria-live="polite"></div></div></div></section>`;
  }));
}
update('assets/style.css',source=>source+`
/* Match the three service fields in desktop, mobile and service navigation. */
:root{--analysis-color:#176970;--analysis-bg:#f0f8f8;--analysis-border:#c2dfdf}
.topbar :is(.menu-dropdown-panel,.qdm-mobile-service-group) a[href*="/services/product-design/"],.service-nav .wrap a[href*="/services/product-design/"]{color:var(--product-color)}
.topbar :is(.menu-dropdown-panel,.qdm-mobile-service-group) a[href*="/services/structural-analysis/"],.service-nav .wrap a[href*="/services/structural-analysis/"]{color:var(--analysis-color)}
.topbar :is(.menu-dropdown-panel,.qdm-mobile-service-group) a:is([href*="/services/press-die-design/"],[href*="/services/sheet-metal-forming-analysis/"]),.service-nav .wrap a:is([href*="/services/press-die-design/"],[href*="/services/sheet-metal-forming-analysis/"]){color:var(--press-color)}
.topbar :is(.menu-dropdown-panel,.qdm-mobile-service-group) a[href*="/services/structural-analysis/"]:is(:hover,:focus-visible),.service-nav .wrap a[href*="/services/structural-analysis/"][aria-current="page"]{color:var(--analysis-color);background:var(--analysis-bg);border-color:var(--analysis-border)}
`);
update('assets/service-pages.css',source=>source+`
.service-related-group+.service-related-group{margin-top:32px}
.service-related-heading{display:flex;align-items:baseline;justify-content:space-between;gap:16px;margin:0 0 16px}
.service-related-heading h3{margin:0;color:#0b234b;font-size:21px}
.service-related-heading>a{color:var(--blue2);font-size:14px;font-weight:800;text-underline-offset:3px}
.service-related-heading>a:is(:hover,:focus-visible){text-decoration:underline}
.related-meta{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;margin-bottom:5px}
.related-meta time{color:var(--muted);font-size:12px}
.related-grid .related-empty{grid-column:1/-1;margin:0;padding:22px;border:1px dashed var(--line);border-radius:12px;background:#f8fafc;color:var(--muted);font-size:14px}
@media(max-width:520px){.service-related-heading{flex-wrap:wrap;gap:6px}.service-related-heading h3{font-size:19px}}
`);
update('assets/language.js',source=>{
 source=replace(source,'mechanical: "製品・機械設計・構造・熱解析",','mechanical: "製品・機械設計",\n    analysis: "構造・熱解析",');
 source=replace(source,'mechanical: "제품·기계설계 . 구조·열해석",','mechanical: "제품·기계설계",\n    analysis: "구조·열해석",');
 source=replace(source,'${groupedCopy.mechanical}</span><span class="qdm-service-separator">','${groupedCopy.mechanical}</span><span class="qdm-service-separator">${groupedCopy.separator}</span><span class="qdm-service-group analysis">${groupedCopy.analysis}</span><span class="qdm-service-separator">');
 source=replace(source,'.qdm-service-group.press{color:#91551c}', '.qdm-service-group.analysis{color:var(--analysis-color)}.qdm-service-group.press{color:#91551c}');
 source=replace(source,'.footer .qdm-service-group.press{color:#f0b46c}', '.footer .qdm-service-group.analysis{color:#8fd4ce}.footer .qdm-service-group.press{color:#f0b46c}');
 return source;
});
update('local-admin/admin-layout.js',source=>replace(source,'style: "20260816-3", language: "20261126-3services"','style: "20261129-fields", language: "20261129-fields"'));
const skip=new Set(['.git','.openai','local-admin','tmp','node_modules']);
function visit(dir,rel=''){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=rel?`${rel}/${entry.name}`:entry.name;if(entry.isDirectory()){if(!skip.has(entry.name))visit(path.join(dir,entry.name),file);}else if(entry.name.endsWith('.html')&&!/backup/i.test(entry.name)){update(file,source=>source.replace(/(\/assets\/style\.css)(?:\?[^"'\s>]*)?/g,'$1?v=20261129-fields').replace(/(\/assets\/language\.js)(?:\?[^"'\s>]*)?/g,'$1?v=20261129-fields').replace(/(\/assets\/site\.js)(?:\?[^"'\s>]*)?/g,'$1?v=20261129-related').replace(/(\/assets\/service-pages\.css)(?:\?[^"'\s>]*)?/g,'$1?v=20261129-related'));}}}
visit(root);
console.log(`Service layouts and asset versions updated: ${changed} files.`);
