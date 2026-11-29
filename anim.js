/* Gbairai Market : animations et 3D (29 nov. 2026).
   1. Vitrine 3D qui tourne (page boutique)        5. Pièce Coins et roue du vendredi en 3D (#cadeaux)
   2. Carte en relief (photo de la fiche article)  6. Le pagne qui passe entre deux pages
   3. Vue 360° quand l'article a 3 photos ou plus  7. Chargement wax + prix promo qui roule
   4. Le colis 3D avant la carte « Merci »         8. Boutons qui s'enfoncent (vibration) + accueil en couches
   Tout est en CSS 3D léger, sans bibliothèque. Si le téléphone demande « moins d'animations », on reste calme.
   Ne touche pas au rendu des pages : on décore le HTML après chaque affichage. */
(function(){
'use strict';
const G=()=>window.GB;
const RM=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
const calme=()=>RM.matches;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const page=()=>(location.hash||'#accueil').slice(1)||'accueil';
const vib=n=>{try{navigator.vibrate&&navigator.vibrate(n);}catch(e){}};
const app=document.getElementById('app');
if(!app)return;

/* ---------- après chaque affichage ---------- */
let raf=0;
new MutationObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(apres);}).observe(app,{childList:true});
function apres(){
  const g=G();if(!g||!g.S||!g.S.loaded)return;const h=page();
  try{
    if(h.startsWith('boutique-'))vitrine(decodeURIComponent(h.slice(9)));
    else if(h.startsWith('produit-')){const p=g.prodById(h.slice(8));if(p){relief();bouton360(p);prixRoule(p);}}
    else if(h==='cadeaux')cadeaux();
    else if(h==='accueil')couches();
  }catch(e){}
}

/* ---------- 1. Vitrine 3D ---------- */
const V={ang:0,shop:null};
function vitrine(slug){
  const g=G(),s=g.S.shops.find(x=>x.slug===slug);if(!s)return;
  const ps=g.shopProducts(s.id).filter(p=>p.visible!==false&&p.stock>0&&g.photosOf(p)[0])
    .sort((a,b)=>(g.promoOn(b)?1:0)-(g.promoOn(a)?1:0)||String(b.created_at||'').localeCompare(String(a.created_at||''))).slice(0,8);
  if(ps.length<3)return;
  const titre=[...app.querySelectorAll('.sec-title')].find(t=>/Produits/.test(t.textContent));if(!titre||app.querySelector('.an-vit'))return;
  if(V.shop!==s.id){V.shop=s.id;V.ang=0;}
  const n=ps.length,W=120,r=Math.max(110,Math.min(190,Math.round(W/2/Math.tan(Math.PI/n))+16));
  const sec=document.createElement('section');sec.className='an-vit';sec.setAttribute('aria-label','Coups de cœur de la boutique');
  sec.innerHTML='<div class="an-vit-h"><b>✨ Nos coups de cœur</b><small>👆 Glisse pour faire tourner</small></div><div class="an-vit-st"><div class="an-vit-ring">'+
    ps.map((p,i)=>'<a class="an-vit-c" href="#produit-'+esc(p.id)+'" style="transform:rotateY('+(i*360/n)+'deg) translateZ('+r+'px)"><img src="'+esc(g.photosOf(p)[0])+'" alt="'+esc(p.nom)+'" loading="lazy" draggable="false"><span>'+esc(g.F(g.prix(p)))+'</span></a>').join('')+
    '</div></div>';
  titre.parentNode.insertBefore(sec,titre);
  const st=sec.querySelector('.an-vit-st'),ring=sec.querySelector('.an-vit-ring');
  let vu=true,drag=null,vit=0,last=performance.now(),bouge=false;
  const pose=()=>{ring.style.transform='translateZ(-'+r+'px) rotateX(-6deg) rotateY('+V.ang+'deg)';};
  pose();
  if('IntersectionObserver' in window)new IntersectionObserver(e=>{vu=e[0].isIntersecting;}).observe(sec);
  const tic=t=>{if(!sec.isConnected)return;const dt=Math.min(60,t-last);last=t;
    if(!drag&&vu&&!document.hidden){if(Math.abs(vit)>.02){V.ang+=vit*dt;vit*=.94;}else if(!calme())V.ang-=dt*.012;pose();}
    requestAnimationFrame(tic);};
  requestAnimationFrame(tic);
  st.addEventListener('pointerdown',e=>{drag={x:e.clientX,a:V.ang,t:performance.now(),lx:e.clientX};bouge=false;vit=0;});
  st.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>6)bouge=true;
    const now=performance.now();vit=(e.clientX-drag.lx)*.4/Math.max(8,now-drag.t);drag.t=now;drag.lx=e.clientX;V.ang=drag.a+dx*.4;pose();});
  const fin=()=>{drag=null;};
  st.addEventListener('pointerup',fin);st.addEventListener('pointercancel',fin);st.addEventListener('pointerleave',fin);
  st.addEventListener('click',e=>{if(bouge){e.preventDefault();e.stopPropagation();bouge=false;}},true);
}

