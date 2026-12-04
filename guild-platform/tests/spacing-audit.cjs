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

    await nav("/");await ev(`localStorage.clear();location.reload()`);await sleep(1000);
    const findings=[];
    for(const width of [1440,768,375]){await call("Emulation.setDeviceMetricsOverride",{width,height:1000,deviceScaleFactor:1,mobile:false});
    for(const route of ['/', '/wars', '/wars/friday-node-war', '/wars/friday-node-war/party','/members','/profile','/profile/edit','/reports','/rankings','/analytics','/calendar','/announcements','/applications','/roles','/settings','/integrations','/share','/tools','/login','/onboarding']){
      await nav(route);await sleep(200);check(await ev(`document.documentElement.scrollWidth<=innerWidth+1`),"Horizontal overflow "+route+" "+width);
      const issues=await ev(`(()=>{const out=[];for(const p of document.querySelectorAll('main *')){if(p.closest('svg,select,table')||p.children.length<2)continue;const children=[...p.children].filter(e=>e.getBoundingClientRect().width&&e.textContent.trim()&&!e.classList.contains('sr-only'));for(let i=1;i<children.length;i++){const a=children[i-1],b=children[i],ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();if(Math.abs(ra.top-rb.top)<5&&rb.left-ra.right>=-1&&rb.left-ra.right<3&&getComputedStyle(p).display!=='grid'&&!a.contains(b))out.push({parent:p.className,a:a.textContent.slice(0,45),b:b.textContent.slice(0,45),gap:Math.round(rb.left-ra.right)});}}for(const a of document.querySelectorAll('main .settings-card,main .settings-grid,main .stats-grid,main .empty-state')){const b=a.nextElementSibling;if(!b)continue;const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();if(ra.width&&rb.width&&Math.abs(ra.left-rb.left)<5&&rb.top-ra.bottom>=-1&&rb.top-ra.bottom<8)out.push({vertical:a.className,next:b.className,gap:Math.round(rb.top-ra.bottom)});}return out})()`);
      const inline=await ev(`(()=>{const out=[];for(const e of document.querySelectorAll('main small,main strong')){if(e.closest('svg,select,.sr-only')||getComputedStyle(e).display!=='inline')continue;const prev=e.previousSibling;if(!prev||prev.nodeType!==3||!prev.textContent.trim()||/\\s$/.test(prev.textContent))continue;const r=document.createRange();r.selectNodeContents(prev);const a=r.getBoundingClientRect(),b=e.getBoundingClientRect();if(Math.abs(a.top-b.top)<10&&b.left-a.right<2&&b.left-a.right>=-1)out.push({inline:e.parentElement.className,text:prev.textContent.trim(),following:e.textContent});}return out})()`);
      issues.push(...inline);findings.push({width,route,issues});if([1440,375].includes(width)&&['/settings','/analytics','/integrations','/wars/friday-node-war/party','/applications'].includes(route)){const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(out,'spacing-'+route.replaceAll('/','-')+'-'+width+'.png'),Buffer.from(shot.data,'base64'));}
    }
    }
    fs.writeFileSync(path.join(out,'spacing-audit.json'),JSON.stringify(findings,null,2));const problems=findings.filter(f=>f.issues.length);check(!problems.length,JSON.stringify(problems));check(!errors.length,errors.join(', '));console.log(JSON.stringify({passed:true,pages:20,widths:[1440,768,375],spacingIssues:0,runtimeErrors:errors}));ws.close();
  } finally {proc.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
