// Tiko Wallet — i18n motoru
// Türkçe kaynak metinleri çalışma anında çevirir; dinamik içeriği izler.
import DICT_A from './dict-a.js';
import DICT_B from './dict-b.js';
import DICT_C from './dict-c.js';
import DICT_D from './dict-d.js';
import DICT_ZH from './dict-zh.js';
import DICT_APP from './dict-app.js';
import DICT_APP2 from './dict-app2.js';
import DICT_ADMIN from './dict-admin.js';

export const LANGS = [
  { code: 'tr', label: 'Türkçe', dir: 'ltr' },
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'hi', label: 'हिन्दी', dir: 'ltr' },
  { code: 'zh', label: '中文', dir: 'ltr' }
];
const CODES = LANGS.map((l) => l.code);
const DICT = Object.assign({}, DICT_A, DICT_B, DICT_C, DICT_D, DICT_APP, DICT_APP2, DICT_ADMIN);
const STORE_KEY = 'tiko.lang';

function detectLang() {
  let saved = '';
  try { saved = localStorage.getItem(STORE_KEY) || ''; } catch {}
  if (CODES.includes(saved)) return saved;
  const nav = ((typeof navigator !== 'undefined' && navigator.language) || 'tr').toLowerCase();
  const base = nav.split('-')[0];
  if (base === 'tr') return 'tr';
  if (CODES.includes(base)) return base;
  if (nav.startsWith('ar')) return 'ar';
  if (nav.startsWith('hi')) return 'hi';
  return 'tr';
}

let lang = detectLang();

export function getLang() { return lang; }

export function t(text) {
  if (text == null) return text;
  const src = String(text);
  if (lang === 'tr') return src;
  const key = src.trim();
  const entry = DICT[key];
  if (lang === 'zh') {
    const zh = DICT_ZH[key] || (entry && entry.zh);
    if (zh) {
      const lead = src.match(/^\s*/)[0];
      const trail = src.match(/\s*$/)[0];
      return lead + zh + trail;
    }
  }
  if (entry && entry[lang]) {
    const lead = src.match(/^\s*/)[0];
    const trail = src.match(/\s*$/)[0];
    return lead + entry[lang] + trail;
  }
  const dyn = translateDynamic(key);
  if (dyn != null) {
    const lead = src.match(/^\s*/)[0];
    const trail = src.match(/\s*$/)[0];
    return lead + dyn + trail;
  }
  return src;
}

// Zaman ve sayı kalıpları (dinamik metinler)
const TIME_UNITS = {
  dk: { en: 'min', de: 'Min.', fr: 'min', ar: 'د', hi: 'मि', zh: '分钟' },
  sa: { en: 'h', de: 'Std.', fr: 'h', ar: 'س', hi: 'घं', zh: '小时' },
  gün: { en: 'd', de: 'T.', fr: 'j', ar: 'ي', hi: 'दिन', zh: '天' },
  hafta: { en: 'w', de: 'Wo.', fr: 'sem.', ar: 'أسبوع', hi: 'सप्ताह', zh: '周' },
  ay: { en: 'mo', de: 'Mon.', fr: 'mois', ar: 'شهر', hi: 'माह', zh: '个月' },
  yıl: { en: 'y', de: 'J.', fr: 'an', ar: 'سنة', hi: 'वर्ष', zh: '年' }
};
const AGO = { en: 'ago', de: '', fr: '', ar: '', hi: 'पहले' };
const AGO_PREFIX = { fr: 'il y a', de: 'vor', ar: 'قبل', en: null, hi: null };

