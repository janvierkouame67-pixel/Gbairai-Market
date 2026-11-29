/* Gbairai Market : « Découvrir » (29 nov. 2026).
   Les articles défilent en plein écran, un doigt vers le haut, comme TikTok ou les statuts.
   Sur chaque article : boutique, J'aime, Partager, prix sur étiquette jaune et bouton « Commander ».
   Se branche sur window.GBX (route « decouvrir » + bandeau sur l'accueil). */
(function(){
'use strict';
const G=()=>window.GB;
const FONDS=[['#F77F00','#C8441C'],['#C8441C','#6E2410'],['#FFB800','#E06A00'],['#5A3418','#2A1608'],['#E2571E','#8A2E0C'],['#D49A00','#7A4A00']];
let ordre=null,ordreJour='';

// Mélange stable pour la journée : on ne revoit pas toujours les mêmes en premier, sans tout changer à chaque fois.
function seed(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return ()=>{h=Math.imul(h^(h>>>15),2246822507);h=Math.imul(h^(h>>>13),3266489909);return ((h^=h>>>16)>>>0)/4294967296;};}
function articles(){
  const g=G(),S=g.S,jour=new Date().toISOString().slice(0,10);
  const ok=(S.products||[]).filter(p=>p.visible!==false&&p.stock>0&&p.photo&&(()=>{const s=g.shopById(p.shop_id);return s&&s.statut==='actif';})());
  if(ordre&&ordreJour===jour&&ordre.length===ok.length)return ordre.map(id=>g.prodById(id)).filter(Boolean);
  const r=seed(jour),score=p=>{const s=g.shopById(p.shop_id),age=(Date.now()-new Date(p.created_at))/864e5;return (s&&s.vedette?1.5:0)+(age<7?1:0)+r()*2.2;};
  const tri=ok.map(p=>[score(p),p]).sort((a,b)=>b[0]-a[0]).map(x=>x[1]);
  // pas deux articles de la même boutique à la suite
  const res=[];const reste=tri.slice();
  while(reste.length){let i=reste.findIndex(p=>!res.length||p.shop_id!==res[res.length-1].shop_id);if(i<0)i=0;res.push(reste.splice(i,1)[0]);}
  ordre=res.map(p=>p.id);ordreJour=jour;return res;
}
function favs(){const f=G().lsGet('gbairai-favoris',[]);return Array.isArray(f)?f:[];}

function slide(p,i){
  const g=G(),s=g.shopById(p.shop_id),f=FONDS[i%FONDS.length],fav=favs().includes(p.id),esc=g.esc;
  const promo=p.prix_barre&&p.prix_barre>p.prix;
  return '<section class="dc-slide" style="--a:'+f[0]+';--b:'+f[1]+'" data-i="'+i+'">'+
    '<div class="dc-band"></div>'+
    '<a class="dc-photo" href="#produit-'+p.id+'" aria-label="Voir '+esc(p.nom)+'"><img src="'+esc(p.photo)+'" alt="'+esc(p.nom)+'" '+(i>1?'loading="lazy" ':'')+'decoding="async"></a>'+
    (promo?'<span class="dc-promo">−'+Math.round((1-p.prix/p.prix_barre)*100)+' %</span>':'')+
    '<div class="dc-rail">'+
      '<a class="dc-av" href="#boutique-'+encodeURIComponent(s.slug)+'" aria-label="Boutique '+esc(s.nom)+'">'+g.avatar(s,48)+'</a>'+
      '<button type="button" class="dc-act'+(fav?' on':'')+'" data-a="fav" data-id="'+p.id+'" aria-label="J\'aime">'+g.ic('heart',30,fav?'#fff':'#fff')+'<span>'+(fav?'Aimé':'J\'aime')+'</span></button>'+
      '<button type="button" class="dc-act" data-a="share" data-id="'+p.id+'" aria-label="Partager">'+g.ic('share',28,'#fff')+'<span>Partager</span></button>'+
      '<a class="dc-act" href="#boutique-'+encodeURIComponent(s.slug)+'">'+g.ic('bag',28,'#fff')+'<span>Boutique</span></a>'+
    '</div>'+
    '<div class="dc-info">'+
      '<a class="dc-shop" href="#boutique-'+encodeURIComponent(s.slug)+'">@'+esc(s.slug)+' '+g.verifBadge(s)+'<i>· '+esc(g.place(s))+'</i></a>'+
      '<h2>'+esc(p.nom)+'</h2>'+
      (p.tailles&&String(p.tailles).trim()?'<p>Tailles : '+esc(String(p.tailles).trim().slice(0,40))+'</p>':'')+
      '<div class="dc-buy"><span class="dc-price">'+g.F(g.prix(p))+(promo?' <s>'+g.fmtN(p.prix_barre)+'</s>':'')+'</span>'+
      '<a class="dc-go" href="#produit-'+p.id+'">'+g.ic('wa',20,'#fff')+'Commander</a></div>'+
    '</div>'+
  '</section>';
}
function vDecouvrir(){
  const L=articles();
  if(!L.length)return '<div class="wrap"><div class="row">'+G().back('#accueil')+'<h1 style="font-size:20px">Découvrir</h1></div><div class="card muted">Pas encore d\'articles avec photo. Revenez bientôt !</div></div>';
  const top='<div class="dc-top"><a href="#accueil" class="dc-x" aria-label="Retour">'+G().ic('back',22,'#fff')+'</a><b>Découvrir</b><span>'+L.length+' articles</span></div>';
  const hint=sessionStorage&&(()=>{try{return sessionStorage.getItem('gb-dc-vu');}catch(e){return 1;}})()?'':'<div class="dc-hint">☝️ Glissez vers le haut</div>';
  return '<div class="dc">'+top+L.slice(0,60).map(slide).join('')+hint+'</div>';
}
function bandeau(){
  const L=articles().slice(0,3);if(!L.length)return '';
  return '<a class="dc-home" href="#decouvrir"><span class="dc-ims">'+L.map(p=>'<img src="'+G().esc(p.photo)+'" alt="" loading="lazy">').join('')+'</span><span class="dc-ht"><b>▶ Découvrir</b><small>Les articles en plein écran, un doigt vers le haut</small></span>'+G().ic('back',20,'#2A1608')+'</a>';
}

function brancher(){
  const X=window.GBX;if(!G()||!X||X.__dc)return false;X.__dc=true;
  const wrap=(k,f)=>{const old=X[k];X[k]=function(){return f(old?old.apply(null,arguments):'',...arguments);};};
  wrap('route',(h,r)=>{if(h!=null&&h!=='')return h;if(r==='decouvrir'){try{sessionStorage.setItem('gb-dc-vu','1');}catch(e){}return vDecouvrir();}return null;});
  wrap('home',h=>{const b=bandeau();if(!b)return h;const i=h.indexOf('<div class="mg-row');return i>=0?h.slice(0,i)+b+h.slice(i):b+h;});
  return true;
}
function demarrer(){if(!brancher())return false;const g=G();if(g.S.loaded)g.render(true);return true;}
const t=setInterval(()=>{if(window.GB&&window.GBX&&window.GBX.route&&demarrer())clearInterval(t);},150);
})();
