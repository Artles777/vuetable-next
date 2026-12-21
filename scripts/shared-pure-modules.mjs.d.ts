export function buildSharedPureModules(root: string): Promise<void>;
export function verifySharedPureModules(root: string): void;
export function sharedPureOutput(source: string, format: string): string | undefined;
export function sharedPurePlugin(root: string): any;
