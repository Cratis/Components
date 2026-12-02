// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { act, createElement, useState } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, it } from 'vitest';
import { DialogResult } from '@cratis/arc.react/dialogs';
import { CratisComponentsProvider } from '@cratis/components';
import { Dialog, type DialogProps } from '@cratis/components/Dialogs';
import { muiUiLibrary } from '../src/index.js';
import { MuiDialogSlot } from '../src/dialog.js';

let root: Root | undefined;
let container: HTMLElement | undefined;

const render = async (props: Partial<DialogProps>, getContainer?: () => HTMLElement | null) => {
    const dialogProps: DialogProps = { title: 'Edit account', children: 'Dialog body', ...props };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
        root?.render(
            createElement(CratisComponentsProvider, {
                library: muiUiLibrary,
                overlayEnvironment: getContainer ? { getContainer } : undefined,
                children: createElement(Dialog, dialogProps),
            }),
        );
    });
};

const recordInto = (results: DialogResult[]) => (result: DialogResult) => {
    results.push(result);
};

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');

const pressEscape = async (target: EventTarget) => {
    await act(async () => {
        target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
};

afterEach(async () => {
    await act(async () => root?.unmount());
    container?.remove();
    root = undefined;
    container = undefined;
});

describe('when rendering the MUI dialog', () => {
    it('should render one labelled modal section with the Cratis parts', async () => {
        await render({ subtitle: 'Owner details', pt: { root: { className: 'consumer-root' } } });

        const element = dialog();
        expect(element?.tagName).to.equal('SECTION');
        expect(element?.classList.contains('consumer-root')).to.equal(true);
        expect(element?.getAttribute('data-cratis-part')).to.equal('root');
        expect(element?.getAttribute('aria-labelledby')).to.equal(
            element?.querySelector('[data-cratis-part="title"]')?.id,
        );
        expect(element?.getAttribute('aria-describedby')).to.equal(
            element?.querySelector('[data-cratis-part="subtitle"]')?.id,
        );
        for (const part of ['header', 'title', 'subtitle', 'close', 'content', 'footer']) {
            expect(element?.querySelector(`[data-cratis-part="${part}"]`), part).not.to.equal(null);
        }
        expect(element?.querySelectorAll('[data-cratis-part="footer"] button').length).to.equal(2);
        expect(document.querySelectorAll('[role="dialog"]').length).to.equal(1);
    });

    it('should give descendant overlays a host inside the dialog', async () => {
        await render({});

        expect(dialog()?.querySelector('[data-cratis-overlay-container]')).not.to.equal(null);
    });

    it('should close through Components when the close button is pressed', async () => {
        const results: DialogResult[] = [];
        await render({ onClose: recordInto(results) });

        await act(async () => {
            dialog()?.querySelector<HTMLButtonElement>('[data-cratis-part="close"]')?.click();
        });

        expect(results).to.deep.equal([DialogResult.Cancelled]);
    });

    it('should close through Components when Escape is pressed inside the dialog', async () => {
        const results: DialogResult[] = [];
        await render({ onClose: recordInto(results) });

        await pressEscape(dialog() as HTMLElement);

        expect(results).to.deep.equal([DialogResult.Cancelled]);
    });

    it('should close through Components when Escape is pressed with focus outside the dialog', async () => {
        const results: DialogResult[] = [];
        await render({ onClose: recordInto(results) });

        await pressEscape(document.body);

        expect(results).to.deep.equal([DialogResult.Cancelled]);
    });

    it('should keep the dialog open when Escape is not allowed to dismiss it', async () => {
        const results: DialogResult[] = [];
        await render({ dismissable: false, onClose: recordInto(results) });

        await pressEscape(dialog() as HTMLElement);
        await pressEscape(document.body);

        expect(results).to.deep.equal([]);
        expect(dialog()?.querySelector('[data-cratis-part="close"]')).to.equal(null);
    });

    it('should mark the root and close button while busy', async () => {
        await render({ isBusy: true });

        expect(dialog()?.hasAttribute('data-busy')).to.equal(true);
        const close = dialog()?.querySelector<HTMLButtonElement>('[data-cratis-part="close"]');
        expect(close?.disabled).to.equal(true);
        expect(close?.hasAttribute('data-disabled')).to.equal(true);
    });
});

describe('when the MUI dialog has a configured overlay container', () => {
    const makeHost = () => document.body.appendChild(document.createElement('div'));

    it('should mount the dialog inside the configured container', async () => {
        const host = makeHost();
        await render({}, () => host);

        expect(host.contains(dialog())).to.equal(true);
        host.remove();
    });

    it('should defer mounting instead of using the body while the container is unavailable', async () => {
        await render({}, () => null);

        expect(dialog()).to.equal(null);
    });
});

describe('when the MUI dialog hydrates open into the configured container', () => {
    it('should leave no ancestor of the dialog aria-hidden and release every other element when it closes', async () => {
        const host = document.body.appendChild(document.createElement('div'));
        const app = (visible: boolean) =>
            createElement(CratisComponentsProvider, {
                library: muiUiLibrary,
                overlayEnvironment: { getContainer: () => host },
                children: createElement(Dialog, { title: 'Edit account', children: 'Dialog body', visible }),
            });
        container = document.body.appendChild(document.createElement('div'));
        container.innerHTML = renderToString(app(true));
        expect(container.querySelector('[role="dialog"]')).not.to.equal(null);
        await act(async () => {
            root = hydrateRoot(container as HTMLElement, app(true));
        });

        expect(dialog()?.closest('[aria-hidden="true"]')).to.equal(null);

        await act(async () => root?.render(app(false)));

        // The closing dialog's own backdrop stays aria-hidden through its exit transition; nothing else may.
        const hidden = [...document.querySelectorAll('[aria-hidden="true"]')].filter((element) => !host.contains(element));
        expect(hidden.length).to.equal(0);
        host.remove();
    });
});

describe('when a MUI dialog nests inside a dialog that registers its overlay container after mounting', () => {
    it('should mount the nested dialog inside the outer dialog overlay container', async () => {
        const app = (visible: boolean) =>
            createElement(CratisComponentsProvider, {
                library: muiUiLibrary,
                children: createElement(Dialog, {
                    title: 'Outer',
                    visible,
                    children: createElement(Dialog, { title: 'Inner', children: 'Inner body' }),
                }),
            });
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
        await act(async () => root?.render(app(false)));
        await act(async () => root?.render(app(true)));

        const inner = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].find(
            (element) => element.querySelector('[data-cratis-part="title"]')?.textContent === 'Inner',
        );
        const outerHost = document.querySelector('[data-cratis-overlay-container]');
        expect(inner).not.to.equal(undefined);
        expect(outerHost?.contains(inner ?? null)).to.equal(true);
    });
});

describe('when the configured overlay container attaches in the commit that renders the MUI dialog', () => {
    it('should mount the dialog inside the container once it is attached', async () => {
        let attached: HTMLElement | null = null;
        const environment = { getContainer: () => attached };
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
        await act(async () => {
            root?.render(
                createElement(CratisComponentsProvider, {
                    library: muiUiLibrary,
                    overlayEnvironment: environment,
                    children: [
                        createElement('div', { key: 'host', 'data-late-host': '', ref: (element: HTMLElement | null) => { attached = element; } }),
                        createElement(Dialog, { key: 'dialog', title: 'Edit account', children: 'Dialog body' }),
                    ],
                }),
            );
        });

        expect(document.querySelector('[data-late-host]')?.contains(dialog())).to.equal(true);
    });
});

describe('when the portal container registers after the dialog commits', () => {
    it('should mount the dialog without rerendering the application', async () => {
        let attached: HTMLElement | null = null;
        const Target = () => {
            const [show, setShow] = useState(false);
            return createElement('div', null,
                createElement('button', { onClick: () => setShow(true) }, 'Attach'),
                show && createElement('div', { 'data-deferred-host': '', ref: (element: HTMLElement | null) => { attached = element; } }),
            );
        };
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
        await act(async () => root?.render(createElement(CratisComponentsProvider, {
            library: muiUiLibrary,
            overlayEnvironment: { getContainer: () => attached },
            children: [
                createElement(Target, { key: 'target' }),
                createElement(Dialog, { key: 'dialog', title: 'Edit account', children: 'Dialog body' }),
            ],
        })));
        expect(dialog()).to.equal(null);

        await act(async () => container?.querySelector('button')?.click());

        expect(dialog()).not.to.equal(null);
        expect(document.querySelector('[data-deferred-host]')?.contains(dialog())).to.equal(true);
    });
});

describe('when the configured overlay container is replaced while the MUI dialog is closed', () => {
    it('should mount the next opening inside the new container', async () => {
        const first = document.body.appendChild(document.createElement('div'));
        const second = document.createElement('div');
        let target = first;
        const environment = { getContainer: () => target };
        const app = (visible: boolean) =>
            createElement(CratisComponentsProvider, {
                library: muiUiLibrary,
                overlayEnvironment: environment,
                children: createElement(Dialog, { title: 'Edit account', children: 'Dialog body', visible }),
            });
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
        await act(async () => root?.render(app(true)));
        expect(first.contains(dialog())).to.equal(true);
        await act(async () => root?.render(app(false)));
        first.replaceWith(second);
        target = second;

        await act(async () => root?.render(app(true)));

        expect(dialog()).not.to.equal(null);
        expect(second.contains(dialog())).to.equal(true);
        second.remove();
    });
});

describe('when a new overlay environment resolves the container the MUI dialog is open in', () => {
    it('should keep the mounted dialog and what was typed into it', async () => {
        const host = document.body.appendChild(document.createElement('div'));
        const app = () =>
            createElement(CratisComponentsProvider, {
                library: muiUiLibrary,
                overlayEnvironment: { getContainer: () => host },
                children: createElement(Dialog, { title: 'Edit account', children: createElement('input', { 'aria-label': 'Name' }) }),
            });
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
        await act(async () => root?.render(app()));
        const mounted = dialog();
        const input = mounted?.querySelector('input') as HTMLInputElement;
        input.value = 'typed';

        await act(async () => root?.render(app()));

        expect(dialog()).to.equal(mounted);
        expect(dialog()?.querySelector('input')).to.equal(input);
        expect(input.value).to.equal('typed');
        host.remove();
    });
});

describe('when a host predates the portal container field', () => {
    it('should still mount the dialog', async () => {
        const legacyHost = {
            id: 'legacy',
            zIndex: '1',
            dismissal: { outside: true, escape: true, closeButton: true },
            closeAriaLabel: 'Close',
            closeIcon: '×',
            subtitleId: 'legacy-subtitle',
            hasSubtitle: false,
            titleRef: { current: null },
            content: 'Legacy body',
            headerActions: null,
            footer: null,
            liveRegion: null,
            dismiss: () => undefined,
            registerOverlayContainer: () => undefined,
        };
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
        await act(async () => {
            root?.render(createElement(MuiDialogSlot, { title: 'Legacy', host: legacyHost, children: null }));
        });

        expect(dialog()).not.to.equal(null);
    });
});
