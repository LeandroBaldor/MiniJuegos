// Mansión Umbral: la historia, los documentos, los objetos, los personajes, los diálogos y las misiones.
// Todo es texto y datos: la lógica del juego (mansion.ts) los lee y ejecuta los efectos.
//
// La historia que se va descifrando de a poco:
// - 1888: Edmundo Valdemar, viudo, vive con su hija Elena (9 años) y su muñeca de trapo, Clara.
// - Invierno de 1889: Elena muere de fiebre. "Esa noche se apagó la luz de esta casa".
// - 1890: llega un médium de Praga, Malaquías Grieve. Con Edmundo y once invitados fundan la Orden del
//   Velo Ceniciento: con el Códice de Ceniza, en una noche de eclipse, iban a volver a llamar a Elena.
// - 3 de marzo de 1891, 3:33: el ritual en el sótano. Malaquías había cambiado una palabra del conjuro
//   ("llamo a mi hija" por "entrego a mi hija"): el alma de Elena quedó encadenada como llave de una puerta
//   al inframundo, para que el demonio Azaroth le diera a Malaquías lo prometido. Edmundo saltó a la puerta
//   para salvarla y se lo tragó. Los trece desaparecieron; los mayordomos quedaron atados a la casa.
// - Cornelio, el mayordomo del comedor, era el discípulo de Malaquías: manda a los curiosos a leer el
//   conjuro "tal como está escrito", lo que abre la puerta del todo.
// - Cada eclipse sale una carta de Elena pidiendo ayuda. Esta noche hay eclipse: la puerta principal está
//   sellada y a las 3:33 el umbral se abre del todo. Para escapar hay que leer el conjuro al revés y romper
//   la cadena de Elena con algo que ella ame (su lágrima), y vencer a lo que queda de Malaquías.

export type ItemId =
  | 'vela' | 'fosforos' | 'cabo' | 'te' | 'crucifijo' | 'agua'
  | 'llave_hierro' | 'llave_plata' | 'llave_invernadero' | 'llave_dorada' | 'llave_sotano'
  | 'pendulo' | 'muneca' | 'relicario' | 'codice' | 'lagrima';

export const ITEMS: Record<ItemId, { name: string; desc: string; key?: boolean }> = {
  vela: { name: 'Vela', desc: 'Cuando se corta la luz, ilumina un círculo a tu alrededor. Gasta cera mientras está prendida.' },
  fosforos: { name: 'Fósforos', desc: 'Una caja de fósforos húmeda. Alcanzan para prender la vela cada vez que se corta la luz.' },
  cabo: { name: 'Cabo de vela', desc: 'Se usa solo cuando a tu vela le queda poca cera (+50 de cera).' },
  te: { name: 'Té de tilo', desc: 'Calma los nervios: +35 de vida. Tocalo acá o apretá T para tomarlo.' },
  crucifijo: { name: 'Crucifijo', desc: 'El crucifijo del Padre Ignacio. Con ESPACIO alejás y lastimás a los fantasmas y demonios que están cerca.' },
  agua: { name: 'Agua bendita', desc: 'Con Q tirás un frasco hacia donde mirás: quema a los demonios y deshace a los fantasmas malos.' },
  llave_hierro: { name: 'Llave de hierro', desc: 'Abre la puerta del vestíbulo hacia la biblioteca (al oeste).', key: true },
  llave_plata: { name: 'Llave de plata', desc: 'Abre la puerta del vestíbulo hacia el comedor (al este).', key: true },
  llave_invernadero: { name: 'Llave del invernadero', desc: 'Una llave verde, oxidada. Abre el invernadero, al norte de la cocina.', key: true },
  llave_dorada: { name: 'Llave dorada', desc: 'Abre la capilla, al oeste de la galería.', key: true },
  llave_sotano: { name: 'Llave del sótano', desc: 'Una llave negra que quema un poco. Abre la puerta del sótano, al norte del vestíbulo.', key: true },
  pendulo: { name: 'Péndulo', desc: 'El péndulo de bronce del gran reloj del comedor.' },
  muneca: { name: 'Clara, la muñeca', desc: 'Una muñeca de trapo con un botón de ojo. En la etiqueta dice: «Clara, de Elena».' },
  relicario: { name: 'Relicario', desc: 'Un relicario de plata con tierra todavía pegada. Adentro hay un retrato de una mujer.' },
  codice: { name: 'Códice de Ceniza', desc: 'El libro de la Orden. Huele a humo. Tiene un solo conjuro, escrito con tinta roja.' },
  lagrima: { name: 'Lágrima de Elena', desc: 'Una gota de luz azul que no se evapora. «Las cadenas del Velo no la soportan».' },
};

export type DocId =
  | 'carta' | 'diario1' | 'diario2' | 'diario3' | 'recorte' | 'menu' | 'carta_malaquias'
  | 'dibujo' | 'lista' | 'codice_pagina' | 'confesion' | 'inscripcion';

export const DOC_ORDER: DocId[] = ['carta', 'diario1', 'diario2', 'diario3', 'recorte', 'menu', 'carta_malaquias', 'dibujo', 'lista', 'codice_pagina', 'confesion', 'inscripcion'];

