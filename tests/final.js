const fs=require('fs');eval(fs.readFileSync('examen.js','utf8').replace(/for\(let i=0;i<8[\s\S]*$/,'')
 +";props.EX_MODELOS='haiku';props.EX_REPETICIONES='5';delete props.EX_FILTRO;for(let i=0;i<8&&!props.EX_FIN;i++)vm.runInContext('examenBot()',ctx);"
 +"vm.runInContext('examenFinalOpus=examenFinalOpus',ctx);ctx.__sheets=sheets;delete props.EX_FIN;vm.runInContext('examenFinalOpus()',ctx);for(let i=0;i<20&&!props.EX_FIN;i++)vm.runInContext('examenBot()',ctx);console.log('filtro',props.EX_FILTRO,'filas',sheets['Examen_bot'].rows.length-1);");
