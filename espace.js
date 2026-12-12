/* Gbairai Market : l'espace client « paradis » (29 nov. 2026).
   1. « Bonne arrivée » : prénom, bulles des boutiques suivies, livraison du jour (page Mon compte)
   2. Niveau Bronze → Argent → Or → Diamant et badges ; le niveau est écrit dans la commande
   3. Ma commande en direct : la moto de la commande en cours, en haut de Mon compte
   4. Mes envies : alerte baisse de prix, dernière pièce, épuisé, et « Tout ajouter au panier »
   5. Le fil de mes boutiques (#fil) : les nouveautés des boutiques suivies, en grand
   6. Mes cadeaux (#cadeaux) : Coins, bons, promos des boutiques et la roue du vendredi (SQL 23)
   7. Commander en un geste : infos de livraison et paiement préféré gardés une fois pour toutes
   8. Gbê, l'assistant shopping (#gbe) : budget et envie → les bons articles de toutes les boutiques
   Se branche sur window.GBX et window.GB, sans toucher au reste. */
(function(){
'use strict';
const G=()=>window.GB;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>String(Math.round(Number(n)||0)).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
const gbe=(n,m)=>window.GBbonheur?GBbonheur.gbe(n,m):'';
const JOURS=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
const PAIE=[['wave','Wave'],['om','Orange Money'],['mtn','MTN MoMo'],['moov','Moov Money'],['livraison','À la livraison']];
const NIVC=[[0,'Bronze','🥉'],[3,'Argent','🥈'],[8,'Or','🥇'],[15,'Diamant','💎']];
const E={live:undefined,liveT:0,coins:undefined,edit:false,roue:null,tourne:false,chat:[],busy:false};

const actives=()=>{const g=G();return g.getFollows().map(g.shopById).filter(s=>s&&s.statut==='actif');};
const okProd=p=>{const g=G(),s=p&&g.shopById(p.shop_id);return !!(p&&p.visible!==false&&s&&s.statut==='actif');};
function prenom(){const g=G(),m=(g.S.user&&g.S.user.user_metadata)||{};return String(g.S.cnom||m.nom||g.getClient().nom||'').trim().split(/\s+/)[0]||'';}
function ago(t){const m=Math.max(1,Math.round((Date.now()-new Date(t))/6e4));return m<60?'il y a '+m+' min':m<1440?'il y a '+Math.round(m/60)+' h':m<2880?'hier':'il y a '+Math.round(m/1440)+' j';}

/* ---------- 2. Niveau et badges ---------- */
function niveau(){const n=G().getOrders().length;let i=0;NIVC.forEach((x,k)=>{if(n>=x[0])i=k;});return {n,cur:NIVC[i],next:NIVC[i+1]};}
function badges(){const g=G(),n=g.getOrders().length;
  return [['🛍️','Première commande','Passe ta première commande.',n>=1],['🔔','Fidèle','Suis 3 boutiques.',g.getFollows().length>=3],['💛','Coup de cœur','Garde 5 envies.',g.getFavs().length>=5],
    ['🔥','Habitué','Passe 5 commandes.',n>=5],['🎡','Chanceux','Gagne à la roue du vendredi.',!!g.lsGet('gbairai-roue-gagne',0)],['💎','Diamant','Passe 15 commandes.',n>=15]];}
function niveauHTML(){const v=niveau(),pc=v.next?Math.round((v.n-v.cur[0])/(v.next[0]-v.cur[0])*100):100;
  return '<section class="ec-niv"><span class="ec-niv-wax"></span><small>CLIENT FIDÈLE</small><b>'+v.cur[2]+' '+v.cur[1]+'</b><div class="ec-bar"><i style="width:'+pc+'%"></i></div><span>'+(v.next?'Encore '+(v.next[0]-v.n)+' commande'+(v.next[0]-v.n>1?'s':'')+' pour <b>'+v.next[1]+' '+v.next[2]+'</b>':'Tu es au sommet, merci pour ta fidélité !')+'</span>'+
    '<span class="ec-niv-p">Ton niveau est écrit dans tes commandes : les vendeurs savent que tu es un client fidèle.</span></section>'+
    '<div class="ec-bdg">'+badges().map(b=>'<button type="button" class="'+(b[3]?'on':'')+'" data-a="ecBadge" data-t="'+esc(b[1]+(b[3]?' : gagné !':' : '+b[2]))+'" aria-label="'+esc(b[1])+'">'+(b[3]?b[0]:'🔒')+'<small>'+esc(b[1])+'</small></button>').join('')+'</div>';}

/* ---------- 3. Ma commande en direct ---------- */
function chargerLive(){const g=G(),ids=g.getOrders().filter(o=>Date.now()-new Date(o.date)<14*864e5).slice(0,5).map(o=>o.id);
  if(!ids.length){E.live=null;return;}if(E.live!==undefined&&Date.now()-E.liveT<60000)return;E.liveT=Date.now();if(E.live===undefined)E.live=null;
  g.sb.rpc('suivi_commandes',{ids}).then(r=>{const L=(r.data||[]).map(d=>Object.assign({},d,{step:g.stepOf(d)})).filter(d=>d.step>=0&&d.step<4&&d.statut!=='annulee');
    L.sort((a,b)=>b.step-a.step);E.live=L[0]||null;if(E.live)g.render(true);},()=>{});}
function liveHTML(){chargerLive();const d=E.live;if(!d)return '';
  const T=['Envoyée, le vendeur va confirmer','Confirmée par le vendeur','En préparation','En route vers toi !'],pc=[6,30,58,84][d.step];
  return '<a class="ec-live" href="#suivi-'+esc(d.id)+'"><div class="ec-live-t"><b>'+(d.step===3?'🛵 Ta commande arrive':'📦 Ta commande')+'</b><span>'+esc(d.boutique||'')+' · '+T[d.step]+(d.eta?' · '+esc(d.eta):'')+'</span></div>'+
    '<div class="ec-road"><i style="width:'+pc+'%"></i><em style="left:'+pc+'%">🛵</em><span>🏠</span></div><small>Voir le suivi en direct ›</small></a>';}

/* ---------- 1. Bonne arrivée ---------- */
function heroHTML(){const g=G(),p=prenom(),L=actives(),nv=L.reduce((a,s)=>a+g.newCount(s.id),0),h=new Date().getHours();
  const ini=(p||'?').slice(0,2).toUpperCase(),mot=h<5?'Bonne nuit':h<12?'Bonjour':h<18?'Bon après-midi':'Bonsoir';
  const sous=(nv?mot+' ! '+nv+' nouveauté'+(nv>1?'s':'')+' chez tes boutiques.':'Bon '+JOURS[new Date().getDay()]+' ! '+(L.length?'Tes boutiques t\'attendent.':'Suis des boutiques pour voir leurs nouveautés.'));
  const rings=L.slice(0,12).map(s=>{const n=g.newCount(s.id);return '<a class="ec-ring'+(n?' on':'')+'" href="#boutique-'+esc(s.slug)+'"><span>'+g.avatar(s,52)+(n?'<i>'+n+'</i>':'')+'</span><small>'+esc(s.nom)+'</small></a>';}).join('')+
    '<a class="ec-ring plus" href="'+(L.length?'#fil':'#decouvrir')+'"><span><b>'+(L.length?'▶':'＋')+'</b></span><small>'+(L.length?'Mon fil':'Trouver')+'</small></a>';
  return '<section class="ec-hero"><div class="ec-cover"><span class="ec-gbe">'+gbe(66,new Date().getHours()>=22||h<6?'dort':'clin')+'</span></div><span class="ec-av">'+esc(ini)+'</span>'+
    '<div class="ec-hi"><h2>Bonne arrivée'+(p?', '+esc(p):'')+' ☀️</h2><p>'+esc(sous)+'</p></div><div class="ec-rings">'+rings+'</div></section>';}

/* ---------- 4. Mes envies ---------- */
function envies(){const g=G(),mem=g.lsGet('gbairai-envies-prix',{})||{},out=[];let ch=false;
  g.getFavs().map(g.prodById).filter(okProd).forEach(p=>{const px=g.prix(p);if(!(p.id in mem)||px>mem[p.id]){mem[p.id]=px;ch=true;}
    const baisse=mem[p.id]-px;if(p.stock<=0)out.push({p,t:'out'});else if(baisse>0)out.push({p,t:'baisse',v:baisse});else if(p.stock===1)out.push({p,t:'last'});});
  if(ch)g.lsSet('gbairai-envies-prix',mem);return out;}
const baisses=()=>envies().filter(x=>x.t==='baisse');
function favorisHook(h){const g=G(),A=envies(),dispo=g.getFavs().map(g.prodById).filter(p=>okProd(p)&&p.stock>0);
  h=h.replace('>Mes favoris</h1>','>Mes envies 💛</h1>');
  if(!g.getFavs().length)return h;
  const tot=dispo.filter(p=>!(p.tailles&&p.tailles.trim())).reduce((a,p)=>a+g.prix(p),0);
  let b='<div class="ec-env">'+A.map(x=>'<a class="ec-al '+x.t+'" href="#produit-'+esc(x.p.id)+'"><span class="ec-al-ph">'+(x.p.photo?'<img src="'+esc(x.p.photo)+'" alt="" loading="lazy">':'🛍️')+'</span><span class="ec-al-t"><b>'+esc(x.p.nom)+'</b><small>'+
    (x.t==='baisse'?'📉 Le prix a baissé de '+fmt(x.v)+' F !':x.t==='last'?'⏳ Plus qu\'une seule pièce':'😢 Épuisé pour le moment')+'</small></span><em>'+g.F(g.prix(x.p))+'</em></a>').join('')+
    (dispo.length>1&&tot?'<button type="button" class="btn btn-o btn-block ec-tout" data-a="ecTout">Tout ajouter au panier · '+g.F(tot)+'</button>':'')+
    '<div class="ec-say">'+gbe(46,'joie')+'<span>'+(A.some(x=>x.t==='baisse')?'Bonne nouvelle, ça a baissé ! 🎉':'Je surveille les prix pour toi !')+'</span></div></div>';
  const i=h.indexOf('</h1></div>');return i<0?h:h.slice(0,i+11)+b+h.slice(i+11);}

/* ---------- 7. Commander en un geste ---------- */
const complet=()=>{const c=G().getClient();return !!(String(c.nom||'').trim()&&String(c.tel||'').trim()&&String(c.adresse||'').trim());};
const paieLab=()=>{const c=G().getClient(),x=PAIE.find(y=>y[0]===c.paie);return x?x[1]:'';};
function expressHTML(){const c=G().getClient();
  if(complet()&&!E.edit)return '<section class="ec-exp ok"><div><b>⚡ Commande en 1 geste activée</b><span>🏠 '+esc(c.adresse)+(paieLab()?' · 💳 '+esc(paieLab()):'')+'</span><span>👤 '+esc(c.nom)+' · '+esc(c.tel)+'</span></div><button type="button" class="btn btn-w btn-s" data-a="ecEdit">Modifier</button></section>';
  return '<form class="ec-exp" data-f="ecExpress"><b>⚡ Commander en 1 geste</b><span class="small">Remplis une seule fois : chaque commande part ensuite avec tout, sans rien retaper.</span>'+
    '<div class="grid2"><label class="lbl">Nom<input class="in" name="nom" required maxlength="80" value="'+esc(c.nom||'')+'" autocomplete="name"></label><label class="lbl">Téléphone<input class="in" name="tel" type="tel" required maxlength="30" value="'+esc(c.tel||'')+'" autocomplete="tel"></label></div>'+
    '<label class="lbl">Je suis livré à (ville, quartier, repère)<input class="in" name="adresse" required maxlength="200" value="'+esc(c.adresse||'')+'" placeholder="Ex. : Cocody Angré, près de la pharmacie 7e tranche"></label>'+
    '<div class="lbl">Je préfère payer par</div><div class="ec-paie">'+PAIE.map(p=>'<label><input type="radio" name="paie" value="'+p[0]+'"'+(c.paie===p[0]?' checked':'')+'><span>'+p[1]+'</span></label>').join('')+'</div>'+
    '<button class="btn btn-g btn-block" type="submit">Enregistrer</button></form>';}
function produitHook(h,p,s){if(!p||p.stock<=0)return h;const c=G().getClient();
  return h+(complet()?'<a class="ec-1g" href="#compte"><b>⚡ Commande en 1 geste</b><span>Livré à : '+esc(c.adresse)+(paieLab()?' · 💳 '+esc(paieLab()):'')+'</span><small>Modifier ›</small></a>':
    '<a class="ec-1g off" href="#compte"><b>⚡ Commande en 1 geste</b><span>Remplis tes infos une fois dans Mon compte, ensuite un seul geste suffit.</span></a>');}
function ligneCommande(){const v=niveau(),out=[];if(v.n>=3)out.push('\n'+v.cur[2]+' Client fidèle Gbairai, niveau '+v.cur[1]+' ('+v.n+' commandes)');if(paieLab())out.push('\n📱 Je préfère payer par : '+paieLab());return out.join('');}

/* ---------- raccourcis de Mon compte ---------- */
function tuilesHTML(){const g=G(),L=actives(),nv=L.reduce((a,s)=>a+g.newCount(s.id),0),bx=baisses().length;
  const nc=(g.lsGet('gbairai-mes-commandes',[])||[]).length;
  const T=[['#commandes','🚚','Mes commandes',nc?nc+' commande'+(nc>1?'s':''):'Suivre ma livraison'],['#favoris','💛','Mes envies',bx?bx+' baisse'+(bx>1?'s':'')+' de prix !':g.getFavs().length+' gardée'+(g.getFavs().length>1?'s':'')],
    ['#cadeaux','🎁','Mes cadeaux',new Date().getDay()===5?'🎡 La roue tourne aujourd\'hui !':'Coins, bons et la roue'],['#fil','📰','Mon fil',nv?nv+' nouveauté'+(nv>1?'s':''):'Les nouveautés de mes boutiques']];
  return '<div class="ec-tiles">'+T.map(t=>'<a href="'+t[0]+'"><i>'+t[1]+'</i><b>'+t[2]+'</b><small'+(/!/.test(t[3])?' class="hot"':'')+'>'+esc(t[3])+'</small></a>').join('')+'</div>';}
function compteHook(h){const i=h.indexOf('</h1></div>');if(i<0)return h;
  // Simple : en haut la commande en cours et les 4 raccourcis ; le niveau et les badges sont dans « Mes cadeaux » ;
  // « Commande en 1 geste » passe juste avant les réglages, en bas.
  const b=(G().S.user?heroHTML():'')+liveHTML()+tuilesHTML();h=h.slice(0,i+11)+b+h.slice(i+11);
  const k=h.indexOf('<div class="moi-fin">');return k<0?h+expressHTML():h.slice(0,k)+expressHTML()+h.slice(k);}

/* ---------- 5. Le fil de mes boutiques ---------- */
function post(p){const g=G(),s=g.shopById(p.shop_id),fav=g.getFavs().includes(p.id),neuf=Date.now()-new Date(p.created_at)<3*864e5;
  return '<article class="ec-post"><a class="ec-ph" href="#boutique-'+esc(s.slug)+'">'+g.avatar(s,38)+'<span><b>'+esc(s.nom)+g.verifBadge(s)+'</b><small>'+(p.created_at?ago(p.created_at)+' · ':'')+esc(g.place(s))+'</small></span>'+(neuf?'<em>Nouveau</em>':'')+'</a>'+
    '<a class="ec-img" href="#produit-'+esc(p.id)+'">'+(p.photo?'<img src="'+esc(p.photo)+'" alt="'+esc(p.nom)+'" loading="lazy">':g.tile(p,320,140))+'<span class="ec-pz">'+g.F(g.prix(p))+'</span></a>'+
    '<div class="ec-acts"><button type="button" data-a="fav" data-id="'+esc(p.id)+'" aria-label="J\'aime">'+(fav?'❤️':'🤍')+'</button><a target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(p.nom+' – '+g.F(g.prix(p))+'\n'+g.prodUrl(p))+'" aria-label="Partager">📤</a>'+
    (p.stock>0?'<a class="ec-go" href="#produit-'+esc(p.id)+'">Commander</a>':'<span class="ec-go off">Épuisé</span>')+'</div>'+
    '<p><b>'+esc(p.nom)+'</b>'+(p.description?' '+esc(String(p.description).slice(0,140)):'')+'</p></article>';}
function vFil(){const g=G(),L=actives(),ids=new Set(L.map(s=>s.id));
  let h='<div class="wrap narrow"><div class="row">'+g.back('#compte')+'<h1 style="font-size:20px">Le fil de mes boutiques</h1></div>';
  if(!L.length){const top=(g.S.shops||[]).filter(s=>s.statut==='actif').sort((a,b)=>(b.vedette?1:0)-(a.vedette?1:0)).slice(0,6);
    return h+'<div class="card stack" style="text-align:center">'+gbe(90,'joie')+'<h2 style="font-size:18px">Ton fil est encore vide</h2><p class="muted" style="margin:0">Suis des boutiques : leurs nouveautés arriveront ici, en grand.</p></div>'+
      top.map(s=>'<div class="card row between"><a class="row" href="#boutique-'+esc(s.slug)+'" style="gap:10px;min-width:0;text-decoration:none;color:inherit">'+g.avatar(s,40)+'<b>'+esc(s.nom)+'</b></a><button type="button" class="btn btn-o btn-s" data-a="follow" data-id="'+s.id+'">🔔 Suivre</button></div>').join('')+'</div>';}
  const P=(g.S.products||[]).filter(p=>ids.has(p.shop_id)&&p.visible!==false).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))).slice(0,40);
  return h+(P.length?P.map(post).join(''):'<div class="card muted">Tes boutiques n\'ont pas encore publié d\'articles.</div>')+'</div>';}