export const DOCS: Record<DocId, { title: string; text: string }> = {
  carta: {
    title: 'Carta de E. Valdemar',
    text: 'Mansión Valdemar, 3 de marzo de 1891.\n\nA quien pueda leer esto:\nvenga esta noche, antes de las 3:33. Por favor. Nadie más puede ayudarnos.\n\n— E. V.\n\n(El sobre te llegó ayer. El sello del correo dice 1891. La puerta principal se cerró sola apenas entraste.)',
  },
  diario1: {
    title: 'Diario de Edmundo Valdemar · Otoño',
    text: '12 de mayo de 1888.\n\nElena cumplió nueve años. Pidió una muñeca de trapo y la bautizó Clara. No la suelta ni para dormir.\n\nDesde que murió su madre, Elena es la única luz de esta casa. Le regalé también el relicario de su madre: dice que así la tiene cerca.',
  },
  diario2: {
    title: 'Diario de Edmundo Valdemar · Invierno',
    text: 'Agosto de 1889.\n\nLa fiebre se llevó a mi Elena. El médico dijo que no había nada que hacer.\n\nEsa noche se apagó la luz de esta casa, en el invierno de 1889, y no volvió a encenderse. Mandé parar todos los relojes.',
  },
  diario3: {
    title: 'Diario de Edmundo Valdemar · Primavera',
    text: 'Octubre de 1890.\n\nConocí en Buenos Aires a un médium llegado de Praga, el señor Malaquías Grieve. Dice que los muertos queridos pueden volver si se los llama con el Códice de Ceniza, en una noche de eclipse.\n\nFundamos la Orden del Velo Ceniciento. Somos trece. El próximo eclipse es el 3 de marzo. Voy a volver a ver a mi hija.',
  },
  recorte: {
    title: 'Recorte de diario, 1891',
    text: 'TRAGEDIA EN LA MANSIÓN VALDEMAR\n\nTrece personas desaparecieron la noche del eclipse del 3 de marzo. Los vecinos hablaron de un resplandor rojo debajo de la casa y de gritos hasta el amanecer.\n\nLa policía solo encontró a los mayordomos: sin vida, de pie, cada uno en su puesto. De la familia Valdemar no quedó nadie.',
  },
  menu: {
    title: 'Menú de la cena del eclipse',
    text: 'Cena para trece · 3 de marzo de 1891\n\nSopa de lirios\nCordero negro\nVino de la cosecha de 1891\n\nA las 3:30, todos al sótano.\nQue nadie lleve luz: el Maestro lo prohíbe.',
  },
  carta_malaquias: {
    title: 'Carta de Malaquías a Cornelio',
    text: 'Querido Cornelio:\n\nel viejo cree que va a recuperar a su hija. Cambié una palabra del conjuro: donde decía «llamo a mi hija», ahora dice «entrego a mi hija». La niña será la llave y Azaroth me dará lo prometido.\n\nSi algo sale mal, quedate en la casa y mandá a los curiosos a leer el conjuro tal como está escrito. Cada uno que lo lea abre un poco más la puerta.\n\n— M.',
  },
  dibujo: {
    title: 'Dibujo de Elena',
    text: '(Un dibujo hecho con crayones: una casa grande, una nena con una muñeca, un señor de bigote y una mujer con un relicario al cuello.)\n\nAbajo dice, con letra de nena: MI FAMILIA.\n\nEn un costado hay un hombre todo negro, tachado con tanta fuerza que el papel se rompió.',
  },
  lista: {
    title: 'Lista de la Orden del Velo Ceniciento',
    text: 'Maestro: Malaquías Grieve.\nFundador: Edmundo Valdemar.\nMiembros: Aurora Lynch, el coronel Ibarra, los hermanos Soler, la condesa de Arrieta, el doctor Funes, Matilde Ocampo, el juez Rawson, Pía Lezama, el capitán Brandsen, Ofelia Duarte.\nSirviente de confianza: Cornelio.\n\n(Abajo, con otra letra, alguien escribió: «Ninguno salió».)',
  },
  codice_pagina: {
    title: 'Página arrancada del Códice',
    text: '«Lo que al derecho se lee, abre.\nLo que al revés se lee, cierra.\nLa llave atada solo se suelta con lo que ella ama.»\n\n(En el margen, con lápiz, el Padre Ignacio subrayó «al revés».)',
  },
  confesion: {
    title: 'Confesión del Padre Ignacio',
    text: 'Fui el capellán de la familia. Me negué a bendecir esa reunión y me encerraron en la capilla.\n\nEscuché todo desde aquí: el reloj del comedor dando las 3:33, el canto de los trece y después el grito de la niña. Y otro grito más: el de Edmundo, cuando entendió lo que había hecho.\n\nQue Dios me perdone por no haber bajado.',
  },
  inscripcion: {
    title: 'Inscripción en el sótano',
    text: 'Grabado en la piedra, con letras que todavía queman:\n\nAZAROTH ABRE LA PUERTA\nA QUIEN LE ENTREGA\nLO QUE MÁS AMA.',
  },
};

export type NpcId = 'ambrosio' | 'bartolome' | 'cornelio' | 'teodoro' | 'lucas' | 'rosa' | 'ignacio' | 'elena';

// kind: el dibujo (mayordomo fantasma, fantasma bueno, niña, cura). color: el detalle de cada uno.
export const NPCS: Record<NpcId, { name: string; role: string; kind: 'butler' | 'ghost' | 'girl' | 'priest' }> = {
  ambrosio: { name: 'Ambrosio', role: 'Primer mayordomo', kind: 'butler' },
  bartolome: { name: 'Bartolomé', role: 'Mayordomo de la biblioteca', kind: 'butler' },
  cornelio: { name: 'Cornelio', role: 'Mayordomo del comedor', kind: 'butler' },
  teodoro: { name: 'Teodoro', role: 'Mayordomo de la galería', kind: 'butler' },
  lucas: { name: 'Lucas', role: 'Fantasma de un niño', kind: 'ghost' },
  rosa: { name: 'Doña Rosa', role: 'Fantasma del ama de llaves', kind: 'ghost' },
  ignacio: { name: 'Padre Ignacio', role: 'Fantasma del capellán', kind: 'priest' },
  elena: { name: 'Elena', role: 'La hija de Valdemar', kind: 'girl' },
};

