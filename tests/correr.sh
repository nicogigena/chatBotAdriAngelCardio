#!/bin/bash
# Corre todas las pruebas. Uso: bash tests/correr.sh [salida.txt]
# Cada línea: archivo | FALLA=n | resumen. Compará con la corrida anterior (diff) para ver qué se rompió.
cd "$(dirname "$0")"
out=${1:-/tmp/pruebas.txt}; : > "$out"
for f in *.js; do case $f in *dbg*) continue;; esac
  r=$(timeout 90 node "$f" 2>&1)
  nf=$(echo "$r" | grep -c "FALLA")
  sum=$(echo "$r" | grep -E "[0-9]+ ok, [0-9]+ fallas|[0-9]+/[0-9]+$" | tr '\n' ' ' | cut -c1-200)
  err=$(echo "$r" | grep -m1 -E "^[A-Za-z]*Error" | cut -c1-120)
  echo "$f | FALLA=$nf | $sum | $err" >> "$out"
done
echo "Listo: $out"; grep -v "FALLA=0" "$out"
