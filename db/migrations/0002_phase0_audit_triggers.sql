-- Phase 0 Migration: Append-only immutability triggers for audit_log (NFR-15)
-- No DELIMITER statements so db/migrate.ts can execute each statement individually via mysql2.

DROP TRIGGER IF EXISTS `trg_audit_log_no_update`;

CREATE TRIGGER `trg_audit_log_no_update`
BEFORE UPDATE ON `audit_log`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'audit_log is append-only; updates are prohibited';
END;

DROP TRIGGER IF EXISTS `trg_audit_log_no_delete`;

CREATE TRIGGER `trg_audit_log_no_delete`
BEFORE DELETE ON `audit_log`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'audit_log is append-only; deletes are prohibited';
END;
