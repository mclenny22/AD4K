const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export const scrambleDuration = 360;
function randomGlyph(character) {
  const index = Math.floor(Math.random() * glyphs.length);
  return glyphs[index] === character ? glyphs[(index + 1) % glyphs.length] : glyphs[index];
}

export function scrambleGlyph(character, distance, extent, elapsed) {
  const age = elapsed - 180 * distance / (extent || 1);
  if (age < 0 || age >= 180 || !/[\p{L}\p{N}]/u.test(character)) return character;
  return randomGlyph(character);
}

export function enableTextScramble(reducedMotion) {
  if (!globalThis.CSS?.highlights || !globalThis.Highlight) return;
  const highlight = new Highlight();
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let hovered = null;
  let activeBlock = null;
  let overlay = null;
  let frame = 0;

  function clear() {
    cancelAnimationFrame(frame);
    highlight.clear();
    overlay?.remove();
    overlay = null;
    activeBlock = null;
  }

  function interact(event) {
    const touch = event.pointerType === 'touch';
    if (touch !== (event.type === 'pointerdown')) return;
    const block = event.target.closest?.('.about, .studio-about-text');
    if (!block || reducedMotion.matches) { hovered = null; return; }
    if (hovered === block && !touch) return;
    hovered = block;
    if (activeBlock === block) return;
    clear();
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const letters = [];
    let nearest = Infinity;
    let farthest = 0;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const style = getComputedStyle(node.parentElement);
      for (const { segment, index } of segmenter.segment(node.data)) {
        if (!/[\p{L}\p{N}]/u.test(segment)) continue;
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + segment.length);
        const rect = range.getBoundingClientRect();
        if (!rect.width) continue;
        const span = document.createElement('span');
        Object.assign(span.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px',
          lineHeight: rect.height + 'px', fontFamily: style.fontFamily, fontSize: style.fontSize,
          fontWeight: style.fontWeight, color: style.color });
        const distance = Math.hypot(rect.left + rect.width / 2 - event.clientX,
          rect.top + rect.height / 2 - event.clientY);
        nearest = Math.min(nearest, distance);
        farthest = Math.max(farthest, distance);
        letters.push({ segment, range, span, distance });
      }
    }
    if (!letters.length) return;
    activeBlock = block;
    const travelMs = 480;
    const flickerMs = 145;
    const extent = Math.max(1, farthest - nearest);
    overlay = document.createElement('div');
    overlay.className = 'text-scramble-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.append(overlay);
    CSS.highlights.set('scrambled-text', highlight);
    const start = performance.now();
    let last = -1;
    function render(now) {
      if (now - start >= travelMs + flickerMs || reducedMotion.matches || !block.isConnected) { clear(); return; }
      const step = Math.floor((now - start) / 35);
      if (step !== last) {
        last = step;
        highlight.clear();
        const visible = [];
        for (const { segment, range, span, distance } of letters) {
          const arrival = travelMs * (distance - nearest) / extent;
          const age = now - start - arrival;
          if (age < 0 || age >= flickerMs) continue;
          const glyph = randomGlyph(segment);
          highlight.add(range);
          span.textContent = glyph;
          visible.push(span);
        }
        overlay.replaceChildren(...visible);
      }
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
  }
  document.addEventListener('pointermove', interact, { passive: true });
  document.addEventListener('pointerdown', interact, { passive: true });
  document.addEventListener('pointerleave', () => { hovered = null; });
  document.addEventListener('scroll', event => {
    // The auto-scrolling rail is a sibling of the masthead.
    if (activeBlock && event.target.contains?.(activeBlock)) clear();
  }, true);
  document.addEventListener('selectionchange', clear);
  window.addEventListener('resize', clear);
}
