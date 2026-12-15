export const en = {
  app: {
    title: 'Cosmetics store',
  },
};

type Strings<T> = { [K in keyof T]: T[K] extends string ? string : Strings<T[K]> };

export type Dictionary = Strings<typeof en>;
