// v1.9.335: la droga impresa en la caja le gana a la que dedujo la IA (Graciela: "Coroval" salía bisoprolol, la caja dice amlodipina)
const vm = require('vm'), fs = require('fs');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
const R = x => vm.runInContext(x, ctx);
const leido = R("rcLeerTexto_('TIPO: caja\\nMEDICO: \\nCoroval 5 | Amlodipina | 5 mg | comprimidos | 30 |  | tomar | Coroval 5 Amlodipina 30 comprimidos')");
const x = leido.items[0];
eq([x.droga, x.principio, x.genFoto, x.mg, x.x_caja], ['Coroval 5 (amlodipina)', 'amlodipina', true, '5 mg', '30'], 'la caja trae marca y droga');
ctx.__x = x;
R("var YY = { droga: 'Coroval (bisoprolol)', principio: 'bisoprolol', mg: '5 mg', forma: 'comprimidos' }; rcDrogaDeFoto_(YY, __x);");
eq([R('YY.droga'), R('YY.principio')], ['Coroval 5 (amlodipina)', 'amlodipina'], 'la droga de la caja reemplaza a la de la IA');
eq(R('rcMismo_(__x, { droga: "Coroval (bisoprolol)", principio: "bisoprolol", mg: "5 mg" })'), true, 'se reconoce como el mismo remedio (por la marca)');
R("var Y2 = { droga: 'Coroval', mg: '5 mg' }; rcDrogaDeFoto_(Y2, __x);");
eq(R('Y2.droga'), 'Coroval 5 (amlodipina)', 'sin droga: queda la de la caja');
R("var Y3 = { droga: 'Losartán', mg: '50 mg' }; rcDrogaDeFoto_(Y3, { droga: 'Losartán 50', mg: '50 mg' });");
eq(R('Y3.droga'), 'Losartán', 'caja sin droga aparte: no cambia nada');
// v1.9.336: lo que escribió Graciela
const TXT = 'Los medicamentos que tomo son.\nCoroval 5 (amlodipina)\nRecetado hace tiempo por cardiologa de Sagrada Familia\nAntes tomaba Bisoprolol\nNo tengo las recetas de ese momento';
ctx.__t = TXT;
eq(R("rcYaNoToma_({ droga: 'Bisoprolol' }, __t)"), true, '"Antes tomaba Bisoprolol": no va');
eq(R("rcYaNoToma_({ droga: 'Coroval 5' }, __t)"), false, 'Coroval sí va');
eq(R("rcYaNoToma_({ droga: 'Valsartán' }, 'Tomaba losartán y ahora tomo valsartán')"), false, '"ahora tomo valsartán": va');
eq(R("rcYaNoToma_({ droga: 'Losartán' }, 'Tomaba losartán y ahora tomo valsartán')"), true, '"tomaba losartán": no va');
R("var G1 = rcConGenerico_({ droga: 'Coroval 5', mg: '5 mg' }, 'amlodipina', __t);");
eq([R('G1.droga'), R('G1.principio'), R('G1.genFoto')], ['Coroval 5 (amlodipina)', 'amlodipina', true], 'la droga que escribió queda y no la pisa la IA');
R("var G2 = rcConGenerico_({ droga: 'Coroval 5', mg: '5 mg' }, 'bisoprolol', 'Coroval 5');");
eq([R('G2.droga'), R('G2.principio || ""')], ['Coroval 5', ''], 'una droga que no escribió (la agregó la IA): no se toma');
console.log(ok + ' ok, ' + fail + ' fallas');
