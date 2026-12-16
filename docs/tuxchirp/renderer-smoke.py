"""Run from a disposable patched repo, python renderer-smoke.py /path/to/repo.
Requires Playwright and Chromium. Uses synthetic canvas video and no physical devices."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve()/'app'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None,headless=True)
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/*',lambda r:r.abort())
    page.set_content((root/'bar.html').read_text().split('<script')[0]+'</body></html>')
    page.evaluate("""()=>{
      window.tr=t=>t;
      window.prefs={onboarded:true};
      window.sky={on:(name,fn)=>window.ui=fn,send:()=>{}};
      const canvas=document.createElement("canvas");
      canvas.width=256;canvas.height=144;
      const ctx=canvas.getContext('2d');
      setInterval(()=>ctx.fillRect(0,0,256,144),40);
      window.attempts=0;
      Object.defineProperty(navigator,'mediaDevices',{value:{
        getDisplayMedia:async()=>{
          if(++window.attempts===1) throw Error('denied');
          window.synthetic=canvas.captureStream(24);
          return window.synthetic;
        }}});
    }""")
    page.evaluate((root/'bar.js').read_text()+'\nwindow.takeFrame=()=>media("frame");void 0;')
    page.evaluate("""async()=>{
      try {await takeFrame();throw Error('missing refusal')} catch(e){if(e.message!=='denied')throw e}
      const a=await takeFrame();
      const b=await takeFrame();
      if(attempts!==2 || !a.startsWith('data:image/jpeg') || !b.startsWith('data:image/jpeg'))throw Error('bad retry');
      await ui('reset');
      if(synthetic.getVideoTracks()[0].readyState!=='ended')throw Error('stream left active');
    }""")
    assert not errors, errors
    print("PASS: refusal, manual retry, JPEG frames, reuse, reset, stopped track")
    browser.close()
