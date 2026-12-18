// Otros Mundos 1: La Mansión Embrujada — El ritual olvidado. La historia, los objetos, los documentos, las evidencias, los
// personajes, los diálogos, los acertijos, los capítulos y los finales. Todo son datos: mansion.ts los ejecuta.
//
// Lo que pasó (el jugador lo descubre de a poco; nunca se dice al principio):
// - 1880: nace Elena, hija de Edmundo y Leonor Valdemar. 1889: Elena aparece dormida para siempre en el jardín.
//   1890: Leonor muere de tristeza. Edmundo funda la Orden del Velo para recuperar a su hija.
// - 3 de marzo de 1893: el último ritual, en las catacumbas. Leyeron mal el manuscrito: donde decía abrir la
//   puerta para que ÉL entre, entendieron para que ELLA vuelva. La última línea la leyó la Voz de la Orden.
// - Se abrió un portal. Una entidad, el Velado, atrapó las almas y convirtió la casa en una prisión. Se alimenta
//   de recuerdos y de culpa: por eso todos despertaron sin memoria.
// - Cómo termina: Demian encuentra el Libro del Velo (en la tumba vacía del Maestro, en la cripta), y en él la
//   regla para cerrar la puerta: decir tres palabras en orden (VELO, MEMORIA, SILENCIO), que están escondidas en
//   la fuente del jardín, en la partida de ajedrez y en la losa de las catacumbas. Llega a la cámara del portal,
//   lo cierra, y en su lugar aparece una puerta que dice SALIDA, que se abre sola. Demian sale. Fin.
// - Los demonios: por la puerta no volvió Elena; entró ÉL (el Velado, que es Edmundo) y detrás, los que lo
//   siguen: el Verdugo, el Sabueso, el Destructor, el Brujo, Sin Rostro, la Alada, la Gárgola, el Ojo, el Consumido.
//   Rondan la casa y le obedecen. Al final, cuando la puerta se cierra, el Velado es arrastrado del otro lado y
//   los demonios se lanzan sobre Demian mientras la puerta de SALIDA se abre: hay que aguantar y correr.
// - Los "perdidos" (Inés, el doctor Funes, Matilde) eran de la Orden. El protagonista también: es Demian Arce, la
//   Voz, el que pronunció las últimas palabras. La nota del principio la escribió él mismo antes de olvidar.
// - Secreto: el Velado no vino de afuera. Es Edmundo, que se ofreció como recipiente para traer a su hija.

export interface ItemDef { name: string; desc: string; cat: 'luz' | 'llave' | 'objeto'; icon: string }

const KEY = (name: string, desc: string, color = 'hierro'): ItemDef => ({ name, desc, cat: 'llave', icon: `llave_${color}` });
export const ITEMS: Record<string, ItemDef> = {
  fosforo: { name: 'Fósforos', desc: 'Cada uno alumbra muy poquito unos 10 segundos. También sirven para prender los candelabros de la casa.', cat: 'luz', icon: 'fosforos' },
  vela_peq: { name: 'Vela pequeña', desc: 'Dura unos 3 minutos. Alumbra un círculo chico.', cat: 'luz', icon: 'cabo' },
  vela_grande: { name: 'Vela grande', desc: 'Dura unos 6 minutos. Alumbra un círculo mediano.', cat: 'luz', icon: 'vela' },
  lampara: { name: 'Lámpara de aceite', desc: 'Alumbra mediano unos 8 minutos por carga. Se recarga con aceite.', cat: 'luz', icon: 'lampara' },
  aceite: { name: 'Aceite', desc: 'Recarga la lámpara (+4 minutos). Se usa solo si tenés la lámpara.', cat: 'luz', icon: 'aceite' },
  linterna: { name: 'Linterna', desc: 'Alumbra lejos, pero solo hacia adelante. Unos 10 minutos con pilas.', cat: 'luz', icon: 'linterna' },
  pilas: { name: 'Pilas', desc: 'Cargan la linterna (+5 minutos). Se usan solas si tenés la linterna.', cat: 'luz', icon: 'pilas' },
  crucifijo: { name: 'Crucifijo', desc: 'Con la tecla ESPACIO aleja por un momento a lo que tengas muy cerca. Tarda en volver a servir.', cat: 'objeto', icon: 'crucifijo' },
  agua: { name: 'Agua bendita', desc: 'Con la tecla Q tirás un frasco hacia donde mirás. Lo que toca se deshace... por un tiempo.', cat: 'objeto', icon: 'agua' },
  te: { name: 'Té de tilo', desc: 'Calma los nervios: +35 de vida. Tocalo o apretá la tecla T.', cat: 'objeto', icon: 'te' },
  foto_1: { name: 'Pedazo de foto (izquierda)', desc: 'Un pedazo de una fotografía rota: gente con túnicas grises frente a un círculo.', cat: 'objeto', icon: 'foto' },
  foto_2: { name: 'Pedazo de foto (centro)', desc: 'Un pedazo del medio de una fotografía: un muchacho con un libro abierto. La cara está rota.', cat: 'objeto', icon: 'foto' },
  foto_3: { name: 'Pedazo de foto (derecha)', desc: 'Un pedazo de una fotografía: una puerta de luz y una nena.', cat: 'objeto', icon: 'foto' },
  fotografia: { name: 'Fotografía del ritual', desc: 'La foto entera. Trece personas con túnicas alrededor de un círculo. El que lee el libro tiene la cara quemada.', cat: 'objeto', icon: 'fotografia' },
  sello_1: { name: 'Placa de plata: VELO', desc: 'Una placa de plata negra que estaba en el fondo de la fuente del jardín. Tiene grabada una sola palabra: VELO. No sabés para qué sirve... todavía.', cat: 'objeto', icon: 'sello' },
  sello_2: { name: 'Placa de plata: SILENCIO', desc: 'Una placa de plata negra escondida en la torre de ajedrez. Dice: SILENCIO. Es igual a la otra placa. ¿Qué querrán decir?', cat: 'objeto', icon: 'sello' },
  sello_3: { name: 'Placa de plata: MEMORIA', desc: 'Una placa de plata negra que estaba bajo la losa de las catacumbas. Dice: MEMORIA. Lo que se pierde y se encuentra.', cat: 'objeto', icon: 'sello' },
  libro: { name: 'El Libro del Velo', desc: 'El manuscrito original del ritual, encuadernado en cuero negro. La última página explica cómo cerrar la puerta. Tocalo en Documentos para leerlo.', cat: 'objeto', icon: 'codice' },
  anillo: { name: 'Anillo de compromiso', desc: 'Un anillo con una piedra roja. Por dentro dice E. a L., 1872.', cat: 'objeto', icon: 'anillo' },
  llave_ala_este: KEY('Llave del ala este', 'Abre el ala este: en la planta baja, el pasillo este y el salón de juegos; arriba, el dormitorio principal.', 'plata'),
  llave_ala_oeste: KEY('Llave del ala oeste', 'Abre el ala oeste del primer piso.', 'hierro'),
  llave_servicio: KEY('Llave de servicio', 'Abre la escalera de servicio y la habitación de servicio III.', 'servicio'),
  llave_biblioteca: KEY('Llave de la biblioteca', 'Abre la biblioteca (pasillo oeste de la planta baja).', 'biblioteca'),
  llave_jardin: KEY('Llave del jardín', 'Abre el jardín interior.', 'jardin'),
  llave_sotano: KEY('Llave del sótano', 'Abre la bajada al sótano, al pie de la escalera de servicio.', 'sotano'),
  llave_capilla: KEY('Llave de la capilla', 'Abre la capilla (pasillo norte de la planta baja).', 'capilla'),
  llave_cripta: KEY('Llave de la cripta', 'Abre la cripta familiar, en las catacumbas.', 'cripta'),
  llave_ceremonial: KEY('Llave ceremonial', 'Abre la cámara del portal.', 'ceremonial'),
  llave_despacho: KEY('Llave del despacho', 'Abre el despacho del propietario (primer piso, norte).', 'despacho'),
  llave_laboratorio: KEY('Llave del laboratorio', 'Abre la sala de experimentos (segundo piso).', 'lab'),
};
for (let n = 1; n <= 18; n++) ITEMS[`llave_${n}`] = KEY(`Llave Nº ${n}`, `Una llave de bronce numerada. Abre la habitación de huéspedes ${n}.`, 'huesped');

