// Showroom energy. The cars are original drawings, not any manufacturer's design.
const FX=(()=>{
  const wheel=x=>`<g class="wheel"><circle cx="${x}" cy="62" r="15" fill="#07060d" stroke="#fff" stroke-width="3"/><path d="M${x-10} 62h20M${x} 52v20" stroke="#fff" stroke-width="2"/></g>`;
  const car=(c)=>`<svg viewBox="0 0 200 80" aria-hidden="true"><path d="M0 40h26M4 50h18" stroke="#fff" stroke-width="3" opacity=".6"/><path d="M22 60V42l28-6 24-22h56l30 23 30 7q6 2 6 9v9z" fill="${c}" stroke="#07060d" stroke-width="3"/><path d="M62 36l18-16h22v16zM108 36V20h20l22 16z" fill="#07060d"/><rect x="184" y="48" width="12" height="7" fill="#ffe14a"/>${wheel(58)}${wheel(152)}</svg>`;
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.classList.add('fx');
  let seen=true;try{seen=sessionStorage.getItem('ppa-intro');sessionStorage.setItem('ppa-intro','1')}catch{}
  if(!seen&&!still&&!location.search.includes('id=')){
    const s=document.createElement('div');s.className='splash';s.innerHTML=['#7b2fff','#06d6a8','#ff2e88'].map(c=>`<div class="lanecar">${car(c)}</div>`).join('')+'<b>Find your<br>next ride</b>';
    s.onclick=()=>s.remove();document.body.append(s);setTimeout(()=>s.remove(),2600);
  }
  const isNew=c=>(new Date(today())-new Date(c.date_added))/864e5<=7;
  return{
    badge:c=>c.status==='available'&&isNew(c)?'<span class="drop">Fresh drop</span>':'',
    hero(cars){
      const rides=[['far','#ffe14a','3.4s',.2,'12vw'],['far','#7b2fff','3.4s',1.9,'62vw'],['near','#06d6a8','4.6s',.9,'2vw'],['near','#ff2e88','4.6s',3.2,'52vw']].map(([l,c,t,d,p])=>`<div class="ride ${l}" style="--t:${t};--d:-${d}s;--park:${p}"><i class="smoke"></i>${car(c)}</div>`).join('');
      const tick=cars.slice(0,12).map(c=>`<a href="car.html?id=${esc(c.stock_no)}">${esc(c.year+' '+c.make+' '+c.model)} · ${R(c.price)} ★</a>`).join('');
      return `<section class="hero"><div class="speed"></div><h1 class="hype">Your next ride<em>is moving.</em></h1><p>${cars.length?`${cars.length} ${cars.length===1?'car':'cars'} from dealers and sellers. Spot yours and hit us up.`:'New cars are on the way.'}</p><a class="go" href="#flt">Show me the cars</a><div class="road"></div>${rides}</section>${tick?`<div class="ticker" style="--t:${Math.max(18,Math.min(cars.length,12)*5)}s"><div>${tick}${tick.replace(/<a /g,'<a tabindex="-1" aria-hidden="true" ')}</div></div>`:''}`;
    },
    controls(){if(still||$('#motion'))return;const b=document.createElement('button');b.id='motion';b.textContent='Pause motion';b.onclick=()=>{const p=document.body.classList.toggle('paused');b.textContent=p?'Play motion':'Pause motion'};document.body.append(b)}
  };
})();
