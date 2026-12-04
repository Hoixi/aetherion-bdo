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



    await nav('/wars/friday-node-war'); await sleep(300);
    await ev("document.querySelector('.war-detail-tabs a:last-child').click()"); await sleep(600);
    check(await ev('location.pathname==="/reports"&&!!document.querySelector(".report-war-context")'),'Shared reports page with war context');
    check(await ev('!document.querySelector(".report-scope-picker,.report-toolbar,.report-guild-filter,.report-guild-summaries")'),'No redundant controls in war report');
    check(await ev('document.querySelector(".report-war-context a").getAttribute("href")==="/wars/friday-node-war"'),'Return to selected war');
    await ev("document.querySelector('.report-war-context a:last-child').click()"); await sleep(600);
    check(await ev('location.pathname==="/wars/friday-node-war/party"'),'Return to parties');
    await nav('/reports?war=friday-node-war'); await sleep(300);
    await ev('document.querySelector(".report-war-context a").click()'); await sleep(600);
    check(await ev('location.pathname==="/wars/friday-node-war"'),'Return to war details');
    await nav('/reports'); await sleep(300);
    check(await ev('!document.querySelector(".report-war-context")'),'General report has no unrelated war controls');
    await click('Savaş seç');
    const selected=await ev("document.querySelector('.report-war-picker select').value");
    check(await ev('document.querySelector(".report-war-context a").getAttribute("href")==="/wars/"+'+JSON.stringify(selected)),'Selected war matches return link');
    for(const width of [1440,375]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await sleep(100);check(await ev('document.documentElement.scrollWidth<=innerWidth+1'),'No horizontal overflow');}
    console.log(JSON.stringify({passed:true,sharedReport:true,warReturn:true,partyReturn:true,responsive:true}));ws.close();
  }finally{proc.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