/* ---------- 6. Mes cadeaux et la roue du vendredi ---------- */
const SEG=[[10,'#B8902F','#fff'],[20,'#E9D9A6','#0E3B30'],[30,'#0E7A55','#fff'],[50,'#F7F4EC','#0E3B30'],[100,'#8C6A2B','#fff'],[200,'#0E3B30','#E9D9A6']];
function roueSVG(){const R=100,pt=a=>[R+R*Math.sin(a*Math.PI/180),R-R*Math.cos(a*Math.PI/180)];
  return '<svg viewBox="0 0 200 200">'+SEG.map((s,i)=>{const a=pt(i*60),b=pt(i*60+60),m=i*60+30,tx=R+62*Math.sin(m*Math.PI/180),ty=R-62*Math.cos(m*Math.PI/180);
    return '<path d="M100 100L'+a[0].toFixed(1)+' '+a[1].toFixed(1)+'A100 100 0 0 1 '+b[0].toFixed(1)+' '+b[1].toFixed(1)+'Z" fill="'+s[1]+'" stroke="#0E3B30" stroke-width="3"/><text x="'+tx.toFixed(1)+'" y="'+ty.toFixed(1)+'" fill="'+s[2]+'" font-size="20" font-weight="800" text-anchor="middle" dominant-baseline="middle" transform="rotate('+m+' '+tx.toFixed(1)+' '+ty.toFixed(1)+')">'+s[0]+'</text>';}).join('')+
    '<circle cx="100" cy="100" r="18" fill="#E9D9A6" stroke="#0E3B30" stroke-width="4"/></svg>';}
