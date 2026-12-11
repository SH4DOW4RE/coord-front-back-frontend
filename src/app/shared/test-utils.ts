/** Find a required test element, failing with its selector if it is absent. */
export function getElement<K extends keyof HTMLElementTagNameMap>(
    root: ParentNode,
    selector: K,
): HTMLElementTagNameMap[K];

export function getElement<T extends Element = HTMLElement>(root: ParentNode, selector: string): T;

export function getElement(root: ParentNode, selector: string): Element {
    const element = root.querySelector(selector);

    if (element === null) {
        throw new Error(`Expected DOM element "${selector}" was not found.`);
    }

    return element;
}
