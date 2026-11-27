import { Request, Router } from 'express';
import { prisma } from '../prisma';
import { obtenerClienteSesion } from '../services/seguridad/alcanceCliente';
import { crearCredencial, metadatosCredencial, modificarCredencial } from '../services/integracionesExternas/credenciales';

const router = Router();
type Sesion = Request & { user?: { sub?: string; clienteId?: string; email?: string } };
const contexto = (req: Request) => {
  const user = (req as Sesion).user;
  const clienteId = obtenerClienteSesion(user);
  return { clienteId, usuario: { id: user?.sub, clienteId, email: user?.email } };
};
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/credenciales', async (req, res, next) => {
  try {
    const { clienteId } = contexto(req);
    const filas = await prisma.credencialExterna.findMany({ where: { clienteId }, orderBy: { createdAt: 'desc' } });
    res.json({ credenciales: filas.map(metadatosCredencial) });
  } catch (error) { next(error); }
});
router.post('/credenciales', async (req, res, next) => {
  try {
    const { clienteId, usuario } = contexto(req);
    res.status(201).json(await crearCredencial(clienteId, req.body, usuario));
  } catch (error) { next(error); }
});
for (const accion of ['rotar', 'revocar'] as const) {
  router.post(`/credenciales/:id/${accion}`, async (req, res, next) => {
    try {
      const { clienteId, usuario } = contexto(req);
      res.json(await modificarCredencial(clienteId, req.params.id, accion, usuario));
    } catch (error) { next(error); }
  });
}
export default router;