// Lo que los diálogos y las misiones pueden mirar del juego.
export interface View { flags: Set<string>; inv: Partial<Record<ItemId, number>>; docs: Set<DocId> }
export interface Cond { flags?: string[]; not?: string[]; items?: ItemId[]; noItems?: ItemId[]; docs?: DocId[] }
export type Special = 'cornelio_turn' | 'safe_wrong' | 'read_forward' | 'read_reverse';
export interface Effect {
  give?: [ItemId, number][]; take?: ItemId[]; flags?: string[]; heal?: number; hurt?: number;
  checkpoint?: boolean; doc?: DocId; special?: Special;
}
export interface Option { label: string; next?: string; if?: Cond; do?: Effect }
export type Speaker = NpcId | 'caja' | 'portal';
export interface DlgNode { who: Speaker; text: string | ((v: View) => string); do?: Effect; options: Option[] }

export const has = (v: View, item: ItemId) => (v.inv[item] ?? 0) > 0;
export function check(v: View, c?: Cond) {
  if (!c) return true;
  return (c.flags ?? []).every(f => v.flags.has(f)) && (c.not ?? []).every(f => !v.flags.has(f))
    && (c.items ?? []).every(i => has(v, i)) && (c.noItems ?? []).every(i => !has(v, i))
    && (c.docs ?? []).every(d => v.docs.has(d));
}

// Pistas de Ambrosio según la misión en la que va el jugador.
function ambrosioHint(v: View) {
  const m = currentMission(v);
  switch (m?.id) {
    case 'm2': return 'El señor Edmundo escribía todo y escondía las páginas en la biblioteca, al oeste. Bartolomé cuida esos libros: hable con él.';
    case 'm3': return 'Con la llave de plata se entra al comedor, al este. Ahí sirve Cornelio... Sea educado, pero no le acepte nada.';
    case 'm4': return 'La galería de los cuartos está al norte del comedor. La señorita Elena dormía ahí. Teodoro, el mayordomo de la galería, ya no puede hablar... pero escribe.';
    case 'm5': return 'La capilla está al oeste de la galería. El Padre Ignacio nunca se fue de ahí. Él sabe cómo se cierra lo que se abrió.';
    case 'm6': return 'La puerta del sótano está al norte del vestíbulo, acá nomás. Abajo nunca hay luz, joven. Lleve cabos de vela y agua bendita.';
    case 'm7': return 'La puerta principal está al sur del vestíbulo. Vaya. No mire para atrás.';
    default: return 'Junte cabos de vela: cuando se corta la luz, la cera se gasta. Y si se siente mal, un té de tilo nunca falla.';
  }
}