export const DOCS: Record<string, { title: string; text: string }> = {
  nota_inicial: { title: 'Nota escrita a mano', text: 'Si estás leyendo esto, todavía estás a tiempo.\nNo confíes en todos los que dicen estar perdidos.\n\n(La letra es apurada, casi ilegible. Te resulta extrañamente familiar.)' },
  placa_retrato: { title: 'Placa de un retrato', text: 'Edmundo Valdemar con su esposa Leonor y su hija Elena. Invierno de 1889.\n\nAlguien rayó con una uña la cara de la nena.' },
  carta_huesped6: { title: 'Carta en la habitación 6', text: 'Querida hermana:\nel señor Valdemar nos recibió con mucha cortesía. Dice que esta noche "algo que se perdió va a volver". Nos dieron unas capas grises para la velada. No sé si reír o tener miedo.\n\n— A.' },
  carta_sin_enviar: { title: 'Carta sin enviar', text: 'Mamá:\nno vuelvo para Pascua. El señor me hizo un lugar en la mesa grande. Después de cenar bajamos todos y un muchacho de voz grave va a leer en voz alta el final de un libro muy viejo. Dicen que tiene una voz que hasta los muertos escuchan.\n\nSi esta carta te llega sin firma, es que la escribí demasiado tarde.' },
  diario_leonor: { title: 'Diario de Leonor Valdemar', text: '1889. Encontramos a Elena dormida en el jardín, junto a la fuente. No despertó más. El médico no supo decir de qué.\n\n1890. Edmundo ya no duerme. Habla con un libro viejo. Perdí mi anillo de compromiso entre las rosas muertas del jardín y no tengo fuerzas para buscarlo.' },
  arbol_genealogico: { title: 'Árbol genealógico de los Valdemar', text: 'Edmundo Valdemar — nació en 1841.\nLeonor Ibarra — nació en 1850. Se casaron en 1872.\nElena Valdemar — nació en 1880. Murió en 1889.\nLeonor murió en 1890.\n\n(En el margen, con tinta roja: Los retratos de la galería, en orden, guardan lo que sigue.)' },
  carta_edmundo: { title: 'Carta de Edmundo a la Voz', text: 'A mi Voz:\nnadie en la Orden tiene una voz como la tuya. Cuando yo levante la mano, leé la última línea del manuscrito sin dudar. No mires a la nena cuando la puerta se abra.\n\nTe debo todo.\n— E. V.' },
  placa_entrada: { title: 'Placa del vestíbulo', text: 'MANSIÓN VALDEMAR\nLo que se pierde, se busca. Lo que se busca, se encuentra.' },
  menu_ultima_cena: { title: 'Menú de la última cena', text: 'Cena del 3 de marzo de 1893\nTrece cubiertos.\n\nA la derecha del señor: el lector.\nA la izquierda: el doctor.\n\nA medianoche, todos abajo. Nadie lleva luz.' },
  diario_criada: { title: 'Diario de una criada', text: 'Los invitados del señor llegan de noche y se van de día, pálidos. Usan capas grises. El que más miedo me da es el joven de la voz grave: lee en voz alta en la biblioteca y las velas se apagan solas. Nunca le vi la cara: lee de espaldas, con la capucha puesta.\n\nMañana me voy de esta casa.' },
  tratado_ajedrez: { title: 'Tratado de ajedrez (anotado)', text: 'Nota del señor Valdemar en la última página:\nLa partida del salón quedó sin terminar. Las blancas dan mate en una: la torre baja a la octava fila, como el velo en la octava hora.' },
  apuntes_ajedrez: { title: 'Apuntes junto al tablero', text: '¿Dama a h7? No: el alfil la defiende.\n¿Caballo a f7? Jaque, pero el rey escapa.\nEl señor dijo que la respuesta estaba en la biblioteca.' },
  registro_orden: { title: 'Registro de la Orden del Velo', text: 'Participantes del ritual del 3 de marzo de 1893:\n\nMaestro: Edmundo Valdemar.\nDoctor: Ernesto Funes.\nGuardiana del círculo: Inés Lynch.\nCantora: Matilde Ocampo.\nTestigo: Arturo Rawson.\nAcólita: Aurora Díaz.\nY otros seis nombres, tachados con tanta fuerza que la pluma rompió el papel.\nLa Voz: (el renglón está arrancado de la hoja).\n\n(Inés, el doctor Funes y Matilde están en esta lista. Los que dicen estar perdidos... no lo están tanto. ¿Y quién era la Voz?)' },
  manuscrito_copia: { title: 'Copia del manuscrito del Velo', text: '...y la Voz dirá la última línea, y la puerta se abrirá para que...\n\nLa palabra que sigue está borroneada. Alguien escribió encima ELLA vuelva. Debajo, apenas, se lee la palabra original: ÉL entre.\n\nNota del copista: el original lo guardó el Maestro en la cripta familiar.' },
  carnet_baile: { title: 'Carnet de baile', text: 'Primer vals: E. V. y L. I.\nSegundo vals: (vacío)\nTercer vals: (vacío)\n\nDesde 1890 nadie bailó en este salón.' },
  confesion_ignacio: { title: 'Confesión del Padre Ignacio', text: 'Me negué a bendecir la reunión y me encerraron en la capilla. Escuché el canto bajo mis pies. La última línea la leyó un muchacho: le temblaba la voz, pero no se detuvo.\n\nQue Dios lo perdone. Y que me perdone a mí por no bajar.' },
  partitura: { title: 'Partitura: canción de cuna de Elena', text: 'Seis notas, escritas con letra de nena y corregidas por la de un adulto:\n\nMI · SOL · LA · SOL · MI · RE\n\nPara que Elena duerma. Tocar despacio.' },
  dibujo_elena: { title: 'Dibujo de Elena', text: '(Un dibujo con crayones del jardín: una fuente y cuatro estatuas alrededor. Al lado de cada una, un número.)\n\n1 — la de la LUNA\n2 — la del OJO\n3 — la de la LLAVE\n4 — la del VELO\n\nAsí las saludo cuando juego.' },
  diario_rawson: { title: 'Diario de Arturo Rawson', text: 'Ya no me acuerdo de mi nombre si no lo leo aquí: Arturo Rawson, habitación 13.\nCreo que yo era testigo de algo. Encontré el pedazo de una fotografía: alguien lee un libro, pero justo donde va la cara, la foto está rota. Voy a bajar a la bodega a buscar el resto.\n\nSi no vuelvo, búsquenme entre los barriles.' },
  carta_huesped18: { title: 'Carta en la habitación 18', text: 'No era una cena. No era un velorio. Era otra cosa, y yo dije que sí sin preguntar.\nSi alguien encuentra esto: no bajen. Lo que hay abajo no es una bodega.' },
  informe_experimentos: { title: 'Informe de los experimentos', text: 'Dr. E. Funes — Procedimiento de olvido.\n\nCon láudano, frío y la palabra correcta, un sujeto puede olvidar una noche entera. Probado en criados. Funciona.\n\nSi el ritual falla, lo aplicaremos a todos los participantes. Empezando por la Voz: es el que más tiene para olvidar. Su nombre no se anota en ningún papel.' },
  inscripcion_osario: { title: 'Inscripción del osario', text: 'Los huesos no recuerdan: por eso descansan.\nLos vivos que olvidan no descansan nunca.' },
  epitafio: { title: 'Epitafio de Edmundo Valdemar', text: 'La tumba está vacía.\n\nEn la tapa, con letras recientes: Me ofrecí como recipiente para que ella volviera. Ahora me llaman el Velado. Si alguien dice mi nombre, recordaré quién fui.\n\n— Edmundo' },
  bestiario: { title: 'Lo que vino por la puerta (notas del doctor Funes)', text: 'Desde aquella noche andan cosas por la casa. Subieron de abajo. Las anoto para no olvidarlas (qué ironía):\n\n• EL VERDUGO: armadura y hacha. Lento, pero si te ve con luz, corre.\n• EL SABUESO: ciego. Encuentra por el ruido. No correr.\n• EL DESTRUCTOR: rojo, enorme, con cuernos. Muy rápido: cortarle la vista con una puerta.\n• EL BRUJO: encapuchado, con fuego. Imita voces conocidas para atraer.\n• SIN ROSTRO: se come la luz de las velas.\n• LA ALADA: atraviesa paredes. Encuentra a quien camina.\n• LA GÁRGOLA: vigila desde arriba.\n• EL OJO: ve lejísimos, pero no en la oscuridad.\n• EL CONSUMIDO: aparece cuando se acaba la luz.\n\nLos fantasmas también cazan al que camina. Pero hay una regla que vale para todos, fantasmas y demonios: al que está escondido (debajo de una cama, en un armario, detrás de una cortina, bajo un escritorio) no lo ven ni lo pueden tocar. A oscuras, en cambio, te encuentran igual: solo tardan un poco más.\n\nTodos le obedecen a ÉL, al que no tiene cara. No sé qué es. Sé de dónde vino: de abajo de todo.' },
  grabacion: { title: 'Grabación del fonógrafo', text: '(Una voz de hombre, cansada:)\nSoy Edmundo Valdemar. Si alguien escucha esto, el doctor ya les hizo olvidar a todos. Lo que pasó esa noche fue culpa mía. Yo levanté la mano. Yo le pedí a la Voz que leyera, y la Voz me obedeció.\n\nHay que cerrar la puerta que abrimos. Para eso hace falta el Libro del Velo: lo van a enterrar conmigo, en la cripta de la familia, abajo de todo. La llave de la cripta queda acá, en mi despacho. En el libro están las palabras.\n\nY si alguna vez encuentran a la Voz, díganle que no fue su culpa... no del todo.' },
  libro_velo: { title: 'El Libro del Velo (última página)', text: 'Escrito con otra tinta, más nueva, con la letra temblorosa de Edmundo:\n\nPara cerrar la puerta hay que decir tres palabras frente a ella, en este orden:\n\n1. primero, lo que CUBRE;\n2. después, lo que SE PIERDE Y SE ENCUENTRA;\n3. por último, lo que CALLA.\n\nEscondí las tres palabras en la casa, grabadas en plata: una en el AGUA del jardín, una en el JUEGO que dejé sin terminar y una en la PIEDRA de los muertos. La cámara del portal se abre con la llave ceremonial, que dejé en la cripta.\n\nSi la puerta se cierra, la casa te va a dejar ir.' },
  fotografia: { title: 'La fotografía del ritual', text: 'Las tres partes encajan. Trece personas con túnicas grises alrededor de un círculo. En el medio, un muchacho lee un libro abierto. Justo donde va su cara, la foto está quemada, como si alguien le hubiera apoyado una vela encima.\n\nAl dorso: La Voz. 3/3/1893. Hay un nombre al lado, raspado hasta romper el papel.' },
  vision: { title: 'Visión en la cámara del ritual', text: 'Las velas se prenden solas y ves la noche entera, como si estuvieras ahí: la cena, la escalera, el círculo. Trece capas grises. El Maestro levanta la mano. Alguien empieza a leer la última línea... y reconocés esa voz. Es la tuya.\n\nLa cara quemada de la foto, el retrato raspado, el renglón arrancado, el nombre que nadie podía anotar: eras vos. Vos eras la Voz.\n\nLa puerta se abre detrás de la nena, que no vuelve, sino que se va. Y entra ÉL.\n\nDespués, el frío del doctor. Antes de olvidar, alcanzaste a escribir una nota con letra apurada y a dejarla en la habitación 7. Para vos mismo.\n\nRecordás todo. Te llamás Demian Arce.' },
};
export const DOC_ORDER = Object.keys(DOCS);

// Evidencias: lo que se descubre (se anota solo en el menú).
export const EVIDENCE: Record<string, string> = {
  simbolo_1: 'Un velo con un ojo, tallado en la habitación 9.',
  simbolo_2: 'El mismo símbolo, rayado en la pared de la habitación 1.',
  simbolo_3: 'El símbolo otra vez, pintado con algo rojo en la habitación 4.',
  participantes: 'Inés, el doctor Funes y Matilde figuran en el registro de la Orden: no son víctimas.',
  error_manuscrito: 'El manuscrito decía para que ÉL entre, no para que ELLA vuelva.',
  retrato_cubierto: 'En la galería II hay un retrato tapado de la Voz: alguien le raspó la cara.',
  cuerpo_rawson: 'El cuerpo de Arturo Rawson, entre los barriles de la bodega. Tenía en la mano una página arrancada: La Voz era...',
  grabacion: 'La grabación de Edmundo: él le pidió a la Voz que leyera. El Libro del Velo está en su tumba, en la cripta.',
  fotografia: 'La fotografía reconstruida: trece personas y, en el medio, la Voz leyendo. Su cara está quemada.',
  vision: 'Lo recordaste todo: la Voz eras vos. Vos leíste la última línea y abriste la puerta.',
  epitafio: 'El Velado es Edmundo Valdemar.',
  libro: 'Encontré el Libro del Velo: para cerrar el portal hay que decir tres palabras en orden (lo que cubre, lo que se pierde y se encuentra, lo que calla).',
  palabras: 'Tengo las tres palabras: VELO, MEMORIA y SILENCIO.',
};

export type NpcId = 'ambrosio' | 'bartolome' | 'cornelio' | 'teodoro' | 'ines' | 'funes' | 'matilde' | 'elena' | 'leonor' | 'lieder' | 'ignacio' | 'ofelia' | 'aurora' | 'rawson';
export type NpcLook = 'butler' | 'woman' | 'man' | 'oldwoman' | 'ghost_girl' | 'ghost_lady' | 'ghost_musician' | 'ghost_priest' | 'ghost_nurse' | 'ghost_cultist' | 'ghost_guest';
export const NPCS: Record<NpcId, { name: string; role: string; look: NpcLook; ghost?: boolean; showIf?: string }> = {
  ambrosio: { name: 'Ambrosio', role: 'Primer mayordomo', look: 'butler' },
  bartolome: { name: 'Bartolomé', role: 'Mayordomo de la biblioteca', look: 'butler' },
  cornelio: { name: 'Cornelio', role: 'Mayordomo del comedor', look: 'butler' },
  teodoro: { name: 'Teodoro', role: 'Mayordomo del segundo piso', look: 'butler' },
  ines: { name: 'Inés', role: 'Dice que despertó perdida', look: 'woman' },
  funes: { name: 'Doctor Funes', role: 'Dice que despertó perdido', look: 'man' },
  matilde: { name: 'Matilde', role: 'Habla sola', look: 'oldwoman' },
  elena: { name: 'Una niña', role: 'Fantasma con vestido antiguo', look: 'ghost_girl', ghost: true },
  leonor: { name: 'Una dama', role: 'Fantasma aristocrática', look: 'ghost_lady', ghost: true },
  lieder: { name: 'El músico', role: 'Fantasma junto al piano', look: 'ghost_musician', ghost: true },
  ignacio: { name: 'Padre Ignacio', role: 'Fantasma del capellán', look: 'ghost_priest', ghost: true },
  ofelia: { name: 'La enfermera', role: 'Fantasma de la sala de experimentos', look: 'ghost_nurse', ghost: true },
  aurora: { name: 'Una acólita', role: 'Fantasma de la Orden', look: 'ghost_cultist', ghost: true },
  rawson: { name: 'Arturo Rawson', role: 'Fantasma de un huésped', look: 'ghost_guest', ghost: true, showIf: 'cuerpo_hallado' },
};

// Lo que se anota la primera vez que te cruzás con cada demonio.
export const DEMON_LORE: Record<string, string> = {
  fantasma: 'Los fantasmas: si caminás, te encuentran aunque haya paredes. Escondete (tecla E): cama, armario, cortina, escritorio.',
  presencia: 'La Presencia: si te ve caminar, te sigue. Escondete (tecla E).',
  alto: 'El Verdugo: lento, pero si te ve con luz, corre. Te ve de lejos.',
  reptante: 'El Sabueso: es ciego. Te encuentra por el ruido. No corras.',
  cornudo: 'El Destructor: enorme y rápido. Cortale la vista con una puerta o escondete.',
  imitador: 'El Brujo: imita voces de gente que conocés para llevarte hasta él.',
  sinrostro: 'Sin Rostro: se come la luz. Alejate antes de quedarte a oscuras.',
  consumido: 'El Consumido: viene cuando se te acaba la luz.',
  espectro: 'La Alada: atraviesa paredes. Si caminás, te encuentra.',
  gargola: 'La Gárgola: te vigila desde arriba y baja cuando te ve.',
  ojo: 'El Ojo: ve lejísimos, pero no en la oscuridad. Apagá la luz.',
  estatua: 'La Estatua: solo se mueve cuando no la mirás.',
};

// Lo que los diálogos pueden mirar del juego.
export interface View { flags: Set<string>; inv: Record<string, number>; docs: Set<string>; souls: number; memories: number; seals: number; seq: Record<string, string[]> }
export interface Cond { flags?: string[]; not?: string[]; items?: string[]; noItems?: string[]; docs?: string[]; noDocs?: string[]; souls?: number; memories?: number; seals?: number }
export interface Effect {
  give?: [string, number][]; take?: string[]; flags?: string[]; heal?: number; hurt?: number; checkpoint?: boolean; doc?: string; evidence?: string;
  journal?: string; minutes?: number; special?: string; seq?: [string, string]; seqReset?: string;
}
export interface Option { label: string; next?: string; if?: Cond; do?: Effect }
export type Speaker = NpcId | 'cosa';
export interface DlgNode { who: Speaker; title?: string; text: string | ((v: View) => string); do?: Effect; options: Option[] }

export const has = (v: View, item: string) => (v.inv[item] ?? 0) > 0;
export function check(v: View, c?: Cond) {
  if (!c) return true;
  return (c.flags ?? []).every(f => v.flags.has(f)) && (c.not ?? []).every(f => !v.flags.has(f))
    && (c.items ?? []).every(i => has(v, i)) && (c.noItems ?? []).every(i => !has(v, i)) && (c.docs ?? []).every(d => v.docs.has(d)) && (c.noDocs ?? []).every(d => !v.docs.has(d))
    && (c.souls === undefined || v.souls >= c.souls) && (c.memories === undefined || v.memories >= c.memories) && (c.seals === undefined || v.seals >= c.seals);
}

// Acertijos de secuencia: cada opción agrega un paso; al completar se compara con la respuesta.
export const PUZZLES: Record<string, { answer: string[]; ok: string; fail: string }> = {
  piano: { answer: ['MI', 'SOL', 'LA', 'SOL', 'MI', 'RE'], ok: 'piano_ok', fail: 'piano_mal' },
  retratos: { answer: ['edmundo', 'boda', 'elena', 'familia'], ok: 'retratos_ok', fail: 'retratos_mal' },
  estatuas: { answer: ['luna', 'ojo', 'llave', 'velo'], ok: 'estatuas_ok', fail: 'estatuas_mal' },
  cierre: { answer: ['VELO', 'MEMORIA', 'SILENCIO'], ok: 'cierre_ok', fail: 'cierre_mal' },
};
export const NOTES = ['DO', 'RE', 'MI', 'FA', 'SOL', 'LA', 'SI'];
const seqText = (v: View, id: string) => (v.seq[id] ?? []).join(' · ');

