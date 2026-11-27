export interface Ref<T> {
  value: T;
}

export interface ComputedRef<T> extends Readonly<Ref<T>> {}

export type ComputedGetter<T> = () => T;
