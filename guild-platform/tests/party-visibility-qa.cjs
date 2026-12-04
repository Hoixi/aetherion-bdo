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

    await nav('/');await ev(`localStorage.clear();location.reload()`);await sleep(900);
    check(await ev(`!document.querySelector('.party-card')`),'Home must not show party cards for owners either');
    await click("Guild\u2019im");
    await nav('/wars/friday-node-war/party');
    check(await ev(`!!document.querySelector('.party-card')`),'Owner can manage parties');
    await ev(`(()=>{const s=JSON.parse(localStorage.getItem('nodebase.workspace.v1'));const m=s.memberships.find(m=>m.userId===s.actorId&&m.guildId===s.activeGuildId);m.role='member';delete m.roleId;localStorage.setItem('nodebase.workspace.v1',JSON.stringify(s));location.href='/wars/friday-node-war';})()`);await sleep(1000);
    check(await ev(`!document.querySelector('.war-detail-tabs a[href$="/party"]')&&!document.querySelector('.selection-badge')`),'Member attendance hides party links and assignments');
    for(const route of ['/wars/friday-node-war/party','/share?kind=party&warId=friday-node-war']){
      await call('Page.navigate',{url:'http://localhost:3100'+route});await sleep(700);
      check(await ev(`!!document.querySelector('.empty-state')&&!document.querySelector('.party-card,.share-toolbar')`),'Member deep link denied '+route);
    }
    await nav('/');check(await ev(`!document.querySelector('.party-card,a[href$="/party"],.operation-metrics')`),'Member home hides parties and links');
    await nav('/share');check(await ev(`document.querySelector('option[value="party"]')?.disabled`),'Member cannot select party image');
    check(!errors.length,errors.join(', '));console.log(JSON.stringify({passed:true,homePartyCards:false,ownerAccess:true,memberDeepLinksDenied:true,memberPartyTab:false,runtimeErrors:errors}));ws.close();
  }finally{proc.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
