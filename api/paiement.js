// Gbairai Market : paiement en ligne des offres (Pro, Vedette, Bannière) avec CinetPay.
// CinetPay accepte Orange Money, MTN MoMo, Moov Money, Wave et les cartes bancaires.
//  - GET                      : { actif } → le bouton « Payer en ligne » s'affiche seulement si tout est configuré
//  - POST { action:"init" }   : le vendeur connecté choisit l'offre et la durée → lien de paiement CinetPay
//  - POST { action:"check" }  : la page de retour demande où en est le paiement
//  - POST de CinetPay (cpm_trans_id) : notification de paiement → on vérifie chez CinetPay puis on active l'offre
// Le prix est toujours recalculé ici depuis les Paramètres (jamais celui envoyé par le téléphone).
// À mettre dans Vercel : CINETPAY_APIKEY, CINETPAY_SITE_ID et SUPABASE_SERVICE_ROLE_KEY (ne les envoyez à personne).
const URL_SB = process.env.SUPABASE_URL || 'https://wrowhozasjjszslrttts.supabase.co';
const ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_Zd44JPlJpkZFi7q_LLD-Mg_MjAI3YE1';
const SR = process.env.SUPABASE_SERVICE_ROLE_KEY;
const APIKEY = process.env.CINETPAY_APIKEY;
const SITE = process.env.CINETPAY_SITE_ID;
const CP = 'https://api-checkout.cinetpay.com/v2/payment';
const OFFRES = { pro: ['prix_pro', 'mois', 'Formule Pro'], vedette: ['prix_vedette', 'semaine', 'Mise en vedette'], banniere: ['prix_banniere', 'semaine', 'Bannière publicitaire'] };
const DUREES = [1, 2, 3, 4, 6, 12];
const TID = /^GB[A-Z0-9]{10,30}$/;

