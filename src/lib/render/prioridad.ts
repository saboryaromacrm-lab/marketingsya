import 'server-only'
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

// Lo pesado (codificar videos con ffmpeg y armar piezas con Chromium) corre con prioridad baja:
// si al mismo tiempo alguien navega la plataforma o usa el ERP (comparten servidor), ellos van primero.
export const PRIORIDAD_BAJA = 10

/** Baja la prioridad de un proceso recién lanzado (si no se puede, sigue igual). */
export function bajarPrioridad(pid: number | undefined) {
  if (!pid) return
  try { os.setPriority(pid, PRIORIDAD_BAJA) } catch { /* sin permiso o ya terminó: no frena nada */ }
}

const ARCHIVO_PID = path.join(os.tmpdir(), 'sya-chromium', 'pid')

/** El número de proceso del último Chromium que se abrió con el guion (o null si no se sabe o ya no es un Chromium). */
export async function pidDeChromium(): Promise<number | null> {
  const pid = Number((await readFile(ARCHIVO_PID, 'utf8').catch(() => '')).trim())
  return pid > 1 && (await esChromium(pid)) ? pid : null
}

/** Antes de matar un proceso por su número, se confirma que sigue siendo un Chromium (los números se reusan). */
export async function esChromium(pid: number): Promise<boolean> {
  return /chrom/i.test(await readFile(`/proc/${pid}/cmdline`, 'utf8').catch(() => ''))
}

/**
 * Chromium abre sus procesos hijos al arrancar, así que la prioridad se pone desde el lanzamiento:
 * un guion chico que lo ejecuta con «nice». Devuelve la ruta del guion, o la original si no se puede.
 */
export async function chromiumConPrioridadBaja(ejecutable: string): Promise<string> {
  try {
    const dir = path.join(os.tmpdir(), 'sya-chromium')
    await mkdir(dir, { recursive: true })
    const guion = path.join(dir, 'chromium-prioridad-baja.sh')
    // Anota su número de proceso (con «exec» es el mismo que el de Chromium): así un Chromium trabado se puede cerrar a la fuerza
    await writeFile(guion, `#!/bin/sh\necho $$ > "${ARCHIVO_PID}"\nexec nice -n ${PRIORIDAD_BAJA} "${ejecutable.replace(/"/g, '\\"')}" "$@"\n`)
    await chmod(guion, 0o755)
    return guion
  } catch {
    return ejecutable
  }
}
