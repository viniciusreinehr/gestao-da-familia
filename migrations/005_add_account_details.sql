ALTER TABLE transaction_options
    ADD COLUMN encrypted_details VARBINARY(4096) NULL AFTER encrypted_label;
