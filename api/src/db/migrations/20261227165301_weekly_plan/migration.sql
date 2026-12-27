CREATE TYPE "meal" AS ENUM('lunch', 'dinner');--> statement-breakpoint
CREATE TABLE "planned_dishes" (
	"day" date,
	"meal" "meal",
	"recipe_id" text,
	"position" smallint NOT NULL,
	CONSTRAINT "planned_dishes_pkey" PRIMARY KEY("day","meal","recipe_id")
);
--> statement-breakpoint
CREATE TABLE "planned_meals" (
	"day" date,
	"meal" "meal",
	"servings" smallint NOT NULL,
	CONSTRAINT "planned_meals_pkey" PRIMARY KEY("day","meal")
);
--> statement-breakpoint
ALTER TABLE "planned_dishes" ADD CONSTRAINT "planned_dishes_recipe_id_recipes_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "planned_dishes" ADD CONSTRAINT "planned_dishes_day_meal_planned_meals_day_meal_fkey" FOREIGN KEY ("day","meal") REFERENCES "planned_meals"("day","meal") ON DELETE CASCADE;