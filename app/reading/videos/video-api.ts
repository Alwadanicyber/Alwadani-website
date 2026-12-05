export async function videoRequest<T>(path:string,options?:RequestInit):Promise<T>{
 const response=await fetch(path,{...options,cache:'no-store'});
 const data=await response.json().catch(()=>null) as {error?:string}|null;
 if(!response.ok) throw new Error(data?.error??'تعذّر الاتصال. حاول مرة أخرى.');
 return data as T;
}

export function videoPost<T>(path:string,body:Record<string,unknown>,keepalive=false){
 return videoRequest<T>(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive});
}
