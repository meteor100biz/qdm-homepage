const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
for (const [file, ja] of [['resources/press-die-quotation/index.html', false], ['ja/resources/press-die-quotation/index.html', true]]) {
  const target = path.join(root, file);
  let html = fs.readFileSync(target, 'utf8');
  function replace(pattern, value) {
    const matches = html.match(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g'));
    if (matches?.length !== 1) throw new Error(`${file}: expected one match for ${pattern}, got ${matches?.length || 0}`);
    html = html.replace(pattern, value);
  }
  replace(/(<button[^>]*id="restoreDefaultMaterials"[^>]*>[^<]*<\/button>)/, `$1<button type="button" class="mini-button" id="restoreMaterialPrices">${ja ? '推奨単価を読込' : '권장 단가 불러오기'}</button>`);
  const note = ja ? '薄い文字は推奨値です。未変更の場合はこの値で計算し、直接入力すると入力値を優先します。推奨値はKRW基準です。' : '흐린 글씨는 권장값이며 수정하지 않으면 계산에 반영됩니다. 직접 입력한 값이 우선 적용됩니다. 권장값은 원화(KRW) 기준입니다.';
  replace(/(<div class="material-table-wrap">)/, `<p class="recommendation-note" id="materialRecommendationNote" role="status">${note}</p>$1`);
  replace(/(<div class="processing-table-wrap">)/, `<p class="recommendation-note" id="processingRecommendationNote" role="status">${note}</p>$1`);
  replace(/(id="restoreDefaultProcessing">)[^<]+/, `$1${ja ? '推奨工賃を読込' : '권장 임률 불러오기'}`);
  replace(/\/assets\/quotation\.css\?v=[^"']+/, '/assets/quotation.css?v=20261212-defaults');
  replace(/<script src="\/assets\/quotation\.js\?v=[^"]+"><\/script>/, '<script src="/assets/quotation-defaults.js?v=20261212-defaults"></script>\n<script src="/assets/quotation.js?v=20261212-defaults"></script>');
  fs.writeFileSync(target, html, 'utf8');
  console.log(`Updated ${file}`);
}
const cssPath = path.join(root, 'assets/quotation.css');
const css = fs.readFileSync(cssPath, 'utf8');
if (css.includes('/* Recommended quotation defaults */')) throw new Error('Styles already applied');
fs.appendFileSync(cssPath, `
/* Recommended quotation defaults */
.recommendation-note{margin:8px 0 12px;color:#60738b;font-size:13px;line-height:1.6}
.material-table .material-price,.processing-table .processing-rate{color:#172b46}
.material-table input.is-recommended,.processing-table input.is-recommended{color:#7b8798}
.material-table tbody tr:nth-child(odd)>td,.processing-table tbody tr:nth-child(odd)>td{background:#fff}
.material-table tbody tr:nth-child(even)>td,.processing-table tbody tr:nth-child(even)>td{background:#f3f7fc}
.material-table tbody tr:focus-within>td:first-child,.processing-table tbody tr:focus-within>td:first-child{box-shadow:inset 3px 0 #7ca5d4;color:#244f81}
`, 'utf8');
