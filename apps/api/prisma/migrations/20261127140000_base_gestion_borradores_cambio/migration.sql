BEGIN;
CREATE TABLE "VersionGestionPlanificacion" (
  "id" TEXT PRIMARY KEY,
  "documentoId" TEXT NOT NULL REFERENCES "PlanificacionAgricola"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  "clienteId" TEXT NOT NULL REFERENCES "Cliente"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  "numero" INTEGER NOT NULL,
  "foto" JSONB NOT NULL,
  "moneda" TEXT NOT NULL,
  "referenciaErp" TEXT NOT NULL,
  "fechaCargaErp" TIMESTAMP(3) NOT NULL,
  "registradaPor" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "VersionGestionPlanificacion_documentoId_numero_key" ON "VersionGestionPlanificacion"("documentoId", "numero");
CREATE INDEX "VersionGestionPlanificacion_clienteId_documentoId_idx" ON "VersionGestionPlanificacion"("clienteId", "documentoId");
CREATE TRIGGER "VersionGestionPlanificacion_inmutable" BEFORE UPDATE OR DELETE ON "VersionGestionPlanificacion"
FOR EACH ROW EXECUTE FUNCTION impedir_mutacion_foto_planificacion();
CREATE TABLE "BorradorCambioPlanificacion" (
  "id" TEXT PRIMARY KEY,
  "documentoId" TEXT NOT NULL REFERENCES "PlanificacionAgricola"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  "clienteId" TEXT NOT NULL REFERENCES "Cliente"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  "versionBaseId" TEXT NOT NULL REFERENCES "VersionGestionPlanificacion"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  "autorId" TEXT NOT NULL,
  "versionEdicion" INTEGER NOT NULL DEFAULT 1,
  "estado" TEXT NOT NULL DEFAULT 'borrador',
  "motivo" TEXT NOT NULL,
  "items" JSONB NOT NULL,
  "simulacion" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "BorradorCambioPlanificacion_clienteId_documentoId_autorId_idx" ON "BorradorCambioPlanificacion"("clienteId", "documentoId", "autorId");
COMMIT;
