const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const backup = path.join(__dirname, 'blog-copy-services-backup-20261129');
function update(file, transform) {
  const target = path.join(root, file), original = fs.readFileSync(target, 'utf8');
  const result = transform(original);
  if (result === original) return;
  const saved = path.join(backup, file);
  fs.mkdirSync(path.dirname(saved), { recursive: true });
  if (!fs.existsSync(saved)) fs.writeFileSync(saved, original);
  fs.writeFileSync(target, result);
}
function replaceOnce(source, before, after) {
  if (!source.includes(before)) throw new Error('Missing replacement: ' + before.slice(0, 100));
  return source.replace(before, after);
}
update('local-admin/blog-admin.html', source => {
  source = replaceOnce(source, '<script src="admin-layout.js"></script>', '<script src="admin-layout.js"></script>\n<script src="blog-copy.js"></script>');
  source = replaceOnce(source, '<button class="btn danger" id="deleteBtn"', '<button class="btn" id="copyJapaneseBtn" type="button" disabled>일본어 초안으로 복사</button><button class="btn danger" id="deleteBtn"');
  source = replaceOnce(source, '    </div>\n  </form>', '      <span class="hint">일본어 초안 복사는 마지막으로 저장한 글과 이미지를 사용합니다. 수정한 내용은 먼저 저장하세요.</span>\n      <a class="btn primary" id="japaneseDraftLink" href="ja-blog-admin.html" hidden>일본어 글 편집</a>\n    </div>\n  </form>');
  source = replaceOnce(source, 'autoFolder:true};', 'autoFolder:true,copyingToJapanese:false};');
  source = replaceOnce(source, 'function configureEditor(external){', 'function configureEditor(external){$("copyJapaneseBtn").hidden=external;');
  source = replaceOnce(source, 'configureEditor(false);state.selected=-1;', 'configureEditor(false);$("copyJapaneseBtn").disabled=true;$("japaneseDraftLink").hidden=true;state.selected=-1;');
  source = replaceOnce(source, 'const post=state.posts[index];configureEditor(isExternal(post));', 'const post=state.posts[index];configureEditor(isExternal(post));$("copyJapaneseBtn").disabled=state.copyingToJapanese||isExternal(post);$("japaneseDraftLink").hidden=true;');
  const handler = `  async function copyJapaneseDraft(){
    if(state.copyingToJapanese||state.selected<0)return;
    state.copyingToJapanese=true;$("copyJapaneseBtn").disabled=true;
    setStatus("일본어 비공개 초안과 이미지를 복사하고 있습니다.");
    try{
      const result=await QdmBlogCopy.copyToJapanese(state.root,state.posts[state.selected]);
      $("japaneseDraftLink").href=\`ja-blog-admin.html?slug=\${encodeURIComponent(result.post.slug)}\`;
      $("japaneseDraftLink").hidden=false;
      setStatus(result.created?"일본어 비공개 초안 복사 완료. 아래 ‘일본어 글 편집’에서 번역한 뒤 공개 설정을 선택해 저장하세요.":"이미 복사한 일본어 글이 있습니다. 아래 ‘일본어 글 편집’에서 이어서 수정하세요.","good");
    }finally{state.copyingToJapanese=false;$("copyJapaneseBtn").disabled=state.selected<0||isExternal(state.posts[state.selected]);}
  }
`;
  source = replaceOnce(source, '  async function loadAll(){', handler + '  async function loadAll(){');
  source = replaceOnce(source, '  QdmAdminStorage.loadSavedRoot()', '  $("copyJapaneseBtn").addEventListener("click",()=>copyJapaneseDraft().catch(error=>setStatus(error.message,"bad")));\n  QdmAdminStorage.loadSavedRoot()');
  return source;
});
update('local-admin/ja-blog-admin.html', source => {
  source = replaceOnce(source, '*{box-sizing:border-box}', '[hidden]{display:none!important}*{box-sizing:border-box}');
  source = replaceOnce(source, '$("previewBtn").hidden=false;', '$("previewBtn").hidden=post.published===false;');
  source = replaceOnce(source, 'const post={...data,image:mainPath,', 'const post={...existing,...data,image:mainPath,');
  source = replaceOnce(source, 'await writeBlob(`${base}/index.html`,new Blob([buildHtml(post)],{type:"text/html;charset=utf-8"}));', 'if(post.published){await writeBlob(`${base}/index.html`,new Blob([buildHtml(post)],{type:"text/html;charset=utf-8"}));}else{const dir=await getDir(await getDir(await getDir(state.root,"ja",true),"blog",true),data.slug,true);try{await dir.removeEntry("index.html");}catch(error){if(error.name!=="NotFoundError")throw error;}}');
  source = replaceOnce(source, 'setStatus(`저장 완료: ${base}/index.html · 목록 JSON · sitemap.xml을 갱신했습니다.`,"good");', 'setStatus(post.published?`저장 완료: ${base}/index.html · 목록 JSON · sitemap.xml을 갱신했습니다.`:"비공개 초안 저장 완료. 공개 HTML은 생성하지 않으며 사이트맵에서도 제외됩니다.","good");');
  source = replaceOnce(source, 'const post=state.posts[state.selected];if(!confirm(', 'const post=state.posts[state.selected];if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug))throw new Error("게시물 폴더명이 올바르지 않습니다.");if(!confirm(');
  source = replaceOnce(source, 'await loadAll();}', 'await loadAll();const slug=new URLSearchParams(globalThis.location?.search||"").get("slug");const index=state.posts.findIndex(post=>post.slug===slug);if(index>=0){selectPost(index);setStatus(state.posts[index].published===false?"비공개 초안입니다. 제목·요약·본문·이미지 설명을 번역하고 공개 설정을 선택한 뒤 저장하세요.":"일본어 게시물을 불러왔습니다.","good");}}');
  return source;
});
console.log('Blog editor changes saved.');
