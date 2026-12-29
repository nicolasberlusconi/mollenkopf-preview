(() => {
  const root = document.querySelector('.map-proposal');
  if (!root) return;
  const figure = root.querySelector('.map-figure');
  const pins = [...root.querySelectorAll('[data-map-pin]')];
  const routes = [...root.querySelectorAll('[data-map-route]')];
  const stops = [...root.querySelectorAll('[data-map-stop]')];
  const traveler = root.querySelector('.map-traveler');
  const year = root.querySelector('[data-map-year]');
  const status = root.querySelector('[data-map-status]');
  const years = stops.map(stop => stop.querySelector('.map-year').textContent);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stacked = window.matchMedia('(max-width: 800px)');
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const lengths = routes.map(path => path.getTotalLength());
  let current = -.22;
  let target = 0;
  let frame = null;
  let readFrame = null;
  let visible = true;
  let staticView = false;
  let previousTime = 0;
  let active = -1;

  const render = progress => {
    routes.forEach((route,i) => { route.style.strokeDashoffset = (1 - clamp(progress - i)).toFixed(4); });
    pins.forEach((pin,i) => {
      const arrival = clamp((progress - i + .22) / .22);
      const eased = 1 - (1 - arrival) ** 3;
      pin.style.opacity = eased.toFixed(4);
      pin.querySelector('.map-pin-body').setAttribute('transform', `translate(0 ${((1-eased)*18).toFixed(2)}) scale(${(.82+.18*eased).toFixed(4)})`);
      pin.querySelector('.map-pin-shadow').style.opacity = (.12 * eased).toFixed(4);
      pin.querySelector('.map-pin-ring').style.opacity = progress >= i && progress < i + 1 ? '.5' : '0';
    });
    const scene = clamp(Math.floor(progress + .12), 0, pins.length - 1);
    if (scene !== active) {
      active = scene;
      year.textContent = years[scene];
      status.textContent = 'Station ' + (scene + 1) + ' von ' + pins.length;
      root.dataset.mapStage = String(scene + 1);
      stops.forEach((stop,i) => {
        stop.classList.toggle('is-reached', i <= scene);
        stop.classList.toggle('is-current', i === scene);
      });
    }
    stops.forEach((stop,i) => { stop.style.setProperty('--stop-progress', String(clamp(progress-i))); });
    const segment = Math.min(routes.length-1, Math.max(0, Math.floor(progress)));
    const local = clamp(progress - segment);
    const point = routes[segment].getPointAtLength(lengths[segment] * local);
    traveler.setAttribute('transform', `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)})`);
    traveler.style.opacity = progress > .02 && progress < pins.length-1-.02 ? '1' : '0';
    root.dataset.mapProgress = clamp(progress, 0, pins.length-1).toFixed(3);
  };
  const stopMotion = () => {
    cancelAnimationFrame(frame);
    frame = null;
    previousTime = 0;
  };
  const tick = now => {
    frame = null;
    if (!visible || document.hidden || staticView) return;
    const delta = previousTime ? Math.min(64, now - previousTime) : 16;
    previousTime = now;
    // Short, frame-rate-independent settling gives the pins weight without a timed tour.
    current += (target-current) * (1-Math.exp(-delta/65));
    if (Math.abs(target-current) < .0007) current = target;
    render(current);
    if (current !== target) frame = requestAnimationFrame(tick);
    else previousTime = 0;
  };
  const readScroll = () => {
    readFrame = null;
    if (!visible || document.hidden || staticView) return;
    const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height || 0;
    const readingLine = stacked.matches
      ? headerHeight + figure.getBoundingClientRect().height + 24
      : headerHeight + (window.innerHeight-headerHeight) * .42;
    const anchors = stops.map(stop => stop.getBoundingClientRect().top + 8);
    let next = 0;
    for (let i=0; i<anchors.length-1; i++) {
      if (readingLine >= anchors[i]) next = i + clamp((readingLine-anchors[i]) / Math.max(1, anchors[i+1]-anchors[i]));
    }
    if (readingLine >= anchors[anchors.length-1]) next = anchors.length-1;
    target = clamp(next, 0, pins.length-1);
    if (!frame) frame = requestAnimationFrame(tick);
  };
  const queueRead = () => { if (!readFrame && visible && !staticView) readFrame = requestAnimationFrame(readScroll); };
  const configure = () => {
    staticView = reduced.matches || window.innerHeight < 520;
    root.classList.toggle('is-map-static', staticView);
    root.dataset.mapMode = staticView ? 'static' : stacked.matches ? 'stacked' : 'columns';
    if (staticView) {
      stopMotion();
      cancelAnimationFrame(readFrame);
      readFrame = null;
      current = target = pins.length-1;
      render(current);
    } else queueRead();
  };
  window.addEventListener('scroll', queueRead, {passive:true});
  window.addEventListener('resize', configure, {passive:true});
  reduced.addEventListener('change', configure);
  stacked.addEventListener('change', configure);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) queueRead();
      else { stopMotion(); cancelAnimationFrame(readFrame); readFrame = null; }
    }, {threshold:0}).observe(root);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopMotion(); cancelAnimationFrame(readFrame); readFrame = null; }
    else queueRead();
  });
  document.fonts?.ready.then(configure);
  root.dataset.mapReady = 'true';
  render(current);
  configure();
})();