const ambHint = (v: View) => {
  if (!v.flags.has('cap2')) return 'Hay otras personas en la casa, señor. Dicen que despertaron como usted. Escúchelas... pero no les crea todo. Y mire bien las paredes de las habitaciones: hay marcas.';
  if (!v.flags.has('piano_ok')) return 'La biblioteca está abajo, en el pasillo oeste. La llave suele quedar en la cocina. Bartolomé cuida los libros: él tiene la llave de servicio.';
  if (!v.flags.has('pasaje_biblioteca') || !v.docs.has('registro_orden')) return 'La biblioteca guarda más de lo que muestra. El señor siempre empezaba sus lecturas por el Infierno.';
  if (v.memories < 2) return 'Los retratos de la galería, la habitación trece, la sala de experimentos... Las fotografías rotas siempre quieren volver a ser una.';
  if (!v.inv.libro) return 'El libro del señor, señor. Lo enterraron con él, en la cripta de la familia, bajo las catacumbas. Para bajar al sótano hace falta la llave que guardaba el Padre Ignacio en la capilla. Y lleve luz de sobra.';
  if (v.seals < 3) return `Las palabras que dice el libro, señor: en el agua del jardín, en la partida de ajedrez sin terminar y en la piedra de las catacumbas. Tiene ${v.seals} de 3.`;
  if (!v.flags.has('portal_cerrado')) return 'Ya lo tiene todo. Baje al nivel del ritual y diga las palabras frente a la puerta, en el orden del libro. Y después... váyase, señor. Váyase.';
  return 'Váyase, señor. La puerta está abierta.';
};

// Cuánto sabe el jugador de aquella noche (para dosificar lo que dicen las personas):
// 0 = nada; 1 = leyó el registro de la Orden; 2 = escuchó la grabación de Edmundo; 3 = lo recordó todo (la visión).
export const etapa = (v: View) => v.flags.has('rec_vision') ? 3 : v.flags.has('rec_grabacion') ? 2 : v.docs.has('registro_orden') ? 1 : 0;
const by = (v: View, ...t: string[]) => t[Math.min(etapa(v), t.length - 1)];
// Después de cada respuesta: volver a las preguntas o irse (las otras se pueden hacer en otro momento).
const otra = (hub: string): Option[] => [{ label: 'Preguntar otra cosa.', next: hub }, { label: 'Irse.' }];

