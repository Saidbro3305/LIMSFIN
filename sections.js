(() => {
  const ring = document.querySelector('#ring');
  const knot = document.querySelector('.knot');
  const seal = document.querySelector('.medallion');
  const steps = document.querySelector('.steps');
  const root = document.documentElement;
  const clamp = n => Math.min(1,Math.max(0,n));
  let frame = 0;
  function paint() {
    frame = 0;
    const paused = root.classList.contains('paused');
    const position = node => {
      const rect = node.getBoundingClientRect();
      return clamp((innerHeight - rect.top)/(innerHeight + rect.height));
    };
    const angle = position(knot), turn = position(seal), phase = position(steps);
    const fill = paused ? 1 : clamp((innerHeight-ring.getBoundingClientRect().top)/(innerHeight*.53));
    ring.style.setProperty('--arc', fill*100+'%');
    knot.style.setProperty('--turn', (paused ? 0 : (angle-.46)*93)+'deg');
    seal.style.setProperty('--turn', (paused ? 0 : (turn-.5)*140)+'deg');
    steps.style.setProperty('--draw', (paused ? 1 : clamp(phase/.37))*100+'%');
  }
  function queue() { if (!frame) frame=requestAnimationFrame(paint); }
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue);
  document.getElementById('motion').addEventListener('click',queue);
  new ResizeObserver(queue).observe(document.body);
  paint();
})();