function chargerCoins(){const g=G();if(!g.S.user||E.coins!==undefined)return;E.coins=null;g.sb.rpc('mes_coins').then(r=>{E.coins=r.data||{solde:0,bons:[]};g.render(true);},()=>{E.coins={solde:0,bons:[]};});}
function vCadeaux(){const g=G();chargerCoins();const c=E.coins,vend=new Date().getDay()===5,j=(5-new Date().getDay()+7)%7;
  const bons=((c&&c.bons)||g.lsGet('gbairai-bons',[])||[]).filter(b=>new Date(b.expire)>Date.now());
  const L=actives(),ids=new Set(L.map(s=>s.id)),promos=(g.S.products||[]).filter(p=>okProd(p)&&p.stock>0&&g.promoOn(p)&&(!L.length||ids.has(p.shop_id))).slice(0,6);
  let h='<div class="wrap narrow"><div class="row">'+g.back('#compte')+'<h1 style="font-size:20px">Mes cadeaux 🎁</h1></div>';
  h+=niveauHTML();
  h+='<a class="ec-coins" href="#coins"><div><small>MES COINS</small><b>🪙 '+(g.S.user?(c?fmt(c.solde):'…'):'0')+'</b><span>'+(g.S.user?'= '+(c?fmt(c.solde):'…')+' F de remise chez les boutiques qui acceptent':'Crée ton compte gratuit pour gagner des Coins à chaque achat')+'</span></div><em>›</em></a>';
  h+=bons.map(b=>{const s=g.shopById(b.shop_id);return '<div class="ec-bon"><b>-'+fmt(b.montant)+' F</b><div><span>'+esc(s?s.nom:'Boutique')+'</span><small>Code '+esc(b.code)+' · jusqu\'au '+new Date(b.expire).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})+'</small></div></div>';}).join('');
  h+=promos.map(p=>{const s=g.shopById(p.shop_id),pc=Math.round((1-p.prix/p.prix_barre)*100);return '<a class="ec-bon promo" href="#produit-'+esc(p.id)+'"><b>-'+pc+' %</b><div><span>'+esc(p.nom)+'</span><small>'+esc(s.nom)+' · '+g.F(g.prix(p))+'</small></div></a>';}).join('');
  if(!bons.length&&!promos.length)h+='<div class="card muted small">Pas encore de bon ni de promo chez tes boutiques. Suis plus de boutiques pour en recevoir.</div>';
  const res=E.roue;
  h+='<section class="ec-roue"><h2>🎡 La roue du vendredi</h2><p>Un tour gratuit chaque vendredi. Tout ce que tu gagnes va dans tes Coins.</p>'+
    '<div class="ec-wheel"><span class="ec-pin">▼</span><div class="ec-disc" id="ec-disc" style="transform:rotate('+(res&&res.deg||0)+'deg)">'+roueSVG()+'</div></div>'+
    (res&&res.msg?'<div class="ec-res">'+res.msg+'</div>':'')+
    (vend&&!(res&&res.fait)?'<button type="button" class="btn btn-o btn-block" data-a="ecRoue"'+(E.tourne?' disabled':'')+'>'+(E.tourne?'Ça tourne…':'Tourner la roue')+'</button>':vend?'':'<div class="ec-res off">Reviens '+(j===1?'demain':'dans '+j+' jours')+', vendredi, pour tourner la roue ! ⏳</div>')+
    '<small>Pour les clients qui ont déjà un achat confirmé. 1 tour par semaine.</small></section>';
  return h+'</div>';}