/* ---------- 2. Carte en relief ---------- */
const T={el:null,rx:0,ry:0,on:false,raf:0};
function relief(){
  const el=app.querySelector('.galwrap');if(!el||el.classList.contains('an-relief'))return;
  el.classList.add('an-relief');if(!calme())el.classList.add('an-idle');
  const sh=document.createElement('span');sh.className='an-shine';sh.setAttribute('aria-hidden','true');el.appendChild(sh);
  T.el=el;
  el.addEventListener('pointermove',e=>{const b=el.getBoundingClientRect();incline(((e.clientY-b.top)/b.height-.5)*-14,((e.clientX-b.left)/b.width-.5)*18);});
  el.addEventListener('pointerleave',()=>incline(0,0));
}
function incline(rx,ry){
  const el=T.el;if(!el||!el.isConnected)return;el.classList.remove('an-idle');T.rx=rx;T.ry=ry;
  cancelAnimationFrame(T.raf);T.raf=requestAnimationFrame(()=>{el.style.transform='perspective(800px) rotateX('+rx.toFixed(1)+'deg) rotateY('+ry.toFixed(1)+'deg)';el.style.setProperty('--an-sx',(50+ry*3)+'%');});
}
// Android : on penche le téléphone (iPhone demande une permission, on garde le doigt et le mouvement doux)
let base=null;
window.addEventListener('deviceorientation',e=>{if(calme()||!T.el||!T.el.isConnected||e.gamma==null)return;
  if(!base)base={b:e.beta,g:e.gamma};const rx=Math.max(-12,Math.min(12,(e.beta-base.b)*-.5)),ry=Math.max(-16,Math.min(16,(e.gamma-base.g)*.6));incline(rx,ry);},{passive:true});
window.addEventListener('hashchange',()=>{base=null;});

/* ---------- 3. Vue 360° ---------- */
function bouton360(p){
  const g=G(),ph=g.photosOf(p);if(ph.length<3)return;
  const el=app.querySelector('.galwrap');if(!el||el.querySelector('.an-360b'))return;
  const b=document.createElement('button');b.type='button';b.className='an-360b';b.dataset.an360=p.id;b.innerHTML='🔄 360°';b.setAttribute('aria-label','Voir l\'article sous tous les côtés');
  el.appendChild(b);
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-an360]');if(!b)return;e.preventDefault();e.stopPropagation();ouvrir360(b.dataset.an360);},true);
function ouvrir360(pid){
  const g=G(),p=g.prodById(pid);if(!p)return;const ph=g.photosOf(p),n=ph.length;
  let el=document.getElementById('an-360');if(el)el.remove();
  el=document.createElement('div');el.id='an-360';el.setAttribute('role','dialog');el.setAttribute('aria-label','Vue 360° de '+p.nom);
  el.innerHTML='<div class="an-360c"><div class="an-360t"><b>'+esc(p.nom)+'</b><button type="button" class="an-x" aria-label="Fermer">✕</button></div>'+
    '<div class="an-360s"><div class="an-360img">'+ph.map((u,i)=>'<img src="'+esc(u)+'" alt="Vue '+(i+1)+'" draggable="false"'+(i?'':' class="on"')+'>').join('')+'</div><div class="an-360p"></div></div>'+
    '<div class="an-360bar"><i></i></div><p>◀ Glisse pour tourner l\'article ▶</p></div>';
  document.body.appendChild(el);requestAnimationFrame(()=>el.classList.add('on'));
  const imgs=[...el.querySelectorAll('.an-360img img')],box=el.querySelector('.an-360img'),knob=el.querySelector('.an-360bar i'),st=el.querySelector('.an-360s');
  let pos=0,drag=null,auto=!calme(),stop=false;
  const show=()=>{const k=((pos%n)+n)%n,i=Math.floor(k),f=k-i;imgs.forEach((im,j)=>im.classList.toggle('on',j===i));
    box.style.transform='rotateY('+((f-.5)*-36).toFixed(1)+'deg)';knob.style.left='calc('+(k/n*100).toFixed(1)+'% - '+(k/n*22).toFixed(1)+'px)';};
  show();
  let last=performance.now();
  const tic=t=>{if(stop||!el.isConnected)return;const dt=t-last;last=t;if(auto&&!drag){pos+=dt/900;show();}requestAnimationFrame(tic);};requestAnimationFrame(tic);
  st.addEventListener('pointerdown',e=>{auto=false;drag={x:e.clientX,p:pos};st.setPointerCapture&&st.setPointerCapture(e.pointerId);});
  st.addEventListener('pointermove',e=>{if(!drag)return;pos=drag.p-(e.clientX-drag.x)/60;show();});
  const fin=()=>{if(drag){drag=null;}};st.addEventListener('pointerup',fin);st.addEventListener('pointercancel',fin);
  const fermer=()=>{stop=true;el.classList.remove('on');setTimeout(()=>el.remove(),250);document.removeEventListener('keydown',esc360);};
  const esc360=e=>{if(e.key==='Escape')fermer();};document.addEventListener('keydown',esc360);
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('.an-x'))fermer();});
}

/* ---------- 4. Le colis 3D ---------- */
let derniere=null;
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-a="order"]');if(!a)return;
  const g=G();if(!g)return;let p=a.dataset.single?g.prodById(a.dataset.single):null;
  if(!p){const l=g.getCart().map(l=>g.prodById(l.pid)).find(x=>x&&x.shop_id===a.dataset.shop);p=l||null;}
  derniere={t:Date.now(),photo:p?g.photosOf(p)[0]||'':''};},true);
