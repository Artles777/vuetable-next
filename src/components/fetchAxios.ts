import type { AxiosResponse, AxiosStatic } from "axios";
import loadAxios from "./axiosLoader";

let axiosPromise: Promise<AxiosStatic> | undefined;

function snapshotPlainData (value: unknown, snapshots = new WeakMap<object, unknown>()): unknown {
  if (value === null || typeof value !== "object") return value;
  const prototype = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) return value;
  if (snapshots.has(value)) return snapshots.get(value);
  const result = Array.isArray(value) ? new Array(value.length) : Object.create(prototype);
  snapshots.set(value, result);
  for (const key of Reflect.ownKeys(value)) {
    if (!Object.prototype.propertyIsEnumerable.call(value, key)) continue;
    Object.defineProperty(result, key, {
      value: snapshotPlainData(Reflect.get(value, key), snapshots),
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return result;
}

export function snapshotSearchParams (value: unknown): URLSearchParams | null {
  if (Object.prototype.toString.call(value) !== "[object URLSearchParams]") return null;
  let prototype = Object.getPrototypeOf(value);
  while (prototype && !Object.prototype.hasOwnProperty.call(prototype, Symbol.toStringTag)) prototype = Object.getPrototypeOf(prototype);
  return prototype && new prototype.constructor(prototype.toString.call(value));
}

export async function fetchAxios (apiUrl: string, httpOptions: Record<string, unknown>, method: string): Promise<AxiosResponse> {
  const options = snapshotPlainData({ ...httpOptions }) as Record<string, unknown>;
  const searchParams = snapshotSearchParams(options.params);
  if (searchParams) options.params = searchParams;
  const headers = options.headers;
  if (Object.prototype.toString.call(headers) === "[object AxiosHeaders]") {
    options.headers = snapshotPlainData({ ...headers as Record<string, unknown> });
  } else if (typeof Headers !== "undefined" && headers instanceof Headers) {
    options.headers = new Headers(headers);
  }
  const requestMethod = method;
  const url = apiUrl;
  if (!axiosPromise) {
    axiosPromise = loadAxios().catch(error => {
      axiosPromise = undefined;
      throw error;
    });
  }
  if (requestMethod === "post") {
    const { params, ...postOptions } = options;
    const [axios, postParams] = await Promise.all([axiosPromise, params]);
    return axios.post(url, postParams, postOptions);
  }
  const axios = await axiosPromise;
  return axios.get(url, options);
}
