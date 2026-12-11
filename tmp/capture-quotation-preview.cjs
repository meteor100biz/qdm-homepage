const path = require('node:path');
const {spawn} = require('node:child_process');
const {chromium} = require(require.resolve('playwright',{paths:[path.dirname(process.execPath)]}));
const child = spawn(process.execPath,[path.join(__dirname,'quotation-preview-server.cjs')],{windowsHide:true,stdio:['ignore','pipe','pipe']});
(async()=>{
  await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);});
  let browser;
  try {
    browser=await chromium.launch({channel:'msedge',headless:true});
    for (const [name,viewport] of [['desktop',{width:1440,height:1000}],['mobile',{width:390,height:844}]]) {
      const page=await browser.newPage({viewport});
      await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8766')?r.continue():r.abort());
      await page.goto('http://127.0.0.1:8766/resources/press-die-quotation/?tool=material',{waitUntil:'networkidle'});
      await page.waitForSelector('#materialDialog[open]');
      await page.waitForTimeout(500);
      await page.screenshot({path:path.join(__dirname,`quotation-material-${name}.png`)});
      console.log(`Saved ${name} screenshot`);
      await page.close();
    }
  } finally { if(browser)await browser.close(); child.kill(); }
})().catch(e=>{console.error(e);child.kill();process.exitCode=1;});
