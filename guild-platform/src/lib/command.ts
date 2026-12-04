import type { Workspace } from "./model";
export type Command = { name: string; args: unknown[] };
const commands = new WeakMap<Workspace, Command>();
let captureOnly = false;
export function captureCommand(fn: () => Workspace) {
  captureOnly = true;
  try {
    return fn();
  } finally {
    captureOnly = false;
  }
}
export function recorded<A extends unknown[]>(
  name: string,
  fn: (state: Workspace, ...args: A) => Workspace,
) {
  return (state: Workspace, ...args: A) => {
    const next = captureOnly ? structuredClone(state) : fn(state, ...args);
    commands.set(next, {
      name,
      args: args.filter(
        (value, index) => value !== undefined || index < args.length - 1,
      ),
    });
    return next;
  };
}
export function commandOf(state: Workspace) {
  return commands.get(state);
}