function translateDynamic(s) {
  if (lang === 'tr') return null;
  let m = s.match(/^(\d[\d.,]*)\s*(dk|sa|gün|hafta|ay|yıl)\s*önce$/);
  if (m) {
    const n = m[1], u = TIME_UNITS[m[2]][lang];
    if (lang === 'zh') return `${n}${u}前`;
    const pre = AGO_PREFIX[lang];
    if (pre) return `${pre} ${n} ${u}`;
    return `${n} ${u} ${AGO[lang]}`;
  }
  m = s.match(/^(\d[\d.,]*)\s*kelime$/);
  if (m) {
    const n = m[1];
    if (lang === 'ar') return `${n} كلمة`;
    if (lang === 'hi') return `${n} शब्द`;
    if (lang === 'zh') return `${n} 个单词`;
    if (lang === 'de') return `${n} Wörter`;
    if (lang === 'fr') return `${n} mots`;
    return `${n} words`;
  }
  m = s.match(/^(\d[\d.,]*)\s*saniye$/);
  if (m) {
    const n = m[1];
    return { en: `${n} seconds`, de: `${n} Sekunden`, fr: `${n} secondes`, ar: `${n} ثانية`, hi: `${n} सेकंड`, zh: `${n} 秒` }[lang];
  }
  m = s.match(/^(\d[\d.,]*)\s*varlık$/);
  if (m) {
    const n = m[1];
    return { en: `${n} assets`, de: `${n} Werte`, fr: `${n} actifs`, ar: `${n} أصلًا`, hi: `${n} संपत्तियाँ`, zh: `${n} 个资产` }[lang];
  }
  m = s.match(/^(\d[\d.,]*)\s*kayıt$/);
  if (m) {
    const n = m[1];
    return { en: `${n} records`, de: `${n} Einträge`, fr: `${n} entrées`, ar: `${n} سجل`, hi: `${n} रिकॉर्ड`, zh: `${n} 条记录` }[lang];
  }
  m = s.match(/^(\S.*?)\s·\s*(\d+)\s*gün$/);
  if (m) {
    const who = m[1], n = m[2];
    const u = { en: 'd', de: 'T.', fr: 'j', ar: 'ي', hi: 'दिन', zh: '天' }[lang];
    return `${who} · ${n}${u === 'दिन' || u === '天' ? ' ' : ''}${u}`;
  }
  m = s.match(/^(\S.*?)\s·\szincirde$/);
  if (m) {
    return `${m[1]} · ` + { en: 'on-chain', de: 'on-chain', fr: 'on-chain', ar: 'على الشبكة', hi: 'चेन पर', zh: '链上' }[lang];
  }
  m = s.match(/^(\d+)\s*gün$/);
  if (m) {
    const n = m[1];
    const u = { en: 'd', de: 'T.', fr: 'j', ar: 'ي', hi: 'दिन', zh: '天' }[lang];
    return `${n}${u === 'दिन' || u === '天' ? ' ' : ''}${u}`;
  }
  m = s.match(/^(\S.*?)\s·\s*tetiklendi$/);
  if (m) {
    return `${m[1]} · ` + { en: 'triggered', de: 'ausgelöst', fr: 'déclenché', ar: 'تم التنشيط', hi: 'ट्रिगर हुआ', zh: '已触发' }[lang];
  }
  m = s.match(/^(\S.*?)\s·\s*topluluk üyesi$/);
  if (m) {
    return `${m[1]} · ` + { en: 'community member', de: 'Community-Mitglied', fr: 'membre de la communauté', ar: 'عضو المجتمع', hi: 'समुदाय सदस्य', zh: '社区成员' }[lang];
  }
  m = s.match(/^Gönderilecek varlık · ([\d.,]+) SOL var$/);
  if (m) {
    const n = m[1];
    return { en: `Sending asset · ${n} SOL available`, de: `Zu sendender Wert · ${n} SOL vorhanden`, fr: `Actif à envoyer · ${n} SOL disponibles`, ar: `الأصل المرسل · ${n} SOL متاحة`, hi: `भेजी जाने वाली संपत्ति · ${n} SOL उपलब्ध`, zh: `将发送的资产 · 可用 ${n} SOL` }[lang];
  }
  m = s.match(/^(\d[\d.,]*)\s*kelime\s*kaldı$/);
  if (m) {
    const n = m[1];
    return { en: `${n} words left`, de: `${n} Wörter übrig`, fr: `${n} mots restants`, ar: `بقي ${n} كلمة`, hi: `${n} शब्द शेष`, zh: `还剩 ${n} 个单词` }[lang];
  }
  // "Miktar (SOL)" gibi birim etiketleri
  m = s.match(/^Miktar \((.+)\)$/);
  if (m) {
    return { en: `Amount (${m[1]})`, de: `Menge (${m[1]})`, fr: `Montant (${m[1]})`, ar: `المبلغ (${m[1]})`, hi: `मात्रा (${m[1]})`, zh: `数量（${m[1]}）` }[lang];
  }
  // Sayaçlar: "Üyeler (12)", "Paylaşımlar (3)", "Kullanıcılar (5)"
  m = s.match(/^(Üyeler|Paylaşımlar|Kullanıcılar|Beğeniler) \((\d+)\)$/);
  if (m) {
    const label = { 'Üyeler': { en: 'Members', de: 'Mitglieder', fr: 'Membres', ar: 'الأعضاء', hi: 'सदस्य', zh: '成员' },
      'Paylaşımlar': { en: 'Posts', de: 'Beiträge', fr: 'Publications', ar: 'المنشورات', hi: 'पोस्ट', zh: '帖子' },
      'Kullanıcılar': { en: 'Users', de: 'Benutzer', fr: 'Utilisateurs', ar: 'المستخدمون', hi: 'उपयोगकर्ता', zh: '用户' },
      'Beğeniler': { en: 'Likes', de: 'Likes', fr: "J'aime", ar: 'الإعجابات', hi: 'पसंद', zh: '点赞数' } }[m[1]][lang];
    return lang === 'zh' ? `${label}（${m[2]}）` : `${label} (${m[2]})`;
  }
  // Sheet başlıkları: "Gönder · BTC", "Al · ETH", "Sat · SOL"
  m = s.match(/^(Gönder|Al|Sat) · (.+)$/);
  if (m) {
    const verb = { 'Gönder': { en: 'Send', de: 'Senden', fr: 'Envoyer', ar: 'إرسال', hi: 'भेजें', zh: '发送' },
      'Al': { en: 'Buy', de: 'Kaufen', fr: 'Acheter', ar: 'شراء', hi: 'खरीदें', zh: '买入' },
      'Sat': { en: 'Sell', de: 'Verkaufen', fr: 'Vendre', ar: 'بيع', hi: 'बेचें', zh: '卖出' } }[m[1]][lang];
    return `${verb} · ${m[2]}`;
  }
  // "Gönderilecek varlık · 1.5 SOL var"
  m = s.match(/^Gönderilecek varlık · ([\d.,]+) (\S+) var$/);
  if (m) {
    return { en: `Sending asset · ${m[1]} ${m[2]} available`, de: `Zu sendender Wert · ${m[1]} ${m[2]} vorhanden`, fr: `Actif à envoyer · ${m[1]} ${m[2]} disponibles`, ar: `الأصل المرسل · ${m[1]} ${m[2]} متاحة`, hi: `भेजी जाने वाली संपत्ति · ${m[1]} ${m[2]} उपलब्ध`, zh: `将发送的资产 · 可用 ${m[1]} ${m[2]}` }[lang];
  }
  // "Mevcut: 1.5 SOL. İşlem ücreti ~0.000005 SOL."
  m = s.match(/^Mevcut: (.+?)\. (Gaz ücreti ağdan alınır\.|İşlem ücreti ~0\.000005 SOL\.)$/);
  if (m) {
    const head = { en: 'Available', de: 'Verfügbar', fr: 'Disponible', ar: 'المتاح', hi: 'उपलब्ध', zh: '可用' }[lang];
    return `${head}: ${m[1]}. ${t(m[2])}`;
  }
  // "Kullanılabilir: 1.5 SOL · Rota: Jupiter · Solana"
  m = s.match(/^Kullanılabilir: (.+?) · Rota: (.+)$/);
  if (m) {
    const head = { en: 'Available', de: 'Verfügbar', fr: 'Disponible', ar: 'المتاح', hi: 'उपलब्ध', zh: '可用' }[lang];
    const route = { en: 'Route', de: 'Route', fr: 'Itinéraire', ar: 'المسار', hi: 'रूट', zh: '路径' }[lang];
    return `${head}: ${m[1]} · ${route}: ${m[2]}`;
  }
  // "Mevcut mSOL: 1.5. İşlem ücreti ~0.000005 SOL."
  m = s.match(/^Mevcut mSOL: (.+?)\. İşlem ücreti ~0\.000005 SOL\.$/);
  if (m) {
    const head = { en: 'Current mSOL', de: 'Aktuelles mSOL', fr: 'mSOL actuel', ar: 'mSOL الحالي', hi: 'मौजूदा mSOL', zh: '当前 mSOL' }[lang];
    return `${head}: ${m[1]}. ${t('İşlem ücreti ~0.000005 SOL.')}`;
  }
  // "Topluluğa katıldın, Ali"
  m = s.match(/^Topluluğa katıldın, (.+)$/);
  if (m) {
    return { en: `You joined the community, ${m[1]}`, de: `Du bist der Community beigetreten, ${m[1]}`, fr: `Vous avez rejoint la communauté, ${m[1]}`, ar: `انضممت إلى المجتمع، ${m[1]}`, hi: `आप समुदाय से जुड़ गए, ${m[1]}`, zh: `你已加入社区，${m[1]}` }[lang];
  }
  // "BTC için alarm kuruldu."
  m = s.match(/^(.+) için alarm kuruldu\.$/);
  if (m) {
    return { en: `Price alert set for ${m[1]}.`, de: `Preisalarm für ${m[1]} eingerichtet.`, fr: `Alerte de prix définie pour ${m[1]}.`, ar: `تم ضبط تنبيه سعر لـ ${m[1]}.`, hi: `${m[1]} के लिए मूल्य अलर्ट सेट हुआ।`, zh: `已为 ${m[1]} 设置价格提醒。` }[lang];
  }
  // "Ali yayınlandı — karttan X, Telegram veya WhatsApp'ta paylaş"
  m = s.match(/^(.+) yayınlandı — karttan X, Telegram veya WhatsApp'ta paylaş$/);
  if (m) {
    return { en: `${m[1]} published — share it from the card on X, Telegram or WhatsApp`, de: `${m[1]} veröffentlicht — teile es über die Karte auf X, Telegram oder WhatsApp`, fr: `${m[1]} publié — partagez-le depuis la carte sur X, Telegram ou WhatsApp`, ar: `${m[1]} نُشر — شاركه من البطاقة على X أو Telegram أو WhatsApp`, hi: `${m[1]} प्रकाशित — कार्ड से X, Telegram या WhatsApp पर साझा करें`, zh: `${m[1]} 已发布 — 可从卡片分享到 X、Telegram 或 WhatsApp` }[lang];
  }
  // "Yatırımın geldi: 1 SOL. Varlıklarım ekranında güncel bakiyen görünüyor."
  m = s.match(/^Yatırımın geldi: (.+?)\. Varlıklarım ekranında güncel bakiyen görünüyor\.$/);
  if (m) {
    return { en: `Your deposit arrived: ${m[1]}. Your updated balance is on the Assets screen.`, de: `Deine Einzahlung ist da: ${m[1]}. Das aktualisierte Guthaben siehst du unter Assets.`, fr: `Votre dépôt est arrivé : ${m[1]}. Votre solde à jour est sur l'écran Actifs.`, ar: `وصل إيداعك: ${m[1]}. رصيدك المحدث في شاشة الأصول.`, hi: `आपकी जमा राशि आ गई: ${m[1]}. अपडेटेड बैलेंस संपत्ति स्क्रीन पर है।`, zh: `你的充值已到账：${m[1]}。最新余额在“资产”页面。` }[lang];
  }
  // "X · token · takipçi"
  m = s.match(/^(.+?) · token · takipçi$/);
  if (m) {
    return { en: `${m[1]} · token · followers`, de: `${m[1]} · Token · Follower`, fr: `${m[1]} · token · abonnés`, ar: `${m[1]} · رمز · متابعون`, hi: `${m[1]} · टोकन · फ़ॉलोअर`, zh: `${m[1]} · 代币 · 关注者` }[lang];
  }
  // "($TIKO) Solana'da gerçek token olarak çıktı. Mint: ..."
  m = s.match(/^\((\$?[^)]+)\) Solana'da gerçek token olarak çıktı\. Mint: (.+)$/);
  if (m) {
    return { en: `(${m[1]}) launched as a real token on Solana. Mint: ${m[2]}`, de: `(${m[1]}) ist als echter Token auf Solana gestartet. Mint: ${m[2]}`, fr: `(${m[1]}) a été lancé comme vrai token sur Solana. Mint : ${m[2]}`, ar: `(${m[1]}) صدر كرمز حقيقي على Solana. Mint: ${m[2]}`, hi: `(${m[1]}) Solana पर असली टोकन के रूप में लॉन्च हुआ। Mint: ${m[2]}`, zh: `(${m[1]}) 已作为真实代币在 Solana 上线。Mint：${m[2]}` }[lang];
  }
  // "($TIKO) · Tiko Wallet topluluğunda ..."
  m = s.match(/^\((\$?[^)]+)\) · Tiko Wallet topluluğunda ?(.*)$/);
  if (m) {
    const tail = m[2] ? ` ${m[2]}` : '';
    return { en: `(${m[1]}) · in the Tiko Wallet community${tail}`, de: `(${m[1]}) · in der Tiko-Wallet-Community${tail}`, fr: `(${m[1]}) · dans la communauté Tiko Wallet${tail}`, ar: `(${m[1]}) · في مجتمع Tiko Wallet${tail}`, hi: `(${m[1]}) · Tiko Wallet समुदाय में${tail}`, zh: `(${m[1]}) · 在 Tiko Wallet 社区${tail}` }[lang];
  }
  // "Çok fazla deneme. 30 saniye bekle."
  m = s.match(/^Çok fazla deneme\. (\d+) saniye bekle\.$/);
  if (m) {
    return { en: `Too many attempts. Wait ${m[1]} seconds.`, de: `Zu viele Versuche. Warte ${m[1]} Sekunden.`, fr: `Trop de tentatives. Attendez ${m[1]} secondes.`, ar: `محاولات كثيرة. انتظر ${m[1]} ثانية.`, hi: `बहुत अधिक प्रयास। ${m[1]} सेकंड रुकें।`, zh: `尝试次数过多。请等待 ${m[1]} 秒。` }[lang];
  }
  // "Kurtarma kodu kullanıldı — kalan: 2"
  m = s.match(/^Kurtarma kodu kullanıldı — kalan: (\d+)$/);
  if (m) {
    return { en: `Recovery code used — remaining: ${m[1]}`, de: `Wiederherstellungscode verwendet — verbleibend: ${m[1]}`, fr: `Code de récupération utilisé — restants : ${m[1]}`, ar: `استُخدم رمز الاستعادة — المتبقي: ${m[1]}`, hi: `रिकवरी कोड उपयोग हुआ — शेष: ${m[1]}`, zh: `恢复码已使用 — 剩余：${m[1]}` }[lang];
  }
  // "Yeni fiyat: 12,5" / "Yeni arz: 1000" / "Yeni değişim %: 2,4"
  m = s.match(/^Yeni (fiyat|arz|değişim %): (.+)$/);
  if (m) {
    const label = { 'fiyat': { en: 'New price', de: 'Neuer Preis', fr: 'Nouveau prix', ar: 'السعر الجديد', hi: 'नई कीमत', zh: '新价格' },
      'arz': { en: 'New supply', de: 'Neue Menge', fr: 'Nouvelle offre', ar: 'العرض الجديد', hi: 'नई आपूर्ति', zh: '新供应量' },
      'değişim %': { en: 'New change %', de: 'Neue Veränderung %', fr: 'Nouvelle variation %', ar: 'التغير الجديد %', hi: 'नया बदलाव %', zh: '新涨跌幅' } }[m[1]][lang];
    return `${label}: ${m[2]}`;
  }
  // İşlem sonucu bildirimleri: "Onaylandı: 5x1a…", "Stake gönderildi: 8f2c…"
  m = s.match(/^(Onaylandı|Geri alındı|Stake gönderildi|Takas gönderildi): (.+)$/);
  if (m) {
    const label = { 'Onaylandı': { en: 'Confirmed', de: 'Bestätigt', fr: 'Confirmé', ar: 'تم التأكيد', hi: 'पुष्टि हुई', zh: '已确认' },
      'Geri alındı': { en: 'Redeemed', de: 'Zurückgeholt', fr: 'Récupéré', ar: 'تم الاسترجاع', hi: 'वापस लिया गया', zh: '已换回' },
      'Stake gönderildi': { en: 'Stake sent', de: 'Stake gesendet', fr: 'Stake envoyé', ar: 'أُرسل الرهن', hi: 'स्टेक भेजा गया', zh: '质押已发送' },
      'Takas gönderildi': { en: 'Swap sent', de: 'Swap gesendet', fr: 'Échange envoyé', ar: 'أُرسلت المقايضة', hi: 'स्वैप भेजा गया', zh: '兑换已发送' } }[m[1]][lang];
    return lang === 'zh' ? `${label}：${m[2]}` : `${label}: ${m[2]}`;
  }
  // Toplulukta otomatik paylaşılan token duyurusu
  m = s.match(/^(.+?) \((\$?[A-Za-z0-9]+)\) tokenını toplulukta yayınladım\. (.+?) arz, ilk fiyat (.+?)\. Destek olmak ister misin\?$/);
  if (m) {
    return { en: `${m[1]} (${m[2]}) token published in the community. Supply ${m[3]}, initial price ${m[4]}. Want to support it?`, de: `${m[1]} (${m[2]}) Token in der Community veröffentlicht. Menge ${m[3]}, Startpreis ${m[4]}. Möchtest du unterstützen?`, fr: `${m[1]} (${m[2]}) token publié dans la communauté. Offre ${m[3]}, prix initial ${m[4]}. Envie de soutenir ?`, ar: `${m[1]} (${m[2]}) نُشر الرمز في المجتمع. العرض ${m[3]}، السعر الأولي ${m[4]}. هل تريد الدعم؟`, hi: `${m[1]} (${m[2]}) टोकन समुदाय में प्रकाशित। आपूर्ति ${m[3]}, शुरुआती कीमत ${m[4]}। साथ देना चाहेंगे?`, zh: `${m[1]}（${m[2]}）代币已在社区发布。总量 ${m[3]}，初始价格 ${m[4]}。要不要支持一下？` }[lang];
  }
  // "TIKO zincirde üretildi · a1b2…c3d4 — karttan paylaşabilirsin"
  m = s.match(/^(.+?) zincirde üretildi · (.+) — karttan paylaşabilirsin$/);
  if (m) {
    return { en: `${m[1]} created on-chain · ${m[2]} — you can share it from the card`, de: `${m[1]} on-chain erstellt · ${m[2]} — teile es über die Karte`, fr: `${m[1]} créé on-chain · ${m[2]} — partagez-le depuis la carte`, ar: `${m[1]} أُنشئ على الشبكة · ${m[2]} — شاركه من البطاقة`, hi: `${m[1]} चेन पर बनाया गया · ${m[2]} — कार्ड से साझा करें`, zh: `${m[1]} 已在链上创建 · ${m[2]} — 可从卡片分享` }[lang];
  }
  return null;
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'PRE', 'KBD', 'SAMP']);
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const originals = new WeakMap();
let observing = false;

