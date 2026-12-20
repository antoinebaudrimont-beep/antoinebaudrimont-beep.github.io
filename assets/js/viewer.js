const viewer = document.querySelector('#viewer');
if (typeof viewer.showModal === 'function') {
  const find = selector => viewer.querySelector(selector);
  const canvas = find('.canvas');
  const image = find('.canvas img');
  const caption = find('#viewer-caption');
  const percentLabel = new Intl.NumberFormat(document.documentElement.lang, {
    style:'percent', maximumFractionDigits:1
  });
  const slider = find('input');
  const overview = find('.overview');
  const marker = find('.overview span');
  const pointers = new Map();
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  let trigger, position, width, height, fit, scale, left, top;

  // All offsets are CSS pixels in the canvas. Center axes that fit, clamp the rest.
  function offset(value, viewport, extent) {
    return extent <= viewport ? (viewport - extent) / 2 : clamp(value, viewport - extent, 0);
  }

  function paint(x, y) {
    const w = width * scale, h = height * scale;
    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    left = offset(x, vw, w);
    top = offset(y, vh, h);
    image.style.width = w + 'px';
    image.style.transform = 'translate(' + left + 'px,' + top + 'px)';
    const zoomed = scale > fit + 1e-7;
    canvas.classList.toggle('zoomed', zoomed);
    find('.navigator').hidden = !zoomed;
    const percent = value => clamp(value, 0, 1) * 100 + '%';
    Object.assign(marker.style, {
      left:percent(-left / w), top:percent(-top / h),
      width:percent(vw / w), height:percent(vh / h)
    });
  }

  // Keep the source point under the cursor, pinch midpoint or canvas center.
  function zoom(next, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2, dx = 0, dy = 0) {
    const previous = scale;
    scale = clamp(next, fit, Number(slider.max) / 100);
    const label = percentLabel.format(scale);
    slider.value = scale * 100;
    slider.setAttribute('aria-valuetext', label);
    find('output').value = label;
    find('.minus').disabled = scale <= fit;
    find('.plus').disabled = scale * 100 >= Number(slider.max);
    paint(x + dx - (x - left) * scale / previous, y + dy - (y - top) * scale / previous);
  }

  let lastWidth, lastHeight;
  function layout(reset) {
    if (!viewer.open || !width || !canvas.clientWidth || !canvas.clientHeight) return;
    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    const fitting = reset || scale === fit;
    fit = Math.min(1, vw / width, vh / height);
    slider.min = fit * 100;
    if (reset) {
      left = top = 0;
      scale = fit;
    } else {
      left += (vw - lastWidth) / 2;
      top += (vh - lastHeight) / 2;
    }
    lastWidth = vw;
    lastHeight = vh;
    zoom(fitting ? fit : scale);
  }
  new ResizeObserver(() => layout(false)).observe(canvas);

  for (const link of document.querySelectorAll('figure a, a.zoom')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const source = link.closest('figure') || link;
      const chart = source.querySelector('img');
      if (!chart.naturalWidth) return;
      event.preventDefault();
      trigger = link;
      position = [window.scrollX, window.scrollY];
      width = chart.naturalWidth;
      height = chart.naturalHeight;
      image.src = find('.overview img').src = chart.src;
      image.alt = chart.alt;
      caption.textContent = link.dataset.caption || source.querySelector('figcaption span').textContent;
      trigger.focus({preventScroll:true});
      viewer.showModal();
      caption.scrollTop = 0;
      layout(true);
      find('.close').focus({preventScroll:true});
    });
  }

  find('.fit').onclick = () => zoom(fit);
  find('.native').onclick = () => zoom(1);
  find('.minus').onclick = () => zoom(scale / 1.2);
  find('.plus').onclick = () => zoom(scale * 1.2);
  slider.oninput = () => zoom(slider.valueAsNumber / 100);

  viewer.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? 240 : 48;
    const moves = {ArrowLeft:[step,0], ArrowRight:[-step,0], ArrowUp:[0,step], ArrowDown:[0,-step]};
    if (event.key === '+' || event.key === '=') zoom(scale * 1.2);
    else if (event.key === '-') zoom(scale / 1.2);
    else if (event.target === slider || event.target === caption) return;
    else if (Object.hasOwn(moves, event.key)) {
      const [x,y] = moves[event.key];
      paint(left+x, top+y);
    } else return;
    event.preventDefault();
  });

  function localPoint(event, element) {
    const rect = element.getBoundingClientRect();
    return {x:event.clientX - rect.left, y:event.clientY - rect.top};
  }

  canvas.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    const dx = event.deltaX * unit, dy = event.deltaY * unit;
    if (event.shiftKey || dx) {
      paint(left - dx, top - dy);
    } else {
      const point = localPoint(event, canvas);
      zoom(scale * Math.exp(-dy * .002), point.x, point.y);
    }
  }, {passive:false});

  function gesture() {
    const [a, b = a] = pointers.values();
    return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, span:Math.hypot(a.x-b.x, a.y-b.y)};
  }

  canvas.onpointerdown = event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, localPoint(event, canvas));
    canvas.classList.toggle('dragging', scale > fit);
  };
  canvas.onpointermove = event => {
    if (!pointers.has(event.pointerId)) return;
    const before = gesture();
    pointers.set(event.pointerId, localPoint(event, canvas));
    const after = gesture();
    const dx = after.x - before.x, dy = after.y - before.y;
    if (before.span) zoom(scale * after.span / before.span, before.x, before.y, dx, dy);
    else paint(left + dx, top + dy);
  };
  canvas.onlostpointercapture = event => {
    pointers.delete(event.pointerId);
    if (!pointers.size) canvas.classList.remove('dragging');
  };

  function navigate(event) {
    const point = localPoint(event, overview);
    paint(canvas.clientWidth/2 - width*scale*point.x/overview.getBoundingClientRect().width,
          canvas.clientHeight/2 - height*scale*point.y/overview.getBoundingClientRect().height);
  }
  overview.onpointerdown = event => {
    if (event.button !== 0) return;
    overview.setPointerCapture(event.pointerId);
    navigate(event);
  };
  overview.onpointermove = event => {
    if (overview.hasPointerCapture(event.pointerId)) navigate(event);
  };

  find('.close').onclick = () => viewer.close();
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const rect = viewer.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) viewer.close();
  });
  viewer.addEventListener('close', () => {
    // The queued close event can arrive after another figure has opened or focus moved on.
    if (viewer.open) return;
    pointers.clear();
    canvas.classList.remove('dragging');
    if (document.activeElement !== document.body && document.activeElement !== trigger) return;
    trigger.focus({preventScroll:true});
    window.scrollTo(...position);
  });
}
