declare module "vue-template-compiler/build.js" {
  const compiler: any;
  export default compiler;
}

declare module "./scripts/shared-pure-modules.mjs" {
  export function buildSharedPureModules(root: string): Promise<void>;
  export function verifySharedPureModules(root: string): void;
  export function sharedPureOutput(source: string, format: string): string | undefined;
  export function sharedPurePlugin(root: string): any;
}
