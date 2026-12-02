const fs=require('fs'),vm=require('vm');const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put:()=>{}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const W='549',T=1e12;
ctx.__rows=[
 [T,W,'in','paciente','text','hola'],
 [T+5000,W,'out','bot','text','¿Qué medicamentos toma?'],
 [T+20000,W,'in','paciente','text','Lotrial 10'],
 [T+25000,W,'out','bot','text','¿En su familia hubo enfermedades del corazón?'],
 [T+24000,W,'in','paciente','text','A la mañana y a la tarde'],   // mandado antes de que llegue la pregunta
 [T+26000,W,'in','paciente','interactive','No'],                   // botón: siempre responde la pregunta actual
];
vm.runInContext(`sheet_=function(){return{getLastRow:function(){return __rows.length+1},getRange:function(){return{getValues:function(){return __rows}}}}};txt_=function(){return 'Escuchando'};`,ctx);
const h=vm.runInContext(`iaHistorial_('549',0)`,ctx);
const last=h[h.length-1].content;
const ok1=/escrito antes de leer.*A la mañana/.test(last), ok2=!/escrito antes de leer[^\n]*No$/.test(last), ok3=!/escrito antes/.test(h[2].content);
console.log(ok1&&ok2&&ok3?'tarde: 3 ok':'FALLA', JSON.stringify(h));