function tourner(){const g=G();if(E.tourne)return;
  if(!g.S.user){g.toast('Connecte-toi à ton compte pour tourner la roue');location.hash='compte';return;}
  E.tourne=true;g.render(true);
  const fin=(gain,msg)=>{const i=Math.max(0,SEG.findIndex(s=>s[0]===gain)),deg=360*6+(360-(i*60+30));const d=document.getElementById('ec-disc');
    if(d){d.style.transition='transform 4s cubic-bezier(.17,.67,.2,1)';d.style.transform='rotate('+deg+'deg)';}
    setTimeout(()=>{E.tourne=false;E.roue={deg:deg%360,msg,fait:1};if(gain){g.lsSet('gbairai-roue-gagne',1);try{g.tchin();}catch(e){}if(window.GBbonheur)GBbonheur.danse();}E.coins=undefined;g.render(true);},d?4200:0);};
  g.sb.rpc('roue_tourner').then(r=>{const d=r.data||{};
    if(r.error){E.tourne=false;E.roue={msg:'La roue arrive très bientôt !'};g.render(true);return;}
    if(d.ok)return fin(d.gain,'🎉 Bravo ! Tu as gagné <b>'+fmt(d.gain)+' Coins</b>.');
    if(d.raison==='deja'){E.tourne=false;E.roue={fait:1,msg:'Tu as déjà tourné cette semaine'+(d.gain?' (+'+fmt(d.gain)+' Coins)':'')+'. Reviens vendredi prochain !'};g.render(true);return;}
    E.tourne=false;E.roue={msg:{deja:'Tu as déjà tourné cette semaine'+(d.gain?' (+'+fmt(d.gain)+' Coins)':'')+'. Reviens vendredi prochain !',achat:'La roue s\'ouvre après ton premier achat confirmé par un vendeur. 🛍️',jour:'La roue tourne seulement le vendredi.',compte:'Connecte-toi à ton compte pour tourner la roue.'}[d.raison]||'Réessaie dans un moment.'};g.render(true);
  },()=>{E.tourne=false;E.roue={msg:'Pas de connexion. Réessaie.'};g.render(true);});}

