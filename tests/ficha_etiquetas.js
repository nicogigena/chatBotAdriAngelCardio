// Caso real (anonimizado): en la ficha impresa, "No (lo usó durante la fractura)" y "1 VEZ POR SEMANA (2 veces por semana)" salían como texto suelto,
// sin la etiqueta de color, y la sal anotada como "Poca, por los cálculos" no tenía escala.
const fs=require('fs'),vm=require('vm');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R0=s=>vm.runInContext(s,ctx); R0("var NUNITO_CSS='';");
const R=s=>vm.runInContext(s,ctx); let ok=0,fa=0; const t=(n,c)=>{console.log(n,c?'ok':'FALLA');c?ok++:fa++;};
const H=(campo,valor)=>R(`informeHtml_('Ana Prueba','x','',[{titulo:'S',grupos:[{titulo:'G',filas:[{campo:${JSON.stringify(campo)},etiqueta:'E',valor:${JSON.stringify(valor)}}]}]}])`);
let h=H('baston_andador','No (lo usó durante la fractura, ahora no lo usa)');
t('1) "No (aclaración)": etiqueta verde y la aclaración al lado', /chip g">.*No<\/span> <span class="det">lo usó durante la fractura/.test(h));
h=H('alim_carne_roja','1 VEZ POR SEMANA (2 veces por semana, porciones chicas)');
t('2) frecuencia con aclaración: etiqueta y aclaración', /chip g">1 vez por semana<\/span> <span class="det">2 veces por semana, porciones chicas/.test(h));
h=H('alim_legumbres','NUNCA (come muy poco)');
t('3) "NUNCA (…)" en un alimento bueno: rojo', /chip r">Nunca<\/span>/.test(h));
h=H('alim_sal','Poca (por problema de cálculos). No es hipertensa');
t('4) sal "Poca": Bajo en verde, con lo que dijo', /chip g">Bajo<\/span> <span class="det">Poca/.test(h));
h=H('alim_sal','Normal'); t('5) sal "Normal": amarillo', /chip y">Normal<\/span>/.test(h));
h=H('alim_sal','DIARIO'); t('6) sal vieja "DIARIO": sigue en rojo', /chip r">Diario<\/span>/.test(h));
h=H('caida_ultimo_anio','Sí: se cayó en junio'); t('7) "Sí: aclaración" sigue igual', /chip r">.*Sí<\/span> <span class="det">se cayó en junio/.test(h));
h=H('vac_antigripal','No recuerdo'); t('8) "No recuerdo" sigue igual', /chip y">No recuerdo<\/span>/.test(h));
console.log(`${ok} ok, ${fa} fallas`);
