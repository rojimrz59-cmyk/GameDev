/** Entry point of an exported game: reads the embedded project and runs it full-window. */
import { SfxPlayer } from '../audio/player.ts';
import { projectFromFile } from '../core/project.ts';
import { Controls, touchPad } from './input.ts';
import { buildSprites } from './render.ts';
import { GameRunner } from './runner.ts';

export const TOUCH_CSS =
  '.touchpad{position:fixed;inset:auto 0 0 0;display:flex;gap:12px;padding:16px max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));pointer-events:none;z-index:5}' +
  '.tp{pointer-events:auto;width:72px;height:72px;border-radius:50%;border:2px solid rgba(255,255,255,.55);background:rgba(27,26,32,.45);color:#fff;font:600 15px system-ui,sans-serif;display:grid;place-items:center;touch-action:none;-webkit-user-select:none;user-select:none}' +
  '.tp:active{background:rgba(255,210,63,.55)}.tp-jump{margin-left:auto;width:88px;height:88px}';

const CSS =
  'html,body{margin:0;height:100%;background:#16151b;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}' +
  '#game{display:block;width:100vw;height:100vh;height:100dvh;outline:none}' + TOUCH_CSS;

function boot(): void {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const canvas = document.createElement('canvas');
  canvas.id = 'game';
  canvas.tabIndex = 0;
  document.body.append(canvas);
  let project;
  try {
    project = projectFromFile((window as unknown as { __LEAPFORGE__?: unknown }).__LEAPFORGE__);
  } catch (err) {
    document.body.textContent = `This game file is damaged: ${(err as Error).message}`;
    return;
  }
  const controls = new Controls();
  controls.attach(() => true);
  const sfx = new SfxPlayer();
  const runner = new GameRunner(canvas, buildSprites(), controls, sfx);
  const fit = (): void => {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
  };
  window.addEventListener('resize', fit);
  fit();
  if (window.matchMedia('(pointer: coarse)').matches) document.body.append(touchPad(controls));
  canvas.addEventListener('pointerdown', () => runner.begin());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyR') runner.restart();
    if (e.code === 'KeyM') sfx.muted = !sfx.muted;
  });
  canvas.focus();
  runner.start(project.level, project.feel, project.sounds, undefined, { title: project.title, titleCard: true });
}

boot();
