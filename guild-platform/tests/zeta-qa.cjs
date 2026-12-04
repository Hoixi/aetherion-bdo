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
    check(await ev(`document.title.startsWith('Zeta')&&!!document.querySelector('.brand img')`),'Zeta title and supplied logo');
    check(await ev(`!document.querySelector('.nav-popover a[href="/rankings"]')&&!!document.querySelector('.nav-panel-link')`),'Old-style menu without duplicate ranking page');
    await nav('/login');await sleep(600);
    check(await ev(`document.querySelectorAll('.login-wallpapers img').length===4&&document.querySelector('.login-wallpapers .is-active').naturalWidth===1600&&!document.querySelector('.login-wallpapers .is-active').src.includes('_next/image')`),'Original wallpaper quality and all folder images');
    const active=await ev(`document.querySelector('.login-wallpapers .is-active').getAttribute('src')`);await sleep(10600);
    check(await ev(`document.querySelector('.login-wallpapers .is-active').getAttribute('src')!==${JSON.stringify(active)}`),'Wallpaper rotation');
    const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'zeta-login.png'),Buffer.from(shot.data,'base64'));
    await nav('/wars/friday-node-war/party');await click('Guild\u2019im');await click('\u0130ttifak');
    const name=await ev(`document.querySelector('.pool-player .player-identity strong').textContent`);
    await ev(`document.querySelector('.pool-player-open').click()`);await sleep(120);
    check(await ev(`document.querySelector('.pool-player').nextElementSibling?.classList.contains('roster-player-panel')&&!document.querySelector('[aria-label$="parti ataması"]')&&!!document.querySelector('.pool-player .character-backdrop img')`),'Inline player panel, no unassigned select, character background');
    let capture=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(out,'zeta-roster-inline.png'),Buffer.from(capture.data,'base64'));
    await ev(`(()=>{const d=new DataTransfer();document.querySelector('.pool-player').dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:d}));document.querySelector('.party-card').dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:d}));})()`);await sleep(200);
    check(await ev(`(()=>{const s=JSON.parse(localStorage.getItem('nodebase.workspace.v1')),p=s.players.find(p=>p.name===${JSON.stringify(name)});return s.wars[0].parties[0].playerIds.includes(p.id)})()`),'Drop into party');
    await ev(`(()=>{const d=new DataTransfer();const member=[...document.querySelectorAll('.party-card .party-member')].find(e=>e.textContent.includes(${JSON.stringify(name)}));member.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:d}));document.querySelector('.pool-list').dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:d}));})()`);await sleep(200);
    check(await ev(`(()=>{const s=JSON.parse(localStorage.getItem('nodebase.workspace.v1')),p=s.players.find(p=>p.name===${JSON.stringify(name)});return !s.wars[0].parties.some(g=>g.playerIds.includes(p.id))})()`),'Drop back into pool');
    await nav('/integrations');await ev(`document.querySelector('#alliance-discord').scrollIntoView({block:'center'})`);
    await ev(`(()=>{const inputs=document.querySelectorAll('#alliance-discord .form-grid input');['100000000000000001','100000000000000002'].forEach((v,i)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(inputs[i],v);inputs[i].dispatchEvent(new Event('input',{bubbles:true}));})})()`);
    await click('\u0130ttifak kanal\u0131n\u0131 kaydet');
    check(await ev(`JSON.parse(localStorage.getItem('nodebase.workspace.v1')).alliances[0].discord.channelId==='100000000000000002'`),'Alliance Discord settings persist');
    for(const width of [1440,375]){await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});await nav('/integrations');await sleep(100);check(await ev(`document.documentElement.scrollWidth<=innerWidth+1`),'Integration overflow');await ev(`document.querySelector('#alliance-discord').scrollIntoView({block:'center'})`);await sleep(100);capture=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'zeta-alliance-'+width+'.png'),Buffer.from(capture.data,'base64'));}
    check(!errors.length,errors.join(', '));console.log(JSON.stringify({passed:true,zetaLogo:true,wallpapers:4,rotation:true,fullResolution:true,inlinePanel:true,dragAndDrop:true,allianceConfig:true,runtimeErrors:errors}));ws.close();
  }finally{proc.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
