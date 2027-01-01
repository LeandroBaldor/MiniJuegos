#!/bin/bash
# Las opciones de tapar.py para cada personaje (1/1/2027). Uso: bash tapar_todos.sh carpeta_de_entrada carpeta_de_salida
# La entrada son los .webp y .json recién hechos por cortar_piezas.py (sin tapar). Pasar dos veces el mismo los agranda de más.
A=$1; B=$2; D=$(dirname "$0")
t(){ id=$1; shift; python3 "$D/tapar.py" "$A/$id.webp" "$A/$id.json" "$B/$id" "/tmp/tapar-$id" "$@"; }
for i in anubis cazador darkfight leonidas ronin scott helsing imhotep; do t $i; done
t armor lomo=46 arriba=170; t redman lomo=44 arriba=130 abajo=150; t reptile lomo=46 arriba=260; t diabliator lomo=40; t piranha lomo=44; t tiger lomo=40; t wolf lomo=40; t orco lomo=46
t lava lomo=52; t xeno lomo=36 cuello=60; t frank lomo=50 lomoY=.72; t thor cuello=60 nuca=46; t mutante torso=0
t minotauro lomo=40 espejo=161 foot=135 ankle=90 "rehacer=21,105;68,106;108,90;155,112;165,170;148,195;108,212;89,235;43,250;9,300;-55,168;-49,145;13,118" "solo=123,205;193,190;273,160;275,200;213,300;143,335;83,335;83,310;133,275"
