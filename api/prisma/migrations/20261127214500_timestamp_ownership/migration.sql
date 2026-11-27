-- Las fechas de auditoría son propiedad de la base: un valor enviado por el
-- cliente no debe poder fijar date_added ni updated_date, ni siquiera al crear.
CREATE OR REPLACE FUNCTION products_set_timestamps_on_insert()
RETURNS trigger AS $$
BEGIN
  NEW.date_added := now();
  NEW.updated_date := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER products_set_timestamps_on_insert
BEFORE INSERT ON products
FOR EACH ROW
EXECUTE FUNCTION products_set_timestamps_on_insert();