/* ---------- 8. Gbê, l'assistant shopping ---------- */
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
function budget(q){const m=norm(q).replace(/(\d)[\s.](?=\d{3}\b)/g,'$1').match(/(\d+)\s*(k|mil|mille)?\b/g);if(!m)return 0;
  const v=m.map(x=>{const n=parseInt(x,10);return /k|mil/.test(x)?n*1000:n;}).filter(n=>n>=500);return v.length?Math.max.apply(null,v):0;}
function candidats(q){const g=G(),mots=norm(q).split(/[^a-z0-9]+/).filter(w=>w.length>2),b=budget(q);
  return (g.S.products||[]).filter(p=>okProd(p)&&p.stock>0).map(p=>{const s=g.shopById(p.shop_id),t=norm([p.nom,p.type,p.categorie,g.catName(p.categorie),p.description,s.nom,s.quartier,s.ville].join(' '));
    let sc=mots.reduce((a,w)=>a+(t.includes(w)?2:0),0);if(b&&g.prix(p)<=b)sc+=1;if(b&&g.prix(p)>b)sc-=3;if(s.verification==='verifie')sc+=.3;return [sc,p];})
    .sort((x,y)=>y[0]-x[0]);}
async function demander(q){const g=G();q=String(q||'').trim();if(!q||E.busy)return;
  E.chat.push({role:'client',texte:q});E.busy=true;g.render(true);
  const C=candidats(q),liste=C.slice(0,200).map(x=>x[1]),c=g.getClient();
  let rep=null;
  try{const r=await fetch('/api/ia',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'shopping',question:q,ville:c.adresse||'',historique:E.chat.slice(0,-1).slice(-6),
      produits:liste.map(p=>{const s=g.shopById(p.shop_id);return {id:p.id,nom:p.nom,prix:g.prix(p),rayon:g.catName(p.categorie),type:p.type||'',tailles:p.tailles||'',boutique:s.nom,ville:s.ville||'',quartier:s.quartier||'',verifiee:s.verification==='verifie',description:p.description||''};})})});
    const j=await r.json().catch(()=>({}));if(j&&j.ok&&j.data)rep={texte:j.data.reponse,ids:(j.data.produits||[]).filter(id=>g.prodById(id)).slice(0,6)};}catch(e){}
  if(!rep){const top=C.filter(x=>x[0]>=2).slice(0,6).map(x=>x[1].id);
    rep={texte:top.length?'Voici ce que j\'ai trouvé pour toi 👇':'Je n\'ai rien trouvé avec ces mots. Essaie autrement, par exemple « robe rouge 15 000 F ».',ids:top};}
  E.chat.push({role:'gbe',texte:rep.texte,ids:rep.ids});E.busy=false;g.render(true);
  setTimeout(()=>{const el=document.getElementById('ec-chat-fin');el&&el.scrollIntoView({behavior:'smooth',block:'end'});},60);}
