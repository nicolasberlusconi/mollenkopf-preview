(() => {
  const root = document.querySelector('.flow-section');
  if (!root) return;
  const model = JSON.parse(root.querySelector('#workflow-model').textContent);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compact = window.matchMedia('(max-width: 950px)');
  const nodes = [...root.querySelectorAll('[data-node]')];
  const paths = [...root.querySelectorAll('path[data-edge]')];
  const nodeLabels = [...root.querySelectorAll('[data-node-label]')];
  const buttons = [...root.querySelectorAll('[data-stage]')];
  const copies = [...root.querySelectorAll('[data-stage-copy]')];
  const panel = root.querySelector('.flow-panel');
  const track = root.querySelector('.flow-scroll-track');
  const progressBars = [...root.querySelectorAll('.stage-progress > span')];
  const hint = root.querySelector('.flow-hint');
  const status = root.querySelector('.flow-status');
  const announcement = root.querySelector('.stage-announcement');
  const description = root.querySelector('#network-description');
  const sceneNote = root.querySelector('.network-scene-note');
  const svg = root.querySelector('.network-svg');
  let stage = -1;
  let visible = true;
  let frame = null;
  let transition = null;
  let scrollFrame = null;
  let manualAnchor = null;
  let start = 0;
  let travel = 1;
  let pinned = false;
  let positions = model.nodes.map(node => node.positions[0].slice());
  const nodeMask = index => model.nodes.map(node => Number(model.scenes[index].nodes.includes(node.id)));
  const edgeMask = index => model.edges.map(edge => Number(edge.stages.includes(index)));
  const clamp = value => Math.max(0, Math.min(1, value));
  let nodeAlpha = nodeMask(0);
  let edgeAlpha = edgeMask(0);
  const point = (position, area) => compact.matches
    ? [330 + (position[1] - 100) * 1.3, area * 180 + 90]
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
      label.style.top = (y / (compact.matches ? 720 : 520) * 100) + '%';
    });
  };
  const snapshot = () => ({positions:positions.map(p => p.slice()),nodes:nodeAlpha.slice(),edges:edgeAlpha.slice()});
  const setScene = next => {
    if (stage === next) return;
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
  };
  const blend = (from, to, amount) => {
    positions = from.positions.map((p,i) => p.map((v,axis) => v + (model.nodes[i].positions[to][axis] - v) * amount));
    const targetNodes = nodeMask(to), targetEdges = edgeMask(to);
    nodeAlpha = from.nodes.map((v,i) => v + (targetNodes[i] - v) * amount);
    edgeAlpha = from.edges.map((v,i) => v + (targetEdges[i] - v) * amount);
    render();
  };
  const sceneSnapshot = index => ({positions:model.nodes.map(node => node.positions[index].slice()),nodes:nodeMask(index),edges:edgeMask(index)});
  const stopTransition = () => {
    cancelAnimationFrame(frame);
    frame = null;
    transition = null;
  };
  const updateStatus = manual => {
    root.classList.toggle('is-manual', manual);
    status.textContent = 'Schritt ' + (stage + 1) + ' von 4 · ' + (reduce.matches ? 'Statische Ansicht' : manual ? 'Ausgewählter Schritt' : 'Mit dem Scrollen');
    hint.textContent = reduce.matches ? 'Einen Schritt auswählen.' : 'Scrollen oder einen Schritt auswählen.';
  };
  const tick = now => {
    if (!transition || !visible) { frame = null; return; }
    const t = clamp((now - transition.start) / 520);
    blend(transition.from, stage, 1 - (1 - t) ** 3);
    if (t < 1) frame = requestAnimationFrame(tick);
    else { frame = null; transition = null; }
  };
  const select = next => {
    stopTransition();
    const from = snapshot();
    setScene(next);
    // A deliberate step selection navigates within the sticky interval. The panel
    // stays in place and the next native scroll continues from the selected scene.
    if (pinned) window.scrollTo({top:start + travel * (next + .5) / model.scenes.length, behavior:'instant'});
    manualAnchor = window.scrollY;
    progressBars.forEach((bar,i) => { bar.style.transform = `scaleX(${i <= next ? 1 : 0})`; });
    updateStatus(true);
    if (reduce.matches || !visible) blend(from, stage, 1);
    else {
      transition = {from, start:performance.now()};
      frame = requestAnimationFrame(tick);
    }
    announcement.textContent = (copies[next].innerText || copies[next].textContent).trim() + ' ' + model.scenes[next].note;
  };
  const updateScroll = () => {
    scrollFrame = null;
    if (!visible || reduce.matches || document.hidden) return;
    if (manualAnchor !== null && Math.abs(window.scrollY - manualAnchor) < 24) return;
    manualAnchor = null;
    stopTransition();
    const progress = clamp((window.scrollY - start) / travel);
    const segment = progress * model.scenes.length;
    const next = Math.min(model.scenes.length - 1, Math.floor(segment));
    const local = Math.min(1, segment - next);
    setScene(next);
    // Each stage has a short scroll-driven transformation and a longer reading interval.
    const t = next === 0 ? 1 : clamp(local / .38);
    blend(sceneSnapshot(Math.max(0, next - 1)), next, t * t * (3 - 2 * t));
    progressBars.forEach((bar,i) => { bar.style.transform = `scaleX(${clamp(segment - i)})`; });
    root.style.setProperty('--flow-progress', String(progress));
    root.dataset.scrollProgress = progress.toFixed(3);
    updateStatus(false);
  };
  const requestScroll = () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  };
  const measure = () => {
    const header = document.querySelector('.site-header');
    const top = (header?.getBoundingClientRect().height || 0) + 8;
    const panelHeight = panel.getBoundingClientRect().height;
    const viewport = window.innerHeight;
    pinned = !reduce.matches && panelHeight <= viewport - top - 12;
    root.classList.toggle('is-scroll-pinned', pinned);
    root.classList.toggle('is-reduced-motion', reduce.matches);
    root.style.setProperty('--flow-top', top + 'px');
    travel = pinned ? Math.round(Math.max(640, Math.min(1050, viewport * 1.15))) : Math.max(300, panelHeight * .72);
    track.style.height = pinned ? (panelHeight + travel) + 'px' : '';
    start = track.getBoundingClientRect().top + window.scrollY - (pinned ? top : viewport * .25);
    root.dataset.scrollMode = reduce.matches ? 'reduced' : pinned ? 'pinned' : 'inline';
    if (reduce.matches) {
      stopTransition();
      blend(sceneSnapshot(stage), stage, 1);
      updateStatus(manualAnchor !== null);
    } else requestScroll();
  };
  buttons.forEach((button,i) => button.addEventListener('click', () => select(i)));
  window.addEventListener('scroll', requestScroll, {passive:true});
  window.addEventListener('resize', measure, {passive:true});
  reduce.addEventListener('change', measure);
  compact.addEventListener('change', () => {
    svg.setAttribute('viewBox', compact.matches ? '0 0 850 720' : '0 0 850 520');
    render();
    measure();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting && !document.hidden;
      root.classList.toggle('is-in-view', visible);
      if (!visible) stopTransition();
      else requestScroll();
    }, {threshold:0}).observe(root);
  }
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    if (!visible) stopTransition();
    else requestScroll();
  });
  // Font loading and viewport changes can alter the sticky panel's available height.
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(panel);
  document.fonts?.ready.then(measure);
  root.dataset.motionReady = 'true';
  svg.setAttribute('viewBox', compact.matches ? '0 0 850 720' : '0 0 850 520');
  setScene(0);
  render();
  measure();
})();
