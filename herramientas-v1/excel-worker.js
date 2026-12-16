// v5.5: lee los Excel aparte de la pantalla (Comlink + SheetJS), para que la app no se trabe con archivos grandes.
importScripts("https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js", "https://cdn.jsdelivr.net/npm/comlink@4.4.2/dist/umd/comlink.min.js");
Comlink.expose({
  leer(buf, opts){ return XLSX.read(new Uint8Array(buf), opts || { type: "array", cellDates: true }); }
});
