// Sistema de Inventarios · permite abrir la app aunque no haya señal.
// Súbelo en la MISMA carpeta que el archivo de la app, con el nombre "sw.js".
// No guarda nada del inventario (eso ya lo guarda la app en el teléfono): solo la
// página de la app y las herramientas (Excel, PDF, lector de códigos) para abrirlas sin internet.
const CACHE = "inventario-app-v5";
const LIB_HOSTS = /(^|\.)(cdn\.jsdelivr\.net|cdn\.sheetjs\.com|cdnjs\.cloudflare\.com|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener("install", ()=> self.skipWaiting());
self.addEventListener("activate", (e)=>{
  e.waitUntil((async ()=>{
    const keys = await caches.keys();
    await Promise.all(keys.filter(k=> k.startsWith("inventario-app-") && k !== CACHE).map(k=> caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e)=>{
  const req = e.request;
  if(req.method !== "GET") return;
  let url;
  try{ url = new URL(req.url); }catch(_){ return; }
  // Nunca se guarda lo de la nube (Supabase): registros, fotos y firmas van siempre en vivo.
  if(/supabase\.(co|in)$/.test(url.hostname) || url.pathname.includes("/rest/v1/") || url.pathname.includes("/storage/v1/") || url.pathname.includes("/realtime/")) return;

  // La página de la app: primero internet (para recibir actualizaciones); sin señal, la copia guardada.
  if(req.mode === "navigate"){
    e.respondWith((async ()=>{
      try{
        // "no-cache": siempre le pregunta al servidor si hay versión nueva (si no cambió, la respuesta es mínima).
        let res;
        try{ res = await fetch(req.url, { cache: "no-cache", credentials: "same-origin" }); }
        catch(err){ if(!navigator.onLine) throw err; res = await fetch(req); }
        if(res && res.ok){ const c = await caches.open(CACHE); c.put(req, res.clone()); c.put("__app__", res.clone()); }
        return res;
      }catch(_){
        const c = await caches.open(CACHE);
        const guardada = (await c.match(req, { ignoreSearch: true })) || (await c.match("__app__"));
        if(guardada) return guardada;
        // App nativa (Capacitor): la copia que trae el APK. Capacitor atiende los fetch del service worker y sirve
        // "sin-conexion.html" desde el APK (server.errorPath). En el navegador sin señal este fetch falla y queda el aviso.
        try{
          const copia = await fetch(new URL("sin-conexion.html", self.registration.scope).href, { cache: "no-store" });
          if(copia && copia.ok) return new Response(copia.body, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
        }catch(_){}
        return new Response("Sin señal y la app todavía no se había guardado en este teléfono. Ábrela una vez con internet.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
    })());
    return;
  }

  // Herramientas (Excel, PDF, ZIP, lector de códigos, letras): de la copia guardada, y si no, de internet.
  // v5.4: el lector de placas (carpeta placas-v1) también se guarda, para leer placas sin señal.
  // Si un día cambia, se sube en otra carpeta (placas-v2) y la copia vieja deja de usarse.
  if(LIB_HOSTS.test(url.hostname) || (url.origin === self.location.origin && /\/(placas|herramientas)-v\d+\//.test(url.pathname))){
    e.respondWith((async ()=>{
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      if(hit) return hit;
      const res = await fetch(req);
      if(res && (res.ok || res.type === "opaque")) c.put(req, res.clone());
      return res;
    })());
  }
});
