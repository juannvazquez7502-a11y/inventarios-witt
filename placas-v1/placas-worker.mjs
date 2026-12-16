// Lector de placas (v5.4): corre aparte de la pantalla para que la cámara no se trabe.
// Usa PaddleOCR (modelo PP-OCRv6 tiny) con ONNX Runtime Web. Ver LICENCIAS.txt.
import { ort, PaddleOcrService } from "./paddle-placas.mjs";
ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
ort.env.wasm.numThreads = 1;
const BASE = new URL("./", import.meta.url).href;
let svc = null, listo = null;
function iniciar(){
  if(!listo){
    listo = (async ()=>{
      const s = new PaddleOcrService({
        model: { detection: BASE + "det.ort", recognition: BASE + "rec.ort", charactersDictionary: BASE + "dict.txt" },
        processing: { engine: "canvas-native" }, recognition: { mainThreadYieldMs: 0 },
        detection: { maxSideLength: 400 }, session: { executionProviders: ["wasm"] }
      });
      await s.initialize();
      svc = s;
    })();
    listo.catch(()=>{ listo = null; });
  }
  return listo;
}
self.onmessage = async (e)=>{
  const { id, tipo, bitmap } = e.data || {};
  try{
    await iniciar();
    if(tipo === "preparar"){ self.postMessage({ id, ok: true }); return; }
    const c = new OffscreenCanvas(bitmap.width, bitmap.height);
    c.getContext("2d").drawImage(bitmap, 0, 0); try{ bitmap.close(); }catch(_){}
    const t0 = performance.now();
    const { boxes } = await svc.detect(c);
    // La placa es el texto más alto (letras grandes): se leen solo los 2 renglones más altos
    const sel = boxes.filter(b=> b.width > b.height * 1.3).sort((a, b)=> b.height - a.height).slice(0, 2);
    const r = sel.length ? await svc.recognizeBoxes(c, sel) : [];
    self.postMessage({ id, ok: true, textos: r.map(x=> x.text || ""), ms: Math.round(performance.now() - t0) });
  }catch(err){ self.postMessage({ id, ok: false, error: String((err && err.message) || err) }); }
};