export const DIALOG: Record<string, DlgNode> = {
  // ── Ambrosio: ayuda. Sabe quién es el protagonista y no se lo dice hasta el final.
  amb_hola: {
    who: 'ambrosio', text: 'Señor... ¿se siente bien? Soy Ambrosio, primer mayordomo de la casa. No me pregunte quién es usted: no me corresponde decírselo. Y no intente salir. Las puertas de afuera no abren desde hace... desde hace mucho.',
    do: { flags: ['hablo_ambrosio'], journal: 'Conocí a Ambrosio, el primer mayordomo. Parece saber quién soy, pero no me lo quiere decir.' },
    options: [{ label: '¿Desde cuándo?', next: 'amb_noche' }, { label: '¿Hay alguien más en la casa?', next: 'amb_otros' }],
  },
  amb_noche: { who: 'ambrosio', text: 'Desde la última cena del señor Valdemar. Esa noche algo salió mal y la casa se cerró. Shhh... ¿Escucha? Algo viene por el pasillo.', options: [{ label: '¿Qué hago?', next: 'amb_esconder' }] },
  amb_otros: { who: 'ambrosio', text: 'Otros que despertaron como usted. Y otros que ya no despiertan. Shhh... ¿Escucha? Algo viene por el pasillo.', options: [{ label: '¿Qué hago?', next: 'amb_esconder' }] },
  amb_esconder: {
    who: 'ambrosio', text: '¡Escóndase! En un armario, debajo de una cama, detrás de una cortina, bajo un escritorio: acérquese y apriete E. Esconderse es lo único que sirve. Y no salga hasta que se vaya.',
    options: [{ label: 'Voy.', do: { special: 'tutorial', flags: ['tutorial_on'], checkpoint: true } }],
  },
  amb_espera: { who: 'ambrosio', text: '¡Escóndase, señor! En un armario, debajo de una cama, detrás de una cortina, bajo un escritorio... Acérquese y apriete E.', options: [{ label: 'Voy.' }] },
  amb_listo: {
    who: 'ambrosio', text: 'Ya pasó. Lo llaman la Presencia. No es lo único que anda suelto por la casa desde esa noche, señor: hay cosas peores. Demonios, dicen algunos. Cada uno caza a su manera; en la biblioteca hay unas notas del doctor sobre ellos. Tome: el crucifijo del Padre Ignacio (ESPACIO, solo si la tiene encima) y la llave del ala oeste. Ahí despertaron otros. Un consejo: la luz se gasta. Junte velas, fósforos, aceite.',
    do: { give: [['crucifijo', 1], ['llave_ala_oeste', 1], ['fosforo', 3]], flags: ['cap1'], checkpoint: true, journal: 'Me escondí de la Presencia. Ambrosio me dio el crucifijo y la llave del ala oeste.' },
    options: [{ label: 'Gracias, Ambrosio.' }],
  },
  amb_menu: {
    who: 'ambrosio', text: 'Para servirle, señor.',
    options: [
      { label: '¿Algún consejo?', next: 'amb_pista' },
      { label: '¿Qué pasó en esa cena?', next: 'amb_cena' },
      { label: '¿Usted sabe quién soy?', next: 'amb_quien' },
      { label: 'Me quedé sin luz.', next: 'amb_luz', if: { flags: ['sin_luz'] } },
      { label: 'Nada, gracias.', do: { checkpoint: true } },
    ],
  },
  amb_pista: { who: 'ambrosio', text: ambHint, do: { checkpoint: true }, options: otra('amb_menu') },
  amb_cena: {
    who: 'ambrosio', text: v => by(v,
      'El señor Valdemar invitaba a cenar a gente que llegaba de noche y se iba de día. Esa fue la última cena. Yo serví el primer plato y después me mandaron a dormir. Cuando desperté, la casa estaba así. Es todo lo que puedo decirle... por ahora.',
      'Así que ya leyó la lista. Sí, señor: no eran cenas de amigos. Eran reuniones de esa Orden. Yo nunca bajé con ellos. Pero esa noche los oí cantar debajo del piso, y después oí una sola voz leyendo. Y después, gritos.',
      'El señor dejó dicho cómo arreglarlo, ¿no es cierto? Entonces haga lo que dice la grabación. Y no le pregunte a nadie más: en esta casa no todos quieren que esa puerta se cierre.',
      'Ahora sabe lo mismo que yo. Esa noche le serví la cena a usted, señor Arce, a la derecha del señor. Lo vi bajar con los demás y no lo detuve. Por eso le sirvo ahora.'),
    options: otra('amb_menu'),
  },
  amb_luz: { who: 'ambrosio', text: 'Tengo una vela guardada. Pero la casa cobra todo lo que da, señor: va a sentir el frío por un rato.', options: [{ label: 'La acepto. (−15 de vida y pasan 10 minutos)', do: { give: [['vela_peq', 1]], hurt: 15, minutes: 10, checkpoint: true } }, { label: 'Mejor no.' }] },
  amb_quien: { who: 'ambrosio', text: v => v.flags.has('portal_cerrado') ? 'Usted es el señor Demian Arce. Y ahora es libre. Váyase, señor, antes de que la casa cambie de idea.' : etapa(v) >= 3 ? 'Ahora lo sabe, señor Arce. Y yo nunca dejé de servirle. Cierre esa puerta.' : 'Lo sé. Y por eso mismo no se lo voy a decir: si se lo digo, no me va a creer. Si lo encuentra usted, sí.', options: otra('amb_menu') },

  // ── Inés: aterrorizada, encerrada en la habitación 3. Fue la guardiana del círculo.
  ines_puerta: {
    who: 'ines', title: 'Detrás de la puerta', text: '(Una voz de mujer, del otro lado:) ¿Quién es? ¡No entre! Ellos golpean igual, ellos también hablan como personas...',
    options: [
      { label: 'Me desperté en la habitación 7. No sé quién soy.', next: 'ines_abre' },
      { label: 'Abrí o la tiro abajo.', next: 'ines_no' },
    ],
  },
  ines_no: { who: 'ines', title: 'Detrás de la puerta', text: '¡No! ¡Váyanse! (La oís llorar. La puerta sigue trabada.)', options: [{ label: 'Perdón. Me desperté en la habitación 7, no sé quién soy.', next: 'ines_abre' }, { label: 'Irse.' }] },
  ines_abre: { who: 'ines', title: 'Detrás de la puerta', text: '...Yo tampoco sé quién soy. Bueno. Pase. Rápido.', options: [{ label: 'Entrar.', do: { special: 'open_ines' } }] },
  ines_hola: {
    who: 'ines', text: 'Me llamo Inés. Creo. Desperté acá con esta llave en el bolsillo y un frío que no se va. Vi cosas en el pasillo: algo muy alto que camina despacio. Tome la llave, yo no pienso salir.',
    do: { give: [['llave_ala_este', 1]], flags: ['hablo_ines'], checkpoint: true, journal: 'Conocí a Inés: aterrada, encerrada en la habitación 3. Me dio la llave del ala este.' },
    options: [
      { label: '¿Qué es lo último que recordás?', next: 'ines_ultimo' },
      { label: '¿Escuchaste algo esa noche?', next: 'ines_oiste' },
      { label: '¿Conocés a los demás?', next: 'ines_otros' },
      { label: 'Cuidate, Inés.' },
    ],
  },
  ines_despues: {
    who: 'ines', text: '(Inés abre apenas la puerta del ropero donde se esconde.) ¿Otra vez vos? Hablá bajo.',
    options: [
      { label: '¿Qué es lo último que recordás?', next: 'ines_ultimo' },
      { label: '¿Escuchaste algo esa noche?', next: 'ines_oiste' },
      { label: '¿Conocés a los demás?', next: 'ines_otros' },
      { label: 'Cuidate, Inés.' },
    ],
  },
  ines_ultimo: {
    who: 'ines', text: v => by(v,
      'Un vestido gris que no era mío. Y estar parada mucho rato, tomada de las manos con otra gente, en una ronda. Yo tenía que cuidar algo... que nadie se soltara, creo. No sé por qué. Me duele la cabeza cuando lo intento.',
      'Guardiana del círculo. Eso dice la lista, ¿no? Ahora me acuerdo un poco más: yo cuidaba que nadie se soltara de la ronda antes de que terminara la lectura. Nadie se soltó. Ojalá alguien se hubiera soltado.',
      'Guardiana del círculo. Yo cuidaba que nadie se soltara de la ronda antes de que terminara la lectura. Nadie se soltó. Ojalá alguien se hubiera soltado.',
      'Ya sabés quién leyó. Yo estaba al lado y no lo frené. Estamos a mano, creo.'),
    options: otra('ines_despues'),
  },
  ines_oiste: {
    who: 'ines', text: v => by(v,
      'Un canto. Muchas voces juntas, muy bajito. Y después una sola voz, de muchacho, leyendo algo en un idioma que no era el nuestro. Cuando terminó de leer hizo un frío... el mismo frío que tengo ahora. Si alguna vez escucho esa voz de nuevo, la voy a reconocer.',
      'El canto y la voz del muchacho que leía. Si alguna vez escucho esa voz de nuevo, la voy a reconocer. Estoy segura.',
      'El canto y la voz del muchacho que leía. Si alguna vez escucho esa voz de nuevo, la voy a reconocer. Estoy segura.',
      'Te dije que iba a reconocer esa voz. La tuve enfrente todo este tiempo y no la reconocí. El doctor hizo muy bien su trabajo.'),
    options: otra('ines_despues'),
  },
  ines_otros: {
    who: 'ines', text: v => by(v,
      'A la señora que canta en el pasillo norte creo que la conozco. Al doctor no. Bueno... me da miedo, y no sé por qué. ¿Eso cuenta como conocerlo?',
      'Estamos todos en esa lista: la señora que canta, el doctor, yo. El doctor sabe más que nosotras. Preguntale qué nos dio de tomar esa noche.'),
    options: otra('ines_despues'),
  },

  // ── El doctor Funes: oculta información. Preparó el olvido.
  funes_hola: {
    who: 'funes', text: 'Ah, otro despierto. Ernesto Funes, médico. Me invitaron a una... consulta. Pérdida de memoria colectiva, interesantísimo. Usted no se preocupe: los recuerdos son un estorbo.',
    do: { flags: ['hablo_funes'], journal: 'Conocí al doctor Funes en la galería I. Habla de la memoria con demasiado entusiasmo.' },
    options: [
      { label: '¿Qué consulta?', next: 'funes_evasivo' },
      { label: '¿Por qué los recuerdos son un estorbo?', next: 'funes_estorbo' },
      { label: '¿Qué sabe de mí?', next: 'funes_vos' },
      { label: 'Nos vemos, doctor.' },
    ],
  },
  funes_menu: {
    who: 'funes', text: 'Usted otra vez.',
    options: [
      { label: '¿Qué consulta?', next: 'funes_evasivo', if: { noDocs: ['registro_orden'] } },
      { label: 'Usted está en el registro de la Orden, doctor.', next: 'funes_confiesa', if: { docs: ['registro_orden'], not: ['funes_confeso'] } },
      { label: '¿Qué nos dio esa noche?', next: 'funes_olvido', if: { flags: ['funes_confeso'] } },
      { label: '¿Por qué los recuerdos son un estorbo?', next: 'funes_estorbo' },
      { label: '¿Qué sabe de mí?', next: 'funes_vos' },
      { label: 'Nos vemos, doctor.' },
    ],
  },
  funes_evasivo: { who: 'funes', text: 'Secreto médico. Mire esos retratos, mejor: la familia Valdemar. Están desordenados desde hace años, y a mí el desorden me pone nervioso.', options: otra('funes_menu') },
  funes_estorbo: {
    who: 'funes', text: v => by(v,
      'Porque duelen, joven. Mírese: no sabe ni cómo se llama y, sin embargo, está bastante tranquilo. Eso es un regalo. Hay gente en esta casa que sería muy desdichada si se acordara de todo.',
      'Porque duelen, joven. Hay gente en esta casa que sería muy desdichada si se acordara de todo. Créame: yo sé de qué hablo.',
      'Porque duelen, joven. Hay gente en esta casa que sería muy desdichada si se acordara de todo. Créame: yo sé de qué hablo.',
      'Y ahora que recuerda, ¿está mejor? Se lo dije.'),
    options: otra('funes_menu'),
  },
  funes_confiesa: {
    who: 'funes', text: '(Se le borra la sonrisa.) Está bien. Sí, yo estaba en la Orden. Esa noche, si algo salía mal, nadie tenía que acordarse de nada: para eso me invitaron. Algo salió mal. Tome, la llave de mi laboratorio, en el segundo piso. Ahí están mis notas.',
    do: { give: [['llave_laboratorio', 1]], flags: ['funes_confeso'], evidence: 'participantes', journal: 'El doctor Funes confesó que estaba en la Orden y que su trabajo era que nadie recordara. Me dio la llave de su laboratorio.', checkpoint: true },
    options: [{ label: '¿Qué nos dio esa noche?', next: 'funes_olvido' }, { label: 'Irse.' }],
  },
  funes_olvido: { who: 'funes', text: 'Láudano, frío y una palabra. Los dormí a todos, uno por uno, en el orden que me dio el Maestro. Funcionó demasiado bien: al final me lo apliqué a mí mismo. Por eso no le sirvo de mucho.', options: otra('funes_menu') },
  funes_vos: {
    who: 'funes', text: v => etapa(v) >= 3 ? 'Que usted fue el primero. El Maestro insistió: a la Voz, antes que a nadie. Recién ahora entiendo por qué.'
      : v.flags.has('funes_confeso') ? 'Que no figura en mi registro, joven. Pero el registro tiene seis nombres tachados. Quizás usted sea uno de esos seis... o quizás vino después, a buscar a alguien. No me acuerdo. Ya le dije: me lo apliqué a mí también.'
      : 'Nada. Absolutamente nada. (Lo dice demasiado rápido.)',
    options: otra('funes_menu'),
  },

  // ── Matilde: rara. Dice cosas que se entienden al final.
  matilde_hola: {
    who: 'matilde', text: '(Una señora mayor le habla a la pared, tarareando.) Mi-sol-la... no, no... ¿Vos? (Te mira fijo.) Ay, qué alegría. Volviste. Siempre vuelve alguien.',
    do: { flags: ['hablo_matilde'], journal: 'Matilde, en el pasillo norte, dice que volví. Tararea una canción de cuna y le habla a la pared.' },
    options: [
      { label: '¿Por qué decís que volví?', next: 'matilde_volviste' },
      { label: '¿Qué canción es esa?', next: 'matilde_cancion' },
      { label: '¿Con quién hablás?', next: 'matilde_pared' },
      { label: 'Me voy.' },
    ],
  },
  matilde_despues: {
    who: 'matilde', text: '(Tararea mirando la pared.) Mi... sol... la...',
    options: [
      { label: '¿Por qué decís que volví?', next: 'matilde_volviste' },
      { label: '¿Qué canción es esa?', next: 'matilde_cancion' },
      { label: '¿Con quién hablás?', next: 'matilde_pared' },
      { label: 'Me voy.' },
    ],
  },
  matilde_volviste: {
    who: 'matilde', text: v => etapa(v) >= 3 ? 'Porque eras vos el que leía. Yo cantaba, vos leías. Ya te acordás, ¿no? Se te nota en los ojos. Yo también me acuerdo a veces. Después se me pasa, por suerte.'
      : 'Porque te vi irte. Bajaste la escalera con todos nosotros y no subiste más. Yo tampoco subí, ¿sabés? Pero yo me quedé acá, cantando. (Se ríe.) ¿Me ayudás a cantar?',
    options: otra('matilde_despues'),
  },
  matilde_cancion: { who: 'matilde', text: v => v.flags.has('piano_ok') ? 'Ya la tocaste, ¿no? La escuché desde acá. Qué lindo. La nena seguro que también la escuchó.' : 'La de la nena. Se la tocaban en el piano grande, abajo. La partitura... arriba, con los juguetes. Arriba de todo.', options: otra('matilde_despues') },
  matilde_pared: {
    who: 'matilde', text: v => by(v,
      'Con la pared. La pared también tiene voz, ¿sabés? Pero esa miente. Me dice que la nena va a volver. Hace años que me lo dice.',
      'Con la pared. Yo era la cantora: cantábamos para que la nena volviera. La pared sigue diciendo que va a volver. Miente. La nena no vuelve. Lo que vino fue otra cosa.'),
    options: otra('matilde_despues'),
  },

  // ── Cornelio: manipula. Está del lado de ÉL.
  cor_hola: {
    who: 'cornelio', text: 'Bienvenido al comedor, señor. Cornelio, para servirle. ¿Un té caliente? Le vendría bien: tiene cara de haber visto un fantasma.',
    do: { flags: ['hablo_cornelio'], journal: 'Cornelio, el mayordomo del comedor, me ofreció té. Demasiado amable.' },
    options: [{ label: 'Sí, gracias.', next: 'cor_te' }, { label: 'No, gracias.', next: 'cor_menu' }],
  },
  cor_te: { who: 'cornelio', text: '(El té tiene un gusto amargo, como a remedio.) Excelente. Ahora va a olvidar un poquito más... digo, va a descansar un poquito más.\n\n(−20 de vida.)', do: { hurt: 20, flags: ['bebio_te'] }, options: [{ label: '...', next: 'cor_menu' }] },
  cor_menu: {
    who: 'cornelio', text: '¿En qué puedo servirle?',
    options: [
      { label: '¿Qué sabe de los otros perdidos?', next: 'cor_mentira' },
      { label: '¿Cómo se sale de la casa?', next: 'cor_salir' },
      { label: '¿Cómo fue la última cena?', next: 'cor_cena' },
      { label: 'Nada.' },
    ],
  },
  cor_mentira: { who: 'cornelio', text: 'La señora Inés tiene la culpa de todo, señor: esa noche ella no dejó que nadie se fuera. Y el doctor es un buen hombre. No pierda el tiempo con ellos.', do: { flags: ['mentira_cornelio'] }, options: otra('cor_menu') },
  cor_salir: { who: 'cornelio', text: 'Muy fácil, señor. El señor Valdemar tenía un libro. Cuando lo encuentre, léalo en voz alta, tal como está escrito, abajo de todo, frente a la puerta. Así todo vuelve a ser como antes y todos nos vamos a casa. Créame: yo serví esa cena.', do: { flags: ['consejo_cornelio'] }, options: otra('cor_menu') },
  cor_cena: {
    who: 'cornelio', text: v => by(v,
      'Hermosa, señor. Trece cubiertos. El señor Valdemar estaba muy contento: dijo que esa noche alguien iba a volver a casa. (Sonríe.) Y alguien volvió.',
      'Ah, leyó la lista. Entonces sabe que hubo un lector. Le cuento un secreto: era el muchacho de la biblioteca, Bartolomé. Siempre leyendo en voz alta, ese chico... Pregúntele a él.',
      'Ah, leyó la lista. Entonces sabe que hubo un lector. Le cuento un secreto: era el muchacho de la biblioteca, Bartolomé. Siempre leyendo en voz alta, ese chico... Pregúntele a él.',
      '(Ya no sonríe.) Usted tendría que haber leído lo que estaba escrito, señor. Todavía está a tiempo.'),
    options: otra('cor_menu'),
  },

  // ── Bartolomé: biblioteca. Ayuda. Cornelio lo acusa de ser el lector (es mentira).
  bar_hola: {
    who: 'bartolome', text: '¡Ay! ¡Señor! Perdone... creí que era... nada, nadie. Bartolomé, de la biblioteca. Tome, la llave de servicio: abre la escalera de atrás. Arriba de todo, en el desván, el señor guardaba las cosas de la niña.',
    do: { give: [['llave_servicio', 1]], flags: ['hablo_bartolome'], checkpoint: true, journal: 'Bartolomé me dio la llave de servicio (escalera de atrás y habitación de servicio III). Se asustó al verme.' },
    options: [
      { label: '¿Qué hay en esta biblioteca?', next: 'bar_secreto' },
      { label: '¿Quién creíste que era?', next: 'bar_quien' },
      { label: '¿Qué niña?', next: 'bar_nina' },
      { label: 'Gracias.' },
    ],
  },
  bar_despues: {
    who: 'bartolome', text: 'Bartolomé, para servirle. (Mira la puerta, nervioso.)', do: { checkpoint: true },
    options: [
      { label: '¿Qué hay en esta biblioteca?', next: 'bar_secreto' },
      { label: '¿Quién creíste que era?', next: 'bar_quien' },
      { label: '¿Qué niña?', next: 'bar_nina' },
      { label: 'Gracias.' },
    ],
  },
  bar_secreto: { who: 'bartolome', text: v => v.flags.has('pasaje_biblioteca') ? 'Ya encontró el cuarto de atrás. Yo nunca entré ahí, señor. No me dejaban.' : 'Más de lo que se ve. El señor siempre empezaba sus lecturas por el Infierno. Siempre. Decía que así se llegaba al Paraíso.', options: otra('bar_despues') },
  bar_quien: {
    who: 'bartolome', text: v => by(v,
      'A uno de los invitados del señor. Un joven que venía de noche a leer en voz alta, acá mismo, y las velas se apagaban solas. Nunca le vi la cara: leía de espaldas, con la capucha puesta. Me daba miedo. Todavía me da.',
      v.flags.has('mentira_cornelio') || v.flags.has('consejo_cornelio') ? '¿Cornelio le dijo que yo era el lector? ¡Mentira, señor! Yo solo cuido los libros. El que leía tenía otra voz, más grave. Aunque... ¿sabe qué? Ya no me acuerdo cómo sonaba. Se me borró.' : 'Al joven que venía de noche a leer, el de la capucha. Tenía la voz más grave que la mía. Aunque... ¿sabe qué? Ya no me acuerdo cómo sonaba. Se me borró.',
      'Al joven que venía de noche a leer, el de la capucha. Ya no me acuerdo cómo sonaba su voz. Se me borró.',
      'Era usted, ¿no? Por eso me asusté tanto cuando entró. Algo en mí se acordaba.'),
    options: otra('bar_despues'),
  },
  bar_nina: { who: 'bartolome', text: 'Elena, la hija del señor. Sus juguetes, sus dibujos, su música: el señor no dejó que nadie tocara nada. (Baja la voz.) Una tarde se durmió en el jardín, al lado de la fuente, y no despertó más. Tenía nueve años. Desde ese día el señor dejó de dormir.', options: otra('bar_despues') },

  // ── Teodoro: mudo, escribe tarjetas.
  teo_hola: {
    who: 'teodoro', text: '(Un mayordomo alto, con la boca cosida con hilo negro, te da una tarjeta.)\nEl señor Rawson, de la 13, bajó a la bodega y no volvió. Tenía un pedazo de foto.',
    do: { flags: ['hablo_teodoro'], checkpoint: true, journal: 'Teodoro, el mayordomo mudo: Rawson (habitación 13) bajó a la bodega y no volvió.' },
    options: [
      { label: '¿Quién era el señor Rawson?', next: 'teo_rawson' },
      { label: '¿Qué te pasó en la boca?', next: 'teo_boca' },
      { label: '¿Dónde están las llaves de este piso?', next: 'teo_llaves' },
      { label: 'Gracias, Teodoro.' },
    ],
  },
  teo_despues: {
    who: 'teodoro', text: '(Teodoro te espera con una tarjeta en blanco y un lápiz.)',
    options: [
      { label: '¿Quién era el señor Rawson?', next: 'teo_rawson' },
      { label: '¿Qué te pasó en la boca?', next: 'teo_boca' },
      { label: '¿Dónde están las llaves de este piso?', next: 'teo_llaves' },
      { label: 'Gracias, Teodoro.' },
    ],
  },
  teo_rawson: { who: 'teodoro', text: v => v.flags.has('cuerpo_hallado') ? '(Tarjeta, con letra temblorosa:) Gracias por encontrarlo.' : '(Tarjeta:) Un invitado del señor. Anotaba todo lo que veía en una libreta. Esa noche le tocó mirar.', options: otra('teo_despues') },
  teo_boca: { who: 'teodoro', text: v => etapa(v) >= 3 ? '(Tarjeta:) Lo vi a usted leer, señor Arce. Ahora ya lo sabe. Bienvenido de vuelta.' : '(Tarjeta:) Esa noche vi algo que no tenía que ver. El señor dijo que era mejor que no lo contara nunca. (Se toca el hilo negro.)', options: otra('teo_despues') },
  teo_llaves: { who: 'teodoro', text: '(Tarjeta:) En las mismas habitaciones: una lleva a la otra. La primera quedó abajo, en servicio.', options: otra('teo_despues') },

  // ── Fantasmas.
  elena_hola: {
    who: 'elena', text: '(Una nena pálida, con vestido antiguo y ojos blancos, te mira sin parpadear.) ¿Jugamos?',
    do: { flags: ['hablo_elena'], journal: 'Una nena fantasma en la galería II quiere jugar.' },
    options: [
      { label: '¿A qué jugamos?', next: 'elena_juego' },
      { label: '¿Cómo te llamás?', next: 'elena_nombre' },
      { label: '¿Qué hacés acá?', next: 'elena_espera' },
      { label: 'Adiós.' },
    ],
  },
  elena_menu: {
    who: 'elena', text: '(La nena te mira sin parpadear.)',
    options: [
      { label: '¿A qué jugamos?', next: 'elena_juego' },
      { label: '¿Cómo te llamás?', next: 'elena_nombre' },
      { label: '¿Qué hacés acá?', next: 'elena_espera' },
      { label: 'Adiós.' },
    ],
  },
  elena_juego: {
    who: 'elena', text: v => v.flags.has('estatuas_ok') ? '¡Saludaste a las estatuas! Ahora la fuente está seca. Ahí me dormí, ¿sabés? Al lado del agua.' : 'En el jardín hay cuatro estatuas: yo las saludo en orden. Está en mi dibujo, arriba, en el desván. Y mi canción la tocaba el músico... pero ya no se acuerda.',
    options: otra('elena_menu'),
  },
  elena_nombre: { who: 'elena', text: v => etapa(v) >= 3 ? 'Elena. Vos me leías cuentos antes de esa noche. Después leíste otra cosa.' : v.flags.has('pasaje_biblioteca') || v.docs.has('arbol_genealogico') ? 'Elena. Papá me buscó mucho. Demasiado.' : 'No me acuerdo. Me lo quitaron, como a vos.', options: otra('elena_menu') },
  elena_espera: {
    who: 'elena', text: v => etapa(v) >= 3 ? 'Ya no espero. Volviste. (Sonríe por primera vez.) No fue tu culpa. Papá te lo pidió.' : 'Espero al que me leía cuentos antes de dormir. Tenía una voz linda. Una noche leyó otra cosa... y yo ya no pude volver a mi cama.',
    options: otra('elena_menu'),
  },
  leonor_hola: {
    who: 'leonor', text: '(Una dama pálida, de vestido gris perla, peina un pelo que ya no existe.) Perdí mi anillo entre las rosas muertas del jardín. Sin él no puedo irme.',
    do: { flags: ['hablo_leonor'], journal: 'Una dama fantasma (Leonor Valdemar) busca su anillo en el jardín.' },
    options: [
      { label: 'Acá está tu anillo.', next: 'leonor_libre', if: { items: ['anillo'] } },
      { label: '¿Quién te dio el anillo?', next: 'leonor_anillo' },
      { label: '¿Qué le pasó a tu hija?', next: 'leonor_hija' },
      { label: '¿Qué hizo tu marido después?', next: 'leonor_edmundo' },
      { label: 'Lo voy a buscar.' },
    ],
  },
  leonor_otra: {
    who: 'leonor', text: 'Las rosas muertas del jardín, muchacho...',
    options: [
      { label: 'Acá está tu anillo.', next: 'leonor_libre', if: { items: ['anillo'] } },
      { label: '¿Quién te dio el anillo?', next: 'leonor_anillo' },
      { label: '¿Qué le pasó a tu hija?', next: 'leonor_hija' },
      { label: '¿Qué hizo tu marido después?', next: 'leonor_edmundo' },
      { label: 'Ya voy.' },
    ],
  },
  leonor_anillo: { who: 'leonor', text: 'Edmundo, en 1872. Fue el día más feliz de mi vida. El segundo fue cuando nació Elena, en 1880.', options: otra('leonor_otra') },
  leonor_hija: { who: 'leonor', text: 'Se durmió junto a la fuente y no despertó. Ningún médico supo decir de qué. Yo me fui al año siguiente, de pena. Edmundo se quedó... y empezó a hablar con un libro.', options: otra('leonor_otra') },
  leonor_edmundo: {
    who: 'leonor', text: v => by(v,
      'Empezó a invitar gente rara. Gente que llegaba de noche y se iba de día, con capas grises. Yo ya no estaba para impedirlo.',
      'Fundó esa Orden suya. Quería traerla de vuelta, ¿entendés? Un padre no debería poder hacer algo así.',
      'Fundó esa Orden suya. Quería traerla de vuelta. Y cuando vio lo que había hecho, se ofreció él. Un padre no debería poder hacer algo así.',
      'Lo que hizo lo hizo por amor. Y vos lo ayudaste por cariño. Los perdono a los dos.'),
    options: otra('leonor_otra'),
  },
  leonor_libre: {
    who: 'leonor', text: '(Se pone el anillo y sonríe por primera vez.) Gracias, muchacho. Te voy a decir algo que ahora no vas a entender: te perdono. Cuando lo entiendas, acordate de que alguien ya te perdonó.',
    do: { take: ['anillo'], flags: ['alma_leonor'], heal: 50, journal: 'Le devolví el anillo a Leonor. Su alma descansa. Me dijo que me perdonaba... ¿por qué?' }, options: [{ label: 'Descansá, Leonor.' }],
  },
  leonor_paz: { who: 'leonor', text: '(Ya no está. Solo queda su perfume.)', options: [{ label: '...' }] },
  lieder_hola: {
    who: 'lieder', text: '(Un hombre de frac, transparente, con los dedos suspendidos sobre las teclas.) Toqué una canción para la niña cada noche... y la olvidé.',
    do: { flags: ['hablo_lieder'], journal: 'El músico fantasma olvidó la canción de cuna de la niña. La partitura estaría en el desván.' },
    options: [
      { label: '¿Dónde puede estar la canción?', next: 'lieder_donde' },
      { label: '¿Por qué la olvidaste?', next: 'lieder_olvido' },
      { label: '¿Quién eras?', next: 'lieder_quien' },
      { label: 'La voy a encontrar.' },
    ],
  },
  lieder_otra: {
    who: 'lieder', text: 'Despacio... seis notas...',
    options: [
      { label: '¿Dónde puede estar la canción?', next: 'lieder_donde' },
      { label: '¿Por qué la olvidaste?', next: 'lieder_olvido' },
      { label: '¿Quién eras?', next: 'lieder_quien' },
      { label: '...' },
    ],
  },
  lieder_donde: { who: 'lieder', text: 'Las notas estaban escritas arriba, entre sus juguetes. Seis notas. Si alguien la tocara otra vez en este piano, despacio, yo podría irme.', options: otra('lieder_otra') },
  lieder_olvido: { who: 'lieder', text: 'Esa noche el señor quería música para sus invitados, allá abajo, donde no llega la luz. Me negué: esa canción era de la niña. Me encerraron en este salón... y a la mañana ya no la sabía.', options: otra('lieder_otra') },
  lieder_quien: { who: 'lieder', text: 'Un músico. El señor me pagaba para que la niña se durmiera con música. Cuando se durmió para siempre, me siguió pagando. Toco para nadie desde hace años.', options: otra('lieder_otra') },
  lieder_paz: { who: 'lieder', text: '(El banco del piano está vacío. Las teclas todavía están tibias.)', options: [{ label: '...' }] },
  ignacio_hola: {
    who: 'ignacio', text: '(Un cura pálido, de ojos blancos.) Hijo. Te estaba esperando. Abajo, en lo más hondo de esta casa, hay una puerta que nunca se tendría que haber abierto. La llave del sótano la dejé acá, en mi capilla.',
    do: { flags: ['hablo_ignacio'], checkpoint: true, journal: 'El Padre Ignacio dice que abajo de todo hay una puerta que nunca se tendría que haber abierto.' },
    options: [
      { label: '¿Qué puerta?', next: 'ignacio_puerta' },
      { label: '¿Cómo se cierra?', next: 'ignacio_cerrar' },
      { label: '¿Y las almas atrapadas?', next: 'ignacio_almas' },
      { label: 'Gracias, Padre.' },
    ],
  },
  ignacio_otra: {
    who: 'ignacio', text: 'Hijo.', do: { checkpoint: true },
    options: [
      { label: '¿Qué puerta?', next: 'ignacio_puerta' },
      { label: '¿Cómo se cierra?', next: 'ignacio_cerrar' },
      { label: '¿Y las almas atrapadas?', next: 'ignacio_almas' },
      { label: 'Gracias, Padre.' },
    ],
  },
  ignacio_puerta: { who: 'ignacio', text: 'Esa noche, en las catacumbas, la Orden leyó el libro del señor para que la nena volviera de la muerte. Yo me negué a bendecirlos y me encerraron acá. Pero por esa puerta no volvió la nena, hijo. Entró ÉL, el que no tiene cara... y detrás entraron sus demonios. Sigue abierta.', options: otra('ignacio_otra') },
  ignacio_cerrar: {
    who: 'ignacio', text: v => v.inv.libro ? `Ya tenés el libro. Leé la última página: ahí está escrito. Palabras: ${v.seals} de 3.` : 'No lo sé, hijo. Pero si alguien lo sabe, es el libro. El original lo enterraron con el señor, en la cripta de la familia, bajo las catacumbas.',
    do: { journal: 'Para cerrar la puerta hace falta el libro original del señor, enterrado con él en la cripta.' }, options: otra('ignacio_otra'),
  },
  ignacio_almas: { who: 'ignacio', text: v => `Cada alma que ayudes a descansar es una cadena menos. Cuando la puerta se cierre, se van a ir con la luz. Almas que descansan: ${v.souls} de 4.`, options: otra('ignacio_otra') },
  ofelia_hola: {
    who: 'ofelia', text: '(Una enfermera de cofia blanca, sin pupilas, escribe en un cuaderno que no se termina nunca.) Nombre... edad... qué recuerda... Siguiente.',
    do: { flags: ['hablo_ofelia'], journal: 'Una enfermera fantasma anota sin parar en la sala de experimentos.' },
    options: [
      { label: 'Leí el informe. Todos van a saberlo.', next: 'ofelia_libre', if: { docs: ['informe_experimentos'], not: ['alma_ofelia'] } },
      { label: '¿Qué anotás?', next: 'ofelia_anota' },
      { label: '¿Qué hacía el doctor acá?', next: 'ofelia_doctor' },
      { label: '¿Por qué no te vas?', next: 'ofelia_irse' },
      { label: '...' },
    ],
  },
  ofelia_otra: {
    who: 'ofelia', text: 'Anoto... anoto...',
    options: [
      { label: 'Leí el informe. Todos van a saberlo.', next: 'ofelia_libre', if: { docs: ['informe_experimentos'], not: ['alma_ofelia'] } },
      { label: '¿Qué anotás?', next: 'ofelia_anota' },
      { label: '¿Qué hacía el doctor acá?', next: 'ofelia_doctor' },
      { label: '¿Por qué no te vas?', next: 'ofelia_irse' },
      { label: '...' },
    ],
  },
  ofelia_anota: { who: 'ofelia', text: v => etapa(v) >= 3 ? 'El nombre que no me dejó escribir era el suyo, señor Arce. Ahora ya puedo.' : 'A los que olvidaban. Uno por uno. El doctor me hacía anotar todo... menos un nombre. Ese no me dejó escribirlo en ningún papel. Dijo que nadie tenía que poder encontrarlo nunca.', options: otra('ofelia_otra') },
  ofelia_doctor: { who: 'ofelia', text: 'Probaba el olvido. Primero en los criados. Funcionaba. Está todo en su informe, en el escritorio.', options: otra('ofelia_otra') },
  ofelia_irse: { who: 'ofelia', text: 'Porque nadie leyó lo que anoté. Mientras la verdad siga escondida, tengo que seguir anotando.', options: otra('ofelia_otra') },
  ofelia_libre: { who: 'ofelia', text: 'Entonces ya no tengo que anotar nada más. (Cierra el cuaderno y se apaga como una vela.)', do: { flags: ['alma_ofelia'], heal: 30, journal: 'La enfermera descansa: la verdad de los experimentos ya no está escondida.' }, options: [{ label: 'Descansá.' }] },
  ofelia_paz: { who: 'ofelia', text: '(El cuaderno está cerrado sobre la silla. La enfermera ya no está.)', options: [{ label: '...' }] },
  aurora_hola: {
    who: 'aurora', text: '(Una mujer de túnica gris, encapuchada, con los ojos en blanco.) Llegaste. El Maestro dijo que alguien iba a volver. Siempre vuelve alguien.',
    do: { flags: ['hablo_aurora'], journal: 'Una acólita fantasma en el archivo secreto me estaba esperando. ¿Por qué?' },
    options: [
      { label: '¿Quién es el Maestro?', next: 'aurora_maestro' },
      { label: '¿Qué era la Orden del Velo?', next: 'aurora_orden' },
      { label: '¿Quién era la Voz?', next: 'aurora_voz' },
      { label: 'No sé de qué hablás.' },
    ],
  },
  aurora_menu: {
    who: 'aurora', text: '(La acólita no se movió de su lugar.)',
    options: [
      { label: '¿Quién es el Maestro?', next: 'aurora_maestro' },
      { label: '¿Qué era la Orden del Velo?', next: 'aurora_orden' },
      { label: '¿Quién era la Voz?', next: 'aurora_voz' },
      { label: 'Me voy.' },
    ],
  },
  aurora_maestro: { who: 'aurora', text: v => v.docs.has('epitafio') ? 'Ya viste su tumba vacía. Ahora lo llaman el Velado. Sigue mandando, aunque ya no tenga cara.' : 'El señor de la casa. El que se ofreció. Ahora no tiene cara, pero sigue mandando. (Sonríe.) Andá a verlo.', options: otra('aurora_menu') },
  aurora_orden: { who: 'aurora', text: 'Éramos trece. Nos juntábamos de noche a leer el libro del Maestro. Él decía que el velo entre los vivos y los muertos se podía correr... si la voz correcta leía la línea correcta.', options: otra('aurora_menu') },
  aurora_voz: { who: 'aurora', text: v => etapa(v) >= 3 ? 'Vos. Siempre fuiste vos. ¿Por qué creés que te esperábamos?' : '(Se lleva un dedo a los labios.) Eso no se dice. El Maestro borró su nombre de todos los papeles. Dijo que era para protegerla.', options: otra('aurora_menu') },
  rawson_hola: {
    who: 'rawson', text: '(Un señor de traje gris, transparente, se levanta de entre los barriles.) Me encontró. Gracias. Hace años que nadie bajaba.',
    do: { flags: ['hablo_rawson'], journal: 'El fantasma de Arturo Rawson está en la bodega, donde encontré su cuerpo.' },
    options: [
      { label: '¿Qué hacía usted en la Orden?', next: 'rawson_testigo' },
      { label: '¿Qué vio esa noche?', next: 'rawson_vio' },
      { label: '¿Por qué bajó a la bodega?', next: 'rawson_bodega' },
      { label: 'Descanse, señor Rawson.', next: 'rawson_paz_ya' },
    ],
  },
  rawson_menu: {
    who: 'rawson', text: '(Rawson te espera entre los barriles.)',
    options: [
      { label: '¿Qué hacía usted en la Orden?', next: 'rawson_testigo' },
      { label: '¿Qué vio esa noche?', next: 'rawson_vio' },
      { label: '¿Por qué bajó a la bodega?', next: 'rawson_bodega' },
      { label: 'Descanse, señor Rawson.', next: 'rawson_paz_ya' },
    ],
  },
  rawson_testigo: { who: 'rawson', text: 'Era el testigo. Alguien tenía que mirar y anotar, para que quedara constancia. Lo anoté todo en mi libreta. Lo que no anoté fue el nombre del que leía: el Maestro lo prohibió.', options: otra('rawson_menu') },
  rawson_vio: { who: 'rawson', text: v => etapa(v) >= 3 ? 'Era usted. Ahora lo veo clarito. No le guardo rencor.' : 'Al Maestro levantar la mano. A un muchacho leer la última línea. La puerta abriéndose... y lo que salió. Lo que no puedo es acordarme de la cara del muchacho. El doctor me la borró.', options: otra('rawson_menu') },
  rawson_bodega: { who: 'rawson', text: 'Buscaba los pedazos de la foto que sacamos esa noche. Quería ver la cara del que leía. Me perdí entre los barriles... y acá me quedé.', options: otra('rawson_menu') },
  rawson_paz_ya: { who: 'rawson', text: 'Gracias por bajar a buscarme. Ahora puedo irme.', do: { flags: ['alma_rawson'], heal: 30, journal: 'Encontré a Arturo Rawson. Era el testigo de esa noche. Su alma descansa.' }, options: [{ label: '...' }] },
  rawson_paz: { who: 'rawson', text: '(Entre los barriles solo queda la libreta de Rawson, cerrada.)', options: [{ label: '...' }] },

  // ── Cosas de la casa.
  simbolo: { who: 'cosa', title: 'Un símbolo', text: 'Un velo con un ojo en el medio, tallado con algo filoso. Al mirarlo te late la cabeza, como cuando uno está por acordarse de algo... y no.', options: [{ label: 'Anotarlo.' }] },
  estante: {
    who: 'cosa', title: 'Un estante de la biblioteca', text: 'Cuatro libros tienen el lomo gastado, como si alguien los sacara seguido.',
    options: [
      { label: 'La Divina Comedia: Infierno', next: 'estante_ok', if: { not: ['pasaje_biblioteca'] } },
      { label: 'La Divina Comedia: Paraíso', next: 'estante_mal', if: { not: ['pasaje_biblioteca'] } },
      { label: 'El libro de los muertos', next: 'estante_mal', if: { not: ['pasaje_biblioteca'] } },
      { label: 'Tratado de ajedrez', next: 'estante_ajedrez', if: { not: ['pasaje_biblioteca'] } },
      { label: 'Dejarlo.' },
    ],
  },
  estante_ok: { who: 'cosa', title: 'Un estante de la biblioteca', text: 'Tirás del Infierno. Algo hace clic adentro de la pared y un estante se corre, rechinando. Detrás hay un cuarto escondido.', do: { flags: ['pasaje_biblioteca'], special: 'open_secret', journal: 'Encontré la entrada secreta de la biblioteca: el Infierno abre el estante.' }, options: [{ label: 'Bien.' }] },
  estante_mal: { who: 'cosa', title: 'Un estante de la biblioteca', text: 'El libro sale sin más. Del otro lado de la pared, algo rasca la madera.', do: { special: 'puzzle_wrong' }, options: [{ label: 'Volver a ponerlo.' }] },
  estante_ajedrez: { who: 'cosa', title: 'Un estante de la biblioteca', text: 'Es solo un libro de ajedrez, lleno de anotaciones del señor.', do: { doc: 'tratado_ajedrez' }, options: [{ label: 'Volver a ponerlo.' }] },
  estante_hecho: { who: 'cosa', title: 'Un estante de la biblioteca', text: 'El estante está corrido. El pasaje sigue abierto.', options: [{ label: 'Seguir.' }] },
  retratos: {
    who: 'cosa', title: 'Los retratos de la familia', text: (v) => `Cuatro retratos colgados desordenados. Cada uno tiene una placa de bronce con un año. Hay que tocarlos en orden, del más viejo al más nuevo.\n\nYa tocaste: ${(v.seq.retratos ?? []).map(id => ({ edmundo: 'Edmundo (1861)', boda: 'La boda (1872)', elena: 'Elena (1880)', familia: 'La familia (1889)' }[id] ?? id)).join(' → ') || 'ninguno'}.`,
    options: [
      { label: 'La familia en el último invierno · 1889', next: 'retratos', do: { seq: ['retratos', 'familia'] } },
      { label: 'Elena recién nacida · 1880', next: 'retratos', do: { seq: ['retratos', 'elena'] } },
      { label: 'Edmundo a los veinte años · 1861', next: 'retratos', do: { seq: ['retratos', 'edmundo'] } },
      { label: 'Leonor el día de su boda · 1872', next: 'retratos', do: { seq: ['retratos', 'boda'] } },
      { label: 'Dejarlos.', do: { seqReset: 'retratos' } },
    ],
  },
  retratos_ok: { who: 'cosa', title: 'Los retratos de la familia', text: 'El último retrato se inclina solo. Detrás, en un hueco de la pared, hay un pedazo de fotografía.', do: { give: [['foto_1', 1]], flags: ['retratos_ok'], journal: 'Ordené los retratos (1861, 1872, 1880, 1889): detrás había un pedazo de foto.' }, options: [{ label: 'Tomarlo.' }] },
  retratos_mal: { who: 'cosa', title: 'Los retratos de la familia', text: 'Los ojos de los cuatro retratos se giran hacia vos al mismo tiempo. Mejor empezar de nuevo... y saber las fechas.', do: { special: 'puzzle_wrong' }, options: [{ label: 'Alejarse.' }] },
  retratos_hecho: { who: 'cosa', title: 'Los retratos de la familia', text: 'Los retratos están en orden. Los ojos ya no te siguen.', options: [{ label: 'Seguir.' }] },
  piano: {
    who: 'cosa', title: 'El piano', text: (v) => `El único piano de la casa. Las teclas están tibias, como si alguien acabara de tocar.\n\nTocaste: ${seqText(v, 'piano') || '—'}`,
    options: [...NOTES.map(n => ({ label: n, next: 'piano', do: { seq: ['piano', n] as [string, string] } })), { label: 'Dejar de tocar.', do: { seqReset: 'piano' } }],
  },
  piano_ok: { who: 'cosa', title: 'El piano', text: 'Las teclas siguen tocando solas un rato más. Después, silencio. Sobre el atril aparece una llave con forma de rosa: la del jardín.', do: { give: [['llave_jardin', 1]], flags: ['piano_ok', 'alma_lieder'], journal: 'Toqué la canción de cuna (MI SOL LA SOL MI RE). El músico descansa. Me dio la llave del jardín.', checkpoint: true }, options: [{ label: 'Tomarla.' }] },
  piano_mal: { who: 'cosa', title: 'El piano', text: 'Una tecla grave suena sola, muy fuerte. En algún lugar de la casa, algo la escuchó.', do: { special: 'puzzle_wrong' }, options: [{ label: 'Alejarse.' }] },
  piano_hecho: { who: 'cosa', title: 'El piano', text: 'El piano está en silencio.', options: [{ label: 'Seguir.' }] },
  estatuas: {
    who: 'cosa', title: 'Las cuatro estatuas', text: (v) => `Cuatro estatuas alrededor de la fuente, cada una con un símbolo en el pedestal. Hay que saludarlas en orden.\n\nSaludaste: ${seqText(v, 'estatuas') || 'ninguna'}.`,
    options: [
      { label: 'La de la luna', next: 'estatuas', do: { seq: ['estatuas', 'luna'] } }, { label: 'La del ojo', next: 'estatuas', do: { seq: ['estatuas', 'ojo'] } },
      { label: 'La de la llave', next: 'estatuas', do: { seq: ['estatuas', 'llave'] } }, { label: 'La del velo', next: 'estatuas', do: { seq: ['estatuas', 'velo'] } },
      { label: 'Dejarlas.', do: { seqReset: 'estatuas' } },
    ],
  },
  estatuas_ok: { who: 'cosa', title: 'Las cuatro estatuas', text: 'La fuente se vacía con un gorgoteo. En el fondo, entre las hojas podridas, brilla una placa de plata negra con una sola palabra grabada: VELO.\n\nNo sabés qué significa. Pero alguien la escondió muy bien.', do: { give: [['sello_1', 1]], flags: ['estatuas_ok'], journal: 'Las estatuas del jardín (luna, ojo, llave, velo) vaciaron la fuente: en el agua había una placa de plata que dice VELO. ¿Para qué será?' }, options: [{ label: 'Tomarlo.' }] },
  estatuas_mal: { who: 'cosa', title: 'Las cuatro estatuas', text: 'Las cuatro estatuas giran la cabeza hacia vos. Despacio.', do: { special: 'puzzle_wrong' }, options: [{ label: 'Alejarse.' }] },
  estatuas_hecho: { who: 'cosa', title: 'Las cuatro estatuas', text: 'La fuente está seca. Las estatuas miran un cielo que no se ve.', options: [{ label: 'Seguir.' }] },
  ajedrez: {
    who: 'cosa', title: 'La partida sin terminar', text: 'Un tablero con una partida a medias. Juegan las blancas y dan mate en una jugada. ¿Cuál?',
    options: [{ label: 'Dama a h7', next: 'ajedrez_mal' }, { label: 'Torre a e8', next: 'ajedrez_ok' }, { label: 'Caballo a f7', next: 'ajedrez_mal' }, { label: 'Alfil a b5', next: 'ajedrez_mal' }, { label: 'Dejarlo.' }],
  },
  ajedrez_ok: { who: 'cosa', title: 'La partida sin terminar', text: 'Movés la torre. El rey negro se cae solo. Adentro de la base hueca de la torre hay otra placa de plata negra, igual a la de la fuente. Dice: SILENCIO.', do: { give: [['sello_2', 1]], flags: ['ajedrez_ok'], journal: 'Resolví la partida del señor (Torre a e8): en la torre había otra placa de plata. Dice SILENCIO.' }, options: [{ label: 'Tomarlo.' }] },
  ajedrez_mal: { who: 'cosa', title: 'La partida sin terminar', text: 'Las piezas vuelven solas a su lugar, una por una, haciendo clic. Clic. Clic.', do: { special: 'puzzle_wrong' }, options: [{ label: 'Alejarse.' }] },
  ajedrez_hecho: { who: 'cosa', title: 'La partida sin terminar', text: 'El rey negro está caído.', options: [{ label: 'Seguir.' }] },
  fonografo: { who: 'cosa', title: 'Un fonógrafo', text: 'Un fonógrafo con un cilindro de cera puesto. La manivela está tibia.', options: [{ label: 'Darle cuerda y escuchar.', next: 'fonografo_escucha' }, { label: 'Dejarlo.' }] },
  fonografo_escucha: { who: 'cosa', title: 'Un fonógrafo', text: DOCS.grabacion.text, do: { doc: 'grabacion', evidence: 'grabacion', flags: ['rec_grabacion'], journal: 'Escuché la grabación de Edmundo: el Libro del Velo está en su tumba, en la cripta. Y le pide perdón a la Voz.' }, options: [{ label: '...' }] },
  retrato_cubierto: { who: 'cosa', title: 'Un retrato cubierto', text: 'Un retrato tapado con una tela negra. Abajo, una placa de bronce: La Voz.', options: [{ label: 'Sacar la tela.', next: 'retrato_destapado' }, { label: 'Dejarlo.' }] },
  retrato_destapado: { who: 'cosa', title: 'Un retrato cubierto', text: v => v.flags.has('rec_vision') ? 'El muchacho de túnica gris, con el libro abierto. Ahora, en la tela raspada, ves tu propia cara. Siempre estuvo ahí.' : 'Un muchacho con túnica gris y un libro abierto entre las manos. Alguien le raspó la cara con un cuchillo hasta dejar la tela en blanco. Te quedás mirándolo más de lo que querrías.', do: { evidence: 'retrato_cubierto', flags: ['rec_retrato'], journal: 'En la galería II hay un retrato de la Voz con la cara raspada. ¿Quién era?' }, options: [{ label: '...' }] },
  cuerpo: { who: 'cosa', title: 'Entre los barriles', text: 'Un cuerpo sentado contra los barriles, con traje gris y una libreta. Lleva años acá. En la mano apretada, una página arrancada de su libreta: La Voz era... El resto está roto.', do: { evidence: 'cuerpo_rawson', flags: ['cuerpo_hallado'], journal: 'Encontré el cuerpo de Arturo Rawson en la bodega.' }, options: [{ label: 'Cerrarle los ojos.' }] },
  acertijo: {
    who: 'cosa', title: 'El acertijo de la losa', text: 'Grabado en la piedra:\nTodos los que estuvieron esa noche me perdieron. No peso nada, pero hundo. Si me recuperás, te condeno. ¿Qué soy?',
    options: [{ label: 'El nombre', next: 'acertijo_mal' }, { label: 'El silencio', next: 'acertijo_mal' }, { label: 'La memoria', next: 'acertijo_ok' }, { label: 'La sombra', next: 'acertijo_mal' }, { label: 'Pensarlo.' }],
  },
  acertijo_ok: { who: 'cosa', title: 'El acertijo de la losa', text: 'La losa se hunde con un ruido de huesos. Debajo hay una placa de plata negra que dice MEMORIA, y una escalera que baja hacia una luz roja.', do: { give: [['sello_3', 1]], flags: ['acertijo_resuelto'], journal: 'Respuesta del acertijo: la memoria. Bajo la losa estaba la palabra MEMORIA, y se abrió la bajada al nivel del ritual.', checkpoint: true }, options: [{ label: 'Bien.' }] },
  acertijo_mal: { who: 'cosa', title: 'El acertijo de la losa', text: 'Nada se mueve. Detrás tuyo, en el pasillo de huesos, algo se arrastra.', do: { special: 'puzzle_wrong' }, options: [{ label: 'Alejarse.' }] },
  acertijo_hecho: { who: 'cosa', title: 'El acertijo de la losa', text: 'La losa está hundida.', options: [{ label: 'Seguir.' }] },
  tumba: { who: 'cosa', title: 'La tumba de Edmundo', text: 'La tumba más grande de la cripta. La tapa está corrida.', options: [{ label: 'Mirar adentro.', next: 'tumba_adentro' }, { label: 'Dejarla.' }] },
  tumba_adentro: { who: 'cosa', title: 'La tumba de Edmundo', text: 'No hay ningún cuerpo. Solo un libro de cuero negro, cerrado con una cinta roja: el Libro del Velo. Y en la tapa de la tumba, letras recientes:\n\nMe ofrecí como recipiente para que ella volviera. Ahora me llaman el Velado. Si alguien dice mi nombre, recordaré quién fui. — Edmundo', do: { give: [['libro', 1]], doc: 'epitafio', evidence: 'libro', flags: ['tumba_vista'], journal: 'En la tumba vacía de Edmundo encontré el Libro del Velo. La última página dice cómo cerrar la puerta.' }, options: [{ label: 'Abrir el libro en la última página.', next: 'libro_leer' }] },
  libro_leer: { who: 'cosa', title: 'El Libro del Velo', text: (v) => DOCS.libro_velo.text + (has(v, 'sello_1') && has(v, 'sello_2') ? '\n\n(Te late el corazón: las dos placas de plata que juntaste sin entender... VELO, del agua del jardín. SILENCIO, del juego sin terminar. Eran esto. Falta una: la de la piedra de los muertos.)' : has(v, 'sello_1') || has(v, 'sello_2') ? '\n\n(La placa de plata que encontraste... ¡era una de las palabras!)' : ''), do: { doc: 'libro_velo' }, options: [{ label: 'Guardarlo.' }] },
  tumba_hecha: { who: 'cosa', title: 'La tumba de Edmundo', text: 'La tumba vacía de Edmundo Valdemar.', options: [{ label: 'Seguir.' }] },
  vision_ritual: { who: 'cosa', title: 'El círculo', text: 'Un círculo de velas apagadas. Al pisarlo, se prenden todas.', options: [{ label: 'Quedarse quieto.', next: 'vision' }, { label: 'Salir del círculo.' }] },
  vision_forzada: { who: 'cosa', title: 'La cámara del ritual', text: 'Apenas entrás, las velas del círculo se prenden todas juntas. Algo te empuja de la espalda hasta el centro. Te tiemblan las piernas. Escuchás un canto... trece voces. Y una más, que lee.', options: [{ label: 'Cerrar los ojos.', next: 'vision' }] },
  vision: { who: 'cosa', title: 'Una visión', text: DOCS.vision.text, do: { doc: 'vision', evidence: 'vision', flags: ['rec_vision'], journal: 'En el círculo lo recordé todo.' }, options: [{ label: '...' }] },
  vision_hecha: { who: 'cosa', title: 'El círculo', text: 'Las velas del círculo están apagadas otra vez.', options: [{ label: 'Seguir.' }] },
  puerta_principal: { who: 'cosa', title: 'La puerta principal', text: (v) => v.flags.has('salida_abierta') ? 'La puerta está abierta. Afuera clarea.' : 'La puerta principal no se mueve. Algo la empuja desde afuera, y del otro lado se oyen voces que dicen tu nombre... un nombre que no recordás. Por acá no se sale: mientras la puerta de abajo siga abierta, la casa no te va a dejar ir.', options: [{ label: 'Alejarse.' }] },

  // ── El portal: se cierra diciendo las tres palabras del libro en orden (VELO, MEMORIA, SILENCIO).
  portal_sinlibro: { who: 'cosa', title: 'El portal', text: 'Una puerta de luz negra flota sobre el círculo. Del otro lado se mueven figuras: las almas atrapadas. Y algo sin cara te mira.\n\nNo sabés qué hacer. Necesitás el libro del ritual: ahí tiene que estar escrito cómo se cierra.', options: [{ label: 'Alejarse.' }] },
  portal_faltan: { who: 'cosa', title: 'El portal', text: (v) => `Abrís el Libro del Velo en la última página. Primero lo que cubre, después lo que se pierde y se encuentra, por último lo que calla...\n\nTe faltan palabras: tenés ${v.seals} de 3. Están grabadas en plata, en el agua del jardín, en el juego sin terminar y en la piedra de los muertos.`, options: [{ label: 'Alejarse.' }] },
  portal: {
    who: 'cosa', title: 'El portal', text: (v) => `Abrís el Libro del Velo frente a la puerta de luz negra. Las velas del círculo se encienden solas. Algo sin cara se acerca desde el otro lado.\n\nPrimero lo que cubre, después lo que se pierde y se encuentra, por último lo que calla.\n\nDijiste: ${(v.seq.cierre ?? []).map(w => `${w}`).join(' · ') || 'nada todavía'}.`,
    options: [
      { label: 'Decir SILENCIO', next: 'portal', do: { seq: ['cierre', 'SILENCIO'] } },
      { label: 'Decir VELO', next: 'portal', do: { seq: ['cierre', 'VELO'] } },
      { label: 'Decir MEMORIA', next: 'portal', do: { seq: ['cierre', 'MEMORIA'] } },
      { label: 'Leer el libro tal como está escrito (lo que dijo Cornelio)', next: 'portal_cornelio' },
      { label: 'Alejarse.', do: { seqReset: 'cierre' } },
    ],
  },
  velado_habla: { who: 'cosa', title: 'El Velado', text: 'Frente al portal, algo se levanta del piso: una figura altísima envuelta en un velo negro, sin cara. Los demonios se callan.\n\nY entonces habla, con la voz cansada de la grabación del despacho:\nDemian. Mi Voz. Volviste. Sabía que ibas a volver. Leé la línea otra vez, hijo... y ella vuelve. Te lo prometo. Esta vez sí.', options: [{ label: 'Ella no va a volver, Edmundo.', next: 'velado_furia' }, { label: '...', next: 'velado_furia' }] },
  velado_furia: { who: 'cosa', title: 'El Velado', text: '(El velo se agita como si respirara.)\nEntonces te vas a quedar con nosotros. Como todos.\n\nLa figura se lanza hacia vos. ¡Llegá al portal y decí las palabras! (El crucifijo y el agua bendita lo frenan un momento.)', options: [{ label: '¡Correr al portal!', do: { special: 'velado_ataca' } }] },
  portal_cornelio: { who: 'cosa', title: 'El portal', text: 'Leés la primera línea del ritual y la puerta se abre un poco más. Una mano helada te empuja hacia atrás. Cornelio te mintió: así no se cierra.\n\n(−25 de vida.)', do: { hurt: 25, special: 'puzzle_wrong', seqReset: 'cierre' }, options: [{ label: 'Alejarse.' }] },
  cierre_mal: { who: 'cosa', title: 'El portal', text: 'Las palabras salen en el orden equivocado. La puerta ruge, las velas se apagan y algo te araña desde el otro lado. Volvé a leer la última página del libro.\n\n(−15 de vida.)', do: { hurt: 15, special: 'puzzle_wrong' }, options: [{ label: 'Alejarse.' }] },
  cierre_ok: { who: 'cosa', title: 'El portal', text: 'Velo. Memoria. Silencio.\n\nTu voz suena igual que aquella noche, pero esta vez dice lo correcto. La puerta de luz negra tiembla y empieza a tragar todo: el Velado grita con la voz de Edmundo mientras lo arrastra del otro lado. Las almas pasan a tu lado hacia arriba, como chispas. El portal se cierra con un golpe que sacude la casa.\n\nDonde estaba aparece una puerta de madera vieja. Arriba, en letras gastadas: SALIDA. Se está abriendo, despacio...\n\n...y desde el pasillo llega un bramido que sacude las paredes. El Destructor no se fue con él. Viene por vos.', do: { special: 'close_portal', journal: 'Dije las tres palabras en orden (VELO, MEMORIA, SILENCIO) y el portal se cerró. Apareció una puerta que dice SALIDA.' }, options: [{ label: '...' }] },
  puerta_abriendose: { who: 'cosa', title: 'Una puerta que dice SALIDA', text: 'La puerta se está abriendo, muy despacio. Por la rendija entra una luz blanca... todavía no se puede pasar. ¡Aguantá!', options: [{ label: '...' }] },
  puerta_salida: { who: 'cosa', title: 'Una puerta que dice SALIDA', text: 'La puerta está abierta. Del otro lado hay luz de mañana y se oyen pájaros.', options: [{ label: '¡Salir!', do: { special: 'end:salida' } }, { label: 'Todavía no.' }] },
};

