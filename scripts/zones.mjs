// Zonas del colegio de Santa Cruz de Tenerife: [isla, nombre visible, municipios]
export const ZONAS = {
  'adeje-y-arona': ['Tenerife', 'Adeje y Arona', ['Adeje', 'Arona']],
  'agulo-hermigua': ['La Gomera', 'Agulo y Hermigua', ['Agulo', 'Hermigua']],
  alajero: ['La Gomera', 'Alajeró', ['Alajeró']],
  'arico-y-fasnia': ['Tenerife', 'Arico y Fasnia', ['Arico', 'Fasnia']],
  barlovento: ['La Palma', 'Barlovento', ['Barlovento']],
  'buenavista-los-silos': ['Tenerife', 'Buenavista y Los Silos', ['Buenavista del Norte', 'Los Silos']],
  candelaria: ['Tenerife', 'Candelaria', ['Candelaria']],
  'el-paso': ['La Palma', 'El Paso', ['El Paso']],
  'el-pinar': ['El Hierro', 'El Pinar', ['El Pinar de El Hierro']],
  garachico: ['Tenerife', 'Garachico', ['Garachico']],
  'guia-de-isora-santiago-del-teide': ['Tenerife', 'Guía de Isora y Santiago del Teide', ['Guía de Isora', 'Santiago del Teide']],
  'guimar-arafo': ['Tenerife', 'Güímar y Arafo', ['Güímar', 'Arafo']],
  'icod-de-los-vinos': ['Tenerife', 'Icod de los Vinos', ['Icod de los Vinos']],
  'la-cuesta': ['Tenerife', 'La Cuesta (La Laguna)', ['San Cristóbal de La Laguna', 'Santa Cruz de Tenerife']],
  'la-frontera': ['El Hierro', 'La Frontera', ['La Frontera']],
  'la-guancha-san-juan-de-la-rambla': ['Tenerife', 'La Guancha y San Juan de la Rambla', ['La Guancha', 'San Juan de la Rambla']],
  'la-matanza-la-victoria-santa-ursula-tacoronte-y-el-sauzal': ['Tenerife', 'La Matanza, La Victoria, Santa Úrsula, Tacoronte y El Sauzal', ['La Matanza de Acentejo', 'La Victoria de Acentejo', 'Santa Úrsula', 'Tacoronte', 'El Sauzal']],
  'la-orotava-los-realejos': ['Tenerife', 'La Orotava y Los Realejos', ['La Orotava', 'Los Realejos']],
  'los-llanos-de-aridane': ['La Palma', 'Los Llanos de Aridane', ['Los Llanos de Aridane', 'Tazacorte']],
  'puerto-de-la-cruz': ['Tenerife', 'Puerto de la Cruz', ['Puerto de la Cruz']],
  'san-andres-y-sauces': ['La Palma', 'San Andrés y Sauces', ['San Andrés y Sauces']],
  'san-cristobal-de-la-laguna': ['Tenerife', 'La Laguna', ['San Cristóbal de La Laguna']],
  'san-miguel-y-granadilla': ['Tenerife', 'San Miguel y Granadilla', ['San Miguel de Abona', 'Granadilla de Abona']],
  'san-sebastian-de-la-gomera': ['La Gomera', 'San Sebastián de La Gomera', ['San Sebastián de La Gomera']],
  'santa-cruz-de-la-palma': ['La Palma', 'Santa Cruz de La Palma', ['Santa Cruz de La Palma', 'Breña Alta', 'Breña Baja']],
  'santa-cruz-de-tenerife': ['Tenerife', 'Santa Cruz de Tenerife', ['Santa Cruz de Tenerife']],
  taco: ['Tenerife', 'Taco (La Laguna)', ['San Cristóbal de La Laguna', 'Santa Cruz de Tenerife']],
  tijarafe: ['La Palma', 'Tijarafe', ['Tijarafe']],
  valverde: ['El Hierro', 'Valverde', ['Valverde']],
  'valle-gran-rey': ['La Gomera', 'Valle Gran Rey', ['Valle Gran Rey']],
  'valle-guerra-bajamar-tejina-tegueste': ['Tenerife', 'Valle Guerra, Bajamar, Tejina y Tegueste', ['San Cristóbal de La Laguna', 'Tegueste']],
  vallehermoso: ['La Gomera', 'Vallehermoso', ['Vallehermoso']],
};
const LANZAROTE = ['Arrecife', 'Haría', 'San Bartolomé de Lanzarote', 'Teguise', 'Tías', 'Tinajo', 'Yaiza'];
const FUERTEVENTURA = ['Antigua', 'Betancuria', 'La Oliva', 'Pájara', 'Puerto del Rosario', 'Tuineje'];
export function islaLasPalmas(municipio, [lat, lon] = []) {
  if (municipio === 'Teguise' && lat > 29.222 && lon < -13.47) return 'La Graciosa';
  return LANZAROTE.includes(municipio) ? 'Lanzarote' : FUERTEVENTURA.includes(municipio) ? 'Fuerteventura' : 'Gran Canaria';
}
export const MUNICIPIOS_LP = ['Agaete', 'Agüimes', 'Antigua', 'Arrecife', 'Artenara', 'Arucas', 'Betancuria', 'Firgas', 'Gáldar', 'Haría', 'Ingenio', 'La Aldea de San Nicolás', 'La Oliva', 'Las Palmas de Gran Canaria', 'Mogán', 'Moya', 'Pájara', 'Puerto del Rosario', 'San Bartolomé de Lanzarote', 'San Bartolomé de Tirajana', 'Santa Brígida', 'Santa Lucía de Tirajana', 'Santa María de Guía', 'Teguise', 'Tejeda', 'Telde', 'Teror', 'Tías', 'Tinajo', 'Tuineje', 'Valleseco', 'Valsequillo', 'Vega de San Mateo', 'Yaiza'];
