// Lee y valida las variables de entorno una sola vez.
// Si falta algo, el error dice qué falta y cómo generarlo.

function requerida(nombre: string, ayuda: string): string {
  const valor = process.env[nombre]
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre}. ${ayuda}`)
  return valor
}

export const entorno = {
  get databaseUrl() {
    return requerida('DATABASE_URL', 'Ejemplo: postgres://usuario:clave@host:5432/marketing')
  },
  // Solo para desarrollo: si la base no tiene PIN, se acepta este hash. En producción no se lee (el PIN está solo en la base).
  get claveHashEntorno() {
    return process.env.NODE_ENV === 'production' ? null : process.env.CLAVE_HASH || null
  },
  // PIN de ingreso escrito en Dokploy › Environment (22/12/2026, pedido de Lucas): si está, manda sobre el de la base.
  // Se le sacan espacios y comillas por si se pegó así.
  get pin() {
    const v = (process.env.PIN ?? '').trim().replace(/^(["'])(.*)\1$/, '$2').trim()
    return v || null
  },
  // Si viene vacío, se genera solo al arrancar y se guarda en la base (ver instrumentation.ts).
  get sesionSecreto() {
    const s = requerida('SESION_SECRETO', 'Se genera solo al arrancar el servidor; si ves esto, el arranque falló.')
    if (s.length < 32) throw new Error('SESION_SECRETO tiene que tener al menos 32 caracteres.')
    return s
  },
  // Carpeta donde se guardan fotos y piezas. En Dokploy es un volumen para que no se pierdan.
  get mediaDir() {
    return process.env.MEDIA_DIR || `${process.cwd()}/media`
  },
  get catalogoUrl() {
    return process.env.CATALOGO_URL || 'https://api.saboryaroma.com/api/catalogo-externo'
  },
  // Ofertas vigentes del ERP (Nueva pieza): la misma API del catálogo, en /ofertas
  get ofertasUrl() {
    return process.env.OFERTAS_URL || `${this.catalogoUrl.replace(/\/+$/, '')}/ofertas`
  },
  // Links medibles de la tienda para las piezas (05/12/2026): la misma API del catálogo, en /links,
  // con la clave de servicio que se carga en Dokploy en los dos lados (en el ERP es MARKETING_CLAVE_LINKS).
  get linksUrl() {
    return process.env.LINKS_URL || `${this.catalogoUrl.replace(/\/+$/, '')}/links`
  },
  get claveLinks() {
    return process.env.ERP_CLAVE_LINKS || null
  },
  get sesionDias() {
    const n = Number(process.env.SESION_DIAS ?? 30)
    return Number.isFinite(n) && n > 0 ? n : 30
  },
}
