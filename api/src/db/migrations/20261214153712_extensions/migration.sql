-- The extensions the schema relies on: pgvector stores each recipe's vector for the search by meaning (ADR 0012), and
-- pg_trgm finds names and ingredients written with a typo. Both ship with the pgvector image.
CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;
