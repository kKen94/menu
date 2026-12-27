CREATE TYPE "rating" AS ENUM('good', 'ok', 'redo');--> statement-breakpoint
CREATE TABLE "outcomes" (
	"recipe_id" text,
	"day" date,
	"rating" "rating" NOT NULL,
	"note" text,
	CONSTRAINT "outcomes_pkey" PRIMARY KEY("recipe_id","day")
);
--> statement-breakpoint
ALTER TABLE "outcomes" ADD CONSTRAINT "outcomes_recipe_id_recipes_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE;