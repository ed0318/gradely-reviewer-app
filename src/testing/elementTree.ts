import { isValidElement, type ReactElement } from 'react';

/**
 * Test-only: reads what a function component returned. The tree is shallow (child components are not
 * called), which is what a test of one component's wiring wants: the props it hands each child.
 */
export type Props = Record<string, unknown>;
export type TreeElement = ReactElement<Props>;

/** Every element in the tree, depth first, including those passed in props other than `children`. */
export function collectElements(node: unknown): TreeElement[] {
  if (Array.isArray(node)) return node.flatMap(collectElements);
  if (!isValidElement(node)) return [];
  const element = node as TreeElement;
  const nested = Object.values(element.props).flatMap((value) => (Array.isArray(value) || isValidElement(value) ? collectElements(value) : []));
  return [element, ...nested];
}

/** `View`, `Button`, a memo component's inner name, or the function's own name. */
export function nameOf(element: TreeElement): string {
  const type = element.type as unknown;
  if (typeof type === 'string') return type;
  if (typeof type === 'symbol') return String(type);
  const named = type as { displayName?: string; name?: string; type?: { displayName?: string; name?: string } };
  return named.displayName ?? named.type?.displayName ?? named.type?.name ?? named.name ?? '';
}

export function allNamed(tree: unknown, name: string): TreeElement[] {
  return collectElements(tree).filter((element) => nameOf(element) === name);
}

/** The words a node shows: its string and number children, joined. */
export function textOf(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (!isValidElement(node)) return '';
  return textOf((node as TreeElement).props.children);
}

/** Everything the tree shows, one string per `Text`. */
export function textsIn(tree: unknown): string[] {
  return allNamed(tree, 'Text').map((element) => textOf(element));
}

export function byLabel(tree: unknown, label: string): TreeElement | undefined {
  return collectElements(tree).find((element) => element.props.accessibilityLabel === label);
}

/** Calls a component (plain or `memo`) as a function, for one without hooks. */
export function callComponent<P>(component: unknown, props: P): unknown {
  const render = (typeof component === 'function' ? component : (component as { type: (props: P) => unknown }).type) as (props: P) => unknown;
  return render(props);
}
