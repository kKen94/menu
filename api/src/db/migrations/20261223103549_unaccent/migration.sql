-- The search ignores accents: "somen" finds "sōmen", and "ragu" finds "ragù". It ships with Postgres itself.
CREATE EXTENSION IF NOT EXISTS unaccent;