// El primer diálogo que corresponde a cada personaje o cosa.
export const ENTRY: Record<string, { if?: Cond; node: string }[]> = {
  ambrosio: [{ if: { flags: ['cap1'] }, node: 'amb_menu' }, { if: { flags: ['escondido'] }, node: 'amb_listo' }, { if: { flags: ['tutorial_on'] }, node: 'amb_espera' }, { node: 'amb_hola' }],
  ines: [{ if: { flags: ['hablo_ines'] }, node: 'ines_despues' }, { node: 'ines_hola' }],
  funes: [{ if: { flags: ['hablo_funes'] }, node: 'funes_menu' }, { node: 'funes_hola' }],
  matilde: [{ if: { flags: ['hablo_matilde'] }, node: 'matilde_despues' }, { node: 'matilde_hola' }],
  cornelio: [{ if: { flags: ['hablo_cornelio'] }, node: 'cor_menu' }, { node: 'cor_hola' }],
  bartolome: [{ if: { flags: ['hablo_bartolome'] }, node: 'bar_despues' }, { node: 'bar_hola' }],
  teodoro: [{ if: { flags: ['hablo_teodoro'] }, node: 'teo_despues' }, { node: 'teo_hola' }],
  elena: [{ if: { flags: ['hablo_elena'] }, node: 'elena_menu' }, { node: 'elena_hola' }],
  leonor: [{ if: { flags: ['alma_leonor'] }, node: 'leonor_paz' }, { if: { flags: ['hablo_leonor'] }, node: 'leonor_otra' }, { node: 'leonor_hola' }],
  lieder: [{ if: { flags: ['alma_lieder'] }, node: 'lieder_paz' }, { if: { flags: ['hablo_lieder'] }, node: 'lieder_otra' }, { node: 'lieder_hola' }],
  ignacio: [{ if: { flags: ['hablo_ignacio'] }, node: 'ignacio_otra' }, { node: 'ignacio_hola' }],
  ofelia: [{ if: { flags: ['alma_ofelia'] }, node: 'ofelia_paz' }, { if: { flags: ['hablo_ofelia'] }, node: 'ofelia_otra' }, { node: 'ofelia_hola' }],
  aurora: [{ if: { flags: ['hablo_aurora'] }, node: 'aurora_menu' }, { node: 'aurora_hola' }],
  rawson: [{ if: { flags: ['alma_rawson'] }, node: 'rawson_paz' }, { if: { flags: ['hablo_rawson'] }, node: 'rawson_menu' }, { node: 'rawson_hola' }],
  estante: [{ if: { flags: ['pasaje_biblioteca'] }, node: 'estante_hecho' }, { node: 'estante' }],
  retratos: [{ if: { flags: ['retratos_ok'] }, node: 'retratos_hecho' }, { node: 'retratos' }],
  piano: [{ if: { flags: ['piano_ok'] }, node: 'piano_hecho' }, { node: 'piano' }],
  estatuas: [{ if: { flags: ['estatuas_ok'] }, node: 'estatuas_hecho' }, { node: 'estatuas' }],
  ajedrez: [{ if: { flags: ['ajedrez_ok'] }, node: 'ajedrez_hecho' }, { node: 'ajedrez' }],
  acertijo: [{ if: { flags: ['acertijo_resuelto'] }, node: 'acertijo_hecho' }, { node: 'acertijo' }],
  tumba: [{ if: { flags: ['tumba_vista'] }, node: 'tumba_hecha' }, { node: 'tumba' }],
  vision_ritual: [{ if: { flags: ['rec_vision'] }, node: 'vision_hecha' }, { node: 'vision_ritual' }],
  velado: [{ node: 'velado_habla' }],
  portal: [{ if: { flags: ['salida_lista'] }, node: 'puerta_salida' }, { if: { flags: ['portal_cerrado'] }, node: 'puerta_abriendose' }, { if: { items: ['libro'], seals: 3 }, node: 'portal' }, { if: { items: ['libro'] }, node: 'portal_faltan' }, { node: 'portal_sinlibro' }],
};
export function entryNode(v: View, who: string) { return (ENTRY[who] ?? [{ node: who }]).find(e => check(v, e.if))!.node; }

// ── Capítulos (en orden) y misiones secundarias.
export interface Objective { label: string | ((v: View) => string); hint?: string | ((v: View) => string); done: (v: View) => boolean }
// Qué se habilita en cada capítulo (índice desde 0): antes de ese capítulo la cosa no se puede usar, el objeto
// no aparece y la persona no está. Así nada de un capítulo posterior se puede hacer antes.
export const GATE = {
  items: { llave_biblioteca: 2, llave_despacho: 4, foto_2: 4, foto_3: 4, llave_capilla: 5, llave_sotano: 5, llave_cripta: 5, llave_ceremonial: 5 } as Record<string, number>,
  docs: { carta_sin_enviar: 1, menu_ultima_cena: 2, diario_criada: 2, carta_huesped18: 2, partitura: 2, dibujo_elena: 2, tratado_ajedrez: 3, apuntes_ajedrez: 3, registro_orden: 3, manuscrito_copia: 3 } as Record<string, number>,
  things: { simbolo_1: 1, simbolo_2: 1, simbolo_3: 1, piano: 2, estatuas: 2, estante: 3, retratos: 3, ajedrez: 3, fonografo: 4, tumba: 5, acertijo: 6, vision_ritual: 7, portal: 7 } as Record<string, number>,
  npcs: { ines: 1, funes: 1, matilde: 1, bartolome: 2, lieder: 2, ignacio: 5 } as Record<string, number>,
};
export interface Chapter { id: string; title: string; where: string; objectives: Objective[] }
const F = (f: string) => (v: View) => v.flags.has(f);
const I = (i: string) => (v: View) => has(v, i);
const D = (d: string) => (v: View) => v.docs.has(d);
const count = (v: View, fs: string[]) => fs.filter(f => v.flags.has(f)).length;
const SYMBOLS = ['visto_simbolo_1', 'visto_simbolo_2', 'visto_simbolo_3'];
export const CHAPTERS: Chapter[] = [
  {
    id: 'c1', title: 'Capítulo I · El despertar', where: 'Primer piso, ala este',
    objectives: [
      { label: 'Encontrar una luz', hint: 'En la habitación 7 (donde despertaste) hay una vela. Caminá hasta ella y se prende sola.', done: v => I('vela_peq')(v) || F('salio_7')(v) },
      { label: 'Salir de la habitación', hint: v => has(v, 'llave_7') ? 'Ya tenés la llave Nº 7: andá a la puerta de la habitación y apretá la tecla E.' : 'Juntá la llave Nº 7, que también está en la habitación, y apretá la tecla E frente a la puerta.', done: F('salio_7') },
      { label: 'Encontrar a alguien', hint: 'Seguí el pasillo hasta el rellano de la escalera grande: ahí hay un mayordomo. Hablale con la tecla E.', done: F('hablo_ambrosio') },
      { label: 'Escaparle a la Presencia', hint: 'Cuando aparezca, escondete unos segundos: con la tecla E junto a un armario, una cama, una cortina o un escritorio.', done: F('escondido') },
      { label: 'Volver con Ambrosio', hint: 'Volvé al rellano de la escalera grande y hablá con Ambrosio.', done: F('cap1') },
    ],
  },
  {
    id: 'c2', title: 'Capítulo II · Los desconocidos', where: 'Primer piso, ala oeste y pasillo norte',
    objectives: [
      { label: 'Encontrar a Inés', hint: 'Está encerrada en una habitación de huéspedes del primer piso. Golpeá su puerta con la tecla E y convencela de que abra.', done: F('hablo_ines') },
      { label: 'Encontrar al doctor Funes', hint: 'Anda por la galería de cuadros del primer piso.', done: F('hablo_funes') },
      { label: 'Encontrar a Matilde', hint: 'Está en el pasillo norte del primer piso, tarareando.', done: F('hablo_matilde') },
      { label: v => `Encontrar los símbolos extraños (${count(v, SYMBOLS)}/3)`, hint: 'Están tallados en las paredes de tres habitaciones de huéspedes del primer piso (la 1, la 4 y la 9). Acercate y apretá la tecla E.', done: v => count(v, SYMBOLS) === 3 },
    ],
  },
  {
    id: 'c3', title: 'Capítulo III · Los habitantes de la oscuridad', where: 'Planta baja y segundo piso',
    objectives: [
      { label: 'Entrar en la biblioteca', hint: v => has(v, 'llave_biblioteca') ? 'Ya tenés la llave de la biblioteca: andá a la puerta de la biblioteca (planta baja) y apretá la tecla E.' : 'Bajá a la planta baja por la escalera de servicio. La llave de la biblioteca está en la cocina.', done: F('en_pb:L') },
      { label: 'Hablar con Bartolomé', hint: 'El mayordomo de la biblioteca. Preguntale todo.', done: F('hablo_bartolome') },
      { label: 'Encontrar la partitura de la canción de cuna', hint: 'Subí al desván, en el segundo piso. Ahí también hay un dibujo de Elena.', done: D('partitura') },
      { label: 'Tocar la canción en el piano', hint: 'En la sala de música (planta baja). Tocá las notas de la partitura en orden.', done: F('piano_ok') },
      { label: 'Saludar a las estatuas del jardín como Elena', hint: v => has(v, 'llave_jardin') ? 'Ya tenés la llave del jardín: entrá y tocá las estatuas en el orden del dibujo de Elena (está en Notas).' : 'El piano te da la llave del jardín. El dibujo de Elena dice en qué orden tocar las estatuas.', done: F('estatuas_ok') },
    ],
  },
  {
    id: 'c4', title: 'Capítulo IV · La Orden del Velo', where: 'Biblioteca y galería I',
    objectives: [
      { label: 'Descubrir la entrada secreta de la biblioteca', hint: 'Bartolomé dijo que el señor siempre empezaba por el Infierno. Revisá el estante grande de la biblioteca.', done: F('pasaje_biblioteca') },
      { label: 'Leer el registro de los participantes', hint: 'Está en el archivo secreto, detrás del estante.', done: D('registro_orden') },
      { label: 'Ordenar los retratos de la familia', hint: 'En la galería de cuadros del primer piso. Tocalos del año más viejo al más nuevo (mirá las placas).', done: F('retratos_ok') },
      { label: 'Terminar la partida de ajedrez del señor', hint: 'En el salón de juegos (planta baja). Las pistas: los apuntes de ajedrez de ese salón y el tratado de la biblioteca.', done: F('ajedrez_ok') },
      { label: 'Enfrentar al doctor Funes', hint: 'Con el registro leído, hablale a Funes en la galería: está en la lista.', done: F('funes_confeso') },
    ],
  },
  {
    id: 'c5', title: 'Capítulo V · El rostro olvidado', where: 'Segundo piso y despacho',
    objectives: [
      { label: v => `Juntar los pedazos de la fotografía (${v.flags.has('rec_foto') ? 3 : ['foto_1', 'foto_2', 'foto_3'].filter(f => has(v, f)).length}/3)`, hint: 'Uno estaba detrás de los retratos. Otro, en una habitación de huéspedes del segundo piso. El último, en el laboratorio de Funes (te dio la llave).', done: F('rec_foto') },
      { label: 'Escuchar la grabación del despacho', hint: v => has(v, 'llave_despacho') ? 'Ya tenés la llave del despacho (primer piso): entrá y usá el fonógrafo con la tecla E.' : 'El despacho del señor está en el primer piso. Su llave está en el dormitorio principal. Usá el fonógrafo con la tecla E.', done: F('rec_grabacion') },
    ],
  },
  {
    id: 'c6', title: 'Capítulo VI · El Libro del Velo', where: 'Capilla, sótano y catacumbas',
    objectives: [
      { label: 'Bajar al sótano', hint: v => has(v, 'llave_sotano') ? 'Ya tenés la llave del sótano: la escalera al sótano está en la planta baja; apretá la tecla E frente a ella.' : has(v, 'llave_capilla') ? 'Ya tenés la llave de la capilla (planta baja): adentro, el Padre Ignacio guarda la llave del sótano.' : 'La llave de la capilla está en el dormitorio principal. En la capilla (planta baja), el Padre Ignacio guarda la llave del sótano.', done: F('en_sot') },
      { label: 'Llegar a las catacumbas', hint: 'Desde el sótano hay una escalera que baja más.', done: F('en_cat') },
      { label: 'Abrir la cripta de la familia', hint: v => has(v, 'llave_cripta') ? 'Ya tenés la llave de la cripta: está en las catacumbas; apretá la tecla E frente a su puerta.' : 'La llave de la cripta está en el despacho del señor, junto al fonógrafo.', done: F('en_cat:R') },
      { label: 'Encontrar el Libro del Velo', hint: 'Mirá adentro de la tumba del señor, en la cripta.', done: I('libro') },
    ],
  },
  {
    id: 'c7', title: 'Capítulo VII · Las palabras', where: 'Catacumbas',
    objectives: [
      { label: 'Leer cómo se cierra la puerta', hint: 'Abrí el Libro del Velo en Notas y leé la última página.', done: D('libro_velo') },
      { label: 'La palabra del agua (la placa de la fuente)', hint: 'La placa que salió de la fuente del jardín.', done: I('sello_1') },
      { label: 'La palabra del juego (la placa del ajedrez)', hint: 'La placa que estaba en la torre de ajedrez.', done: I('sello_2') },
      { label: 'La palabra de la piedra (la losa de las catacumbas)', hint: 'En las catacumbas hay una losa con un acertijo. Pensá en lo que perdiste al despertar.', done: I('sello_3') },
    ],
  },
  {
    id: 'c8', title: 'Capítulo VIII · La puerta', where: 'Nivel del ritual',
    objectives: [
      { label: 'Recordar aquella noche', hint: 'Bajá por la escalera que se abrió bajo la losa y entrá a la cámara del ritual.', done: F('rec_vision') },
      { label: 'Encontrar la cámara del portal', hint: v => has(v, 'llave_ceremonial') ? 'Ya tenés la llave ceremonial: abrí la puerta de la cámara del portal con la tecla E.' : 'La puerta de la cámara se abre con la llave ceremonial, que está en la cripta.', done: F('en_rit:P') },
      { label: 'Enfrentar al Velado y cerrar el portal', hint: 'Llegá al portal y decí las tres palabras en el orden del libro. El crucifijo y el agua bendita frenan al Velado.', done: F('portal_cerrado') },
      { label: 'Salir por la puerta', hint: 'Aguantá hasta que la puerta SALIDA se abra del todo y entrá.', done: F('salio') },
    ],
  },
];
export const SIDE_QUESTS: { title: string; hint: string; done: (v: View) => boolean; started: (v: View) => boolean }[] = [
  { title: 'La canción olvidada', hint: 'El músico del salón de música no recuerda la canción de Elena.', done: F('alma_lieder'), started: v => F('hablo_lieder')(v) || D('partitura')(v) },
  { title: 'El anillo de Leonor', hint: 'La dama del dormitorio principal perdió su anillo entre las rosas muertas del jardín.', done: F('alma_leonor'), started: v => F('hablo_leonor')(v) || I('anillo')(v) },
  { title: 'El huésped desaparecido', hint: 'Arturo Rawson, de la habitación 13, bajó a la bodega y no volvió.', done: F('alma_rawson'), started: v => F('hablo_teodoro')(v) || D('diario_rawson')(v) },
  { title: 'Lo que anotaba la enfermera', hint: 'La enfermera de la sala de experimentos sigue anotando. Quizás quiere que se sepa la verdad.', done: F('alma_ofelia'), started: F('hablo_ofelia') },
  { title: 'Identificar a los participantes', hint: 'Los que dicen estar perdidos... ¿lo están?', done: v => D('registro_orden')(v) && F('hablo_ines')(v) && F('hablo_funes')(v) && F('hablo_matilde')(v), started: F('hablo_ines') },
];
export const chapterDone = (v: View, c: Chapter) => c.objectives.every(o => o.done(v));
export const currentChapter = (v: View) => CHAPTERS.find(c => !chapterDone(v, c)) ?? null;

export type Ending = 'salida' | 'eclipse';
export const ENDINGS: Record<Ending, { title: string; text: string; good: boolean }> = {
  salida: { title: 'La salida', good: true, text: 'Demian se tiró por la puerta un segundo antes de que una garra le rozara la espalda. La puerta se cerró de un golpe detrás suyo... y desapareció.\n\nDel otro lado había luz de mañana. Una luz blanca, cada vez más blanca, tan fuerte que ya no se veía nada más.\n\nFuiste la Voz que abrió la puerta. Y fuiste la Voz que la cerró.' },
  eclipse: { title: 'Se acabó el tiempo', good: false, text: 'El reloj de la casa dio las 3:33 y la puerta de abajo se abrió del todo. La oscuridad subió por las escaleras, cuarto por cuarto, hasta llegar a vos.\n\nNo llegaste a salir. Ahora sos parte de la casa: vas a quedar encerrado en la mansión para siempre.' },
};
export const SOULS = ['alma_lieder', 'alma_leonor', 'alma_rawson', 'alma_ofelia'];
export const MEMORIES = ['rec_foto', 'rec_grabacion', 'rec_retrato', 'rec_vision'];
