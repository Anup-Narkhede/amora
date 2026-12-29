import { apiCollection } from '@/lib/collection';
import type { Dish, DishInput, MealTime } from './logic';

export const dishStore = apiCollection<Dish, DishInput, DishInput | { isAvailable: boolean }>('dishes');
export const mealTimeStore = apiCollection<MealTime, { name: string }, { name: string } | { moveUp: true }>('meal-times');