function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }
const actif = () => !!(APIKEY && SITE && SR);
const H = (extra) => Object.assign({ apikey: SR, Authorization: 'Bearer ' + SR }, extra || {});
async function rest(path, opt) {
  const r = await fetch(URL_SB + '/rest/v1/' + path, Object.assign({ headers: H({ 'Content-Type': 'application/json', Prefer: 'return=representation' }) }, opt || {}));
  if (!r.ok) throw new Error('db ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const prixDe = v => { const n = parseInt(String(v == null ? '' : v).replace(/\D/g, ''), 10); return n > 0 ? n : 0; };
const nouveauTid = () => 'GB' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 8).toUpperCase();
function origine(req) {
  const h = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  return /^[a-z0-9.-]+(:\d+)?$/i.test(h) ? 'https://' + h : 'https://gbairai-market.vercel.app';
}

async function verifier(tid) {
  const rows = await rest('payments?transaction_id=eq.' + encodeURIComponent(tid) + '&select=id,montant,statut,type,duree');
  const p = rows && rows[0]; if (!p) return { statut: 'inconnu' };
  if (p.statut === 'valide' || p.statut === 'echoue') return { statut: p.statut, type: p.type, duree: p.duree };
  const r = await fetch(CP + '/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apikey: APIKEY, site_id: SITE, transaction_id: tid }) });
  const j = await r.json().catch(() => ({})); const d = j.data || {};
  if (d.status === 'ACCEPTED' && Number(d.amount) >= p.montant && (!d.currency || d.currency === 'XOF')) {
    await rest('payments?id=eq.' + p.id, { method: 'PATCH', body: JSON.stringify({ reference: String(d.operator_id || d.payment_method || 'CinetPay').slice(0, 80) }) });
    await rest('rpc/activer_offre', { method: 'POST', body: JSON.stringify({ pid: p.id }) });
    return { statut: 'valide', type: p.type, duree: p.duree };
  }
  if (d.status === 'REFUSED') {
    await rest('payments?id=eq.' + p.id + '&statut=eq.en_ligne', { method: 'PATCH', body: JSON.stringify({ statut: 'echoue', note_admin: 'Paiement en ligne refusé ou annulé.' }) });
    return { statut: 'echoue', type: p.type, duree: p.duree };
  }
  return { statut: 'en_cours', type: p.type, duree: p.duree };
}

module.exports = async (req, res) => {
  if (req.method === 'GET') return send(res, 200, { actif: actif() });
  if (req.method !== 'POST') return send(res, 405, { error: 'Méthode non autorisée' });
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = Object.fromEntries(new URLSearchParams(b)); } } b = b || {};
  if (!actif()) return send(res, 200, { ok: false, actif: false, error: 'Le paiement en ligne n\'est pas encore activé.' });

  try {
    // Notification envoyée par CinetPay
    if (b.cpm_trans_id) {
      const tid = String(b.cpm_trans_id);
      if (TID.test(tid) && String(b.cpm_site_id || SITE) === String(SITE)) await verifier(tid);
      return send(res, 200, { ok: true });
    }
    if (b.action === 'check') {
      const tid = String(b.tid || ''); if (!TID.test(tid)) return send(res, 400, { error: 'Paiement inconnu.' });
      return send(res, 200, Object.assign({ ok: true }, await verifier(tid)));
    }
    if (b.action !== 'init') return send(res, 400, { error: 'Demande invalide.' });

    const auth = String(req.headers.authorization || '');
    if (!/^Bearer .+/.test(auth)) return send(res, 401, { error: 'Connectez-vous.' });
    const u = await fetch(URL_SB + '/auth/v1/user', { headers: { apikey: ANON, Authorization: auth } }).catch(() => null);
    if (!u || !u.ok) return send(res, 401, { error: 'Session expirée, reconnectez-vous.' });
    const user = await u.json();
    const type = String(b.type), duree = parseInt(b.duree, 10);
    if (!OFFRES[type] || !DUREES.includes(duree)) return send(res, 400, { error: 'Offre ou durée invalide.' });
    const shops = await rest('shops?owner=eq.' + encodeURIComponent(user.id) + '&select=id,nom,whatsapp,email,ville&limit=1');
    const s = shops && shops[0]; if (!s) return send(res, 403, { error: 'Aucune boutique sur ce compte.' });
    const st = (await rest('settings?id=eq.1&select=' + OFFRES[type][0]))[0] || {};
    const unit = prixDe(st[OFFRES[type][0]]); if (!unit) return send(res, 400, { error: 'Le prix de cette offre n\'est pas encore fixé.' });
    const montant = Math.ceil(unit * duree / 5) * 5; // CinetPay : montant multiple de 5
    const tid = nouveauTid(), o = origine(req);
    await rest('payments', { method: 'POST', body: JSON.stringify({ shop_id: s.id, type, duree, montant, operateur: 'cinetpay', telephone: String(s.whatsapp || '').slice(0, 30), reference: '', statut: 'en_ligne', transaction_id: tid }) });
    const tel = String(s.whatsapp || '').replace(/\D/g, '').replace(/^225/, '');
    const r = await fetch(CP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      apikey: APIKEY, site_id: SITE, transaction_id: tid, amount: montant, currency: 'XOF',
      description: (OFFRES[type][2] + ' ' + duree + ' ' + OFFRES[type][1] + ' - ' + s.nom).replace(/[^\w\sÀ-ÿ-]/g, '').slice(0, 80),
      notify_url: o + '/api/paiement', return_url: o + '/#paye-' + tid, channels: 'ALL', lang: 'fr', metadata: s.id,
      customer_id: s.id, customer_name: String(s.nom || 'Vendeur').slice(0, 40), customer_surname: 'Gbairai',
      customer_phone_number: tel ? '+225' + tel : '', customer_email: s.email || 'vendeur@gbairai.app',
      customer_address: String(s.ville || 'Abidjan'), customer_city: String(s.ville || 'Abidjan'), customer_country: 'CI', customer_state: 'CI', customer_zip_code: '00225',
    }) });
    const j = await r.json().catch(() => ({}));
    if (!j.data || !j.data.payment_url) {
      await rest('payments?transaction_id=eq.' + tid, { method: 'PATCH', body: JSON.stringify({ statut: 'echoue', note_admin: 'CinetPay : ' + String(j.message || j.description || 'erreur').slice(0, 150) }) });
      return send(res, 502, { error: 'CinetPay ne répond pas pour le moment. Réessayez.' });
    }
    return send(res, 200, { ok: true, url: j.data.payment_url, tid, montant });
  } catch (e) {
    return send(res, 500, { error: 'Erreur du serveur. Réessayez.' });
  }
};
