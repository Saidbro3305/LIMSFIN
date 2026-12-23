(() => {
  const root = document.documentElement;
  const get = selector => document.querySelector(selector);
  const toggle = get('#motion'), hero = get('.hero'), panel = get('#calculator');
  const moon = get('.crescent'), star = get('.gem'), orbit = get('.orbit');
  const button = get('.hero-btn'), light = get('.hero .display-name i');
  const progress = get('.reading i'), footer = get('footer');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = media.matches;
  try { paused = JSON.parse(localStorage.getItem('limsMotionPaused')) ?? paused; } catch {}
  const clamp = x => Math.min(1, Math.max(0, x));
  const ease = x => x*x*(3-2*x);
  const sweep = (node,t) => node.style.transform = 'translate3d(' + (t*3-1)*100 + '%,0,0)';

  // Taper the light columns along a curve. Their individual phases form a slow wave.
  document.querySelectorAll('.rays').forEach((group, index) => {
    const count = index ? 32 : 31;
    for (let i=0;i<count;i++) {
      const col = document.createElement('i'), x = i/(count-1);
      const height = index ? .46+.09*Math.sin(i*1.7) : .064+.82*Math.pow(x,2.1);
      col.style.height = height*100+'%';
      col.style.animationDelay = (-8+i*.19)+'s';
      group.append(col);
    }
  });

  let h, limit, buttonBottom, travel, raf = 0, last = -1;
  function paint() {
    raf = 0;
    const y = Math.max(0, scrollY);
    const fraction = clamp(y/limit);
    progress.style.width = 100*fraction+'%';
    progress.hidden = y < 1;
    const t = paused ? 0 : clamp(y/h);
    if (t===last) return;
    last = t;
    button.inert = !paused && y > h-buttonBottom+12;
    const progressAlongArc = clamp(t/.65);
    const phase = 1-Math.pow(1-progressAlongArc, 2);
    moon.style.transform = `translate3d(${phase*3*travel}%,${phase*(-2.3)}%,0) rotate(${-27*phase}deg)`;
    // On narrow screens the arc rises more steeply to stay inside the frame.
    const spin = .55*phase + .45*ease(progressAlongArc);
    const dx = (2.5 + 24*travel) * phase;
    const dy = (22 - 8.5*travel) * phase * (1.4 - .4*phase);
    const scale = 1 - .07*(1-travel)*phase;
    star.style.transform = `translate3d(${dx}%,-${dy}%,0) rotate(${126*spin}deg) scale(${scale})`;
    orbit.style.opacity = .85*ease(clamp(t/.25));
    orbit.style.transform = 'rotate('+(t*140-18)+'deg)';
    sweep(light, clamp(t/.78));
    panel.style.setProperty('--beam', (13+37*ease(clamp(t)))+'%');
    if (paused) {
      hero.style.clipPath = '';
    } else {
      const overlap = Math.max(0, hero.getBoundingClientRect().bottom - panel.getBoundingClientRect().top);
      hero.style.clipPath = overlap > 0 ? 'inset(0 0 ' + Math.min(h, Math.ceil(overlap)) + 'px 0)' : '';
    }
  }
  function queue() { if (!raf) raf = requestAnimationFrame(paint); }
  function measure() {
    h = Math.max(1, hero.offsetHeight);
    const art = star.parentElement.getBoundingClientRect();
    const room = root.clientWidth - (art.left + art.width * .9);
    travel = clamp((room / star.offsetWidth - .09) / .48);
    limit = Math.max(1,root.scrollHeight-innerHeight);
    buttonBottom = button.offsetTop+get('.headline').offsetTop+button.offsetHeight;
    last = -1;
    queue();
  }
  function update() {
    root.classList.toggle('paused',paused);
    toggle.title = paused ? 'Включить анимации' : 'Приостановить анимации';
    toggle.setAttribute('aria-label', toggle.title);
    measure();
  }
  toggle.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('limsMotionPaused',JSON.stringify(paused)); } catch {}
    update();
  });
  const sizes = new ResizeObserver(measure);
  [document.body,hero,get('.headline')].forEach(el => sizes.observe(el));
  window.addEventListener('resize',measure);
  window.addEventListener('scroll',queue,{passive:true});
  new IntersectionObserver(entries=>{
    for(const entry of entries) footer.classList.toggle('in-view',entry.isIntersecting);
  },{threshold:.15}).observe(footer.querySelector('.outro')||footer);
  update();
})();
