// Genera el hash de un PIN (de 4 a 8 números). Uso: npm run clave -- 123456
// Imprime la línea para desarrollo (CLAVE_HASH) y la orden para cargarlo a mano en la base del servidor
// (22/12/2026: el PIN solo se carga así; no hay código de instalación ni pantalla para crearlo).
import { hashearClave } from '../src/lib/auth/clave.ts'

const pin = process.argv[2] ?? ''
if (!/^\d{4,8}$/.test(pin)) {
  console.error('Pasá un PIN de 4 a 8 números: npm run clave -- 123456')
  process.exit(1)
}
const hash = await hashearClave(pin)
console.log(`Desarrollo (.env):\nCLAVE_HASH=${hash}\n`)
console.log(`Servidor (Dokploy › servicio db › Terminal › psql -U marketing marketing):`)
console.log(`INSERT INTO ajustes (clave, valor) VALUES ('clave_hash', '${hash}') ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = now();`)
