-- Accounts now identify by unique handle; keep Better Auth's required email field internal.
UPDATE "nuvtra_user"
SET "email" = encode(convert_to(lower("username"), 'UTF8'), 'hex') || '@nuvtra.local';
