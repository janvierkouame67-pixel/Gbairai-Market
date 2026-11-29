/* Gbairai Market : paiement en ligne des offres avec CinetPay (29 nov. 2026).
   - Espace vendeur › Abonnement : bouton « Payer maintenant » (Orange Money, MTN, Moov, Wave, carte)
   - Page de retour #paye-<transaction> : Gbê attend la confirmation, puis l'offre est active
   Le bouton n'apparaît que si le serveur dit que CinetPay est configuré (api/paiement.js). */
(function(){
'use strict';
const G=()=>window.GB;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const gbe=(n,m)=>window.GBbonheur?GBbonheur.gbe(n,m):'';
const P={on:null,busy:false,res:{},essais:{}};
const NOMS={pro:'Formule Pro',vedette:'Mise en vedette',banniere:'Bannière publicitaire'};

function etat(){if(P.on!==null)return;P.on=false;fetch('/api/paiement').then(r=>r.json()).then(j=>{P.on=!!(j&&j.actif);if(P.on)G().render(true);},()=>{});}
function bloc(s,t,d,tot,pr){etat();if(!P.on)return '';const g=G();
  return '<section class="py-online"><div class="py-on-t"><b>💳 Payer maintenant</b><span>'+esc(pr[2])+' · '+d+' '+esc(pr[1])+(d>1&&pr[1]==='semaine'?'s':'')+'</span></div>'+
    '<div class="py-on-m"><span>Total</span><b>'+g.F(tot)+'</b></div>'+
    '<div class="py-on-ops"><i style="background:#FF7900">Orange</i><i style="background:#FFCC00;color:#2A1608">MTN</i><i style="background:#0066B3">Moov</i><i style="background:#1DC8F2;color:#2A1608">Wave</i><i style="background:#2A1608">Carte</i></div>'+
    '<button type="button" class="btn btn-g btn-block" data-a="payEnLigne" data-t="'+esc(t)+'" data-d="'+d+'"'+(P.busy?' disabled':'')+'>'+(P.busy?'Ouverture du paiement…':'Payer '+g.F(tot)+' maintenant')+'</button>'+
    '<small>Paiement sécurisé par CinetPay. Votre offre s\'active toute seule, sans attendre l\'administrateur.</small></section>';}
async function lancer(t){const g=G();if(P.busy)return;P.busy=true;g.render(true);
  try{const h={'Content-Type':'application/json'};if(g.S.token)h.Authorization='Bearer '+g.S.token;else{const x=await g.sb.auth.getSession();const tk=x&&x.data&&x.data.session&&x.data.session.access_token;if(tk)h.Authorization='Bearer '+tk;}
    const r=await fetch('/api/paiement',{method:'POST',headers:h,body:JSON.stringify({action:'init',type:t.dataset.t,duree:+t.dataset.d})});
    const j=await r.json().catch(()=>({}));if(!j.ok||!j.url)throw new Error(j.error||'Le paiement ne s\'ouvre pas. Réessayez.');
    location.href=j.url;}
  catch(e){P.busy=false;g.toast(e.message||'Pas de connexion internet');g.render(true);}}
function verifier(tid){const g=G();P.essais[tid]=(P.essais[tid]||0)+1;
  fetch('/api/paiement',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'check',tid})}).then(r=>r.json()).then(j=>{
    P.res[tid]=j||{};if(j&&j.statut==='valide'){try{g.tchin();}catch(e){}if(window.GBbonheur)GBbonheur.danse();g.loadAll&&g.loadAll();}
    g.render(true);if(j&&j.statut==='en_cours'&&P.essais[tid]<20)setTimeout(()=>{if(location.hash==='#paye-'+tid)verifier(tid);},4000);
  },()=>{P.res[tid]={statut:'reseau'};g.render(true);});}
function vPaye(tid){const g=G();if(!/^GB[A-Z0-9]{10,30}$/.test(tid))return null;
  if(!P.res[tid]){P.res[tid]={statut:'attente'};verifier(tid);}
  const r=P.res[tid],off=NOMS[r.type]||'Votre offre';
  const M={valide:['joie','Paiement réussi ! 🎉',off+' est activée. Merci pour votre confiance !'],echoue:['dort','Paiement non abouti','Rien n\'a été prélevé, ou le paiement a été annulé. Vous pouvez réessayer.'],
    reseau:['clin','Pas de connexion','Vérifiez votre internet. Si vous avez payé, l\'offre s\'activera toute seule.'],inconnu:['clin','Paiement introuvable','Contactez le support si vous avez été débité.']}[r.statut]||
    ['clin','Vérification du paiement…','On attend la confirmation de l\'opérateur. Ne fermez pas cette page.'];
  return '<div class="wrap narrow"><div class="card stack py-retour" style="text-align:center;align-items:center">'+gbe(110,M[0])+'<h1 style="font-size:24px">'+M[1]+'</h1><p class="muted" style="margin:0">'+M[2]+'</p>'+
    (r.statut==='en_cours'||r.statut==='attente'?'<div class="py-spin"></div>':'')+
    '<a class="btn btn-o btn-block" href="#vendeur">Retour à mon espace vendeur</a></div></div>';}

function brancher(){const X=window.GBX,g=G();if(!g||!X||X.__py)return false;X.__py=true;
  const wrap=(k,f)=>{const old=X[k];X[k]=function(){return f(old?old.apply(null,arguments):'',...arguments);};};
  wrap('route',(h,r)=>{if(h!=null&&h!=='')return h;if(r&&r.startsWith('paye-')){const v=vPaye(r.slice(5));if(v)return v;}return null;});
  X.payEnLigne=bloc;X.payEnLigneOn=()=>{etat();return !!P.on;};
  Object.assign(g.A,{payEnLigne:lancer});
  return true;}
const t=setInterval(()=>{if(window.GB&&window.GBX&&window.GBX.route&&brancher()){clearInterval(t);const g=G();if(g.S.loaded)g.render(true);}},150);
setTimeout(()=>clearInterval(t),15000);
})();