function originalText(node) {
  const rec = originals.get(node);
  return rec ? rec.text : null;
}

function translateTextNode(node) {
  if (!node || !node.nodeValue || !node.nodeValue.trim()) return;
  const parent = node.parentElement;
  if (!parent || SKIP_TAGS.has(parent.tagName)) return;
  if (parent.closest && parent.closest('[data-tiko-i18n]')) return;
  if (parent.isContentEditable) return;
  let rec = originals.get(node);
  if (!rec) {
    rec = { text: node.nodeValue };
    originals.set(node, rec);
  }
  const next = t(rec.text);
  if (node.nodeValue !== next) node.nodeValue = next;
}

function translateAttributes(el) {
  if (el.closest && el.closest('[data-tiko-i18n]')) return;
  let rec = originals.get(el);
  if (!rec) { rec = { attrs: {} }; originals.set(el, rec); }
  if (!rec.attrs) rec.attrs = {};
  for (const attr of ATTRS) {
    if (!el.hasAttribute(attr)) continue;
    if (!(attr in rec.attrs)) rec.attrs[attr] = el.getAttribute(attr);
    const next = t(rec.attrs[attr]);
    if (el.getAttribute(attr) !== next) el.setAttribute(attr, next);
  }
}

function translateTree(root) {
  if (!root || typeof document === 'undefined') return;
  if (root.nodeType === 1 && root.closest && root.closest('[data-tiko-i18n]')) return;
  if (root.nodeType === 3) { translateTextNode(root); return; }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
  if (root.nodeType === 1) {
    if (SKIP_TAGS.has(root.tagName)) return;
    translateAttributes(root);
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(n) {
      if (n.nodeType === 1) {
        if (SKIP_TAGS.has(n.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  let n = walker.nextNode();
  while (n) {
    if (n.nodeType === 3) translateTextNode(n);
    else translateAttributes(n);
    n = walker.nextNode();
  }
}

function applyDirection() {
  if (typeof document === 'undefined') return;
  const meta = LANGS.find((l) => l.code === lang) || LANGS[0];
  document.documentElement.lang = lang;
  document.documentElement.dir = meta.dir;
  document.documentElement.classList.toggle('rtl', meta.dir === 'rtl');
}

export function setLang(code, { persist = true } = {}) {
  if (!CODES.includes(code)) return;
  lang = code;
  if (persist) { try { localStorage.setItem(STORE_KEY, code); } catch {} }
  applyDirection();
  if (typeof document !== 'undefined' && document.body) translateTree(document.body);
  applyTitle();
  syncSwitcher();
}

const FLAGS = {
  tr: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#E30A17"/><circle cx="9.4" cy="12" r="5.1" fill="#fff"/><circle cx="10.9" cy="12" r="4.1" fill="#E30A17"/><path d="M16.3 9.4l.93 2.44 2.6.1-2.06 1.66.73 2.5-2.2-1.45-2.2 1.45.73-2.5-2.06-1.66 2.6-.1z" fill="#fff"/></svg>`,
  en: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#012169"/><path d="M0 0l24 24M24 0L0 24" stroke="#fff" stroke-width="4.8"/><path d="M0 0l24 24M24 0L0 24" stroke="#C8102E" stroke-width="2"/><path d="M12 0v24M0 12h24" stroke="#fff" stroke-width="7"/><path d="M12 0v24M0 12h24" stroke="#C8102E" stroke-width="4"/></svg>`,
  de: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#000"/><rect y="8" width="24" height="8" fill="#DD0000"/><rect y="16" width="24" height="8" fill="#FFCE00"/></svg>`,
  fr: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#fff"/><rect width="8" height="24" fill="#002395"/><rect x="16" width="8" height="24" fill="#ED2939"/></svg>`,
  ar: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#006C35"/><rect x="4" y="10" width="16" height="2.1" fill="#fff"/><rect x="4" y="14" width="11" height="1.6" fill="#fff"/></svg>`,
  zh: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#DE2910"/><path d="M7.20 2.80L8.26 5.74L11.38 5.84L8.91 7.76L9.79 10.76L7.20 9.00L4.61 10.76L5.49 7.76L3.02 5.84L6.14 5.74Z" fill="#FFDE00"/><path d="M13.20 1.50L13.58 2.57L14.72 2.61L13.82 3.30L14.14 4.39L13.20 3.75L12.26 4.39L12.58 3.30L11.68 2.61L12.82 2.57Z" fill="#FFDE00"/><path d="M15.10 4.60L15.48 5.67L16.62 5.71L15.72 6.40L16.04 7.49L15.10 6.85L14.16 7.49L14.48 6.40L13.58 5.71L14.72 5.67Z" fill="#FFDE00"/><path d="M14.90 8.10L15.28 9.17L16.42 9.21L15.52 9.90L15.84 10.99L14.90 10.35L13.96 10.99L14.28 9.90L13.38 9.21L14.52 9.17Z" fill="#FFDE00"/><path d="M12.70 10.50L13.08 11.57L14.22 11.61L13.32 12.30L13.64 13.39L12.70 12.75L11.76 13.39L12.08 12.30L11.18 11.61L12.32 11.57Z" fill="#FFDE00"/></svg>`,
  hi: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#fff"/><rect width="24" height="8" fill="#FF9933"/><rect y="16" width="24" height="8" fill="#138808"/><circle cx="12" cy="12" r="3.1" fill="none" stroke="#000080" stroke-width="1.1"/><circle cx="12" cy="12" r="0.9" fill="#000080"/></svg>`
};

function buildSwitcher() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('tiko-lang-switch')) return;
  const wrap = document.createElement('div');
  wrap.id = 'tiko-lang-switch';
  wrap.setAttribute('data-tiko-i18n', '1');
  const style = document.createElement('style');
  style.setAttribute('data-tiko-i18n', '1');
  style.textContent = `
    #tiko-lang-switch{position:fixed;bottom:14px;right:14px;z-index:2147483000;direction:ltr;
      font-family:"DM Sans",system-ui,sans-serif}
    #tiko-lang-switch .tiko-lang-toggle{display:flex;align-items:center;gap:6px;padding:5px 9px 5px 5px;
      border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(10,20,40,.86);
      color:#eaf2ff;backdrop-filter:blur(10px);box-shadow:0 6px 20px rgba(0,0,0,.35);cursor:pointer}
    #tiko-lang-switch .tiko-lang-toggle:hover{border-color:rgba(139,229,194,.55)}
    #tiko-lang-switch .tiko-lang-toggle:focus-visible{outline:2px solid #8be5c2;outline-offset:2px}
    #tiko-lang-switch .tiko-flag{display:block;width:28px;height:28px;border-radius:50%;overflow:hidden;
      box-shadow:0 0 0 1px rgba(255,255,255,.25)}
    #tiko-lang-switch .tiko-flag svg{display:block;width:100%;height:100%}
    #tiko-lang-switch .tiko-chevron{font-size:10px;line-height:1;color:#8fa3c4;transition:transform .15s ease}
    #tiko-lang-switch[data-open="1"] .tiko-chevron{transform:rotate(180deg)}
    #tiko-lang-switch .tiko-lang-menu{position:absolute;bottom:calc(100% + 8px);right:0;display:flex;
      flex-direction:column;gap:6px;padding:7px;border-radius:999px;background:rgba(10,20,40,.94);
      border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(12px);
      box-shadow:0 10px 28px rgba(0,0,0,.42);max-height:min(60vh,320px);overflow-y:auto}
    #tiko-lang-switch .tiko-lang-menu[hidden]{display:none}
    #tiko-lang-switch .tiko-flag-btn{width:30px;height:30px;padding:0;border:0;border-radius:50%;
      overflow:hidden;background:transparent;cursor:pointer;box-shadow:0 0 0 1px rgba(255,255,255,.22);
      transition:transform .15s ease, box-shadow .15s ease}
    #tiko-lang-switch .tiko-flag-btn svg{display:block;width:100%;height:100%}
    #tiko-lang-switch .tiko-flag-btn:hover{transform:scale(1.06)}
    #tiko-lang-switch .tiko-flag-btn[aria-pressed="true"]{box-shadow:0 0 0 2px #8be5c2}
    #tiko-lang-switch .tiko-flag-btn:focus-visible{outline:2px solid #8be5c2;outline-offset:2px}
    @media (max-width:420px){#tiko-lang-switch .tiko-flag{width:26px;height:26px}
      #tiko-lang-switch .tiko-flag-btn{width:28px;height:28px}}
    /* Dil düğmesi alta sabitlenince içeriğin son satırını kapatmasın */
    html.tiko-lang-above-nav .view{padding-bottom:58px}
  `;
  document.head.appendChild(style);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'tiko-lang-toggle';
  toggle.setAttribute('aria-haspopup', 'true');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', 'Language');
  toggle.innerHTML = `<span class="tiko-flag"></span><span class="tiko-chevron" aria-hidden="true">▲</span>`;

  const menu = document.createElement('div');
  menu.className = 'tiko-lang-menu';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;
  LANGS.forEach((l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tiko-flag-btn';
    b.dataset.lang = l.code;
    b.title = l.label;
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-label', l.label);
    b.setAttribute('aria-pressed', String(l.code === lang));
    b.innerHTML = FLAGS[l.code] || '';
    b.addEventListener('click', () => { setLang(l.code); closeMenu(); });
    menu.appendChild(b);
  });

  function closeMenu() {
    menu.hidden = true;
    wrap.dataset.open = '0';
    toggle.setAttribute('aria-expanded', 'false');
  }
  function openMenu() {
    menu.hidden = false;
    wrap.dataset.open = '1';
    toggle.setAttribute('aria-expanded', 'true');
  }
  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    if (menu.hidden) openMenu(); else closeMenu();
  });
  menu.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => { if (!menu.hidden) closeMenu(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) { closeMenu(); toggle.focus(); }
  });

  wrap.appendChild(toggle);
  wrap.appendChild(menu);
  document.body.appendChild(wrap);
  syncSwitcher();
}

