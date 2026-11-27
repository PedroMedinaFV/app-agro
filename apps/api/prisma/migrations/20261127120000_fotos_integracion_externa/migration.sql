BEGIN;
CREATE TABLE "FotoPlanificacion" (
  "planificacionId" TEXT PRIMARY KEY REFERENCES "PlanificacionAgricola"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "clienteId" TEXT NOT NULL REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "versionContrato" INTEGER NOT NULL DEFAULT 1,
  "origen" TEXT NOT NULL,
  "documento" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "FotoPlanificacion_clienteId_idx" ON "FotoPlanificacion"("clienteId");
CREATE FUNCTION impedir_mutacion_foto_planificacion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'La foto aprobada de planificacion es inmutable.' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER "FotoPlanificacion_inmutable" BEFORE UPDATE OR DELETE ON "FotoPlanificacion"
FOR EACH ROW EXECUTE FUNCTION impedir_mutacion_foto_planificacion();
CREATE TABLE "CredencialExterna" (
  "id" TEXT PRIMARY KEY,
  "clienteId" TEXT NOT NULL REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "nombre" TEXT NOT NULL,
  "secretoHash" TEXT NOT NULL,
  "todosLosCampos" BOOLEAN NOT NULL DEFAULT false,
  "campoAppIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "expiraAt" TIMESTAMP(3),
  "revocadaAt" TIMESTAMP(3),
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "CredencialExterna_clienteId_idx" ON "CredencialExterna"("clienteId");
-- Los historicos se capturan solo si conservan snapshots suficientes, nunca con maestros actuales.
COMMIT;
