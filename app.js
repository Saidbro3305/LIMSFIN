(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const {DEMO, markupBpsForMonths, calculate, defaults, parseMoney, mulDivRound} = FinMath;
  const amount = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const fmt = kop => amount.format(kop/100).replace(/[\u00a0\u202f]/g,' ');
  const money = kop => fmt(kop)+' ₽';
  function pc(deposit,sale,precision=2){
    const value=mulDivRound(deposit,100*10**precision,sale)/10**precision;
    if(precision===2 && deposit>0 && value===0)return 'менее 0,01';
    if(precision===2 && deposit<sale && value===100)return 'более 99,99';
    return String(value).replace('.',',');
  }
  const cost=$('cost'), dep=$('deposit'), months=$('months'), product=$('product');
  let automatic=true, inPercent=false, deposit, result, baseCost, summary;
  function durationLabel(m) {
    if (m === 12) return '1 год';
    if (m === 1) return '1 месяц';
    if (m >= 2 && m <= 4) return m + ' месяца';
    return m + ' месяцев';
  }
  function setText(id,text) { $(id).textContent=text; }
  function toggle(button,box,show) {
    $(button).setAttribute('aria-expanded',String(show)); $(box).hidden=!show;
  }
  function slider(id,value,max,description) {
    const input=$(id+'-range');
    input.max=max; input.value=Number.isFinite(value)?value:input.min;
    const percent=(input.value-input.min)/(input.max-input.min)*100;
    input.style.setProperty('--pct',(percent||0)+'%');
    input.setAttribute('aria-valuetext',description);
  }
  function error(input,message='') {
    input.setAttribute('aria-invalid',String(!!message));
    setText(input.id+'-err',message);
  }
  function row(name,value) {
    return '<div class="row"><dt>'+name+'</dt><dd>'+value+'</dd></div>';
  }
  function showResult(q) {
    const entries = [
      ['Стоимость товара',money(q.cost)],
      ['Первоначальный взнос ('+pc(q.deposit,q.cost)+' %)',money(q.deposit)],
      ['Сумма после взноса',money(q.principal)],
      ['Торговая наценка ('+q.markupBps/100+' %)',money(q.markup)],
      ['Итоговая цена продажи',money(q.sale)],
      ['Остаток к оплате',money(q.remaining)],
      ['Срок рассрочки',q.months+' мес.'],
      ['Ежемесячный платёж',money(q.regular)]
    ];
    if(q.last!==q.regular)entries.push(['Последний платёж',money(q.last)]);
    if(product.value)entries.unshift(['Тип товара',product.options[product.selectedIndex].text]);
    summary=entries;
    $('details').innerHTML=entries.map(e=>row(...e)).join('');
    setText('monthly',money(q.regular));
    $('count').innerHTML=!q.count?'Цена продажи полностью покрыта взносом.':q.last===q.regular?'<span>Платежей по графику</span><b>'+q.count+'</b>':'<span>Последний платёж ('+q.count+'-й)</span><b>'+money(q.last)+'</b>';
    $('fraction').style.width=100*q.deposit/q.sale+'%';
    $('apply').hidden=!q.count;
    setText('view',q.count?'Показать график':'Посмотреть расчёт');
    $('view').insertAdjacentHTML('afterbegin','<svg><use href="#calendar"/></svg>');
    $('whatsapp').href='https://wa.me/79659585994?text='+encodeURIComponent('Здравствуйте! Хочу обсудить рассрочку.\n'+summaryText());
  }
  function summaryText() {
    return 'LIMS FIN · Демонстрационный расчёт\n'+summary.map(pair=>pair.join(' — ')).join('\n');
  }
  function breakdown(q) {
    const rows=[
      ['Стоимость приобретения','cost','Сумма, за которую компания приобретает товар.'],
      ['Торговая наценка','markup',q?q.markupBps/100+' % от оставшейся суммы после вычета взноса ('+money(q.principal)+').':'Наценка начисляется на оставшуюся сумму после вычета первоначального взноса.'],
      ['Итоговая цена продажи','sale','Стоимость приобретения плюс торговая наценка.'],
      ['Первоначальный взнос','deposit',q&&!q.deposit?'Вся стоимость товара распределена по графику с наценкой.':(q?pc(q.deposit,q.cost)+' % от стоимости товара. Вычитается до расчёта наценки.':'Вычитается из стоимости товара до расчёта наценки.')],
      ['Оставшиеся платежи','remaining',q?(q.count?'Срок '+q.count+' мес. по '+money(q.regular)+'. '+(q.last!==q.regular?'Последний платёж с учётом округления составит '+money(q.last)+'.':'Все платежи равны.'):'Вся цена продажи внесена сразу.'):'Цена продажи за вычетом взноса.']
    ];
    const list=$('explain');
    if(!list.children.length) {
      list.innerHTML=rows.map(([name])=>'<div>'+row(name,'')+'<p></p></div>').join('');
    }
    rows.forEach(([,key,description],i)=>{
      const item=list.children[i];
      item.querySelector('dd').textContent=q?money(q[key]):'—';
      item.querySelector('p').textContent=description;
    });
    $('ring').style.setProperty('--share',q?100*q.cost/q.sale+'%':'0%');
  }
  function update(origin='') {
    const c=parseMoney(cost.value);
    const m=/^\d+$/.test(months.value)?Number(months.value):NaN;
    const validCost=c>=DEMO.minKop&&c<=DEMO.maxKop;
    const validMonths=Number.isInteger(m)&&m>=DEMO.minMonths&&m<=DEMO.maxMonths;
    const markupBps=validMonths?markupBpsForMonths(m):0;
    baseCost=validCost?c:0;
    error(cost,validCost?'':!cost.value.trim()?'Укажите стоимость товара.':!Number.isFinite(c)?'Укажите сумму с точностью до копейки.':'Введите сумму от 10 000 до 3 000 000 ₽.');
    error(months,validMonths?'':'Доступные сроки — от 1 до 12 месяцев.');
    if(validMonths)setText('duration',durationLabel(m));
    for(const button of $('terms').children)button.setAttribute('aria-pressed',String(validMonths&&m===+button.value));
    slider('cost',c/100,DEMO.maxKop/100,validCost?money(c):'Не задано');
    if(baseCost&&automatic)deposit=mulDivRound(baseCost,2500);
    if(origin==='deposit'){
      if(inPercent){
        const pct=parseMoney(dep.value,6);
        deposit=baseCost&&pct<=1e8?mulDivRound(baseCost,pct,1e8):NaN;
      }else deposit=parseMoney(dep.value);
    }else if(Number.isFinite(deposit)){
      dep.value=inPercent?(baseCost?pc(deposit,baseCost,6):''):fmt(deposit);
    }
    const remCheck=baseCost&&validMonths&&Number.isFinite(deposit)&&baseCost>deposit?(baseCost-deposit)+mulDivRound(baseCost-deposit,markupBps):0;
    const depErr=!Number.isFinite(deposit)?(inPercent?'Введите от 0 до 100 % с точностью до шести знаков.':'Укажите взнос в рублях с точностью до копейки.'):baseCost&&deposit>baseCost?'Взнос превышает стоимость товара '+money(baseCost)+'.':baseCost&&validMonths&&baseCost>deposit&&remCheck<m?'Остаток слишком мал. Уменьшите взнос.':'';
    error(dep,depErr);
    $('percent').disabled=!baseCost; dep.disabled=!baseCost&&inPercent;
    $('deposit-range').disabled=!baseCost;
    $('unit').textContent=inPercent?'%':'₽';
    $('rub').setAttribute('aria-pressed',String(!inPercent));
    $('percent').setAttribute('aria-pressed',String(inPercent));
    setText('min-deposit',inPercent?'0 %':'0 ₽');
    setText('max-deposit',!baseCost?'—':inPercent?'100 %':money(baseCost));
    slider('deposit',deposit,baseCost||1,baseCost&&!depErr?money(deposit):'Не задано');
    $('percent-help').hidden=!inPercent||!baseCost;
    setText('percent-help','Процент от стоимости товара.'+(depErr?'':' Взнос — '+money(deposit)+'.'));
    for(const input of [cost,dep]){
      input.style.setProperty('--size',(input.value.length+.2)+'ch');
    }
    result=baseCost&&validMonths&&!depErr?calculate({cost:c,deposit,months:m,markupBps}):null;
    $('valid').hidden=!result; $('invalid').hidden=!!result;
    all('[data-copy],[data-print]').forEach(b=>b.disabled=!result);
    all('[data-value]').forEach(el=>el.textContent=result?money(result[el.dataset.value]):'—');
    setText('quick-value',result?money(result.regular):'—');
    if(result)showResult(result);
    else setText('monthly','—');
    breakdown(result);
  }
  function reset(){
    const initial=defaults();
    automatic=true; inPercent=false;deposit=initial.deposit;
    cost.value=fmt(initial.cost); months.value=initial.months;product.value='';
    $('manual').hidden=true;$('edit').hidden=false;
    toggle('expand','details',false); update();
  }
  for(const term of DEMO.terms){
    const button=document.createElement('button');
    button.innerHTML=term.months+'<span> мес.</span>'; button.value=term.months;
    button.setAttribute('aria-label',term.months+' мес.');
    button.onclick=()=>{months.value=term.months;$('manual').hidden=true;$('edit').hidden=false;update()};
    $('terms').append(button);
  }
  $('reset').onclick=reset;
  $('edit').onclick=()=>{$('manual').hidden=false;$('edit').hidden=true;months.focus();months.select()};
  months.oninput=()=>update();
  months.onblur=()=>{if(months.getAttribute('aria-invalid')==='false'){$('manual').hidden=true;$('edit').hidden=false}};
  product.onchange=()=>update();
  cost.oninput=()=>update();
  dep.oninput=()=>{automatic=false;update('deposit')};
  [cost,dep,months].forEach(input=>{
    input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
    input.addEventListener('focus',()=>input.select());
  });
  cost.onblur=()=>{const v=parseMoney(cost.value);if(Number.isFinite(v))cost.value=fmt(v);update()};
  dep.onblur=()=>{if(Number.isFinite(deposit))update()};
  $('cost-range').oninput=e=>{cost.value=fmt(+e.target.value*100);update()};
  $('deposit-range').oninput=e=>{
    automatic=false;
    const value=+e.target.value;
    const step=Math.min(10000,Math.floor(baseCost/100));
    deposit=value===baseCost||!value?value:inPercent?mulDivRound(baseCost,Math.round(value*100/baseCost),100):Math.min(baseCost,Math.round(value/step)*step);
    update();
  };
  $('deposit-range').onkeydown=e=>{
    if(!['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'].includes(e.key))return;
    e.preventDefault();automatic=false;
    const step=inPercent?Math.round(baseCost/100):10000;
    deposit=Math.min(baseCost,Math.max(0,+e.target.value+(['ArrowLeft','ArrowDown'].includes(e.key)?-step:step)));
    update();
  };
  for (const id of ['rub','percent'])$(id).onclick=()=>{inPercent=id==='percent';if(!Number.isFinite(deposit))dep.value='';update()};
  $('expand').onclick=()=>toggle('expand','details',$('details').hidden);
  $('help').onclick=()=>toggle('help','hint',$('hint').hidden);
  function paper(q) {
    if(!q)return '<p>Проверьте параметры расчёта.</p>';
    const payments=q.schedule.map(r=>'<tr><td>'+r.number+'</td><td>'+money(r.amount)+'</td><td>'+money(r.balance)+'</td></tr>').join('');
    return '<dl>'+summary.map(e=>row(...e)).join('')+'</dl>'+
      (q.count?'<p>К оплате после взноса — '+money(q.remaining)+'. '+(q.last!==q.regular?'Разница из-за округления учтена в последнем платеже.':'')+'</p><table><thead><tr><th>Месяц</th><th>Платёж</th><th>Остаток</th></tr></thead><tbody>'+payments+'</tbody></table>':'<p>Вся цена продажи внесена сразу. Ежемесячных платежей нет.</p>')+
      '<p>Демонстрационный расчёт. Итоговые условия и график согласовываются при оформлении сделки.</p>';
  }
  const schedule=$('schedule');
  $('view').onclick=()=>{schedule.querySelector('.paper').innerHTML=paper(result);schedule.showModal();schedule.scrollTop=0};
  all('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  all('dialog').forEach(d=>d.addEventListener('click',e=>{
    if(e.target!==d)return;
    const r=d.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
  }));
  let timer;
  async function copy(){
    const text=summaryText()+'\n'+result.schedule.map(r=>'Платёж '+r.number+' — '+money(r.amount)+', остаток '+money(r.balance)).join('\n');
    try{
      await navigator.clipboard.writeText(text);
      (schedule.open?schedule:document.body).append($('toast'));
      setText('toast','Расчёт скопирован');clearTimeout(timer);timer=setTimeout(()=>setText('toast',''),2200);
    }catch{
      const box=$('fallback').querySelector('textarea');box.value=text;$('fallback').showModal();box.select();
    }
  }
  all('[data-copy]').forEach(b=>b.onclick=copy);
  function preparePrint(){document.querySelector('.print-only').innerHTML='<h2>LIMS FIN · График платежей</h2>'+paper(result)}
  window.addEventListener('beforeprint',preparePrint);
  all('[data-print]').forEach(b=>b.onclick=()=>{preparePrint();window.print()});
  const menu=$('menu'), nav=$('navigation');
  function openMenu(open){nav.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open))}
  menu.onclick=()=>openMenu(!nav.classList.contains('open'));
  document.addEventListener('click',e=>{
    if(!e.target.closest('#menu'))openMenu(false);
    if(!e.target.closest('#help'))toggle('help','hint',false);
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){openMenu(false);toggle('help','hint',false)}});
  function active(){
    const list=all('main .block');
    const form=document.querySelector('.settings').getBoundingClientRect();
    document.querySelector('header').classList.toggle('in-form',form.top<125 && form.bottom>52);
    const current=window.innerHeight+scrollY>=document.documentElement.scrollHeight-4?list.at(-1):list.filter(s=>s.getBoundingClientRect().top<=145).at(-1);
    all('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+current?.id));
  }
  window.addEventListener('scroll',active,{passive:true});
  window.addEventListener('resize',active);
  active();reset();

  if (!window.IntersectionObserver || !Element.prototype.animate) return;
  const rising = new Map();
  let lastY = scrollY, lastScroll = performance.now(), skipUntil = 0;
  function showText() {
    rising.forEach(animation => animation.cancel());
    rising.clear();
  }
  window.addEventListener('scroll', () => {
    const now = performance.now(), delta = scrollY - lastY;
    const dt = Math.max(8, Math.min(50, now - lastScroll));
    lastY = scrollY;
    lastScroll = now;
    // Keep text readable throughout a fling, including its deceleration.
    if (Math.abs(delta) > dt * 1.65 || Math.abs(delta) > innerHeight * .1) {
      skipUntil = now + 150;
      showText();
    }
  }, {passive:true});
  const observer = new IntersectionObserver(entries => {
    const delays = new Map();
    const skip = performance.now() < skipUntil || document.documentElement.classList.contains('paused');
    for (const {target, isIntersecting, boundingClientRect: rect, rootBounds} of entries) {
      if (!isIntersecting) continue;
      // Only reveal once, at the lower edge. Never hide text already in view.
      observer.unobserve(target);
      if (skip || rect.top < (rootBounds?.bottom ?? innerHeight) - 48 ||
          target.matches(':focus-within') || !rect.height) continue;
      const section = target.closest('section');
      const delay = delays.get(section) || 0;
      const distance = section.id === 'calculator' || section.id === 'faq' ? 16 : innerWidth < 640 ? 28 : 40;
      const animation = target.animate([
        {opacity:0, transform:'translateY('+distance+'px)'},
        {opacity:1, transform:'translateY(0)'}
      ], {duration:1250, delay, easing:'cubic-bezier(.2,.68,.22,1)', fill:'backwards'});
      delays.set(section, Math.min(delay+85, 255));
      rising.set(target, animation);
      animation.onfinish = animation.oncancel = () => rising.delete(target);
    }
  });
  all('main h2, .calc-copy, .settings label, .results>.row>p, #monthly, .pricing>span, #count, .legend, .demo, #explain>div, .intro-text, .steps article, .note, .questions summary>span')
    .forEach(el => observer.observe(el));
  $('motion').addEventListener('click', () => {
    if (document.documentElement.classList.contains('paused')) showText();
  });
  document.addEventListener('focusin', e => {
    rising.forEach((animation, el) => {
      if (e.target.contains(el)) animation.cancel();
    });
  });
})();
