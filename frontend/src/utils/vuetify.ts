import { sample } from "lodash";
import colors from "vuetify/util/colors";

export type Color = typeof colors.red;

// https://vuetifyjs.com/en/api/v-select/#props-items
export interface SelectItemObject<
  T = string | number | object,
  V = string | number | object,
> {
  text: T;
  value: V;
  disabled?: boolean;
  divider?: boolean;
  header?: string;
}

export type SelectItem = string | SelectItemObject;

export const ALL_COLORS: Color[] = [
  colors.red,
  colors.pink,
  colors.purple,
  colors.deepPurple,
  colors.indigo,
  colors.blue,
  colors.lightBlue,
  colors.cyan,
  colors.teal,
  colors.green,
  colors.lightGreen,
  colors.lime,
  colors.yellow,
  colors.amber,
  colors.orange,
  colors.deepOrange,
];

export interface TreeviewItem<V = string> {
  id: string;
  name: string;
  value: V;
  children?: TreeviewItem<V>[];
  disabled?: boolean;
  selected?: boolean;
}

export function randomColor(): Color {
  return sample(ALL_COLORS) ?? colors.blue;
}
