import instructions from './page-instructions-data.mjs?v=20261214';

export const HOVER_DELAY_MS = 350;
const byScreen = new Map(instructions.map(entry => [entry.slide, entry]));

export function instructionsFor(number) {
  const entry = byScreen.get(Number(number));
  if (!entry) throw new Error('No page instructions for screen ' + number);
  if (Number(number) === 41) return {
    ...entry,
    instructions: 'Review the proposed switch from your current case to the selected active case. Save and switch to proceed, or stay in your current case to cancel.',
  };
  return entry;
}

const css = `
.jd-page-instructions{position:absolute;z-index:50;pointer-events:auto;font:14px/1.45 system-ui,sans-serif;color:#152940}
.jd-page-instructions button{cursor:pointer;pointer-events:auto;font:inherit}
.jd-page-instructions .jd-instructions-trigger{position:static;width:100%;padding:.35em .6em;border:1px solid #cba445;border-radius:.55em;background:linear-gradient(#3567ae,#132f68);box-shadow:inset 0 1px 2px #b7d4ff88,0 2px 4px #11254b55;color:#fff;font-size:clamp(9px,1.1vw,16px);font-weight:700;line-height:1.2}
.jd-page-instructions .jd-instructions-trigger:hover{background:linear-gradient(#467ec7,#183c7a)}
.jd-page-instructions button:focus-visible{outline:3px solid #1366bc;outline-offset:3px}
.jd-instructions-panel{position:absolute;top:calc(100% + 6px);right:0;width:min(390px,75vw);max-height:60vh;overflow:auto;padding:1rem;background:#fff;border:2px solid #cba445;border-radius:.65rem;box-shadow:0 8px 28px #10253f44}
.jd-instructions-panel[hidden]{display:none}
.jd-instructions-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;color:#12125f}
.jd-instructions-panel .jd-instructions-close{position:static;width:auto;padding:.1rem .4rem;border:0;border-radius:.25rem;background:#edf2fa;color:#152940;font-size:20px;line-height:1}
.jd-instructions-panel p{margin:.7rem 0 0;font-size:15px;line-height:1.5}
@media(max-width:600px){.jd-instructions-panel{position:fixed;left:4vw;right:4vw;top:20vh;width:auto;max-height:65vh}.jd-page-instructions .jd-instructions-trigger{font-size:14px;min-height:34px;padding:.35em .6em}}
`;

// This sits outside #controls so the separate roadmap renderer also gets help.
// It only reads the screen number, never case records, input values or storage.
export function mountPageInstructions({ number, screen, container, signal }) {
  const entry = instructionsFor(number);
  if (!document.getElementById('jd-page-instructions-styles')) {
    const style = document.createElement('style');
    style.id = 'jd-page-instructions-styles';
    style.textContent = css;
    document.head.append(style);
  }
  const widget = document.createElement('aside');
  widget.className = 'jd-page-instructions';
  widget.setAttribute('aria-label', 'Page instructions');
  widget.dataset.screen = String(number);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'jd-instructions-trigger';
  button.textContent = 'Page Instructions';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', 'jd-instructions-panel');
  const panel = document.createElement('section');
  panel.className = 'jd-instructions-panel';
  panel.id = 'jd-instructions-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-labelledby', 'jd-instructions-title');
  const heading = document.createElement('div');
  heading.className = 'jd-instructions-heading';
  const title = document.createElement('strong');
  title.id = 'jd-instructions-title';
  title.textContent = screen?.title || entry.title;
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'jd-instructions-close';
  closeButton.setAttribute('aria-label', 'Close page instructions');
  closeButton.textContent = '×';
  const text = document.createElement('p');
  text.textContent = entry.instructions;
  heading.append(title, closeButton);
  panel.append(heading, text);
  widget.append(button, panel);
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  container.append(widget);

  let openTimer, closeTimer, pinned = false, restoringFocus = false;
  const clearTimers = () => { clearTimeout(openTimer); clearTimeout(closeTimer); };
  function show() {
    clearTimers();
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
  }
  function hide(restoreFocus = false) {
    clearTimers();
    pinned = false;
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) {
      restoringFocus = true;
      button.focus({ preventScroll: true });
      restoringFocus = false;
    }
  }
  button.addEventListener('pointerenter', () => {
    clearTimers();
    openTimer = setTimeout(show, HOVER_DELAY_MS);
  }, { signal });
  widget.addEventListener('pointerleave', () => {
    clearTimeout(openTimer);
    if (!pinned && !widget.contains(document.activeElement)) closeTimer = setTimeout(() => hide(), 180);
  }, { signal });
  panel.addEventListener('pointerenter', () => clearTimeout(closeTimer), { signal });
  button.addEventListener('click', () => {
    if (pinned) hide();
    else { pinned = true; show(); }
  }, { signal });
  button.addEventListener('focus', () => { if (!restoringFocus && button.matches(':focus-visible')) show(); }, { signal });
  widget.addEventListener('focusout', event => {
    if (!pinned && !widget.contains(event.relatedTarget)) hide();
  }, { signal });
  closeButton.addEventListener('click', () => hide(true), { signal });
  document.addEventListener('pointerdown', event => {
    if (!widget.contains(event.target)) hide();
  }, { signal });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) {
      const restore = widget.contains(document.activeElement);
      hide(restore);
    }
  }, { signal });

  const anchor = document.getElementById(Number(number) === 13 ? 'action-roadmap' : 'stage');
  function position() {
    const small = document.documentElement.clientWidth > 0 && document.documentElement.clientWidth <= 600;
    if (small || Number(number) === 13) {
      Object.assign(widget.style, {position:'relative',top:'0',right:'0',width:'min(220px,100%)',margin:'0 0 .6rem auto'});
      if (container.firstElementChild !== widget) container.prepend(widget);
      return;
    }
    Object.assign(widget.style, {position:'absolute',margin:'0'});
    const bounds = anchor.getBoundingClientRect();
    const parent = container.getBoundingClientRect();
    widget.style.top = (bounds.top - parent.top + bounds.height * .12) + 'px';
    widget.style.right = (parent.right - bounds.right + bounds.width * .155) + 'px';
    widget.style.width = (bounds.width * .17) + 'px';
  }
  const resize = new ResizeObserver(position);
  resize.observe(anchor);
  resize.observe(container);
  position();
  signal.addEventListener('abort', () => { clearTimers(); resize.disconnect(); widget.remove(); }, { once: true });
  return { button, panel };
}
