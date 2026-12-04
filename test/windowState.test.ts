// bringToFront and the card camera's forward step on a stubbed chrome with windows in different states. Values are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bringToFront } from '../src/background/tabFront.ts';
import { cardCamera } from '../src/background/egiftShot.ts';

function stub(state: string) {
  const log = { win: [] as any[], active: [] as number[], shots: 0 };
  (globalThis as any).chrome = {
    tabs: {
      update: async (id: number, o: any) => { if (o.active) log.active.push(id); return { id, windowId: 3 }; },
      get: async () => ({ id: 7, windowId: 3 }),
      query: async () => [{ id: 5 }],
    },
    windows: {
      update: async (id: number, o: any) => { log.win.push({ id, ...o }); return {}; },
      get: async () => ({ id: 3, state }),
    },
    scripting: { executeScript: async () => [{ result: null }] },
    debugger: {
      attach: async () => {},
      detach: async () => {},
      onDetach: { addListener: () => {}, removeListener: () => {} },
      sendCommand: async () => {
        log.shots++;
        // A hidden (minimized) window paints nothing: the capture never returns until the window is shown.
        const shown = log.win.length > 0 && log.win[log.win.length - 1].state !== 'minimized';
        return shown || log.shots === 1 ? { data: 'x'.repeat(200) } : new Promise(() => {});
      },
    },
  };
  return log;
}

test('bringToFront un-minimizes only a window the run created; the person\'s own window keeps its state', async () => {
  let log = stub('maximized');
  await bringToFront(7, 3);
  assert.deepEqual(log.win, [{ id: 3, focused: true, state: 'normal' }]);
  log = stub('fullscreen');
  await bringToFront(7);
  assert.deepEqual(log.win, [{ id: 3, focused: true }]);
  log = stub('fullscreen');
  await bringToFront(7, 99);
  assert.deepEqual(log.win, [{ id: 3, focused: true }]);
});

test('a capture in a minimized window shows it without focus, takes the photo, and minimizes it again', async () => {
  const log = stub('minimized');
  const cam = cardCamera(7);
  // The warm-up capture is thrown away and the next one hangs while the window is hidden.
  (globalThis as any).chrome.debugger.sendCommand = async () => {
    log.shots++;
    const shown = log.win.length > 0 && log.win[log.win.length - 1].state === 'normal';
    return log.shots === 1 || shown ? { data: 'y'.repeat(200) } : new Promise(() => {});
  };
  const shot = await cam.shoot('#card');
  assert.equal(typeof shot, 'string');
  assert.deepEqual(log.win, [{ id: 3, state: 'normal', focused: false }, { id: 3, state: 'minimized' }]);
  await cam.close();
});

test('bringToFront un-minimizes a minimized window even when the run recorded none (an adopted or portal tab)', async () => {
  let log = stub('minimized');
  await bringToFront(7);
  assert.deepEqual(log.win, [{ id: 3, focused: true, state: 'normal' }]);
  log = stub('maximized');
  await bringToFront(7);
  assert.deepEqual(log.win, [{ id: 3, focused: true }]);
});
