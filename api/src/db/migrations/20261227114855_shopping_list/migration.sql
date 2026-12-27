CREATE TYPE "shopping_status" AS ENUM('to_check', 'to_buy', 'taken');--> statement-breakpoint
CREATE TABLE "shopping_items" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "shopping_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"recipe_id" text,
	"servings" smallint,
	"name" text NOT NULL,
	"name_plural" text,
	"quantity" double precision,
	"quantity_max" double precision,
	"unit" "unit",
	"amount_text" text,
	"whole_only" boolean NOT NULL,
	"aisle" "aisle" NOT NULL,
	"buy_as" text,
	"note" text,
	"status" "shopping_status" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shopping_items" ADD CONSTRAINT "shopping_items_recipe_id_recipes_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE;