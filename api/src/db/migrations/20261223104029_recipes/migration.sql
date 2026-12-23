CREATE TYPE "aisle" AS ENUM('produce', 'dairy_and_eggs', 'shelf', 'meat_and_fish', 'asian_shop', 'at_home', 'not_bought');--> statement-breakpoint
CREATE TYPE "audience" AS ENUM('solo', 'for_two');--> statement-breakpoint
CREATE TYPE "protein_food" AS ENUM('legumes', 'fish', 'preserved_fish', 'white_meat', 'red_meat', 'eggs', 'cheese');--> statement-breakpoint
CREATE TYPE "step_kind" AS ENUM('cook', 'taste');--> statement-breakpoint
CREATE TYPE "stimulus" AS ENUM('hands', 'palate', 'head', 'imagination');--> statement-breakpoint
CREATE TYPE "track" AS ENUM('tradition', 'fish', 'east_asian');--> statement-breakpoint
CREATE TYPE "unit" AS ENUM('g', 'ml', 'tablespoon', 'teaspoon', 'pinch', 'handful', 'piece', 'clove', 'stalk', 'slice', 'leaf', 'sprig', 'bunch', 'fillet', 'can', 'small_can', 'jar', 'sachet', 'cube', 'glass', 'small_glass', 'ladle', 'portion');--> statement-breakpoint
CREATE TABLE "recipe_ingredients" (
	"recipe_id" text,
	"position" smallint,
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
	CONSTRAINT "recipe_ingredients_pkey" PRIMARY KEY("recipe_id","position")
);
--> statement-breakpoint
CREATE TABLE "recipe_notes" (
	"recipe_id" text,
	"position" smallint,
	"title" text,
	"text" text,
	"items" text[] NOT NULL,
	CONSTRAINT "recipe_notes_pkey" PRIMARY KEY("recipe_id","position")
);
--> statement-breakpoint
CREATE TABLE "recipe_proteins" (
	"recipe_id" text,
	"food" "protein_food",
	"portions" double precision NOT NULL,
	CONSTRAINT "recipe_proteins_pkey" PRIMARY KEY("recipe_id","food")
);
--> statement-breakpoint
CREATE TABLE "recipe_sources" (
	"recipe_id" text,
	"position" smallint,
	"label" text NOT NULL,
	"url" text,
	CONSTRAINT "recipe_sources_pkey" PRIMARY KEY("recipe_id","position")
);
--> statement-breakpoint
CREATE TABLE "recipe_steps" (
	"recipe_id" text,
	"position" smallint,
	"section" text,
	"kind" "step_kind" NOT NULL,
	"text" text NOT NULL,
	"heat_level" smallint,
	"heat_level_after" smallint,
	"cue" text,
	"duration_seconds" integer,
	"duration_max_seconds" integer,
	CONSTRAINT "recipe_steps_pkey" PRIMARY KEY("recipe_id","position")
);
--> statement-breakpoint
CREATE TABLE "recipes" (
	"id" text PRIMARY KEY,
	"title" text NOT NULL,
	"subtitle" text,
	"cuisine" text,
	"tags" text[] NOT NULL,
	"track" "track",
	"stimuli" "stimulus"[] NOT NULL,
	"audience" "audience" NOT NULL,
	"servings" smallint NOT NULL,
	"total_minutes" smallint NOT NULL,
	"time_note" text,
	"lesson" text,
	"equipment" text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_recipe_id_recipes_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "recipe_notes" ADD CONSTRAINT "recipe_notes_recipe_id_recipes_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "recipe_proteins" ADD CONSTRAINT "recipe_proteins_recipe_id_recipes_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "recipe_sources" ADD CONSTRAINT "recipe_sources_recipe_id_recipes_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "recipe_steps" ADD CONSTRAINT "recipe_steps_recipe_id_recipes_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE;