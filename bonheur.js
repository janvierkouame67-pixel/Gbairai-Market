/* Gbairai Market : « on est heureux » (29 nov. 2026).
   1. Gbê, la mascotte : un petit sac jaune qui danse quand on ajoute au panier, garde le panier vide, dort la nuit.
   2. Réactions en nouchi sous chaque article (compteurs partagés : table reactions + fonction reagir, SQL 22).
   3. Carte « Merci » du vendeur quand le client revient de WhatsApp après sa commande (mot du vendeur : shops.merci).
   Se branche sur window.GB / window.GBX, comme plus2.js et artisans.js. */
(function(){
'use strict';
const G=()=>window.GB;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(e){return d;}};
const LSset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};

/* ---------- 1. Gbê ---------- */
function nuit(){const h=new Date().getHours();return h>=22||h<6;}
function gbe(size,mood){
  mood=mood||(nuit()?'dort':'joie');
  const eyes={joie:'<path d="M38 52q6-7 12 0M62 52q6-7 12 0" stroke="#2A1608" stroke-width="5" fill="none" stroke-linecap="round"/>',
    clin:'<circle cx="44" cy="52" r="5" fill="#2A1608"/><path d="M62 52q6-7 12 0" stroke="#2A1608" stroke-width="5" fill="none" stroke-linecap="round"/>',
    dort:'<path d="M38 52q6 5 12 0M62 52q6 5 12 0" stroke="#2A1608" stroke-width="5" fill="none" stroke-linecap="round"/>'}[mood];
  const mouth=mood==='dort'?'<ellipse cx="56" cy="68" rx="5" ry="4" fill="#2A1608"/>':'<path d="M44 66q12 12 24 0" stroke="#2A1608" stroke-width="5" fill="#C8441C" stroke-linejoin="round"/>';
  const zz=mood==='dort'?'<text x="84" y="26" font-family="sans-serif" font-weight="800" font-size="18" fill="#2A1608">z</text><text x="96" y="12" font-family="sans-serif" font-weight="800" font-size="13" fill="#2A1608">z</text>':'';
  return '<svg class="gbe-svg" width="'+size+'" height="'+size+'" viewBox="0 0 112 112" aria-hidden="true">'+
    '<path d="M40 30v-6a16 16 0 0 1 32 0v6" stroke="#2A1608" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M40 30v-6a16 16 0 0 1 32 0v6" stroke="#FFF4E3" stroke-width="5" fill="none" stroke-linecap="round"/>'+
    '<path d="M24 30h64a6 6 0 0 1 6 6l-3 48a9 9 0 0 1-9 8H62l-16 12a2 2 0 0 1-3-2l2-10h-15a9 9 0 0 1-9-8l-3-48a6 6 0 0 1 6-6z" fill="#2A1608" transform="translate(4 4)"/>'+
    '<path d="M24 30h64a6 6 0 0 1 6 6l-3 48a9 9 0 0 1-9 8H62l-16 12a2 2 0 0 1-3-2l2-10h-15a9 9 0 0 1-9-8l-3-48a6 6 0 0 1 6-6z" fill="#FFB800" stroke="#2A1608" stroke-width="4" stroke-linejoin="round"/>'+
    '<circle cx="34" cy="62" r="5" fill="#F77F00" opacity=".7"/><circle cx="78" cy="62" r="5" fill="#F77F00" opacity=".7"/>'+eyes+mouth+zz+'</svg>';
}
const PHRASES=['Ça c\'est doux ! 🎉','Bon choix ! 😍','Y\'a pas drap ! 💯','On est ensemble ! 🙌🏾','Ça va briller ! ✨'];
let popT=null;
function danse(){
  let el=document.getElementById('gbe-pop');
  if(!el){el=document.createElement('div');el.id='gbe-pop';el.setAttribute('aria-hidden','true');document.body.appendChild(el);}
  const txt=nuit()?'Même la nuit, on commande 😴':PHRASES[Math.floor(Math.random()*PHRASES.length)];
  el.innerHTML='<span class="gbe-bul">'+esc(txt)+'</span>'+gbe(74,nuit()?'dort':'joie');
  el.classList.remove('on');void el.offsetWidth;el.classList.add('on');
  clearTimeout(popT);popT=setTimeout(()=>el.classList.remove('on'),2200);
}
// La toast « Ajouté au panier » déclenche la danse
function guetter(){
  const layer=document.getElementById('layer');if(!layer)return;
  new MutationObserver(()=>{const t=layer.querySelector('.toast');if(t&&/Ajouté au panier/.test(t.textContent))danse();}).observe(layer,{childList:true,subtree:true});
}
// Panier vide : Gbê vient tenir compagnie
function panierVide(){
  if(document.body.getAttribute('data-page')!=='panier')return;
  const app=document.getElementById('app');if(!app||app.querySelector('.gbe-vide'))return;
  const h=[...app.querySelectorAll('h2')].find(x=>/Votre panier est vide/.test(x.textContent));if(!h)return;
  const d=document.createElement('div');d.className='gbe-vide';d.innerHTML=gbe(110)+'<span class="gbe-bul">'+(nuit()?'Je dors un peu… réveille-moi avec un bel article 😴':'Je suis tout vide… on va faire un tour ? 🛍️')+'</span>';
  h.parentNode.insertBefore(d,h);
}

/* ---------- 2. Réactions en nouchi ---------- */
const REAC=[['doux','😍','C\'est doux'],['brille','🔥','Ça brille'],['drap','💯','Y\'a pas drap'],['valide','😋','Je valide'],['akwaba','🙏🏾','Akwaba']];
const CNT={},CHARGE={};
function mes(){const m=LS('gbairai-reactions',{});return m&&typeof m==='object'?m:{};}
function charger(pid){
  if(CHARGE[pid])return;CHARGE[pid]=1;
  G().sb.from('reactions').select('kind,n').eq('product_id',pid).then(r=>{
    if(r.error)return;const c={};(r.data||[]).forEach(x=>c[x.kind]=x.n);CNT[pid]=c;
    if(location.hash==='#produit-'+pid)G().render(true);
  },()=>{});
}
function reactionsHTML(p){
  if(!p||!p.id)return '';charger(p.id);
  const c=CNT[p.id]||{},moi=mes()[p.id]||[];
  const tot=REAC.reduce((a,r)=>a+(c[r[0]]||0),0);
  return '<section class="card stack reac" style="gap:10px"><div class="row between"><b>Ta réaction</b>'+(tot?'<span class="small muted">'+tot+' réaction'+(tot>1?'s':'')+'</span>':'<span class="small muted">Sois le premier !</span>')+'</div>'+
    '<div class="reac-l">'+REAC.map(r=>{const on=moi.includes(r[0]),n=c[r[0]]||0;
      return '<button type="button" class="reac-b'+(on?' on':'')+'" data-a="gbReac" data-id="'+p.id+'" data-k="'+r[0]+'" aria-pressed="'+on+'">'+r[1]+' '+esc(r[2])+(n?' <b>'+n+'</b>':'')+'</button>';}).join('')+'</div></section>';
}
function reagir(t){
  const pid=t.dataset.id,k=t.dataset.k,m=mes(),L=m[pid]||[],on=L.includes(k),d=on?-1:1;
  m[pid]=on?L.filter(x=>x!==k):L.concat(k);if(!m[pid].length)delete m[pid];LSset('gbairai-reactions',m);
  const c=CNT[pid]=CNT[pid]||{};c[k]=Math.max(0,(c[k]||0)+d);G().render(true);
  if(d>0){t.classList.add('pop');if(navigator.vibrate)try{navigator.vibrate(12);}catch(e){}}
  G().sb.rpc('reagir',{pid,k,d}).then(r=>{if(r&&!r.error&&typeof r.data==='number'){c[k]=r.data;}},()=>{});
}

/* ---------- 3. Le merci du vendeur ---------- */
let attente=null;
function merciDefaut(s,prenom){return 'Ta commande est bien arrivée chez '+s.nom+'. Je te réponds sur WhatsApp très vite'+(prenom?', '+prenom:'')+' !';}
function confettis(){let h='';const C=['#F77F00','#fff','#009E60','#FFB800'];for(let i=0;i<28;i++)h+='<i style="left:'+((i*37)%100)+'%;background:'+C[i%4]+';animation-delay:'+((i%7)*.12)+'s;animation-duration:'+(1.8+(i%5)*.25)+'s"></i>';return h;}
function montrerMerci(){
  const a=attente;attente=null;if(!a)return;const g=G(),s=g.shopById(a.shop);if(!s)return;
  const cl=g.getClient?g.getClient():{},prenom=String(cl.nom||'').trim().split(/\s+/)[0]||'';
  const mot=String(s.merci||'').trim()||merciDefaut(s,prenom);
  const gerant=String(s.gerant||'').trim().split(/\s+/)[0];
  let el=document.getElementById('gbe-merci');if(el)el.remove();
  el=document.createElement('div');el.id='gbe-merci';el.setAttribute('role','dialog');el.setAttribute('aria-label','Merci du vendeur');
  el.innerHTML='<div class="gm-conf">'+confettis()+'</div><div class="gm-card"><div class="gm-wax"></div><div class="gm-av">'+g.avatar(s,84)+'</div>'+
    '<h2>Merci'+(prenom?' '+esc(prenom):'')+' ! 🧡</h2><p class="gm-mot">« '+esc(mot)+' »</p><p class="gm-sig">— '+esc(gerant?gerant+', ':'')+esc(s.nom)+'</p>'+
    '<div class="gm-acts"><a class="btn btn-o btn-s" href="#commandes" data-gm="x">🛵 Suivre ma commande</a><button type="button" class="btn btn-w btn-s" data-gm="x">Fermer</button></div>'+
    '<div class="gm-gbe">'+gbe(64,'joie')+'</div></div>';
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-gm]'))fermer();});
  document.body.appendChild(el);requestAnimationFrame(()=>el.classList.add('on'));
  try{g.tchin&&g.tchin();}catch(e){}
  setTimeout(fermer,12000);
}
function fermer(){const el=document.getElementById('gbe-merci');if(!el)return;el.classList.remove('on');setTimeout(()=>el.remove(),300);}
// Quand le client clique « Commander sur WhatsApp », on montre le merci à son retour sur Gbairai
document.addEventListener('click',e=>{const a=e.target.closest('[data-a="order"]');if(!a||!a.dataset.shop)return;
  attente={shop:a.dataset.shop,t:Date.now()};
  // si l'appli WhatsApp ne s'ouvre pas (ordinateur), on montre quand même la carte au bout de 4 s
  setTimeout(()=>{if(attente&&!document.hidden&&Date.now()-attente.t>=3900)montrerMerci();},4000);},true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&attente)setTimeout(montrerMerci,500);});
window.addEventListener('focus',()=>{if(attente&&Date.now()-attente.t>1500)setTimeout(montrerMerci,500);});

// Réglage vendeur : son mot de remerciement
function reglageMerci(s){
  if(!s)return '';
  return '<form class="card stack" data-f="gbMerci" style="gap:8px"><b>🧡 Votre mot de remerciement</b><span class="small muted">Le client le voit sur une jolie carte juste après sa commande. Laissez vide pour le message habituel.</span>'+
    '<textarea class="in" name="merci" maxlength="200" rows="2" style="height:auto;padding:10px 14px" placeholder="'+esc(merciDefaut(s,'Aya'))+'">'+esc(s.merci||'')+'</textarea>'+
    '<button class="btn btn-v btn-s" style="align-self:flex-start">Enregistrer</button></form>';
}

/* ---------- branchement ---------- */
let ok=false;const debut=Date.now();
function brancher(){
  const g=G(),X=window.GBX;if(!g||!X||ok)return false;
  // artisans.js remplace GBX.vReglages : on attend qu'il soit passé pour se mettre par-dessus
  if(!X.vReglages&&Date.now()-debut<6000)return false;ok=true;
  const wrap=(k,f)=>{const old=X[k];X[k]=function(){return f(old?old.apply(null,arguments):'',...arguments);};};
  wrap('produit',(h,p)=>h+reactionsHTML(p));
  wrap('vReglages',(h,s)=>reglageMerci(s)+h);
  Object.assign(g.A,{gbReac:t=>reagir(t)});
  Object.assign(g.FORMS,{gbMerci:d=>{const s=g.myShop();if(!s)return;const v=String(d.merci||'').trim().slice(0,200);
    g.act(()=>g.q(g.sb.from('shops').update({merci:v}).eq('id',s.id)),'🧡 Mot de remerciement enregistré');}});
  guetter();
  new MutationObserver(panierVide).observe(document.getElementById('app'),{childList:true});
  if(g.S.loaded)g.render(true);
  return true;
}
const t=setInterval(()=>{if(window.GB&&window.GBX&&window.GBX.route&&brancher())clearInterval(t);},150);
window.GBbonheur={gbe,danse};
})();