new MutationObserver(ms=>{for(const m of ms)for(const nd of m.addedNodes){if(nd.id==='gbe-merci')colis(nd);}}).observe(document.body,{childList:true});
function colis(merci){
  if(calme()||!derniere||Date.now()-derniere.t>30*60e3)return;
  const photo=derniere.photo;derniere=null;
  merci.style.visibility='hidden';
  const el=document.createElement('div');el.id='an-colis';el.setAttribute('role','status');el.setAttribute('aria-label','Ta commande est partie');
  el.innerHTML='<div class="an-cl-st"><div class="an-cl-item"'+(photo?' style="background-image:url(\''+esc(photo).replace(/'/g,'%27')+'\')"':'')+'>'+(photo?'':'🛍️')+'</div>'+
    '<div class="an-cl-3d"><div class="an-cl-box"><i class="bk"></i><i class="lf"></i><i class="rt"></i><i class="fr"></i><i class="lid"></i></div></div></div>'+
    '<div class="an-cl-road"></div><div class="an-cl-moto">🛵</div><div class="an-cl-msg">Ta commande est partie ! 🎉</div>';
  document.body.appendChild(el);
  let fini=false;const fin=()=>{if(fini)return;fini=true;el.classList.add('out');setTimeout(()=>el.remove(),300);merci.style.visibility='';};
  el.addEventListener('click',fin);setTimeout(()=>vib([10,60,10]),1250);setTimeout(fin,3300);
}

/* ---------- 5. Pièce Coins et roue en 3D ---------- */
const C={vu:null};
function cadeaux(){
  const b=app.querySelector('.ec-coins b');if(!b||b.querySelector('.an-coin'))return;
  const txt=b.textContent.replace('🪙','').trim(),n=parseInt(txt.replace(/\D/g,''),10);
  b.innerHTML='<span class="an-coin" aria-hidden="true"><i></i><i></i><i>G</i></span><span class="an-coin-n">'+esc(txt)+'</span>';
  if(!isNaN(n)&&n>0&&C.vu!==n&&!calme()){C.vu=n;compte(b.querySelector('.an-coin-n'),0,n,900,v=>G().fmtN(v));}
}
function compte(el,a,z,ms,fmt){const t0=performance.now();const f=t=>{if(!el.isConnected)return;const k=Math.min(1,(t-t0)/ms),e=1-Math.pow(1-k,3);el.textContent=fmt(Math.round(a+(z-a)*e));if(k<1)requestAnimationFrame(f);};requestAnimationFrame(f);}

/* ---------- 6. Le pagne qui passe ---------- */
let avant=page(),pT=0;
window.addEventListener('hashchange',()=>{const h=page();const a=avant;avant=h;
  if(calme()||a===h||Date.now()-pT<500||document.getElementById('an-360'))return;pT=Date.now();
  let el=document.getElementById('an-pagne');if(!el){el=document.createElement('div');el.id='an-pagne';el.setAttribute('aria-hidden','true');document.body.appendChild(el);}
  el.classList.remove('go');void el.offsetWidth;el.classList.add('go');});

/* ---------- 7. Prix promo qui roule ---------- */
const R={pid:null};
function prixRoule(p){
  const g=G();if(!g.promoOn(p)||R.pid===p.id||calme())return;R.pid=p.id;
  const el=app.querySelector('.pp.big .price');if(!el)return;
  el.classList.add('an-roule');compte(el,p.prix_barre,g.prix(p),1100,v=>g.F(Math.round(v/50)*50));
  setTimeout(()=>{if(el.isConnected)el.textContent=g.F(g.prix(p));},1250);
  const pc=app.querySelector('.galwrap .pct.big');if(pc)pc.classList.add('an-pop');
}

/* ---------- 8. Boutons qui s'enfoncent + accueil en couches ---------- */
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('.btn,.nv-sell');if(!b||b.disabled)return;vib(8);
  if(calme()||!b.matches('.btn-g,.btn-o,.btn-v,.btn-block'))return;
  const r=b.getBoundingClientRect(),s=document.createElement('span');s.className='an-rip';s.setAttribute('aria-hidden','true');
  s.style.left=(e.clientX-r.left)+'px';s.style.top=(e.clientY-r.top)+'px';b.classList.add('an-ripw');b.appendChild(s);setTimeout(()=>s.remove(),650);},{passive:true});
function couches(){
  const h=app.querySelector('.hero');if(!h||h.querySelector('.an-px'))return;
  h.classList.add('an-hero');
  h.insertAdjacentHTML('afterbegin','<i class="an-px a" aria-hidden="true"></i><i class="an-px b" aria-hidden="true"></i><i class="an-px c" aria-hidden="true"></i>');
  defile();
}
let dRaf=0;
function defile(){cancelAnimationFrame(dRaf);dRaf=requestAnimationFrame(()=>{const h=app.querySelector('.an-hero');if(!h)return;h.style.setProperty('--sy',Math.min(500,Math.round(window.scrollY)));});}
window.addEventListener('scroll',()=>{if(!calme()&&page()==='accueil')defile();},{passive:true});

window.GBanim={ouvrir360:ouvrir360,vitrine:vitrine};
})();
