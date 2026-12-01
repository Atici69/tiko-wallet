import { safeReadJSON, safeWriteJSON, getBrowserStorage } from "../shared/safe-storage.mjs";
const KEY="tikoFanProjectDraftsV1", $=id=>document.getElementById(id);
const ids=["community","ecosystem","treasury","reserve"], labels=["Topluluk","Ekosistem / geliştirme","Hazine / operasyon","Rezerv"], colors=["#66a8ff","#a995ff","#ffad68","#86e3c0"];
const fmt=new Intl.NumberFormat("tr-TR",{maximumFractionDigits:0});
export function validateProject(d){
 const e=[];if(!d||typeof d!=="object")return ["Proje bilgileri okunamadı."];
 if(!String(d.name||"").trim()||String(d.name).length>48)e.push("Proje adı 1-48 karakter olmalı.");
 if(!/^[A-Za-z0-9]{2,10}$/.test(String(d.symbol||"")))e.push("Sembol 2-10 harf veya rakam olmalı.");
 if(!String(d.description||"").trim()||String(d.description).length>400)e.push("Açıklama 1-400 karakter olmalı.");
 if(!Number.isSafeInteger(Number(d.supply))||Number(d.supply)<1||Number(d.supply)>1e12)e.push("Toplam arz 1 ile 1 trilyon arasında tam sayı olmalı.");
 if(![0,2,6,9].includes(Number(d.decimals)))e.push("Ondalık hassasiyet geçersiz.");
 const a=d.allocations||{},v=ids.map(k=>Number(a[k]));
 if(v.some(x=>!Number.isInteger(x)||x<0||x>100))e.push("Dağılım yüzdeleri 0-100 arasında tam sayı olmalı.");else if(v.reduce((s,x)=>s+x,0)!==100)e.push("Dağılım yüzdelerinin toplamı tam %100 olmalı.");
 return e;
}
function formData(){return {name:$("project-name").value.trim(),symbol:$("project-symbol").value.trim().toUpperCase(),description:$("project-desc").value.trim(),network:$("network").value,supply:Number($("supply").value),decimals:Number($("decimals").value),supplyModel:$("supply-model").value,purpose:$("purpose").value,authority:$("authority").value,allocations:Object.fromEntries(ids.map(k=>[k,Number($("alloc-"+k).value)])),updatedAt:new Date().toISOString()};}
function saved(){return safeReadJSON(getBrowserStorage(),KEY,[],Array.isArray).filter(x=>validateProject(x).length===0);}
function message(t,bad=false){$("form-message").textContent=t;$("form-message").style.color=bad?"#ffc09c":"#86e3c0";}
function render(d){
 $("preview-initial").textContent=(d.symbol||d.name||"T").slice(0,1).toUpperCase();$("preview-name").textContent=d.name||"Proje adı";$("preview-symbol").textContent=d.symbol||"TOKEN";$("preview-desc").textContent=d.description||"Proje açıklaman burada görünür.";
 $("preview-supply").textContent=fmt.format(d.supply||0);$("preview-network").textContent=String(d.network||"").replace(" (test)","");$("preview-decimals").textContent=String(d.decimals??9);$("preview-model").textContent=d.supplyModel||"Belirlenmedi";
 $("preview-purpose").textContent="Kullanım amacı: "+(d.purpose||"Belirlenmedi");$("preview-authority").textContent="Yetki notu: "+(d.authority||"Belirlenmedi");
 const values=ids.map(k=>Number(d.allocations?.[k]||0));$("allocation-bar").replaceChildren(...values.map((v,i)=>{const el=document.createElement("i");el.style.width=v+"%";el.style.background=colors[i];return el;}));
 $("allocation-legend").replaceChildren(...values.map((v,i)=>{const row=document.createElement("div");row.className="legend-row";const l=document.createElement("span"),n=document.createElement("b");l.textContent=labels[i];n.textContent=v+"%";row.append(l,n);return row;}));
}
function checkTotal(){const n=ids.reduce((s,k)=>s+(Number($("alloc-"+k).value)||0),0),el=$("allocation-total");el.classList.toggle("bad",n!==100);el.querySelector("strong").textContent=n+"%";return n===100;}
function showSaved(){const host=$("saved-projects");host.replaceChildren();const list=saved();if(!list.length){const e=document.createElement("div");e.className="empty";e.textContent="Henüz kaydedilmiş proje taslağı yok.";host.append(e);return;}
 for(const item of list){const card=document.createElement("article");card.className="project-card";const h=document.createElement("h3"),s=document.createElement("small"),p=document.createElement("p"),supply=document.createElement("p"),actions=document.createElement("div"),load=document.createElement("button"),del=document.createElement("button");
 h.textContent=item.name;s.textContent=item.symbol+" · Yerel taslak";p.textContent=item.description;supply.textContent="Planlanan arz: "+fmt.format(item.supply);actions.className="project-actions";load.className="btn secondary";load.type="button";load.textContent="Düzenle";del.className="btn danger";del.type="button";del.textContent="Sil";
 load.addEventListener("click",()=>{for(const [id,value] of Object.entries({"project-name":item.name,"project-symbol":item.symbol,"project-desc":item.description,network:item.network,supply:item.supply,decimals:item.decimals,"supply-model":item.supplyModel,purpose:item.purpose,authority:item.authority}))$(id).value=value;ids.forEach(k=>$("alloc-"+k).value=item.allocations[k]);render(item);checkTotal();message("Taslak forma yüklendi.");$("studio").scrollIntoView({behavior:"smooth"});});
 del.addEventListener("click",()=>{const ok=safeWriteJSON(getBrowserStorage(),KEY,saved().filter(x=>x.updatedAt!==item.updatedAt));showSaved();if(!ok)message("Tarayıcı depolaması kullanılamıyor; silme kalıcı kaydedilemedi.",true);});actions.append(load,del);card.append(h,s,p,supply,actions);host.append(card);
 }}
function validPreview(){const d=formData(),errors=validateProject(d);if(errors.length){message(errors.join(" "),true);return null;}render(d);message("Önizleme güncellendi. Henüz token oluşturulmadı.");return d;}
$("project-form").addEventListener("submit",e=>{e.preventDefault();validPreview();});
$("project-form").addEventListener("input",()=>{checkTotal();const d=formData();if(!validateProject(d).length)render(d);});
$("save-project").addEventListener("click",()=>{const d=validPreview();if(!d)return;const list=saved().filter(x=>x.symbol!==d.symbol);list.unshift(d);const ok=safeWriteJSON(getBrowserStorage(),KEY,list.slice(0,20));showSaved();message(ok?"Taslak bu cihazın tarayıcısına kaydedildi.":"Tarayıcı depolaması kullanılamıyor; taslak kalıcı kaydedilemedi.",!ok);});
$("export-project").addEventListener("click",()=>{const d=validPreview();if(!d)return;const blob=new Blob([JSON.stringify({format:"TikoFanLocalDraft",version:1,project:d},null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=d.symbol.toLowerCase()+"-project-draft.json";document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);message("JSON taslak dosyası hazırlandı.");});
ids.forEach(k=>$("alloc-"+k).addEventListener("input",checkTotal));
$("project-form").addEventListener("reset",()=>setTimeout(()=>{checkTotal();render(formData());message("Form temizlendi.");},0));
render(formData());checkTotal();showSaved();