function vGbe(){const g=G(),p=prenom();
  const IDEES=['Une tenue pour un mariage, 20 000 F max','Un cadeau pour maman','Des baskets pointure 42','Un téléphone pas cher'];
  let h='<div class="wrap narrow"><div class="row">'+g.back('#compte')+'<h1 class="row" style="font-size:20px;gap:6px">'+gbe(40,'joie')+'Demande à Gbê</h1></div><div class="ec-chat">';
  h+='<div class="ec-m gbe">Salut'+(p?' '+esc(p):'')+' ! Dis-moi ce que tu cherches, ton budget et ton quartier. Je fouille toutes les boutiques pour toi. 🛍️</div>';
  h+=E.chat.map(m=>'<div class="ec-m '+(m.role==='client'?'moi':'gbe')+'">'+esc(m.texte)+'</div>'+(m.ids&&m.ids.length?'<div class="ec-res-p">'+m.ids.map(id=>{const x=g.prodById(id),s=x&&g.shopById(x.shop_id);if(!x||!s)return '';
    return '<a href="#produit-'+esc(x.id)+'">'+(x.photo?'<img src="'+esc(x.photo)+'" alt="" loading="lazy">':'<span class="ph">🛍️</span>')+'<b>'+g.F(g.prix(x))+'</b><small>'+esc(x.nom)+'</small><small class="muted">'+esc(s.nom)+'</small></a>';}).join('')+'</div>':'')).join('');
  if(E.busy)h+='<div class="ec-m gbe">Je cherche… 🔎</div>';
  h+='<span id="ec-chat-fin"></span></div>';
  if(!E.chat.length)h+='<div class="ec-idees">'+IDEES.map(t=>'<button type="button" class="chip" data-a="ecIdee" data-t="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div>';
  h+='<form class="ec-ask" data-f="ecAsk"><input class="in" name="q" maxlength="300" placeholder="Écris à Gbê… ex. robe pour mariage 20 000 F" autocomplete="off"><button class="btn btn-o" type="submit"'+(E.busy?' disabled':'')+'>Envoyer</button></form></div>';
  return h;}

/* ---------- branchements ---------- */
function brancher(){
  const X=window.GBX,g=G();if(!g||!X||X.__ec)return false;
  if(!X.produit||!X.codeLine)return false;X.__ec=true;
  const wrap=(k,f)=>{const old=X[k];X[k]=function(){return f(old?old.apply(null,arguments):'',...arguments);};};
  const hook=(k,f)=>{const old=X[k];X[k]=h=>f(old?old(h):h);};
  hook('compte',compteHook);hook('favoris',favorisHook);
  wrap('route',(h,r)=>{if(h!=null&&h!=='')return h;if(r==='fil')return vFil();if(r==='cadeaux')return vCadeaux();if(r==='gbe')return vGbe();return null;});
  wrap('produit',(h,p,s)=>{envies();return produitHook(h,p,s);});
  wrap('codeLine',h=>h+ligneCommande());
  wrap('home',h=>{const b=baisses();if(!b.length)return h;return '<a class="ec-drop" href="#favoris">'+gbe(40,'joie')+'<span><b>📉 '+b.length+' de tes envies '+(b.length>1?'ont':'a')+' baissé de prix !</b><small>Va vite voir avant qu\'il n\'y en ait plus.</small></span></a>'+h;});
  X.btnCmd=()=>complet()?'⚡ Commander en 1 geste':'Commander sur WhatsApp';
  Object.assign(g.A,{
    ecBadge:t=>g.toast(t.dataset.t),
    ecEdit:()=>{E.edit=true;g.render(true);},
    ecRoue:tourner,
    ecIdee:t=>demander(t.dataset.t),
    ecTout:()=>{const n0=g.getCart().length;let k=0;g.getFavs().map(g.prodById).filter(p=>okProd(p)&&p.stock>0&&!(p.tailles&&p.tailles.trim())).forEach(p=>{if(!g.getCart().some(l=>l.pid===p.id)){g.addToCart(p.id);k++;}});
      g.toast(k?'Ajouté au panier':'Déjà dans ton panier');if(k||n0)location.hash='panier';}
  });
  Object.assign(g.FORMS,{
    ecExpress:d=>{const c=g.getClient();c.nom=String(d.nom||'').trim().slice(0,80);c.tel=String(d.tel||'').trim().slice(0,30);c.adresse=String(d.adresse||'').trim().slice(0,200);c.paie=PAIE.some(p=>p[0]===d.paie)?d.paie:'';
      g.lsSet('gbairai-client',c);E.edit=false;g.toast('C\'est noté ! Tu commandes maintenant en 1 geste ⚡');g.render(true);},
    ecAsk:(d,f)=>{demander(d.q);if(f&&f.q)f.q.value="";}
  });
  return true;
}
function demarrer(){if(!brancher())return false;const g=G();if(g.S.loaded)g.render(true);return true;}
const t=setInterval(()=>{if(window.GB&&window.GBX&&window.GBX.route&&demarrer())clearInterval(t);},150);
setTimeout(()=>clearInterval(t),15000);
})();
