(() => {
  const root = document.querySelector('.flow-section');
  if (!root) return;
  const model = JSON.parse(root.querySelector('#workflow-model').textContent);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compact = window.matchMedia('(max-width: 600px)');
  const nodes = [...root.querySelectorAll('[data-node]')];
  const paths = [...root.querySelectorAll('path[data-edge]')];
  const nodeLabels = [...root.querySelectorAll('[data-node-label]')];
  const buttons = [...root.querySelectorAll('[data-stage]')];
  const copies = [...root.querySelectorAll('[data-stage-copy]')];
  const panel = root.querySelector('.flow-panel');
  const status = root.querySelector('.flow-status');
  const announcement = root.querySelector('.stage-announcement');
  const description = root.querySelector('#network-description');
  const sceneNote = root.querySelector('.network-scene-note');
  const svg = root.querySelector('.network-svg');
  let stage = 0;
  let visible = false;
  let hoverPaused = false;
  let focusPaused = false;
  let cycleTimer = null;
  let frame = null;
  let transition = null;
  let selectedTransition = false;
  let positions = model.nodes.map(node => node.positions[0].slice());
  const nodeMask = index => model.nodes.map(node => Number(model.scenes[index].nodes.includes(node.id)));
  const edgeMask = index => model.edges.map(edge => Number(edge.stages.includes(index)));
  let nodeAlpha = nodeMask(0);
  let edgeAlpha = edgeMask(0);
  const interactionPaused = () => hoverPaused || focusPaused;
  const canAnimate = () => visible && !reduce.matches && (!interactionPaused() || selectedTransition);
  const point = (position, area) => compact.matches
    ? [100 + (position[1] - 100) * 650 / 340, area * 300 + 150]
    : position;
  const curve = edge => {
    const a = point(positions[edge.from], model.nodes[edge.from].area);
    const b = point(positions[edge.to], model.nodes[edge.to].area);
    if (edge.kind === 'feedback') {
      return compact.matches
        ? `M${a[0]},${a[1]} C815,${a[1]} 815,${b[1]} ${b[0]},${b[1]}`
        : `M${a[0]},${a[1]} C${a[0]},500 ${b[0]},500 ${b[0]},${b[1]}`;
    }
    if (compact.matches) {
      const mid = (a[1] + b[1]) / 2;
      return `M${a[0]},${a[1]} C${a[0]},${mid} ${b[0]},${mid} ${b[0]},${b[1]}`;
    }
    const mid = (a[0] + b[0]) / 2;
    return `M${a[0]},${a[1]} C${mid},${a[1]} ${mid},${b[1]} ${b[0]},${b[1]}`;
  };
  const render = () => {
    nodes.forEach((node, i) => {
      const [x,y] = point(positions[i], model.nodes[i].area);
      node.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      node.setAttribute('opacity', nodeAlpha[i].toFixed(3));
    });
    paths.forEach(path => {
      const i = Number(path.dataset.edge);
      path.setAttribute('d', curve(model.edges[i]));
      path.setAttribute('opacity', edgeAlpha[i].toFixed(3));
    });
    nodeLabels.forEach(label => {
      const i = Number(label.dataset.nodeLabel);
      const [x,y] = point(positions[i], model.nodes[i].area);
      label.hidden = nodeAlpha[i] < .03;
      label.style.opacity = nodeAlpha[i].toFixed(3);
      label.style.left = (x / 850 * 100) + '%';
      label.style.top = (y / (compact.matches ? 1200 : 520) * 100) + '%';
    });
  };
  const clearCycle = () => { clearTimeout(cycleTimer); cycleTimer = null; };
  const schedule = () => {
    clearCycle();
    const automatic = visible && !reduce.matches && !interactionPaused();
    root.classList.toggle('is-autoplay', automatic);
    if (automatic) cycleTimer = setTimeout(() => select((stage + 1) % model.scenes.length), model.cycleDuration);
  };
  const snapshot = () => ({positions:positions.map(p => p.slice()),nodes:nodeAlpha.slice(),edges:edgeAlpha.slice()});
  const tick = now => {
    if (!transition || !canAnimate()) { frame = null; return; }
    const progress = Math.min((now - transition.start) / model.transitionDuration, 1);
    const t = progress < .5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
    positions = transition.from.positions.map((p,i) => p.map((v,axis) => v + (model.nodes[i].positions[stage][axis] - v) * t));
    nodeAlpha = transition.from.nodes.map((v,i) => v + (transition.nodes[i] - v) * t);
    edgeAlpha = transition.from.edges.map((v,i) => v + (transition.edges[i] - v) * t);
    render();
    if (progress < 1) frame = requestAnimationFrame(tick);
    else { frame = null; transition = null; selectedTransition = false; }
  };
  const snapToStage = () => {
    positions = model.nodes.map(node => node.positions[stage].slice());
    nodeAlpha = nodeMask(stage);
    edgeAlpha = edgeMask(stage);
    transition = null;
    selectedTransition = false;
    render();
  };
  const updateMotion = () => {
    root.classList.toggle('is-reduced-motion', reduce.matches);
    root.classList.toggle('is-interaction-paused', interactionPaused());
    status.textContent = 'Schritt ' + (stage + 1) + ' von 4 · ' + (reduce.matches ? 'Statische Ansicht' : interactionPaused() ? 'Ansicht angehalten' : 'Automatischer Ablauf');
    cancelAnimationFrame(frame);
    frame = null;
    if (reduce.matches) snapToStage();
    else if (transition && canAnimate()) {
      transition.from = snapshot();
      transition.start = performance.now();
      frame = requestAnimationFrame(tick);
    }
    schedule();
  };
  const select = (next, requested = false) => {
    stage = next;
    const scene = model.scenes[stage];
    root.dataset.flowStage = scene.id;
    nodes.forEach((node,i) => { node.dataset.active = String(scene.nodes.includes(i)); });
    paths.forEach(path => { path.dataset.active = String(model.edges[Number(path.dataset.edge)].stages.includes(stage)); });
    buttons.forEach((button,i) => {
      button.classList.toggle('is-active', i === stage);
      button.setAttribute('aria-pressed', String(i === stage));
    });
    copies.forEach((copy,i) => { copy.hidden = i !== stage; });
    description.textContent = scene.description;
    sceneNote.textContent = scene.note;
    cancelAnimationFrame(frame);
    frame = null;
    selectedTransition = requested;
    if (reduce.matches || !visible) snapToStage();
    else transition = {from:snapshot(),nodes:nodeMask(stage),edges:edgeMask(stage),start:performance.now()};
    updateMotion();
  };
  buttons.forEach((button,i) => button.addEventListener('click', () => {
    select(i, true);
    announcement.textContent = (copies[i].innerText || copies[i].textContent).trim() + ' ' + model.scenes[i].note;
  }));
  const hasKeyboardFocus = element => element !== root && root.contains(element) && !!element?.matches?.(':focus-visible');
  root.addEventListener('focusin', event => { focusPaused = hasKeyboardFocus(event.target); updateMotion(); });
  root.addEventListener('focusout', () => queueMicrotask(() => {
    focusPaused = hasKeyboardFocus(document.activeElement);
    updateMotion();
  }));
  panel.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    hoverPaused = true;
    selectedTransition = false;
    updateMotion();
  });
  panel.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    hoverPaused = false;
    updateMotion();
  });
  reduce.addEventListener('change', updateMotion);
  compact.addEventListener('change', () => {
    svg.setAttribute('viewBox', compact.matches ? '0 0 850 1200' : '0 0 850 520');
    snapToStage();
    updateMotion();
  });
  const setVisible = next => {
    visible = next && !document.hidden;
    root.classList.toggle('is-in-view', visible);
    if (!visible) {
      clearCycle();
      root.classList.toggle('is-autoplay', false);
      cancelAnimationFrame(frame);
      frame = null;
    } else updateMotion();
  };
  let intersecting = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { intersecting = entries[0].isIntersecting; setVisible(intersecting); }, {threshold:.12}).observe(root);
  } else { intersecting = true; setVisible(true); }
  document.addEventListener('visibilitychange', () => setVisible(intersecting));
  root.dataset.motionReady = 'true';
  svg.setAttribute('viewBox', compact.matches ? '0 0 850 1200' : '0 0 850 520');
  select(0);
})();
