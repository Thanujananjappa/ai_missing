import { chromium } from "C:/Users/thanu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";

const browser = await chromium.launch({
  headless: true,
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
});

const page = await browser.newPage();
const logs = [];
const errors = [];

page.on("console", (msg) => {
  logs.push(`[${msg.type()}] ${msg.text()}`);
});

page.on("pageerror", (err) => {
  errors.push(err.stack || err.message || String(err));
});

try {
  await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle", timeout: 30000 });
  await page.screenshot({ path: "debug-frontend.png", fullPage: true });

  console.log("TITLE:", await page.title());
  console.log("URL:", page.url());
  console.log("BODY_TEXT:", JSON.stringify((await page.locator("body").innerText()).slice(0, 1000)));
  console.log("CONSOLE_START");
  for (const line of logs) console.log(line);
  console.log("CONSOLE_END");
  console.log("PAGEERROR_START");
  for (const line of errors) console.log(line);
  console.log("PAGEERROR_END");
} finally {
  await browser.close();
}