export const DIALOG: Record<string, DlgNode> = {
  // ── Ambrosio, primer mayordomo (vestíbulo). Dice la verdad.
  amb_hola: {
    who: 'ambrosio',
    text: 'Buenas noches, joven. Lo estábamos esperando... desde hace ciento treinta y cinco años. Soy Ambrosio, primer mayordomo de la casa Valdemar.',
    options: [
      { label: '¿Esperándome? Me llegó una carta firmada por «E. Valdemar».', next: 'amb_carta' },
      { label: 'Quiero irme. La puerta se cerró sola.', next: 'amb_puerta' },
    ],
  },
  amb_carta: {
    who: 'ambrosio',
    text: 'La señorita Elena le escribe a quien puede. Cada noche de eclipse sale una carta de esta casa... y nadie llega a tiempo. Esta noche hay eclipse, joven. A las 3:33 la puerta de abajo se abre del todo.',
    options: [{ label: '¿Qué puerta?', next: 'amb_umbral' }, { label: '¿Y la puerta principal?', next: 'amb_puerta' }],
  },
  amb_puerta: {
    who: 'ambrosio',
    text: 'La puerta principal no se abre desde que la Orden hizo lo que hizo. Está sellada con la marca del Velo. Mientras el umbral siga abierto, nadie vivo sale de esta casa.',
    options: [{ label: '¿Qué es el umbral?', next: 'amb_umbral' }],
  },
  amb_umbral: {
    who: 'ambrosio',
    text: 'No me corresponde contarlo: un mayordomo no habla de los asuntos del señor. Pero la casa guarda sus papeles, y usted tiene ojos. Primero lo primero: en cualquier momento se corta la luz, y en esta casa, cuando se apaga la luz, salen ellos. Busque una vela y fósforos aquí, en el vestíbulo.',
    options: [{ label: 'Voy a buscarlos.', do: { flags: ['hablo_ambrosio'], checkpoint: true } }],
  },
  amb_espera: {
    who: 'ambrosio',
    text: (v) => `Una vela${has(v, 'vela') ? ' ya tiene' : ''}${has(v, 'fosforos') ? ', fósforos ya tiene' : ''}... ${!has(v, 'vela') ? 'Le falta la vela. ' : ''}${!has(v, 'fosforos') ? 'Le faltan los fósforos. ' : ''}El vestíbulo es más grande de lo que parece. Y no se acerque a las figuras que flotan.`,
    options: [{ label: '¿Qué son esas figuras?', next: 'amb_figuras' }, { label: 'Sigo buscando.' }],
  },
  amb_figuras: {
    who: 'ambrosio',
    text: 'Invitados de aquella noche. Algunos todavía están muy enojados. Los demonios, en cambio... los demonios vinieron después.',
    options: [{ label: 'Sigo buscando.' }],
  },
  amb_listo: {
    who: 'ambrosio',
    text: 'Bien. Ahora tiene luz propia. Tome esto: el crucifijo del Padre Ignacio; a los muertos inquietos no les gusta nada (úselo con ESPACIO). Y esta es la llave de hierro: abre el paso a la biblioteca, al oeste. El señor escribía todo... busque su diario.',
    do: { give: [['crucifijo', 1], ['llave_hierro', 1]], flags: ['m1_ok'], checkpoint: true },
    options: [{ label: '¿Qué le pasó al señor Valdemar?', next: 'amb_senor' }, { label: 'Gracias, Ambrosio.' }],
  },
  amb_senor: {
    who: 'ambrosio',
    text: 'Perdió a su hija, la señorita Elena, un invierno. Después llegó un hombre de Praga, un tal Malaquías... y desde entonces no hubo un solo día bueno en esta casa. No diré más. Lea.',
    options: [{ label: 'Gracias, Ambrosio.' }],
  },
  amb_consejo: {
    who: 'ambrosio',
    text: 'Para servirle. ¿Necesita algo?',
    options: [
      { label: '¿Algún consejo?', next: 'amb_pista' },
      { label: '¿Qué le pasó al señor Valdemar?', next: 'amb_senor' },
      { label: 'Nada, gracias.', do: { checkpoint: true } },
    ],
  },
  amb_pista: { who: 'ambrosio', text: ambrosioHint, do: { checkpoint: true }, options: [{ label: 'Gracias.' }] },
  amb_fin: {
    who: 'ambrosio',
    text: 'Volvió la luz, joven. La señorita Elena por fin descansa, y la puerta principal está abierta, al sur. Gracias... Ahora nosotros también podemos irnos.',
    options: [{ label: 'Adiós, Ambrosio.' }],
  },

  // ── Bartolomé (biblioteca). Miedoso, pero dice la verdad.
  bar_hola: {
    who: 'bartolome',
    text: '¡Ay! ¡Un vivo! Perdone, joven, soy Bartolomé, el mayordomo de la biblioteca. Hace mucho que no veo a nadie con color en la cara.',
    options: [
      { label: '¿Sabés qué pasó en esta casa?', next: 'bar_historia' },
      { label: 'Tengo que salir. ¿Por dónde sigo?', next: 'bar_salida' },
    ],
  },
  bar_historia: {
    who: 'bartolome',
    text: 'El señor Edmundo escribía su diario todas las noches. Cuando murió la niña empezó a arrancar las páginas y a esconderlas entre los libros. Están por toda la biblioteca: si las junta, va a entender.',
    do: { flags: ['hablo_bartolome'] },
    options: [{ label: '¿Y por dónde sigo?', next: 'bar_salida' }, { label: 'Voy a buscarlas.', do: { checkpoint: true } }],
  },
  bar_salida: {
    who: 'bartolome',
    text: 'Por el este, por el comedor. Pero la puerta del ala este se abre con la llave de plata, y la llave de plata está en la caja fuerte del estudio del señor, acá en la biblioteca.',
    do: { flags: ['hablo_bartolome'] },
    options: [{ label: '¿Cuál es la combinación?', next: 'bar_caja' }],
  },
  bar_caja: {
    who: 'bartolome',
    text: 'No la sé, se lo juro. El señor decía que la clave era «el año en que se apagó la luz de esta casa». Seguro que lo escribió en el diario.',
    options: [{ label: 'Gracias, Bartolomé.', do: { checkpoint: true } }, { label: '¿Algo más que tenga que saber?', next: 'bar_cornelio' }],
  },
  bar_cornelio: {
    who: 'bartolome',
    text: 'Una sola cosa: en el comedor sirve Cornelio. Si le ofrece algo de tomar... no acepte. Cornelio siempre fue el preferido del señor Malaquías.',
    do: { flags: ['aviso_cornelio'], checkpoint: true },
    options: [{ label: 'Lo voy a tener en cuenta.' }],
  },
  bar_despues: {
    who: 'bartolome',
    text: (v) => v.flags.has('caja_abierta')
      ? 'Ya tiene la llave de plata. La puerta del comedor está al este del vestíbulo. Y acuérdese de Cornelio...'
      : `¿Encontró las páginas del diario? Son tres. ${['diario1', 'diario2', 'diario3'].filter(d => v.docs.has(d as DocId)).length} de 3, por lo que veo. La caja fuerte está en el estudio del señor.`,
    options: [
      { label: '¿Cuál era la pista de la combinación?', next: 'bar_caja', if: { not: ['caja_abierta'] } },
      { label: '¿Por qué desconfiás de Cornelio?', next: 'bar_cornelio' },
      { label: 'Sigo.', do: { checkpoint: true } },
    ],
  },

  // ── La caja fuerte del estudio: la combinación es el año de la muerte de Elena (1889).
  caja: {
    who: 'caja',
    text: 'Una caja fuerte de hierro, con cuatro ruedas de números. Al lado, alguien rayó en la madera: «el año en que se apagó la luz de esta casa».',
    options: [
      { label: 'Probar 1888', next: 'caja_mal' },
      { label: 'Probar 1889', next: 'caja_bien' },
      { label: 'Probar 1890', next: 'caja_mal' },
      { label: 'Probar 1891', next: 'caja_mal' },
      { label: 'Dejarla.' },
    ],
  },
  caja_mal: {
    who: 'caja',
    text: 'Clac. No abre. Detrás tuyo, algo se mueve en la oscuridad...',
    do: { special: 'safe_wrong' },
    options: [{ label: 'Alejarse.' }],
  },
  caja_bien: {
    who: 'caja',
    text: 'Clic, clic, clic... ¡clac! Se abrió. Adentro hay una llave de plata, tres frascos de agua bendita y un recorte de diario doblado en cuatro.',
    do: { give: [['llave_plata', 1], ['agua', 3]], flags: ['caja_abierta'], doc: 'recorte', checkpoint: true },
    options: [{ label: 'Llevarse todo.' }],
  },
  caja_vacia: { who: 'caja', text: 'La caja fuerte está abierta y vacía.', options: [{ label: 'Seguir.' }] },

  // ── Cornelio (comedor). Miente: es el discípulo de Malaquías.
  cor_hola: {
    who: 'cornelio',
    text: 'Bienvenido al comedor, señor. Soy Cornelio. La cena del eclipse está por servirse... otra vez. ¿Una copa de vino? Es de la cosecha de 1891.',
    options: [
      { label: 'Sí, gracias.', next: 'cor_vino' },
      { label: 'No, gracias.', next: 'cor_no' },
    ],
  },
  cor_vino: {
    who: 'cornelio',
    text: '(El vino sabe a ceniza y a hierro. Te arde la garganta.) Excelente. Ahora la casa sabe quién es usted.\n\n(-30 de vida. Los fantasmas te van a encontrar desde más lejos.)',
    do: { hurt: 30, flags: ['bebio_vino', 'marcado'] },
    options: [{ label: '...', next: 'cor_menu' }],
  },
  cor_no: {
    who: 'cornelio',
    text: 'Qué lástima. Al Maestro le habría gustado.',
    options: [{ label: '¿El Maestro?', next: 'cor_desliz' }, { label: 'Necesito tu ayuda.', next: 'cor_menu' }],
  },
  cor_desliz: {
    who: 'cornelio',
    text: '...El señor, quise decir. El señor Valdemar. Disculpe: la edad.',
    do: { flags: ['desliz_cornelio'] },
    options: [{ label: 'Claro.', next: 'cor_menu' }],
  },
  cor_menu: {
    who: 'cornelio',
    text: '¿En qué puedo servirle?',
    do: { flags: ['hablo_cornelio'], checkpoint: true },
    options: [
      { label: '¿Cómo llego al ala norte?', next: 'cor_reloj' },
      { label: 'Necesito la llave del invernadero.', next: 'cor_llave', if: { noItems: ['llave_invernadero'], not: ['cornelio_malo', 'invernadero_abierto'] } },
      { label: 'Mostrarle la carta de Malaquías.', next: 'cor_carta', if: { docs: ['carta_malaquias'], not: ['cornelio_malo'] } },
      { label: '¿Qué hay en el sótano?', next: 'cor_sotano' },
      { label: 'Nada por ahora.' },
    ],
  },
  cor_reloj: {
    who: 'cornelio',
    text: 'El gran reloj del comedor tapa el pasillo norte. Se detuvo a las 3:33 de aquella noche: le falta el péndulo. Creo que la cocinera lo usaba para... no recuerdo para qué. Búsquelo en la cocina.',
    options: [{ label: 'Gracias.', next: 'cor_menu' }],
  },
  cor_llave: {
    who: 'cornelio',
    text: 'Cómo no. Tome. (Te da una llave verde y oxidada.) Y un consejo de un viejo sirviente: si algún día llega abajo con el libro en las manos, lea el conjuro exactamente como está escrito. Al revés no funciona nada, se lo aseguro.',
    do: { give: [['llave_invernadero', 1]], flags: ['consejo_cornelio'] },
    options: [{ label: 'Lo voy a tener en cuenta.', next: 'cor_menu' }],
  },
  cor_sotano: {
    who: 'cornelio',
    text: 'Vino. Mucho vino. Y una puerta muy vieja. Si alguna vez la ve, no tenga miedo: lea lo que dice el libro, tal cual, y todo va a terminar.',
    do: { flags: ['consejo_cornelio'] },
    options: [{ label: 'Ajá.', next: 'cor_menu' }],
  },
  cor_carta: {
    who: 'cornelio',
    text: '(Cornelio lee la carta. La sonrisa se le borra y los ojos se le ponen rojos.) No tenía que leer eso. El Maestro vuelve esta noche y usted no lo va a impedir. ¡SIRVIENTES DEL VELO!',
    options: [{ label: '¡Pelear!', do: { special: 'cornelio_turn' } }],
  },

  // ── Teodoro (galería). Le cosieron la boca: escribe tarjetas.
  teo_hola: {
    who: 'teodoro',
    text: '(Un mayordomo alto, con la boca cosida con hilo negro, te alcanza una tarjeta escrita a mano.)\n\n«Soy Teodoro. La Orden me cosió la boca por hablar de más. La niña está en su cuarto, en el fondo de la galería. Quiere su muñeca y el relicario de su madre. La muñeca quedó en el cuarto de juegos. El relicario lo enterraron en el invernadero, debajo de los rosales negros.»',
    do: { flags: ['hablo_teodoro'], checkpoint: true },
    options: [
      { label: '¿Cómo entro al invernadero?', next: 'teo_inv' },
      { label: '¿Quién te hizo esto?', next: 'teo_quien' },
      { label: 'Gracias, Teodoro.' },
    ],
  },
  teo_inv: {
    who: 'teodoro',
    text: '(Escribe rápido.) «Se entra por la cocina, por el norte. La llave la tiene Cornelio. No le creas nada más que eso.»',
    options: [{ label: 'Entendido.' }],
  },
  teo_quien: {
    who: 'teodoro',
    text: '(Escribe, y le tiembla la mano.) «Malaquías. Y Cornelio sostenía la vela.»',
    do: { flags: ['sabe_cornelio'] },
    options: [{ label: 'Lo siento mucho.' }],
  },
  teo_despues: {
    who: 'teodoro',
    text: (v) => v.flags.has('elena_ayudada')
      ? '(Te muestra una tarjeta.) «Gracias por la niña. La capilla está al oeste, con la llave dorada.»'
      : '(Te muestra la misma tarjeta otra vez, golpeando con el dedo: «muñeca: cuarto de juegos. relicario: invernadero, rosales negros».)',
    do: { checkpoint: true },
    options: [{ label: 'Gracias.' }],
  },

  // ── Fantasmas buenos.
  lucas_hola: {
    who: 'lucas',
    text: '¿Jugamos a las escondidas? ...Ah, no. Vos estás vivo. Te doy un secreto: cuando se apaga la luz, los fantasmas malos ven más lejos y los demonios corren más rápido. Quedate quieto en un rincón o seguí con la vela. Tomá, para que no tengas miedo.',
    do: { heal: 40, give: [['cabo', 1]], flags: ['ayudo_lucas'], checkpoint: true },
    options: [{ label: 'Gracias, Lucas.' }, { label: '¿Conociste a Elena?', next: 'lucas_elena' }],
  },
  lucas_elena: {
    who: 'lucas',
    text: 'Era mi amiga. Me prestaba a Clara para jugar. Desde aquella noche llora abajo, en el sótano, y arriba, en su cuarto, al mismo tiempo. Los grandes son muy malos.',
    options: [{ label: 'La voy a ayudar.' }],
  },
  lucas_otra: { who: 'lucas', text: 'Shhh. Estoy escondido.', options: [{ label: 'Perdón.' }] },

  rosa_hola: {
    who: 'rosa',
    text: 'Soy Rosa, el ama de llaves. El relicario de la señora lo enterré yo, con mis propias manos, para que el señor Malaquías no lo encontrara. Está debajo de los rosales negros, en el fondo del invernadero. Cuidado con lo que crece aquí ahora.',
    do: { heal: 40, give: [['te', 1]], flags: ['ayudo_rosa'], checkpoint: true },
    options: [{ label: 'Gracias, Doña Rosa.' }],
  },
  rosa_otra: {
    who: 'rosa',
    text: (v) => has(v, 'relicario') ? 'Llevale el relicario a la nena. Y que Dios te acompañe.' : 'El relicario está en el fondo, debajo de los rosales negros.',
    options: [{ label: 'Voy.' }],
  },

  ign_hola: {
    who: 'ignacio',
    text: 'Hijo... ¿estás vivo? Yo traté de detenerlos. El Códice de Ceniza tiene un solo conjuro: leído al derecho, abre; leído al revés, cierra. Malaquías cambió una palabra: donde decía «llamo a mi hija», escribió «entrego a mi hija». La niña quedó como llave del umbral.',
    do: { flags: ['hablo_ignacio'], checkpoint: true },
    options: [{ label: '¿Cómo se cierra el umbral?', next: 'ign_cerrar' }, { label: '¿Dónde está la llave del sótano?', next: 'ign_llave' }],
  },
  ign_cerrar: {
    who: 'ignacio',
    text: 'Leyendo el conjuro al revés, frente a la puerta, y rompiendo la cadena de la niña con algo que ella ame. Pero cuando la puerta empiece a cerrarse, Malaquías va a salir a defenderla. Ya no es un hombre: es lo que Azaroth hizo con él. Llevá agua bendita.',
    do: { heal: 50, give: [['agua', 2]], flags: ['ign_cerrar_dicho'] },
    options: [{ label: '¿Y la llave del sótano?', next: 'ign_llave' }, { label: 'Gracias, Padre.' }],
  },
  ign_llave: {
    who: 'ignacio',
    text: 'En la sacristía de esta capilla, colgada detrás de un armario. Y el Códice lo dejaron sobre el altar, el día que me encerraron. Que no te tiemble la mano.',
    options: [{ label: '¿Cómo se cierra el umbral?', next: 'ign_cerrar', if: { not: ['ign_cerrar_dicho'] } }, { label: 'Gracias, Padre.' }],
  },
  ign_otra: {
    who: 'ignacio',
    text: 'Al revés, hijo. Siempre al revés. Y la cadena se rompe con lo que ella ama.',
    do: { checkpoint: true },
    options: [{ label: 'Lo sé.' }],
  },

  ele_hola: {
    who: 'elena',
    text: '(Una nena de luz azul, sentada en la cama, abrazada a sus rodillas.) ¿Recibiste mi carta? Nadie viene nunca a tiempo... Me falta mi muñeca, Clara, y el relicario de mamá. Sin ellos no me acuerdo de quién soy, y la cadena tira cada vez más fuerte.',
    do: { flags: ['conocio_elena'], checkpoint: true },
    options: [{ label: 'Los voy a encontrar.' }, { label: '¿Qué cadena?', next: 'ele_cadena' }],
  },
  ele_cadena: {
    who: 'elena',
    text: 'Una cadena de fuego. Estoy acá arriba y estoy abajo al mismo tiempo, ¿entendés? Abajo hay una puerta roja, y yo soy lo que la tiene abierta.',
    options: [{ label: 'Te voy a sacar de ahí.' }],
  },
  ele_falta: {
    who: 'elena',
    text: (v) => `${has(v, 'muneca') ? '¡Tenés a Clara! ' : '¿Encontraste a Clara? Está en el cuarto de juegos. '}${has(v, 'relicario') ? 'Y el relicario...' : 'El relicario de mamá está en el invernadero.'}`,
    options: [{ label: 'Ya vuelvo.' }],
  },
  ele_gracias: {
    who: 'elena',
    text: '¡Clara! ¡Y el relicario de mamá! (Lo abre: adentro hay un retrato y un mechón de pelo.)\n\nAhora me acuerdo de todo. Papá quería volver a verme. El señor Malaquías le dijo que el libro me traería. Pero en el sótano me ataron con una cadena de fuego y se abrió una puerta detrás de mí. Papá saltó para salvarme... y la puerta se lo tragó.',
    do: { take: ['muneca', 'relicario'], flags: ['elena_ayudada'], heal: 100, checkpoint: true },
    options: [{ label: '¿Cómo te ayudo?', next: 'ele_regalo' }],
  },
  ele_regalo: {
    who: 'elena',
    text: 'Tomá: esta llave dorada abre la capilla. Y esto es una lágrima mía; las cadenas del Velo no la soportan. Cuando estés frente a la puerta de abajo, leé el conjuro AL REVÉS y tirá mi lágrima sobre la cadena. No le hagas caso a Cornelio.',
    do: { give: [['llave_dorada', 1], ['lagrima', 1]] },
    options: [{ label: 'Te lo prometo, Elena.' }],
  },
  ele_espera: {
    who: 'elena',
    text: 'Te espero abajo. Al revés, ¿sí? Al revés.',
    do: { checkpoint: true },
    options: [{ label: 'Al revés.' }],
  },

  // ── El portal del sótano: la decisión final.
  portal: {
    who: 'portal',
    text: (v) => has(v, 'codice')
      ? 'Una puerta de fuego rojo flota en el aire. Delante, colgada de una cadena ardiente, una nena de luz azul: Elena. El Códice de Ceniza se abre solo en tus manos, en la página del conjuro.'
      : 'Una puerta de fuego rojo flota en el aire. Delante, colgada de una cadena ardiente, una nena de luz azul: Elena. Sin el Códice de Ceniza no podés hacer nada.',
    options: [
      { label: 'Leer el conjuro al derecho, tal como está escrito.', next: 'portal_derecho', if: { items: ['codice'] } },
      { label: 'Leer el conjuro al revés.', next: 'portal_reves', if: { items: ['codice', 'lagrima'] } },
      { label: 'Leer el conjuro al revés.', next: 'portal_sin_lagrima', if: { items: ['codice'], noItems: ['lagrima'] } },
      { label: 'Alejarse.' },
    ],
  },
  portal_derecho: {
    who: 'portal',
    text: 'Leés en voz alta, palabra por palabra, tal como está escrito: «...entrego a mi hija...». La puerta ruge y se abre del todo.',
    options: [{ label: '...', do: { special: 'read_forward' } }],
  },
  portal_sin_lagrima: {
    who: 'portal',
    text: 'Las palabras salen al revés y la puerta tiembla... pero la cadena de Elena aguanta. Falta algo que ella ame.',
    options: [{ label: 'Alejarse.' }],
  },
  portal_reves: {
    who: 'portal',
    text: 'Las palabras salen al revés de tu boca y la puerta empieza a cerrarse. Tirás la lágrima de Elena sobre la cadena: la cadena se parte. Entonces algo enorme sale por la puerta, furioso: lo que queda de Malaquías.',
    options: [{ label: '¡Pelear!', do: { special: 'read_reverse', take: ['lagrima'] } }],
  },
};

