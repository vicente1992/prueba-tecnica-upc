-- El UPC es un identificador de 12 dígitos, no un número: el cero inicial se conserva.
-- Prisma no expresa CHECK en el schema, por eso la restricción se escribe a mano.
ALTER TABLE "products"
  ADD CONSTRAINT "products_upc_code_format_check"
  CHECK ("upc_code" ~ '^[0-9]{12}$');

-- La base de datos es dueña del instante de modificación: cualquier UPDATE lo reasigna,
-- sin importar qué campos envíe el cliente (FR-017).
CREATE OR REPLACE FUNCTION products_set_updated_date()
RETURNS trigger AS $$
BEGIN
  NEW.updated_date := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER products_set_updated_date
  BEFORE UPDATE ON "products"
  FOR EACH ROW
  EXECUTE FUNCTION products_set_updated_date();
