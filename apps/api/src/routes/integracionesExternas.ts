import { Router } from 'express';
import { consultarFotos } from '../services/integracionesExternas/consulta';
import { etagFoto, errorIntegracion } from '../services/integracionesExternas/fotos';

const router = Router();
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-cache, must-revalidate');
  res.vary('Authorization');
  next();
});
router.get('/planificaciones/:originalId', async (req, res, next) => {
  try {
    if (Object.keys(req.query).length) throw errorIntegracion('Esta consulta solo admite el identificador de la original, sin filtros ni vistas.', 400);
    const respuesta = await consultarFotos(req.get('Authorization'), req.params.originalId);
    res.set('ETag', etagFoto(respuesta));
    // Express evalua If-None-Match solo despues de autenticar y comprobar el alcance.
    res.json(respuesta);
  } catch (error) { next(error); }
});
export default router;
