const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8');
const store = {};
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, isNaN, RegExp,
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty: () => {} }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) } };
vm.createContext(ctx); vm.runInContext(code, ctx);
const rows = [
 ['identificacion','todos','1','nombre_apellido','n','','si','si'],
 ['identificacion','todos','2','fecha_nacimiento','f','','no','si'],
 ['identificacion','todos','2','mail','m','','no','si'],
 ['estudios','Natalia','1','tipo_estudio','t','','si','si'],
 ['estudios','Natalia','2','fecha_nacimiento','f','','si','si'],
 ['estudios','Natalia','2','mail','m','','si','si'],
 ['control','Pablo','1','motivo','m','','si','si'],
 ['primera_vez','Pablo','1','sexo','s','','si','si'],
];
ctx.sheet_ = () => ({ getLastRow: () => rows.length + 1, getRange: () => ({ getValues: () => rows }) });
const cat = vm.runInContext('catalogo_()', ctx);
let ok = 0, ff = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { ff++; console.log('FALLA', m, JSON.stringify(a)); } };
eq(cat.estudios.campos.map(f => f.campo), ['tipo_estudio'], 'estudios no duplica campos de identificación');
ctx.__cat = cat;
const falt = (t, d) => vm.runInContext('faltantes_(__cat, ' + JSON.stringify(d) + ', ' + JSON.stringify(t) + ')', ctx).map(x => x.f.campo);
eq(falt('control', {}), ['nombre_apellido', 'motivo'], 'control: nac y mail opcionales');
eq(falt('estudios', {}), ['nombre_apellido', 'tipo_estudio', 'fecha_nacimiento', 'mail'], 'estudios: nac y mail obligatorios');
eq(falt('estudios', { identificacion: { nombre_apellido: 'A', fecha_nacimiento: '01/01/1950', mail: 'a@b.c' }, estudios: { tipo_estudio: 'x' } }), [], 'completo');
eq(falt('estudios', { identificacion: { nombre_apellido: 'A', fecha_nacimiento: '01/01/1950' } }).concat(falt('control', { identificacion: { nombre_apellido: 'A' } })), ['tipo_estudio', 'mail', 'motivo'], 'ya cargados no se vuelven a pedir');
console.log(ok + ' ok, ' + ff + ' fallas');
// orden: los de identificación obligatorios solo en este trámite van al final
eq(falt('estudios', { identificacion: { nombre_apellido: 'A' } }), ['tipo_estudio', 'fecha_nacimiento', 'mail'], 'zanahoria primero: nac y mail al final');
// zanahoria
ctx.__c = { tramite: 'estudios', datos: JSON.stringify({ identificacion: { nombre_apellido: 'A' } }) };
const Z = (h) => vm.runInContext('zanahoria_(__c, __cat, ' + JSON.stringify(h) + ')', ctx);
const A = (t) => ({ role: 'assistant', content: t }), Uu = (t) => ({ role: 'user', content: t });
eq(Z([A('¿Qué estudio necesita?')]).indexOf('Natalia gestiona su solicitud de estudios complementarios') > 0, true, 'pide zanahoria Natalia');
eq(/no lo repitas/.test(Z([A('Con esto Natalia le arma la orden. ¿Qué estudio?'), Uu('x'), A('¿Quién se lo indicó?')])), true, 'no repite antes de 3');
eq(/recordale/.test(Z([A('Es para que Natalia pueda tramitarlo.'), A('a'), A('b'), A('c')])), true, 'repite a los 3');
ctx.__c = { tramite: 'primera_vez', datos: '{}' };
eq([/única vez/.test(Z([A('¿Nombre?')])), /requisito/.test(Z([A('¿Nombre?')]))], [true, true], 'primera vez con la ficha a medias: beneficios de la ficha (y no repetir lo del requisito)');
console.log(ok + ' ok, ' + ff + ' fallas (con zanahoria)');
