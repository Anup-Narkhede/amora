import type { Diet } from '../types';

/** The dish, with everything the kitchen must know about it. */
export function MealContent({ meal }: { meal: Diet }) {
  return (
    <div className="max-md:text-right">
      <span className="font-medium">{meal.directives}</span>
      {meal.details && <div className="text-xs text-muted-foreground">{meal.details}</div>}
      {meal.note && <div className="text-xs">Note: {meal.note}</div>}
    </div>
  );
}