// El primer diálogo que corresponde a cada personaje (el primero cuya condición se cumple).
export const ENTRY: Record<NpcId | 'caja' | 'portal', { if?: Cond; node: string }[]> = {
  ambrosio: [
    { if: { flags: ['portal_cerrado'] }, node: 'amb_fin' },
    { if: { flags: ['m1_ok'] }, node: 'amb_consejo' },
    { if: { flags: ['hablo_ambrosio'], items: ['vela', 'fosforos'] }, node: 'amb_listo' },
    { if: { flags: ['hablo_ambrosio'] }, node: 'amb_espera' },
    { node: 'amb_hola' },
  ],
  bartolome: [{ if: { flags: ['hablo_bartolome'] }, node: 'bar_despues' }, { node: 'bar_hola' }],
  cornelio: [{ if: { flags: ['hablo_cornelio'] }, node: 'cor_menu' }, { node: 'cor_hola' }],
  teodoro: [{ if: { flags: ['hablo_teodoro'] }, node: 'teo_despues' }, { node: 'teo_hola' }],
  lucas: [{ if: { flags: ['ayudo_lucas'] }, node: 'lucas_otra' }, { node: 'lucas_hola' }],
  rosa: [{ if: { flags: ['ayudo_rosa'] }, node: 'rosa_otra' }, { node: 'rosa_hola' }],
  ignacio: [{ if: { flags: ['hablo_ignacio'] }, node: 'ign_otra' }, { node: 'ign_hola' }],
  elena: [
    { if: { flags: ['elena_ayudada'] }, node: 'ele_espera' },
    { if: { items: ['muneca', 'relicario'] }, node: 'ele_gracias' },
    { if: { flags: ['conocio_elena'] }, node: 'ele_falta' },
    { node: 'ele_hola' },
  ],
  caja: [{ if: { flags: ['caja_abierta'] }, node: 'caja_vacia' }, { node: 'caja' }],
  portal: [{ node: 'portal' }],
};

