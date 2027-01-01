CREATE OR REPLACE FUNCTION enforce_patient_file_upload_pending_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  pending_count integer;
BEGIN
  PERFORM pg_advisory_xact_lock(48107, hashtext(NEW.owner_id));

  IF TG_OP = 'UPDATE' THEN
    SELECT count(*) INTO pending_count
    FROM patient_file_uploads
    WHERE owner_id = NEW.owner_id
      AND expires_at > statement_timestamp()
      AND id <> OLD.id;
  ELSE
    SELECT count(*) INTO pending_count
    FROM patient_file_uploads
    WHERE owner_id = NEW.owner_id
      AND expires_at > statement_timestamp();
  END IF;

  IF pending_count >= 5 THEN
    RAISE EXCEPTION 'Patient upload limit reached'
      USING ERRCODE = '23514',
            CONSTRAINT = 'patient_file_uploads_pending_limit';
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER patient_file_uploads_pending_limit
BEFORE INSERT OR UPDATE OF owner_id, expires_at
ON patient_file_uploads
FOR EACH ROW
EXECUTE FUNCTION enforce_patient_file_upload_pending_limit();
