const fs=require('fs'),vm=require('vm');const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put:()=>{}})},Utilities:{formatDate:()=>''},
 LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const now=Date.now(), M=60000;
function fila(o){const c=Object.assign({wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',baja:'',ultimo_texto:'Bot: ¿Tiene la vacuna?',ultimo_in_ts:now-40*M,recordatorio_ts:0},o);return vm.runInContext('H_CHAT',ctx).map(k=>c[k]==null?'':c[k]);}
function correr(o){const sent=[];ctx.__f=[fila(o)];ctx.__sent=sent;
 vm.runInContext(`sheet_=function(){return{getLastRow:function(){return 2},getRange:function(){return{getValues:function(){return __f}}}}};
 botText_=function(c,t){__sent.push(t);return true};writeChat_=function(sh,r,c){};bump_=function(){};txt_=function(k){return k};`,ctx);
 vm.runInContext('pausaFicha()',ctx);return sent;}
const t=(n,o,esp)=>console.log(n, correr(o).length===esp?'ok':'FALLA');
t('40 min sin responder -> manda',{},1);
t('10 min -> no',{ultimo_in_ts:now-10*M},0);
t('ya mandado -> no',{recordatorio_ts:now-5*M},0);
t('habla el paciente -> no',{ultimo_texto:'Paciente: hola'},0);
t('otro trámite -> no',{tramite:'receta'},0);
t('modo humano -> no',{estado:'humano'},0);
t('pasadas 24 h -> no',{ultimo_in_ts:now-25*3600000},0);
