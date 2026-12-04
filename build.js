const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const watch = process.argv.includes('--watch');
// Chrome and Brave only (1.8.0): plans name their own hosts, which needs the https://*/* host permission, and
// Firefox treats host access as opt-in. Firefox builds are gone.
if (process.argv.includes('--firefox')) { console.error('Firefox builds were dropped in 1.8.0 (Chrome and Brave only).'); process.exit(1); }
const target = 'chrome';
const outdir = 'dist';

const backgroundEntry = { 'background': 'src/background/index.ts' };
const contentEntries = {
  'content/amazon': 'src/content/amazon.ts',
  'content/walmart': 'src/content/walmart.ts',
  'content/costco': 'src/content/costco.ts',
  'content/costco-config': 'src/content/costco-config.ts',
  'content/bigskybuyers': 'src/content/bigskybuyers.ts',
  'content/cashbackmonitor': 'src/content/cashbackmonitor.ts',
  'content/group-links': 'src/content/group-links.ts',
  'content/portal-nudge': 'src/content/portal-nudge.ts',
  'content/api-spy-bridge': 'src/content/api-spy-bridge.ts',
  'content/tracker-status': 'src/content/tracker-status.ts',
  'options/options': 'src/options/options.ts',
  'popup/popup': 'src/popup/popup.ts',
};
// MAIN world scripts must NOT include the polyfill — they run as page scripts
const mainWorldEntries = {
  'content/costco-interceptor': 'src/content/costco-interceptor.ts',
  'content/api-spy-main': 'src/content/api-spy-main.ts',
};

const polyfillPath = path.resolve('node_modules/webextension-polyfill/dist/browser-polyfill.min.js');

const commonOptions = {
  bundle: true,
  outdir,
  format: 'iife',
  target: 'es2020',
  sourcemap: false,
  define: { 'process.env.TARGET': JSON.stringify(target) },
};

// Background service worker must NOT include the polyfill — it crashes Chrome MV3 service workers
const ctxBackground = esbuild.context({ ...commonOptions, entryPoints: backgroundEntry });
// Content/popup scripts get the polyfill for Firefox compatibility
const ctxContent = esbuild.context({ ...commonOptions, entryPoints: contentEntries, inject: [polyfillPath] });
// MAIN world content scripts run as page scripts — no polyfill, no chrome.* APIs
const ctxMainWorld = esbuild.context({ ...commonOptions, entryPoints: mainWorldEntries });

function buildManifest(target) {
  const base = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
  if (target === 'firefox') {
    // Firefox MV3 uses background scripts not service_worker
    base.background = { scripts: ['background.js'] };
    // Firefox has no chrome.debugger (the eGift card photos); the run skips photos there.
    base.permissions = base.permissions.filter(p => p !== 'debugger');
    base.browser_specific_settings = {
      gecko: {
        id: 'resell-tracker-sync@penndalton',
        strict_min_version: '128.0',
      },
    };
    // Firefox MV3 default CSP includes upgrade-insecure-requests which breaks
    // fetches to HTTP local IPs. Override to remove it.
    base.content_security_policy = {
      extension_pages: "script-src 'self'; object-src 'self';",
    };
    // Firefox supports SVG for action icons; use it to avoid PNG toolbar rendering issues
    base.action.default_icon = 'icons/icon.svg';
  }
  return JSON.stringify(base, null, 2);
}

async function build() {
  fs.mkdirSync(outdir, { recursive: true });

  const [bg, content, mainWorld] = await Promise.all([ctxBackground, ctxContent, ctxMainWorld]);
  await Promise.all([bg.rebuild(), content.rebuild(), mainWorld.rebuild()]);

  // Write manifest (browser-specific)
  fs.writeFileSync(path.join(outdir, 'manifest.json'), buildManifest(target));

  // Copy static HTML files
  for (const html of ['options/options.html', 'popup/popup.html']) {
    const src = path.join('src', html);
    const dest = path.join(outdir, html);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }

  // Copy icons
  if (fs.existsSync('icons')) {
    fs.cpSync('icons', path.join(outdir, 'icons'), { recursive: true });
  }

  console.log(`Build complete → ${outdir}/`);

  if (watch) {
    await Promise.all([bg.watch(), content.watch(), mainWorld.watch()]);
    console.log('Watching for changes…');
  } else {
    await Promise.all([bg.dispose(), content.dispose(), mainWorld.dispose()]);
  }
}

build().catch(e => { console.error(e); process.exit(1); });
