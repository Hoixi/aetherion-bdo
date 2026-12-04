const fs = require("node:fs"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const sleep = (t) => new Promise((r) => setTimeout(r, t));
const out =
  process.env.PLATFORM_QA_OUTPUT || path.resolve("guild-platform/.qa");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const proc = spawn(
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=9334",
      "--user-data-dir=" + path.join(out, "profile"),
      "about:blank",
    ],
    { windowsHide: true, stdio: "ignore" },
  );
  try {
    let tabs;
    for (let i = 0; i < 50; i++) {
      try {
        tabs = await (await fetch("http://127.0.0.1:9334/json/list")).json();
        if (tabs.length) break;
      } catch {}
      await sleep(200);
    }
    if (!tabs?.length) throw Error("Chrome did not start");
    const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    await new Promise((r, j) => {
      ws.onopen = r;
      ws.onerror = j;
    });
    let id = 0;
    const pending = new Map(),
      errors = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.method === "Runtime.exceptionThrown")
        errors.push(m.params.exceptionDetails.text);
      if (m.id) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        m.error ? p.reject(Error(m.error.message)) : p.resolve(m.result);
      }
    };
    const call = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const n = ++id;
        pending.set(n, { resolve, reject });
        ws.send(JSON.stringify({ id: n, method, params }));
      });
    const ev = async (expression) => {
      const r = await call("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails));
      return r.result.value;
    };
    const check = (v, m) => {
      if (!v) throw Error(m);
    };
    const nav = async (route) => {
      await call("Page.navigate", { url: "http://localhost:3100" + route });
      for (let i = 0; i < 70; i++) {
        await sleep(300);
        if (
          await ev(
            `!!document.querySelector('.page-heading,.access-form,.onboarding-page,.war-detail-hero')`,
          )
        )
          return;
      }
      throw Error("Page timeout " + route);
    };
    const click = async (text) => {
      check(
        await ev(
          `(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(text)});if(!b)return false;b.click();return true;})()`,
        ),
        "Button missing " + text,
      );
      await sleep(300);
    };
    await call("Page.enable");
    await call("Runtime.enable");
    await call("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 1100,
      deviceScaleFactor: 1,
      mobile: false,
    });

    await nav('/');await ev(`localStorage.clear();location.reload()`);await sleep(800);
    await nav('/savas-haritasi');
    let loaded=false;
    for(let i=0;i<60;i++){await sleep(250);loaded=await ev(`Array.from(document.querySelectorAll('.leaflet-tile-loaded')).some(i=>i.src.includes('/karo/world/')&&i.naturalWidth===128)`);if(loaded)break;}
    check(loaded,'Original game map tiles did not load');
    await ev(`(()=>{const i=document.querySelector('#world-node-search');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Bartali');i.dispatchEvent(new Event('input',{bubbles:true}));})()`);await sleep(150);
    check(await ev(`document.querySelectorAll('.world-node-results button').length>0`),'Node search');
    await ev(`document.querySelector('.world-node-results button').click()`);await sleep(900);
    check(await ev(`document.querySelector('.world-node-detail')?.textContent.includes('Bartali')`),'Focus node details');
    await click('Nokta ekle');await click('Noktayı kaydet');
    check(await ev(`JSON.parse(localStorage.getItem('nodebase.workspace.v1')).mapPoints.some(p=>p.space==='world')`),'World marker persistence');
    for(const width of [1440,375]){
      await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await sleep(500);
      check(await ev(`document.documentElement.scrollWidth<=innerWidth+1`),'Map horizontal overflow '+width);
      await ev(`document.querySelector('.map-stage').scrollIntoView({block:'center'})`);await sleep(100);
      const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'world-map-'+width+'.png'),Buffer.from(shot.data,'base64'));
    }
    const invalid=await fetch('http://localhost:3100/karo/world/9/0/0.webp');check(invalid.status===400,'Invalid tile route');
    check(!errors.length,errors.join(', '));console.log(JSON.stringify({passed:true,originalTiles:true,nodeSearch:true,nodeFocus:true,worldMarker:true,widths:[1440,375],runtimeErrors:errors}));ws.close();
  }finally{proc.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
