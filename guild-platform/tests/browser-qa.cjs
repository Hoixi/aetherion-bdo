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
    await nav("/");
    await ev(`localStorage.clear();location.reload()`);
    await sleep(1600);
    check(
      await ev(
        `document.body.textContent.includes('Northern Oath')&&!document.body.textContent.includes('Umbra')`,
      ),
      "Initial guild visibility",
    );
    await ev(
      `document.querySelector('[aria-label="İttifak adını düzenle"]').click()`,
    );
    await sleep(200);
    await ev(
      `(()=>{const i=document.querySelector('dialog input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Test Alliance');i.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
    await click("İsmi kaydet");
    check(
      await ev(`document.body.textContent.includes('Test Alliance')`),
      "Alliance rename",
    );
    await call("Page.reload");
    await sleep(1200);
    check(
      await ev(`document.body.textContent.includes('Test Alliance')`),
      "Persistence",
    );
    await click("Vanguard");
    check(
      await ev(
        `document.body.textContent.includes('salt okunur')&&!document.body.textContent.includes('Savaş oluştur')`,
      ),
      "Read-only ally view",
    );
    await click("Guild’im");
    await ev(
      `document.querySelector('[aria-label="İttifak adını düzenle"]').click()`,
    );
    await sleep(100);
    await call("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Escape",
      code: "Escape",
      windowsVirtualKeyCode: 27,
    });
    await call("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Escape",
      code: "Escape",
      windowsVirtualKeyCode: 27,
    });
    await sleep(100);
    check(await ev(`!document.querySelector('dialog[open]')`), "Dialog Escape");
    await ev(
      `(()=>{const s=JSON.parse(localStorage.getItem('nodebase.workspace.v1'));s.alliances[0].name='Northern Oath';localStorage.setItem('nodebase.workspace.v1',JSON.stringify(s));location.reload();})()`,
    );
    await sleep(1000);
    const results = [];
    for (const width of [1440, 768, 375]) {
      await call("Emulation.setDeviceMetricsOverride", {
        width,
        height: width === 375 ? 950 : 1100,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await sleep(350);
      const result = await ev(
        `({width:innerWidth,scroll:document.documentElement.scrollWidth})`,
      );
      check(
        result.scroll <= width + 1,
        "Dashboard overflow " + JSON.stringify(result),
      );
      results.push(result);
      if (width !== 768) {
        const shot = await call("Page.captureScreenshot", { format: "png" });
        fs.writeFileSync(
          path.join(
            out,
            width === 375 ? "nodebase-mobile.png" : "nodebase-desktop.png",
          ),
          Buffer.from(shot.data, "base64"),
        );
      }
    }
    await call("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 1100,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await nav("/wars/friday-node-war/party");
    check(await ev(`document.querySelector('.scope-controls button[aria-pressed="true"]').textContent.includes('İttifak')`),'Default alliance view');
    await ev(`document.querySelector('.pool-player-open').click()`);await sleep(100);check(await ev(`!!document.querySelector('.roster-player-panel')`),'Roster player inspection');
    await click("Yeni parti");
    check(
      await ev(`!!document.querySelector('dialog .party-preview')`),
      "Live preview missing",
    );
    await ev(`document.querySelector('dialog .icon-picker').open=true`);
    await sleep(100);
    check(
      await ev(`document.querySelectorAll('.icon-grid button').length===21`),
      "Controlled icon registry",
    );
    await ev(
      `(()=>{const i=document.querySelector('dialog input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Scout Test');i.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
    check(
      await ev(
        `document.querySelector('.party-preview').textContent.includes('Scout Test')`,
      ),
      "Preview updates immediately",
    );
    await click("Partiyi oluştur");
    check(
      await ev(
        `JSON.parse(localStorage.getItem('nodebase.workspace.v1')).wars[0].parties.some(p=>p.name==='Scout Test')`,
      ),
      "Party saved",
    );
    await ev(`(()=>{const source=[...document.querySelectorAll('.pool-player')].find(e=>e.textContent.includes('Pow\u00e9rpuffGirls'));const target=[...document.querySelectorAll('.party-card')].find(e=>e.textContent.includes('Scout Test'));const data=new DataTransfer();source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:data}));target.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:data}));})()`);
    await sleep(150);
    check(
      await ev(
        `JSON.parse(localStorage.getItem('nodebase.workspace.v1')).wars[0].parties.find(p=>p.name==='Scout Test').playerIds.includes('n5')`,
      ),
      "Player assignment saved",
    );
    await sleep(200);
    await click("Görsel önizle");
    check(
      await ev(`!!document.querySelector('.roster-preview .party-icon')`),
      "Roster preview icons missing",
    );
    await nav("/members");
    check(
      await ev(
        `document.querySelectorAll('.directory-member-card').length===18`,
      ),
      "Own guild member count",
    );
    await nav("/analytics");
    await nav("/settings");
    await nav("/tools");
    await nav("/map");
    await sleep(2200);
    check(
      await ev(`document.querySelectorAll('.leaflet-tile-loaded').length>0`),
      "Old map tiles failed",
    );
    await click("Nokta ekle");
    await click("Noktayı kaydet");
    check(
      await ev(`document.querySelectorAll('.map-point').length===1`),
      "Map point persistence",
    );
    await call("Emulation.setDeviceMetricsOverride", {
      width: 375,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(200);
    check(
      await ev(`document.documentElement.scrollWidth<=innerWidth+1`),
      "Map mobile overflow",
    );
    await nav("/settings");
    await sleep(100);
    check(
      await ev(`document.documentElement.scrollWidth<=innerWidth+1`),
      "Settings mobile overflow",
    );
    for (const width of [1440, 375]) {
      await call("Emulation.setDeviceMetricsOverride", {
        width,
        height: 1000,
        deviceScaleFactor: 1,
        mobile: false,
      });
      for (const route of [
        "/rankings",
        "/profile",
        "/members",
        "/members/n1",
        "/calendar",
        "/reports",
        "/integrations",
        "/announcements",
        "/applications",
        "/roles",
        "/wars/friday-node-war",
        "/wars/friday-node-war/party",
        "/login",
      ]) {
        await nav(route);
        await sleep(250);
        check(
          await ev(`document.documentElement.scrollWidth<=innerWidth+1`),
          "Responsive overflow " + route + " " + width,
        );
        if (route === "/rankings") {
          check(
            await ev(`document.querySelectorAll('.podium-card').length===3`),
            "Top three podium",
          );
        }
        if (
          [
            "/rankings",
            "/login",
            "/members",
            "/members/n1",
            "/reports",
            "/profile",
            "/roles",
            "/wars/friday-node-war",
            "/wars/friday-node-war/party",
          ].includes(route)
        ) {
          const shot = await call("Page.captureScreenshot", { format: "png" });
          fs.writeFileSync(
            path.join(
              out,
              route.slice(1).replaceAll("/", "-") + "-" + width + ".png",
            ),
            Buffer.from(shot.data, "base64"),
          );
        }
      }
    }
    await nav("/members");
    await ev(
      `(()=>{const i=document.querySelector('[aria-label="Üye ara"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Guild sahibi');i.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
    await sleep(150);
    check(
      await ev(
        `document.querySelectorAll('.directory-member-card').length===1&&document.querySelector('.directory-member-card').textContent.includes('Xiuu')`,
      ),
      "Role search",
    );
    await ev(`document.querySelector('[aria-label="Liste görünümü"]').click()`);
    await sleep(100);
    check(
      await ev(`document.querySelectorAll('tbody tr').length===1`),
      "Member list view retains filters",
    );
    await nav("/members/n1");
    check(
      await ev(
        `!!document.querySelector('.player-profile-hero')&&!document.querySelector('.page-heading a[href="/profile/edit"]')`,
      ),
      "Other player profile is read-only",
    );
    await nav("/profile");
    check(
      await ev(
        `!!document.querySelector('.page-heading a[href="/profile/edit"]')`,
      ),
      "Own profile can be edited",
    );
    await nav("/reports");
    check(
      await ev(
        `document.querySelectorAll('.damage-report-card,.report-podium-item').length===17`,
      ),
      "Report cards use selected guild",
    );
    await click("Sava\u015f se\u00e7");
    await ev(`document.querySelector('.report-import-panel').open=true`);
    await ev(
      `(()=>{const i=document.querySelector('[aria-label="Rapor CSV verisi"]');const v='playerId,damage,castleDamage,kills,deaths,attended,cc,damageTaken,healingSelf,healingAllies,aliveSeconds,traps,killStreak\\nn1,940000,7000000,22,12,1,315,565000,483000,,362,0,2';Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(i,v);i.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
    await click("Doğrula ve aktar");
    check(
      await ev(
        `document.querySelectorAll('.damage-report-card,.report-podium-item').length===1&&[...document.querySelectorAll('.report-metric')].some(e=>e.textContent.includes('Tuzak')&&e.querySelector('dd').textContent==='0')&&[...document.querySelectorAll('.report-metric')].some(e=>e.textContent.includes('Mütt.')&&e.querySelector('dd').textContent==='—')`,
      ),
      "Optional report metrics: zero differs from unknown",
    );
    await nav("/profile/edit");
    await ev(
      `(()=>{const i=document.querySelector('form input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'QA Warrior');i.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
    await click("Karakteri kaydet");
    check(
      await ev(
        `JSON.parse(localStorage.getItem('nodebase.workspace.v1')).players.find(p=>p.id==='n3').name==='QA Warrior'`,
      ),
      "Profile save",
    );
    await nav("/profile/edit");
    await ev(
      `(()=>{const s=document.querySelector('form select');s.value='corsair';s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    );
    await click("Karakteri kaydet");
    await nav("/");
    await sleep(250);
    check(
      await ev(
        `document.querySelector('.personal-summary .character-backdrop img')?.src.includes('original/10.jpg')`,
      ),
      "Home background follows current character",
    );
    check(await ev(`document.querySelector('.personal-summary .character-backdrop img')?.naturalWidth>=1920`), 'Full resolution character banner');
    await nav('/roles');
    await click('Yeni rol');
    await ev(`(()=>{const i=document.querySelector('dialog input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'QA Reporter');i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelectorAll('dialog input[type=checkbox]')[2].click();})()`);
    await click('Rol oluştur');
    check(await ev(`JSON.parse(localStorage.getItem('nodebase.workspace.v1')).roles.some(r=>r.name==='QA Reporter'&&r.permissions.length===1&&r.permissions[0]==='report.manage')`),'Custom role permission save');
    await nav('/wars/friday-node-war');
    await click('Katılmıyorum');
    check(await ev(`!JSON.parse(localStorage.getItem('nodebase.workspace.v1')).wars.find(w=>w.id==='friday-node-war').participantIds.includes('n3')`),'Decline RSVP removes participant');
    await click('Katılıyorum');
    check(await ev(`JSON.parse(localStorage.getItem('nodebase.workspace.v1')).wars.find(w=>w.id==='friday-node-war').participantIds.includes('n3')`),'Attend RSVP persists');
    await nav("/announcements");
    await ev(
      `(()=>{for(const [name,value] of Object.entries({title:'Test announcement',body:'Prepare for the war.'})){const i=document.querySelector('[name="'+name+'"]');Object.getOwnPropertyDescriptor(i.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(i,value);i.dispatchEvent(new Event('input',{bubbles:true}));}})()`,
    );
    await click("Duyuruyu kaydet");
    check(
      await ev(
        `document.querySelector('.announcement-card')?.textContent.includes('Test announcement')`,
      ),
      "Announcement save",
    );
    await nav("/share?kind=ranking");
    await click("PNG önizle");
    let rendered = false;
    for (let i = 0; i < 100; i++) {
      await sleep(200);
      rendered = await ev(
        `!!document.querySelector('.share-preview img')?.naturalWidth`,
      );
      if (rendered) break;
    }
    check(rendered, "Ranking PNG endpoint and preview");
    await nav("/share?kind=party&warId=friday-node-war");
    await click("PNG önizle");
    rendered = false;
    for (let i = 0; i < 100; i++) {
      await sleep(200);
      rendered = await ev(
        `!!document.querySelector('.share-preview img')?.naturalWidth`,
      );
      if (rendered) break;
    }
    check(rendered, "Party PNG endpoint and preview");
    await nav("/settings");
    await click("Guild ekle");
    await ev(
      `(()=>{for(const [name,value] of Object.entries({code:'NODEBASE-DEMO',name:'Eclipse',tag:'ECL'})){const i=document.querySelector('dialog input[name="'+name+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,value);i.dispatchEvent(new Event('input',{bubbles:true}));}})()`,
    );
    await click("Guild alanını oluştur");
    check(
      await ev(
        `JSON.parse(localStorage.getItem('nodebase.workspace.v1')).guilds.some(g=>g.name==='Eclipse')`,
      ),
      "Guild code onboarding",
    );
    check(!errors.length, "Browser runtime errors: " + errors.join(","));
    console.log(
      JSON.stringify({
        passed: true,
        viewports: results,
        map: true,
        allianceRename: true,
        persistence: true,
        allyReadonly: true,
        partyIcons: 21,
        preview: true,
        runtimeErrors: errors,
        output: out,
      }),
    );
    ws.close();
  } finally {
    proc.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
