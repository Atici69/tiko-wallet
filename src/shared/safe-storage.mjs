export function safeReadJSON(storage,key,fallback,validate=()=>true){
  try{
    const raw=storage.getItem(key);
    if(raw===null)return fallback;
    const value=JSON.parse(raw);
    return validate(value)?value:fallback;
  }catch{return fallback;}
}
export function safeWriteJSON(storage,key,value){
  try{storage.setItem(key,JSON.stringify(value));return true;}catch{return false;}
}
export function getBrowserStorage(){try{return globalThis.localStorage;}catch{return null;}}
