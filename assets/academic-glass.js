(() => {
  const root = document.documentElement;
  const toggle = document.querySelector('.theme-toggle');
  const links = [...document.querySelectorAll('.glass-nav a')];
  const indicator = document.querySelector('.glass-nav-indicator');
  const progress = document.querySelector('.reading-progress');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const surface of document.querySelectorAll('.glass-nav,.theme-toggle,#tagFilter,.mountain-actions .mountain-cta,#backToTop')) {
    surface.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || reduced.matches) return;
      const rect = surface.getBoundingClientRect();
      surface.style.setProperty('--shine-x', (event.clientX - rect.left) + 'px');
      surface.style.setProperty('--shine-y', (event.clientY - rect.top) + 'px');
    });
  }
  const key = document.querySelector('.paper-key');
  if (key && !reduced.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      key.classList.add('show-symbols');
      setTimeout(() => key.classList.remove('show-symbols'), 950);
    }, { threshold: .75 });
    observer.observe(key);
  }
  function themeLabel() {
    const dark = root.dataset.theme === 'dark';
    toggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    toggle.setAttribute('aria-pressed', String(dark));
  }
  themeLabel();
  toggle.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('wrs-theme',root.dataset.theme); } catch (_) {}
    themeLabel();
  });
  function select(link) {
    links.forEach(item => item === link ? item.setAttribute('aria-current','location') : item.removeAttribute('aria-current'));
    indicator.style.width = link.offsetWidth + 'px';
    indicator.style.transform = `translateX(${link.offsetLeft}px)`;
  }
  let queued = false;
  function update() {
    queued = false;
    let active = links[0];
    links.forEach(link => {
      const target = document.querySelector(link.hash);
      if (target && target.getBoundingClientRect().top <= 180) active = link;
    });
    select(active);
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? Math.min(1,scrollY / max) : 0})`;
  }
  function schedule() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  links.forEach(link => link.addEventListener('click', () => select(link)));
  document.fonts.ready.then(update);
  update();
  // Existing filters keep their logic; animate the resulting visible rows only.
  document.getElementById('tagFilter')?.addEventListener('click', event => {
    if (!event.target.closest('button') || reduced.matches) return;
    requestAnimationFrame(() => {
      document.querySelectorAll('.publications-table tr[data-tags]').forEach(row => {
        if (getComputedStyle(row).display !== 'none') row.animate([
          {opacity:.45,transform:'translateY(6px)'}, {opacity:1,transform:'translateY(0)'}
        ], {duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});
      });
    });
  });
})();

(() => {
  const list = document.querySelector('#project-list');
  const more = document.querySelector('#more-projects');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const reveal = node => {
    if (!motion.matches) node.animate([{opacity:.25, transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'});
  };
  function showProjects(all) {
    const rows = [...list.children];
    rows.forEach((row,i) => {
      const wasHidden = row.hidden;
      row.hidden = !all && i >= 5;
      if (wasHidden && all) reveal(row);
    });
    more.hidden = rows.length <= 5;
    more.textContent = all ? 'Show fewer projects' : 'Show all ' + rows.length + ' projects';
    more.setAttribute('aria-expanded', String(all));
  }
  showProjects(false);
  more.onclick = () => {
    const all = more.getAttribute('aria-expanded') !== 'true';
    showProjects(all);
    if (!all) more.scrollIntoView({block:'nearest'});
  };
  // Keep a neutral placeholder until the repository is publicly accessible.
  document.querySelectorAll('.pending-stars').forEach(async badge => {
    const repo = badge.dataset.repo;
    try {
      const response = await fetch('https://api.github.com/repos/' + repo);
      if (!response.ok) return;
      const {stargazers_count: count} = await response.json();
      if (!Number.isInteger(count)) return;
      const link = document.createElement('a');
      link.className = 'paper-stars';
      link.href = 'https://github.com/' + repo;
      link.target = '_blank';
      link.rel = 'noopener';
      const img = new Image();
      img.alt = repo + ' GitHub Stars: ' + count;
      img.height = 20;
      img.onload = () => badge.replaceWith(link);
      link.append(img);
      img.src = 'https://img.shields.io/badge/Stars-' + count + '-ffffff?style=flat&labelColor=f2f2f2&logo=github&logoColor=181717';
    } catch { /* Leave the placeholder in place when offline. */ }
  });

  fetch('assets/project_stars.json',{cache:'no-store'}).then(r => r.json()).then(data => {
    const counts = new Map(data.projects.map(p => [p.html_url, p.stargazers_count]));
    const projects = Array.from(list.children, row => {
      const stars = row.querySelector('.stars');
      const count = counts.get(row.querySelector('a').href);
      if (Number.isFinite(count)) stars.textContent = '☆ ' + count.toLocaleString('en-US');
      return {
        row,
        pinned: Number(row.hasAttribute('data-pinned')),
        count: Number.isFinite(count) ? count : Number(stars.textContent.replace(/[^0-9]/g, ''))
      };
    });
    projects.sort((a, b) => b.pinned - a.pinned || b.count - a.count);
    // Exchange these two projects after ranking, keeping all other ranks intact.
    const mini = projects.findIndex(({row}) => row.querySelector('a').pathname === '/Vision-CAIR/MiniGPT-4');
    const tiny = projects.findIndex(({row}) => row.querySelector('a').pathname === '/FreedomIntelligence/TinyDeepSeek');
    if (mini >= 0 && tiny > mini) {
      [projects[mini], projects[tiny]] = [projects[tiny], projects[mini]];
    }
    projects.forEach(({row}, i) => {
      if (row !== list.children[i]) list.insertBefore(row, list.children[i]);
    });
    showProjects(more.getAttribute('aria-expanded') === 'true');
  }).catch(() => {}); // Static counts remain available offline.
  const dialog = document.querySelector('#figure-view');
  const image = dialog.querySelector('img');
  document.querySelectorAll('.zoom-figure').forEach(button => {
    button.onclick = () => {
      image.src = button.querySelector('img').src;
      image.alt = button.closest('tr').querySelector('papertitle').textContent;
      dialog.showModal();
      reveal(dialog);
    };
  });
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
  document.querySelector('#academic-content').addEventListener('pointermove', event => {
    if (motion.matches || event.pointerType !== 'mouse') return;
    const row = event.target.closest('.news-entry,.experience-item,#project-list li,.service-row,tr[data-tags]');
    if (!row) return;
    const rect = row.getBoundingClientRect();
    const paper = row.hasAttribute('data-tags');
    row.style.setProperty('--light', (event.clientX - rect.left + (paper ? 14 : 0)) + 'px');
    if (paper) row.style.setProperty('--light-y', (event.clientY - rect.top - 3) + 'px');
  });
})();

// The half turn reverses both ribbon edges after one circuit.
(() => {
  const home = document.querySelector('.glass-monogram');
  const canvas = home.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI;
  let phase = 0, speed = 1, target = 1, frame = 0, last = 0;
  function draw() {
    const scale = canvas.width / 48;
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,48,48);
    ctx.fillStyle = getComputedStyle(home).color;
    const tilt = .15 * Math.sin(phase);
    for (let i = 0; i < 56; i++) {
      const t = tau * i / 56 + phase;
      const x = Math.cos(t), z = Math.sin(t);
      const twist = t / 2 - phase + .4;
      const light = (1 + z) / 2;
      for (let j = -2; j <= 2; j++) {
        const width = j * 1.84;
        const radius = 17.6 + width * Math.cos(twist);
        const px = radius * x;
        const py = radius * z * (x * .91 + tilt) + width * Math.sin(twist);
        ctx.globalAlpha = .32 + light * .68;
        ctx.beginPath();
        ctx.arc(24 + px,24 + py - px * .13,.59 + .18 * light,0,tau);
        ctx.fill();
      }
    }
  }
  function tick(now) {
    frame = 0;
    if (!last || now - last >= 32) {
      speed += (target - speed) * .14;
      phase += Math.min(65, last ? now - last : 0) * .00053 * speed;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    last = 0;
    if (document.hidden || !canvas.offsetWidth) return;
    canvas.width = canvas.height = 48 * Math.max(2,Math.ceil(devicePixelRatio));
    draw();
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  home.addEventListener('pointerenter', () => target = 2.6);
  home.addEventListener('pointerleave', () => target = 1);
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  new ResizeObserver(refresh).observe(home);
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  refresh();
})();

// Load third-party pages only while an Experience title is hovered.
(() => {
  let popup, timer;
  function closePreview() {
    clearTimeout(timer);
    popup?.remove();
    popup = null;
  }
  function preview(link) {
    const rect = link.getBoundingClientRect();
    const panel = document.createElement('aside');
    panel.className = 'site-preview';
    panel.setAttribute('aria-hidden', 'true');
    const header = document.createElement('header');
    header.textContent = link.hostname.replace(/^www[.]/, '');
    const viewport = document.createElement('div');
    panel.append(header, viewport);
    document.body.append(panel);
    popup = panel;
    const scale = panel.clientWidth / 1280;
    const below = innerHeight - rect.bottom;
    const above = rect.top;
    const up = below < 800 * scale + 60 && above > below;
    viewport.style.height = Math.min(800 * scale, Math.max(0, (up ? above : below) - 60)) + 'px';
    panel.style.left = Math.max(12, Math.min(rect.left, innerWidth - panel.offsetWidth - 12)) + 'px';
    panel.style.top = (up ? rect.top - panel.offsetHeight - 10 : rect.bottom + 10) + 'px';
    const frame = document.createElement('iframe');
    frame.title = link.textContent.trim();
    frame.tabIndex = -1;
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox = 'allow-scripts allow-same-origin';
    frame.style.transform = 'scale(' + scale + ')';
    frame.onload = () => panel.classList.add('ready');
    frame.src = link.href;
    viewport.append(frame);
  }
  document.querySelectorAll('#experience [data-site-preview]').forEach(link => {
    link.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      closePreview();
      timer = setTimeout(() => preview(link), 160);
    });
    for (const name of ['pointerleave','pointercancel','click']) link.addEventListener(name, closePreview);
  });
  for (const name of ['blur','resize','scroll','pagehide']) window.addEventListener(name, closePreview);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closePreview(); });
})();

// Keep the native cursor hotspot accurate. Only the decorative ring trails it.
(() => {
  const enabled = matchMedia('(any-hover:hover) and (any-pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)');
  const ring = document.createElement('div');
  ring.className = 'pointer-orbit';
  ring.setAttribute('aria-hidden', 'true');
  ring.hidden = true;
  document.body.append(ring);
  const hide = () => { ring.hidden = true; };
  const position = e => e.clientX + 'px ' + e.clientY + 'px';
  document.addEventListener('pointermove', e => {
    if (!enabled.matches || e.pointerType !== 'mouse' || e.buttons) return hide();
    const interactive = e.target.closest('a[href],button:enabled,summary,[role="button"]');
    if (!interactive && e.target.closest('p,blockquote,input,textarea,[contenteditable="true"],.publication-authors')) return hide();
    ring.style.translate = position(e);
    ring.classList.toggle('over-link', !!interactive);
    ring.hidden = false;
  }, {passive:true});
  document.addEventListener('pointerdown', e => {
    if (!enabled.matches || e.pointerType !== 'mouse' || e.button !== 0) return;
    const wave = document.createElement('div');
    wave.className = 'pointer-wave';
    wave.setAttribute('aria-hidden', 'true');
    wave.style.translate = position(e);
    document.body.append(wave);
    setTimeout(() => wave.remove(), 500);
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave', hide);
  document.addEventListener('pointercancel', hide);
  window.addEventListener('blur', hide);
  window.addEventListener('scroll', hide, {passive:true});
  enabled.addEventListener('change', () => {
    hide();
    document.querySelectorAll('.pointer-wave').forEach(wave => wave.remove());
  });
})();
