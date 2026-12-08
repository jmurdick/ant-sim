/** Where the nest and food piles are, without any amounts; used to rebuild an edited world. */
export interface WorldLayout {
  readonly nest: { readonly x: number; readonly y: number };
  readonly food: readonly { readonly x: number; readonly y: number }[];
}
