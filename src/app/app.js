const assets = [
  {symbol:"BTC",name:"Bitcoin",icon:"₿",style:"coin-btc",amount:"0.8421",value:"₺ 112.430,20",change:"+1,8%",price:133500},
  {symbol:"ETH",name:"Ethereum",icon:"◆",style:"coin-eth",amount:"12.4500",value:"₺ 78.960,00",change:"+3,1%",price:6342},
  {symbol:"BNB",name:"BNB",icon:"◆",style:"coin-bnb",amount:"18.2000",value:"₺ 31.850,20",change:"+0,7%",price:1750},
  {symbol:"SOL",name:"Solana",icon:"S",style:"coin-sol",amount:"45.8000",value:"₺ 19.250,00",change:"+4,2%",price:420},
  {symbol:"TRX",name:"TRON",icon:"T",style:"coin-trx",amount:"2.400,000",value:"₺ 6.100,00",change:"−0,4%",price:2.54}
];
let activities = [
  {type:"in",title:"Demo varlık alımı",detail:"Bitcoin · Bugün, 10:42",amount:"+ 0.025 BTC",status:"Simülasyon"},
  {type:"out",title:"Demo gönderim önizlemesi",detail:"Ethereum · Dün, 16:18",amount:"− 0.12 ETH",status:"Gönderilmedi"},
  {type:"in",title:"Demo varlık alımı",detail:"Solana · 28 Kasım, 12:06",amount:"+ 2.5 SOL",status:"Simülasyon"},
  {type:"in",title:"Demo varlık alımı",detail:"BNB · 26 Kasım, 09:31",amount:"+ 1 BNB",status:"Simülasyon"}
];
const $ = (selector) => document.querySelector(selector);
const money = (n) => new Intl.NumberFormat("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
function assetMarkup(a){return `<div class="asset-row"><div class="asset-name"><span class="coin-icon ${a.style}">${a.icon}</span><div><strong>${a.name}</strong><small>${a.symbol}</small></div></div><div class="asset-amount"><strong>${a.amount} ${a.symbol}</strong><small>Demo miktar</small></div><div class="asset-value"><strong>${a.value}</strong><small class="positive">${a.change} · örnek</small></div><button class="detail-button" data-asset-detail="${a.symbol}" aria-label="${a.name} detaylarını aç">Detay →</button></div>`}
function activityMarkup(a){return `<div class="activity-row"><div class="activity-icon ${a.type==="out"?"out":""}">${a.type==="out"?"↑":"↓"}</div><div class="activity-info"><strong>${a.title}</strong><small>${a.detail}</small></div><div class="activity-amount">${a.amount}<small>${a.status}</small></div></div>`}
function render(){ $("#dashboard-assets").innerHTML=assets.slice(0,4).map(assetMarkup).join(""); $("#all-assets").innerHTML=assets.map(assetMarkup).join(""); $("#dashboard-activity").innerHTML=activities.slice(0,3).map(activityMarkup).join(""); $("#all-activity").innerHTML=activities.map(activityMarkup).join(""); $("#activity-count").textContent=activities.length; const options=assets.map(a=>`<option value="${a.symbol}">${a.name} (${a.symbol})</option>`).join(""); $("#receive-asset").innerHTML=options; $("#send-asset").innerHTML=options; }
function showPage(name){document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${name}`));document.querySelectorAll(".nav-item[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===name));const labels={dashboard:"Genel Bakış",assets:"Varlıklar",activity:"Hareketler",receive:"Demo Alım",send:"Demo Gönderim",settings:"Ayarlar",detail:"Varlık Detayı"};$("#page-title").textContent=labels[name]||"Genel Bakış";window.scrollTo({top:0,behavior:"smooth"});}
document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.go)));
$("#simulate-receive").addEventListener("click",()=>{const symbol=$("#receive-asset").value;const amount=Number($("#receive-amount").value);const result=$("#receive-result");if(!Number.isFinite(amount)||amount<=0){result.textContent="Lütfen sıfırdan büyük örnek bir miktar gir.";return;}const asset=assets.find(a=>a.symbol===symbol);activities.unshift({type:"in",title:"Yeni demo alım kaydı",detail:`${asset.name} · Şimdi`,amount:`+ ${amount} ${symbol}`,status:"Simülasyon"});result.textContent=`Demo kaydı oluşturuldu: ${amount} ${symbol}. Gerçek varlık alınmadı ve cüzdana para yatırılmadı.`;$("#receive-amount").value="";
function openAssetDetail(symbol){
  const asset=assets.find(item=>item.symbol===symbol);
  if(!asset) return;
  const total=248590.40;
  const numericValue=Number(asset.value.replace(/[^0-9,]/g,"").replace(".","").replace(",","."));
  $("#detail-name").textContent=asset.name;
  $("#detail-value").textContent=asset.value;
  $("#detail-change").textContent=asset.change+" · temsili değişim";
  $("#detail-coin").className="detail-coin coin-icon "+asset.style;
  $("#detail-coin").textContent=asset.icon;
  $("#detail-amount").textContent=asset.amount+" "+asset.symbol;
  $("#detail-price").textContent="₺ "+money(asset.price);
  $("#detail-share").textContent="%"+(numericValue/total*100).toFixed(1).replace(".",",");
  const matching=activities.filter(item=>item.detail.includes(asset.name));
  $("#detail-activity").innerHTML=matching.length?matching.map(activityMarkup).join(""):'<div class="empty-state">Bu varlık için henüz demo hareketi yok.</div>';
  document.querySelectorAll(".period-button").forEach(button=>button.classList.toggle("active",button.dataset.period==="1G"));
  $("#chart-period-label").textContent="Son 1 gün";
  showPage("detail");
}
document.addEventListener("click",event=>{
  const detailButton=event.target.closest("[data-asset-detail]");
  if(detailButton) openAssetDetail(detailButton.dataset.assetDetail);
  const period=event.target.closest("[data-period]");
  if(period){
    document.querySelectorAll(".period-button").forEach(button=>button.classList.toggle("active",button===period));
    const labels={"1G":"Son 1 gün","1H":"Son 1 hafta","1A":"Son 1 ay","1Y":"Son 1 yıl","Tümü":"Tüm örnek dönem"};
    $("#chart-period-label").textContent=labels[period.dataset.period];
  }
});

render();});
$("#simulate-send").addEventListener("click",()=>{const symbol=$("#send-asset").value;const amount=Number($("#send-amount").value);const result=$("#send-result");if(!Number.isFinite(amount)||amount<=0){result.textContent="Lütfen sıfırdan büyük örnek bir miktar gir.";return;}const asset=assets.find(a=>a.symbol===symbol);result.textContent=`Önizleme: ${amount} ${symbol} için örnek gönderim akışı. Bu işlem imzalanmadı, kaydedilmedi ve blokzincire gönderilmedi.`;});
render();