import { Usuario } from './models/usuario';

export type RolUsuario = 'admin' | 'planificador' | 'responsable_compras' | 'operador_campo';

export type Permiso =
  | 'cambios:leer'
  | 'cambios:proponer'
  | 'cambios:registrar-base'
  | 'erp:configurar'
  | 'erp:sincronizar'
  | 'erp:leer'
  | 'usuarios:gestionar'
  | 'usuarios:asignar-campos'
  | 'campos:leer'
  | 'lotes:leer'
  | 'actividades:leer'
  | 'planificacion:leer'
  | 'planificacion:editar'
  | 'planificacion:aprobar'
  | 'planificacion:cerrar'
  | 'planificacion:configurar'
  | 'padrones-base:gestionar'
  | 'costos:gestionar'
  | 'registros:crear'
  | 'registros:sincronizar'
  | 'precipitaciones:crear'
  | 'precipitaciones:leer'
  | 'observaciones:crear'
  | 'observaciones:leer'
  | 'recorridas:crear'
  | 'recorridas:leer'
  | 'recorridas:cerrar'
  | 'ndvi:leer'
  | 'ndvi:gestionar'
  | 'ndvi:procesar'
  | 'auditoria:leer';

export const permisosPorRol: Record<RolUsuario, Permiso[]> = {
  admin: [
    'cambios:leer', 'cambios:proponer', 'cambios:registrar-base',
    'erp:configurar',
    'erp:sincronizar',
    'erp:leer',
    'usuarios:gestionar',
    'usuarios:asignar-campos',
    'campos:leer',
    'lotes:leer',
    'actividades:leer',
    'planificacion:leer',
    'planificacion:editar',
    'planificacion:aprobar',
    'planificacion:cerrar',
    'planificacion:configurar',
    'padrones-base:gestionar',
    'costos:gestionar',
    'registros:crear',
    'registros:sincronizar',
    'precipitaciones:crear',
    'precipitaciones:leer',
    'observaciones:crear',
    'observaciones:leer',
    'recorridas:crear',
    'recorridas:leer',
    'recorridas:cerrar',
    'ndvi:leer',
    'ndvi:gestionar',
    'ndvi:procesar',
    'auditoria:leer',
  ],
  planificador: [
    'cambios:leer', 'cambios:proponer', 'cambios:registrar-base',
    'erp:leer',
    'campos:leer',
    'lotes:leer',
    'actividades:leer',
    'planificacion:leer',
    'planificacion:editar',
    'planificacion:aprobar',
    'planificacion:cerrar',
    'planificacion:configurar',
    'padrones-base:gestionar',
    'precipitaciones:leer',
    'observaciones:leer',
    'recorridas:leer',
    'recorridas:cerrar',
    'ndvi:leer',
  ],
  responsable_compras: [
    'erp:leer',
    'campos:leer',
    'lotes:leer',
    'actividades:leer',
    'planificacion:leer',
    'padrones-base:gestionar',
    'costos:gestionar',
    'precipitaciones:leer',
    'observaciones:leer',
    'recorridas:leer',
  ],
  operador_campo: [
    'cambios:leer', 'cambios:proponer',
    'erp:leer',
    'campos:leer',
    'lotes:leer',
    'actividades:leer',
    'planificacion:leer',
    'registros:crear',
    'registros:sincronizar',
    'precipitaciones:crear',
    'precipitaciones:leer',
    'observaciones:crear',
    'observaciones:leer',
    'recorridas:crear',
    'recorridas:leer',
    'recorridas:cerrar',
    'ndvi:leer',
  ],
};

export type SesionUsuario = {
  token: string;
  usuario: Usuario & { rol: RolUsuario; clienteId?: string };
  origen: 'email' | 'microsoft' | 'interno';
  permisos: Permiso[];
};

export type LoginEmailRequest = {
  email: string;
  password: string;
};

export type UsuarioAdminResumen = {
  id: string;
  email: string;
  nombre?: string;
  rol: RolUsuario;
  clienteId: string;
  microsoftId?: string;
  tienePassword: boolean;
  camposAsignados: string[];
  createdAt: string;
  updatedAt: string;
};

export type UsuariosAdminResponse = {
  usuarios: UsuarioAdminResumen[];
};

export type GuardarUsuarioAdminRequest = {
  email: string;
  nombre?: string;
  rol: RolUsuario;
  passwordTemporal?: string;
};

export type GuardarUsuarioAdminResponse = {
  usuario: UsuarioAdminResumen;
  auditado: boolean;
  mensaje: string;
};

export function obtenerPermisosRol(rol: string | undefined): Permiso[] {
  if (rol === 'admin' || rol === 'planificador' || rol === 'responsable_compras' || rol === 'operador_campo') {
    return permisosPorRol[rol];
  }

  return permisosPorRol.operador_campo;
}

export function tienePermiso(rol: string | undefined, permiso: Permiso) {
  return obtenerPermisosRol(rol).includes(permiso);
}