// Alt menü çubuğu gibi alta sabitlenmiş bir çubuk varsa seçiciyi onun üstüne taşır.
export function positionSwitcher() {
  if (typeof document === 'undefined') return;
  const wrap = document.getElementById('tiko-lang-switch');
  if (!wrap) return;
  const vh = window.innerHeight || 0;
  const vw = window.innerWidth || 0;
  let offset = 14;
  document.querySelectorAll('body *').forEach((el) => {
    if (el.closest('#tiko-lang-switch')) return;
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' || cs.visibility === 'hidden' || cs.display === 'none') return;
    const b = el.getBoundingClientRect();
    if (b.height < 34 || b.height > 180) return;
    if (b.width < 120) return;            // küçük yüzen düğmeleri sayma
    if (b.bottom < vh - 6) return;        // sadece alta yapışık çubuklar
    offset = Math.max(offset, Math.round(vh - b.top) + 12);
  });
  wrap.style.bottom = offset + 'px';
  // Masaüstünde sayfa ortada dar bir çerçevede durur. Seçici ya çerçevenin sağ
  // kenarına hizalanır ya da geniş ekranda sağ üstteki boşluğa taşınır; böylece
  // tarayıcının en alt köşesinde kaybolmaz.
  let right = 14;
  const phone = document.querySelector('.phone');
  document.documentElement.classList.toggle('tiko-lang-above-nav', !!phone && vw < 1100);
  if (phone) {
    const p = phone.getBoundingClientRect();
    if (p.width > 0 && p.right > 0 && p.right < vw) {
      right = Math.max(14, Math.round(vw - p.right) + 12);
    }
    wrap.style.top = 'auto';
    wrap.style.bottom = offset + 'px';
  } else if (vw >= 1100) {
    right = 24;
    wrap.style.bottom = 'auto';
    wrap.style.top = '24px';
  } else {
    wrap.style.top = 'auto';
  }
  wrap.style.right = right + 'px';
}

