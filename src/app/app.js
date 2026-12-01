const assets = [
  {symbol:"BTC",name:"Bitcoin",icon:"₿",style:"coin-btc",amount:"0.8421",value:"₺ 112.430,20",change:"+1,8%",price:133500,color:"#f4a340"},
  {symbol:"ETH",name:"Ethereum",icon:"◆",style:"coin-eth",amount:"12.4500",value:"₺ 78.960,00",change:"+3,1%",price:6342,color:"#9ba8c8"},
  {symbol:"BNB",name:"BNB",icon:"◆",style:"coin-bnb",amount:"18.2000",value:"₺ 31.850,20",change:"+0,7%",price:1750,color:"#f0c84b"},
  {symbol:"SOL",name:"Solana",icon:"S",style:"coin-sol",amount:"45.8000",value:"₺ 19.250,00",change:"+4,2%",price:420,color:"#80dcbf"},
  {symbol:"TRX",name:"TRON",icon:"T",style:"coin-trx",amount:"2.400,000",value:"₺ 6.100,00",change:"−0,4%",price:2.54,color:"#ed6673"}
];
let activities = [
  {type:"in",title:"Demo varlık alımı",detail:"Bitcoin · Bugün, 10:42",amount:"+ 0.025 BTC",status:"Simülasyon"},
  {type:"out",title:"Demo gönderim önizlemesi",detail:"Ethereum · Dün, 16:18",amount:"− 0.12 ETH",status:"Gönderilmedi"},
  {type:"in",title:"Demo varlık alımı",detail:"Solana · 28 Kasım, 12:06",amount:"+ 2.5 SOL",status:"Simülasyon"},
  {type:"in",title:"Demo varlık alımı",detail:"BNB · 26 Kasım, 09:31",amount:"+ 1 BNB",status:"Simülasyon"}
];
const $ = (selector) => document.querySelector(selector);
const money = (n) => new Intl.NumberFormat("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
const numericValue = (asset) => Number(asset.value.replace(/[^0-9,]/g,"").replace(".","").replace(",","."));
const totalValue = () => assets.reduce((sum,asset)=>sum+numericValue(asset),0);
function assetMarkup(a){return `<div class="asset-row"><div class="asset-name"><span class="coin-icon ${a.style}">${a.icon}</span><div><strong>${a.name}</strong><small>${a.symbol}</small></div></div><div class="asset-amount"><strong>${a.amount} ${a.symbol}</strong><small>Demo miktar</small></div><div class="asset-value"><strong>${a.value}</strong><small class="positive">${a.change} · örnek</small></div><button class="detail-button" data-asset-detail="${a.symbol}" aria-label="${a.name} detaylarını aç">Detay →</button></div>`}
function activityMarkup(a){return `<div class="activity-row"><div class="activity-icon ${a.type==="out"?"out":""}">${a.type==="out"?"↑":"↓"}</div><div class="activity-info"><strong>${a.title}</strong><small>${a.detail}</small></div><div class="activity-amount">${a.amount}<small>${a.status}</small></div></div>`}
function renderDistribution(){
  let offset=0;
  const segments=assets.map(asset=>{
    const share=numericValue(asset)/totalValue()*100;
    const start=offset; offset+=share;
    return {asset,share,start,end:offset};
  });
  $(".distribution-donut").style.background=`conic-gradient(${segments.map(s=>`${s.asset.color} ${s.start}% ${s.end}%`).join(",")})`;
  $("#distribution-legend").innerHTML=segments.map(s=>`<div class="legend-item"><span class="legend-dot" style="background:${s.asset.color}"></span><span>${s.asset.name}</span><strong>%${s.share.toFixed(1).replace(".",",")}</strong></div>`).join("");
}

function renderAssetList(query=""){
  const term=query.trim().toLocaleLowerCase("tr-TR");
  const filtered=assets.filter(asset=>(asset.name+" "+asset.symbol).toLocaleLowerCase("tr-TR").includes(term));
  $("#all-assets").innerHTML=filtered.length?filtered.map(assetMarkup).join(""):'<div class="empty-state">Aramana uygun demo varlık bulunamadı.</div>';
}
function renderActivityList(){
  const term=($("#activity-search")?.value||"").trim().toLocaleLowerCase("tr-TR");
  const kind=$("#activity-filter")?.value||"all";
  const filtered=activities.filter(item=>(kind==="all"||item.type===kind)&&(item.title+" "+item.detail+" "+item.amount).toLocaleLowerCase("tr-TR").includes(term));
  $("#all-activity").innerHTML=filtered.length?filtered.map(activityMarkup).join(""):'<div class="empty-state">Bu filtrelerle eşleşen demo hareketi yok.</div>';
}
function render(){
  $("#dashboard-assets").innerHTML=assets.slice(0,4).map(assetMarkup).join("");
  renderAssetList($("#asset-search")?.value||"");
  $("#dashboard-activity").innerHTML=activities.slice(0,3).map(activityMarkup).join("");
  renderActivityList();
  $("#activity-count").textContent=activities.length;
  const options=assets.map(a=>`<option value="${a.symbol}">${a.name} (${a.symbol})</option>`).join("");
  $("#receive-asset").innerHTML=options; $("#send-asset").innerHTML=options;
  renderDistribution();
}
function showPage(name){
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${name}`));
  document.querySelectorAll(".nav-item[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
  const labels={dashboard:"Genel Bakış",assets:"Varlıklar",activity:"Hareketler",receive:"Demo Alım",send:"Demo Gönderim",settings:"Ayarlar",detail:"Varlık Detayı"};
  $("#page-title").textContent=labels[name]||"Genel Bakış";
  window.scrollTo({top:0,behavior:"smooth"});
}
function openAssetDetail(symbol){
  const asset=assets.find(item=>item.symbol===symbol);
  if(!asset) return;
  $("#detail-name").textContent=asset.name;
  $("#detail-value").textContent=asset.value;
  $("#detail-change").textContent=asset.change+" · temsili değişim";
  $("#detail-coin").className="detail-coin coin-icon "+asset.style;
  $("#detail-coin").textContent=asset.icon;
  $("#detail-amount").textContent=asset.amount+" "+asset.symbol;
  $("#detail-price").textContent="₺ "+money(asset.price);
  $("#detail-share").textContent="%"+(numericValue(asset)/totalValue()*100).toFixed(1).replace(".",",");
  const matching=activities.filter(item=>item.detail.includes(asset.name));
  $("#detail-activity").innerHTML=matching.length?matching.map(activityMarkup).join(""):'<div class="empty-state">Bu varlık için henüz demo hareketi yok.</div>';
  document.querySelectorAll(".period-button").forEach(button=>button.classList.toggle("active",button.dataset.period==="1G"));
  $("#chart-period-label").textContent="Son 1 gün";
  showPage("detail");
}
const notificationToggle=$("#notification-toggle");
const notificationPanel=$("#notification-panel");
function closeNotifications(){
  notificationPanel.hidden=true;
  notificationToggle.setAttribute("aria-expanded","false");
}
notificationToggle.addEventListener("click",()=>{
  const opening=notificationPanel.hidden;
  notificationPanel.hidden=!opening;
  notificationToggle.setAttribute("aria-expanded",String(opening));
});
$("#notification-close").addEventListener("click",closeNotifications);
$("#notification-list").addEventListener("click",event=>{
  const dismiss=event.target.closest(".notification-dismiss");
  if(!dismiss) return;
  dismiss.closest(".notification-item").remove();
  $("#notification-empty").hidden=$("#notification-list").children.length!==0;
});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape"&&!notificationPanel.hidden){
    closeNotifications();
    notificationToggle.focus();
  }
});
document.querySelectorAll("[data-page]").forEach(button=>button.addEventListener("click",()=>showPage(button.dataset.page)));
document.querySelectorAll("[data-go]").forEach(button=>button.addEventListener("click",()=>showPage(button.dataset.go)));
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
$("#simulate-receive").addEventListener("click",()=>{
  const symbol=$("#receive-asset").value, amount=Number($("#receive-amount").value), result=$("#receive-result");
  if(!Number.isFinite(amount)||amount<=0){result.textContent="Lütfen sıfırdan büyük örnek bir miktar gir.";return;}
  const asset=assets.find(a=>a.symbol===symbol);
  activities.unshift({type:"in",title:"Yeni demo alım kaydı",detail:`${asset.name} · Şimdi`,amount:`+ ${amount} ${symbol}`,status:"Simülasyon"});
  result.textContent=`Demo kaydı oluşturuldu: ${amount} ${symbol}. Gerçek varlık alınmadı ve cüzdana para yatırılmadı.`;
  $("#receive-amount").value=""; render();
});
$("#asset-search").addEventListener("input",event=>renderAssetList(event.target.value));
$("#activity-search").addEventListener("input",renderActivityList);
$("#activity-filter").addEventListener("change",renderActivityList);
$("#simulate-send").addEventListener("click",()=>{
  const symbol=$("#send-asset").value, amount=Number($("#send-amount").value), result=$("#send-result");
  if(!Number.isFinite(amount)||amount<=0){result.textContent="Lütfen sıfırdan büyük örnek bir miktar gir.";return;}
  result.textContent=`Önizleme: ${amount} ${symbol} için örnek gönderim akışı. Bu işlem imzalanmadı, kaydedilmedi ve blokzincire gönderilmedi.`;
});
render();
