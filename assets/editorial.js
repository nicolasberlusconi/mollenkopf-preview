(() => {
  const root = document.querySelector('.flow-section');
  if (!root) return;
  root.dataset.motionReady = 'true';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const nodes = [...root.querySelectorAll('[data-node]')];
  const paths = [...root.querySelectorAll('path[data-from]')];
  const buttons = [...root.querySelectorAll('[data-stage]')];
  const copies = [...root.querySelectorAll('[data-stage-copy]')];
  const toggle = root.querySelector('.motion-toggle');
  const label = toggle.querySelector('.motion-label');
  const icon = toggle.querySelector('.motion-icon');
  const status = root.querySelector('.flow-status');
  const panel = root.querySelector('.flow-panel');
  const announcement = root.querySelector('.stage-announcement');
  // Illustrative layouts: inspect connections, simplify, coordinate and improve.
  const layouts = [
    [[65,95],[115,265],[60,405],[285,70],[340,260],[260,430],[535,125],[510,300],[570,405],[780,75],[740,230],[790,425]],
    [[85,110],[85,255],[85,400],[300,110],[300,255],[300,400],[535,110],[535,255],[535,400],[760,110],[760,255],[760,400]],
    [[85,160],[85,255],[85,350],[300,160],[300,255],[300,350],[535,160],[535,255],[535,350],[760,160],[760,255],[760,350]],
    [[85,110],[85,255],[85,400],[310,155],[310,255],[310,355],[535,155],[535,255],[535,355],[760,110],[760,255],[760,400]]
  ];
  const cycleDuration = 10000;
  let cycleTimer;
  let manual = false;
  let focusPaused = false;
  let hoverPaused = false;
  let explicitPlay = false;
  let stage = 0;
  let paused = false;
  let visible = false;
  let frame;
  let positions = layouts[0].map(p => p.slice());
  let transition = null;
  const interactionPaused = () => (focusPaused || hoverPaused) && !explicitPlay;
  const transitionPaused = () => paused || reduce.matches || (!manual && interactionPaused());
  const render = () => {
    nodes.forEach((node, i) => node.setAttribute('transform', 'translate(' + positions[i][0].toFixed(2) + ' ' + positions[i][1].toFixed(2) + ')'));
    paths.forEach(path => {
      const [x,y] = positions[Number(path.dataset.from)];
      const [xx,yy] = positions[Number(path.dataset.to)];
      const mid = (x + xx) / 2;
      path.setAttribute('d', 'M' + x + ',' + y + ' C' + mid + ',' + y + ' ' + mid + ',' + yy + ' ' + xx + ',' + yy);
    });
  };
  const tick = now => {
    if (!transition || !visible || transitionPaused()) { frame = null; return; }
    const progress = Math.min((now - transition.start) / 1600, 1);
    const t = progress < .5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
    positions = transition.from.map((point, i) => point.map((v, axis) => v + (transition.to[i][axis] - v) * t));
    render();
    if (progress < 1) frame = requestAnimationFrame(tick);
    else { frame = null; transition = null; }
  };
  const clearCycle = () => { clearTimeout(cycleTimer); cycleTimer = null; };
  const canCycle = () => visible && !paused && !manual && !reduce.matches && !interactionPaused();
  const schedule = () => {
    clearCycle();
    root.classList.toggle('is-autoplay', canCycle());
    if (canCycle()) cycleTimer = setTimeout(() => select((stage + 1) % layouts.length), cycleDuration);
  };
  const select = next => {
    stage = next;
    buttons.forEach((button, i) => {
      button.classList.toggle('is-active', i === stage);
      button.setAttribute('aria-pressed', String(i === stage));
    });
    copies.forEach((copy, i) => { copy.hidden = i !== stage; });
    cancelAnimationFrame(frame);
    frame = null;
    if (reduce.matches || paused || !visible) {
      positions = layouts[stage].map(p => p.slice());
      transition = null;
      render();
    } else {
      transition = {from:positions.map(p => p.slice()),to:layouts[stage],start:performance.now()};
    }
    updateMotion();
  };
  buttons.forEach((button, i) => button.addEventListener('click', () => { manual = true; explicitPlay = false; select(i); announcement.textContent = (copies[i].innerText || copies[i].textContent).trim(); }));
  const updateMotion = () => {
    root.classList.toggle('is-paused', paused);
    root.classList.toggle('is-reduced-motion', reduce.matches);
    root.classList.toggle('is-interaction-paused', interactionPaused());
    label.textContent = reduce.matches ? 'Statische Ansicht' : paused || manual ? 'Automatisch abspielen' : 'Ablauf pausieren';
    status.textContent = 'Schritt ' + (stage + 1) + ' von 4 · ' + (reduce.matches ? 'Statische Ansicht' : manual ? 'Manuell ausgewählt' : paused ? 'Pausiert' : interactionPaused() ? 'Ansicht angehalten' : 'Automatischer Ablauf');
    root.classList.toggle('is-manual', manual);
    toggle.setAttribute('aria-label', label.textContent);
    icon.textContent = reduce.matches ? '—' : paused || manual ? '▷' : 'Ⅱ';
    toggle.disabled = reduce.matches;
    if (transitionPaused()) {
      cancelAnimationFrame(frame);
      frame = null;
      if (reduce.matches) { positions = layouts[stage].map(p => p.slice()); transition = null; render(); }
    } else if (visible) {
      if (transition) {
        cancelAnimationFrame(frame);
        transition = {from:positions.map(p => p.slice()),to:layouts[stage],start:performance.now()};
        frame = requestAnimationFrame(tick);
      }
    }
    schedule();
  };
  toggle.addEventListener('click', () => {
    if (paused || manual) { paused = false; manual = false; explicitPlay = true; }
    else { paused = true; explicitPlay = false; }
    updateMotion();
  });
  const hasDescendantFocus = element => element !== root && root.contains(element);
  root.addEventListener('focusin', event => {
    focusPaused = hasDescendantFocus(event.target);
    if (focusPaused) explicitPlay = false;
    updateMotion();
  });
  root.addEventListener('focusout', () => queueMicrotask(() => {
    focusPaused = hasDescendantFocus(document.activeElement);
    if (!focusPaused) explicitPlay = false;
    updateMotion();
  }));
  panel.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    hoverPaused = true;
    explicitPlay = false;
    updateMotion();
  });
  panel.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    hoverPaused = false;
    updateMotion();
  });
  reduce.addEventListener('change', updateMotion);
  const setVisible = next => {
    visible = next && !document.hidden;
    root.classList.toggle('is-in-view', visible);
    if (!visible) { clearCycle(); root.classList.toggle('is-autoplay', false); cancelAnimationFrame(frame); frame = null; }
    else updateMotion();
  };
  let intersecting = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      intersecting = entries[0].isIntersecting;
      setVisible(intersecting);
    }, {threshold:.12}).observe(root);
  } else { intersecting = true; setVisible(true); }
  document.addEventListener('visibilitychange', () => setVisible(intersecting));
  copies.forEach((copy,i) => { copy.hidden = i !== 0; });
  render();
  updateMotion();
})();
