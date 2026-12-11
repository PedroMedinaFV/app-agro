import { Router, Request } from 'express';
import { requierePermiso } from '../middleware/permisos';
import { evaluarCambio, guardarBorradorCambio, obtenerCatalogosCambios, obtenerContextoCambios, registrarBaseGestion } from '../services/cambiosPlanificacion/cambiosPrisma';
const router = Router();
function actor(req: Request) {
  const user = (req as Request & { user?: { sub?: string; clienteId?: string; rol?: string; email?: string } }).user;
  return { id: user?.sub || '', clienteId: user?.clienteId, rol: user?.rol, email: user?.email };
}
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/:documentoId', requierePermiso('cambios:leer'), async (req, res, next) => {
  try { res.json(await obtenerContextoCambios(req.params.documentoId, actor(req))); } catch (e) { next(e); }
});
router.get('/:documentoId/catalogos', requierePermiso('cambios:proponer'), async (req, res, next) => {
  try { res.json(await obtenerCatalogosCambios(req.params.documentoId, actor(req))); } catch (e) { next(e); }
});
router.post('/:documentoId/base', requierePermiso('cambios:registrar-base'), async (req, res, next) => {
  try { res.json(await registrarBaseGestion(req.params.documentoId, req.body, actor(req))); } catch (e) { next(e); }
});
router.post('/:documentoId/simular', requierePermiso('cambios:proponer'), async (req, res, next) => {
  try { res.json(await evaluarCambio(req.params.documentoId, req.body, actor(req))); } catch (e) { next(e); }
});
router.put('/:documentoId/borradores/:id', requierePermiso('cambios:proponer'), async (req, res, next) => {
  try { res.json(await guardarBorradorCambio(req.params.documentoId, req.params.id, req.body, actor(req))); } catch (e) { next(e); }
});
export default router;
