// チュートリアルの動作確認：①最初から最後まで通す ②目次から全セクションに飛んで、それぞれ最後まで進める
// 光っているボタンやマスだけを押して進む（違うところは押さない）
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://127.0.0.1:8765/";
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  page.on("pageerror", e => errs.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error") errs.push("console: " + m.text()); });
  await page.goto(BASE + "?fx=0");
  await page.waitForTimeout(300);
  const click = async sel => { try { await page.click(sel, { timeout: 2000 }); } catch (e) {} };
  // stopK まで進める。戻り値：ok / END / LAST / STUCK…
  async function drive(stopK) {
    let last = "", stuck = 0;
    for (let i = 0; i < 300; i++) {
      await page.waitForTimeout(220);
      const st = await page.evaluate(() => { const S = window.__S; return S.tut ? { k: S.tut.k, lab: S.tut.focusLabel, pop: S.tut.popOpen } : null; });
      if (!st) return "END";
      if (st.k >= stopK) return "ok";
      const sig = JSON.stringify(st); if (sig === last) stuck++; else stuck = 0; last = sig;
      if (stuck > 25) return "STUCK " + sig;
      if (await page.$("#bnoteok")) { await click("#bnoteok"); continue; }
      if (await page.$("dialog[open]")) {
        if (await page.$("dialog[open] .tutglow")) { await click("dialog[open] .tutglow"); continue; }
        if (await page.$("#tutend")) return "LAST";
        if (await page.$("dialog[open] #dclose")) { await click("dialog[open] #dclose"); continue; }
      }
      if (await page.$(".tutglow")) { await click(".tutglow"); continue; }
    }
    return "TIMEOUT";
  }
  await page.click("#btut");
  const full = await drive(999);
  const secs = await page.evaluate(() => TUT_SECS.map(s => s.k));
  const res = [];
  for (let i = 0; i < secs.length; i++) {
    await page.evaluate(k => { if (!window.__S.tut) tutStart(k); const d = document.querySelector("#dlg"); if (d.open) { d.onclose = null; d.close(); } tutGo(k); }, secs[i]);
    await page.waitForTimeout(300);
    res.push(secs[i] + ":" + await drive(secs[i + 1] ?? 999));
  }
  console.log("最初から最後まで:", full);
  console.log("目次から:", res.join(" "));
  const bad = full !== "LAST" || res.some(r => !/:(ok|LAST)$/.test(r));
  console.log(bad ? "NG" : "OK", "errors", errs);
  await browser.close();
  process.exit(bad || errs.length ? 1 : 0);
})();
