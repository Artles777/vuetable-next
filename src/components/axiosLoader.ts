import type { AxiosStatic } from "axios";

export default function loadAxios (): Promise<AxiosStatic> {
  return import("axios").then(module => module.default);
}