function syncSwitcher() {
  if (typeof document === 'undefined') return;
  const wrap = document.getElementById('tiko-lang-switch');
  if (!wrap) return;
  positionSwitcher();
  const meta = LANGS.find((l) => l.code === lang) || LANGS[0];
  const flag = wrap.querySelector('.tiko-lang-toggle .tiko-flag');
  if (flag) flag.innerHTML = FLAGS[lang] || '';
  const toggle = wrap.querySelector('.tiko-lang-toggle');
  if (toggle) toggle.setAttribute('aria-label', meta.label);
  wrap.querySelectorAll('.tiko-flag-btn[data-lang]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  });
}

let startTimer = null;
export function startI18n() {
  if (observing) return;
  observing = true;
  applyDirection();
  if (!document.body) return;
  translateTree(document.body);
  applyTitle();
  buildSwitcher();
  positionSwitcher();
  setTimeout(positionSwitcher, 500);
  setTimeout(positionSwitcher, 1500);
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', positionSwitcher);
    window.addEventListener('orientationchange', () => setTimeout(positionSwitcher, 250));
  }
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') {
        r.addedNodes.forEach((n) => translateTree(n));
      } else if (r.type === 'characterData') {
        translateTextNode(r.target);
      } else if (r.type === 'attributes') {
        translateAttributes(r.target);
      }
    }
  });
  mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  // Dil değişiminde yeniden çevir
  window.addEventListener('tiko:lang', (e) => setLang(e.detail));
}

export function tNode(key) { return t(key); }

// Otomatik başlat
if (typeof document !== 'undefined') {
  const boot = () => { startI18n(); };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    startTimer = setTimeout(boot, 0);
  }
}

if (typeof window !== 'undefined') {
  window.tikoI18n = { t, setLang, getLang, startI18n, LANGS };
}

// Sayfa başlığını da çevir
let titleOriginal = null;
function applyTitle() {
  if (typeof document === 'undefined') return;
  if (titleOriginal == null) titleOriginal = document.title;
  const next = t(titleOriginal);
  if (document.title !== next) document.title = next;
}
