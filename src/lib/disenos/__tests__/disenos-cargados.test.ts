import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { aplicarNuevo } from '../captura-reglas'
import { PLANTILLA_EJEMPLO } from './plantilla-ejemplo'
import { PLANTILLA_FRASE } from './plantilla-frase'

// Los dos diseños del borrador aprobado de «Importar captura», cargados con la migración 0020
const SQL = readFileSync(path.join(__dirname, '../../../../drizzle/0020_disenos_borrador.sql'), 'utf8')

describe('diseños del borrador cargados en la plataforma', () => {
  for (const r of [PLANTILLA_EJEMPLO, PLANTILLA_FRASE]) {
    it(`«${r.nombre}» pasa la limpieza sin avisos y la migración tiene lo mismo`, () => {
      const x = aplicarNuevo(r)
      expect(x.ok).toBe(true)
      if (!x.ok) return
      expect(x.diseno.avisos).toEqual([])
      expect(x.diseno.nombre).toBe(r.nombre)
      const json = JSON.stringify(x.diseno.ajustes).replace(/'/g, "''")
      expect(SQL).toContain(`'${json}'::jsonb`)
      expect(SQL).toContain(`'${r.nombre}', 'ia', false`) // visibles
    })
  }
})
