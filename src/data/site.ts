export const site = {
  brand: 'Experiencias Mendoza',
  url: 'https://experiencias-mendoza.vercel.app',
  defaultImage: 'https://res.cloudinary.com/drne78uzo/image/upload/q_auto/f_auto/v1775873958/_BRU1492_yuclbe.jpg',
  whatsapp: '5492616931948',
  whatsappUrl(message: string, phone = this.whatsapp) {
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }
};

// Reusable, conservative SEO schemas. Only fields visible in the site are emitted.
export const breadcrumbSchema = (items: { name: string; url: string }[]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: new URL(item.url, site.url).href }))
});

export const lodgingSchema = (house: any) => ({
  '@context': 'https://schema.org', '@type': 'VacationRental', name: house.name,
  description: house.summary, url: new URL(`/${house.slug}`, site.url).href, image: house.images,
  address: { '@type': 'PostalAddress', addressLocality: 'Mendoza', addressRegion: 'Mendoza', addressCountry: 'AR' },
  numberOfBedrooms: house.bedrooms, numberOfBathroomsTotal: house.bathrooms,
  occupancy: { '@type': 'QuantitativeValue', maxValue: house.capacity },
  amenityFeature: house.amenities.map((name: string) => ({ '@type': 'LocationFeatureSpecification', name, value: true }))
});

export const commonRules = [
  'Check-in desde las 15:00 y check-out hasta las 10:00.',
  'Solo pueden ingresar huespedes registrados en la reserva.',
  'No se permiten fiestas, eventos ni reuniones que molesten al entorno.',
  'No se permite fumar dentro de la casa.',
  'La vajilla, utensilios y parrilla deben quedar limpios luego de su uso.',
  'Todo dano o rotura debe ser informado de inmediato.',
  'Las mascotas requieren autorizacion previa y cumplimiento del reglamento.',
  'El uso, posesion o almacenamiento de sustancias ilegales esta estrictamente prohibido.'
];

export const commonPenalties = [
  { reason: 'Fumar en interiores', amount: '50 USD' },
  { reason: 'Vajilla, sartenes o utensilios sin lavar', amount: '50 USD' },
  { reason: 'Parrilla sucia', amount: '50 USD' },
  { reason: 'Ruidos molestos o eventos', amount: '500 USD' },
  { reason: 'Invitados no registrados o ingresos no coordinados', amount: 'hasta 1000 USD' },
  { reason: 'Perdida de llaves', amount: '100 USD' },
  { reason: 'Danos o roturas', amount: 'a costo real' },
  { reason: 'Incumplimientos vinculados a mascotas', amount: '50 a 100 USD o costo real' }
];

export const purchaseRates = [
  { name: 'Compra programada', fee: '10%', timing: 'Pedila con 7 días o más de anticipación al check-in.' },
  { name: 'Compra Express', fee: '25%', timing: 'Si faltan menos de 7 días para el check-in, está sujeta a disponibilidad.' },
];

export const services = [
  {
    slug: 'traslados',
    status: 'active',
    statusLabel: 'Disponible a coordinar',
    title: 'Traslados',
    short: 'Aeropuerto a las casas y salidas privadas.',
    body: 'El foco principal es coordinar la llegada desde el aeropuerto directo a la casa. Tambien se pueden consultar traslados a bodegas, Valle de Uco, Potrerillos, Uspallata, rafting, cabalgatas, sunset o city tour.'
  },
  {
    slug: 'compras-previas',
    status: 'active',
    statusLabel: 'Disponible a coordinar',
    title: 'Compras previas',
    short: 'Dejamos la compra lista en la casa. El cargo por el servicio se suma al ticket de Carrefour.',
    body: purchaseRates.map(rate => `${rate.name} (${rate.fee}) · ${rate.timing}`).join(' ')
  },
  {
    slug: 'degustaciones',
    status: 'upcoming',
    statusLabel: 'Próximamente',
    title: 'Degustaciones',
    short: 'Experiencia gratis en casa o salida a bodega.',
    body: 'Una experiencia guiada gratuita dentro del alojamiento con QR y recorrido paso a paso, o un espacio para elegir degustaciones en bodegas conocidas de Mendoza.'
  },
  {
    slug: 'parrillero',
    status: 'active',
    statusLabel: 'Disponible a coordinar',
    title: 'Parrillero',
    short: 'Chef al fuego en la casa.',
    body: 'Chef parrillero para carnes, vegetales y verduras. Incluye vino libre, empanadas, plato principal al fuego y postre. Valor de referencia: USD 130 por persona.'
  },
  {
    slug: 'detalles-regionales',
    status: 'active',
    statusLabel: 'Disponible a coordinar',
    title: 'Detalles regionales',
    short: 'Productos mendocinos para sumar a la estadia.',
    body: 'Una vidriera de productos regionales para dejar preparados en la casa: vinos, conservas, dulces, regalos y detalles locales, con valores confirmados antes de comprar.'
  },
  {
    slug: 'mucama',
    image: '/services/mucama.jpg',
    status: 'active',
    statusLabel: 'Disponible a coordinar',
    title: 'Mucama',
    short: 'Limpieza durante la estadía, a coordinar.',
    body: 'Servicio de limpieza para ayudar a mantener la casa en orden durante estadías largas o cuando el grupo lo necesite. Disponibilidad y frecuencia a confirmar.'
  },
  {
    slug: 'sabanas-toallas-premium',
    image: '/services/sabanas-toallas-premium.jpg',
    status: 'active',
    statusLabel: 'Disponible a coordinar',
    title: 'Sábanas y toallas premium',
    short: 'Un extra de confort para el descanso.',
    body: 'Podemos coordinar un juego premium de sábanas y toallas para sumar confort a la estadía. Consultar disponibilidad y valor según fechas y cantidad de huéspedes.'
  },
  {
    slug: 'otro',
    status: 'draft',
    statusLabel: 'A definir',
    title: 'Otros proyectos',
    short: 'Espacio abierto para lo que viene.',
    body: 'Base flexible para pedidos especiales, nuevas experiencias, alianzas y proximos proyectos vinculados a la estadia.'
  }
];
