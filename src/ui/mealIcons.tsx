import type { Meal } from "../lib/types";
import {
  IconMoon,
  IconSnack,
  IconSun,
  IconSunrise,
  type IconComponent,
} from "./icons";

export const MEAL_ICONS: Record<Meal, IconComponent> = {
  fruehstueck: IconSunrise,
  mittag: IconSun,
  abend: IconMoon,
  snack: IconSnack,
};