export function entryNode(v: View, who: NpcId | 'caja' | 'portal') {
  return ENTRY[who].find(e => check(v, e.if))!.node;
}

// ── Misiones: se cumplen en orden. Cada objetivo mira el estado del juego.
export interface Objective { label: string; done: (v: View) => boolean }
export interface Mission { id: string; title: string; where: string; objectives: Objective[] }
const flag = (f: string) => (v: View) => v.flags.has(f);
const item = (i: ItemId) => (v: View) => has(v, i);
const doc = (d: DocId) => (v: View) => v.docs.has(d);

export const MISSIONS: Mission[] = [
  {
    id: 'm1', title: 'Una luz en la oscuridad', where: 'Vestíbulo',
    objectives: [
      { label: 'Hablar con Ambrosio, el mayordomo', done: flag('hablo_ambrosio') },
      { label: 'Encontrar una vela', done: item('vela') },
      { label: 'Encontrar fósforos', done: item('fosforos') },
      { label: 'Volver con Ambrosio', done: flag('m1_ok') },
    ],
  },
  {
    id: 'm2', title: 'El diario del señor Valdemar', where: 'Biblioteca (oeste)',
    objectives: [
      { label: 'Hablar con Bartolomé', done: flag('hablo_bartolome') },
      { label: 'Encontrar las 3 páginas del diario', done: v => doc('diario1')(v) && doc('diario2')(v) && doc('diario3')(v) },
      { label: 'Abrir la caja fuerte del estudio', done: flag('caja_abierta') },
    ],
  },
  {
    id: 'm3', title: 'La cena del eclipse', where: 'Comedor y cocina (este)',
    objectives: [
      { label: 'Hablar con Cornelio', done: flag('hablo_cornelio') },
      { label: 'Encontrar el péndulo', done: v => item('pendulo')(v) || flag('reloj_ok')(v) },
      { label: 'Ponerle el péndulo al gran reloj', done: flag('reloj_ok') },
    ],
  },
  {
    id: 'm4', title: 'El cuarto de Elena', where: 'Galería (norte) e invernadero',
    objectives: [
      { label: 'Encontrar a Elena', done: v => flag('conocio_elena')(v) || flag('elena_ayudada')(v) },
      { label: 'Encontrar a Clara, la muñeca', done: v => item('muneca')(v) || flag('elena_ayudada')(v) },
      { label: 'Entrar al invernadero', done: flag('invernadero_abierto') },
      { label: 'Desenterrar el relicario', done: v => item('relicario')(v) || flag('elena_ayudada')(v) },
      { label: 'Llevarle todo a Elena', done: flag('elena_ayudada') },
    ],
  },
  {
    id: 'm5', title: 'La Orden del Velo Ceniciento', where: 'Capilla (noroeste)',
    objectives: [
      { label: 'Hablar con el Padre Ignacio', done: flag('hablo_ignacio') },
      { label: 'Encontrar el Códice de Ceniza', done: item('codice') },
      { label: 'Encontrar la llave del sótano', done: v => item('llave_sotano')(v) || flag('sotano_abierto')(v) },
    ],
  },
  {
    id: 'm6', title: 'Cerrar el umbral', where: 'Sótano',
    objectives: [
      { label: 'Bajar al sótano', done: flag('sotano_abierto') },
      { label: 'Llegar a la puerta roja', done: flag('vio_portal') },
      { label: 'Cerrar el umbral', done: flag('portal_cerrado') },
    ],
  },
  {
    id: 'm7', title: 'Salir de la mansión', where: 'Vestíbulo (sur)',
    objectives: [{ label: 'Salir por la puerta principal', done: flag('escapo') }],
  },
];

export const missionDone = (v: View, m: Mission) => m.objectives.every(o => o.done(v));
export function currentMission(v: View): Mission | null {
  return MISSIONS.find(m => !missionDone(v, m)) ?? null;
}

export const ENDINGS = {
  good: 'Malaquías cayó de vuelta al inframundo y la puerta roja se cerró con un trueno. La cadena se deshizo, y Elena, libre por fin, te tomó la mano un segundo antes de apagarse como una vela.\n\nSaliste de la mansión Valdemar con las primeras luces del amanecer. Desde una ventana, una nena con una muñeca y un señor de bigote te saludaban. Detrás de ellos, cuatro mayordomos hacían una reverencia.',
  forward: 'Leíste el conjuro tal como estaba escrito: «...entrego a mi hija...». La puerta roja se abrió del todo y la casa entera se hundió en el fuego.\n\nA las 3:33, la Orden del Velo Ceniciento tuvo un miembro nuevo.\n\n(Cornelio te mintió. El conjuro había que leerlo al revés.)',
  eclipse: 'El reloj del comedor dio las 3:33. El eclipse se completó, la puerta roja se abrió del todo y la casa entera se hundió en la oscuridad.\n\nOtra carta de Elena salió esa noche de la mansión Valdemar.',
};
