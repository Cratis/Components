// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { act, createElement, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PrimeReactContext, defaultConfigProps } from '@primereact/core/config';
import { LocaleProvider } from '@primereact/core/locale';
import { PassThroughProvider } from '@primereact/core/passthrough';
import { ThemeProvider as PrimeThemeProvider } from '@primereact/core/theme';
import Aura from '@primeuix/themes/aura';
import { afterEach, describe, it } from 'vitest';
import { DialogResult } from '@cratis/arc.react/dialogs';
import { CratisComponentsProvider } from '@cratis/components';
import { Dialog, type DialogProps } from '@cratis/components/Dialogs';
import { primeReactUiLibrary } from '../src/index.js';
import { PrimeDialogSlot } from '../src/dialog.js';

// SAFETY: The fixture needs only the documented PrimeReact configuration values, so the real license manager is not invoked.
const primeReactFixtureConfig = Object.freeze({ ...defaultConfigProps });

type ContainerResolver = () => HTMLElement | null;

// A resolver gets a new overlay environment on every render; an environment object is passed through as is.
const application = (children: ReactNode, overlay?: ContainerResolver | { getContainer: ContainerResolver }) => (
    <PrimeReactContext.Provider value={primeReactFixtureConfig}>
        <LocaleProvider lang='en'>
            <PassThroughProvider mergeSections mergeProps>
                <PrimeThemeProvider preset={Aura}>
                    <CratisComponentsProvider
                        library={primeReactUiLibrary}
                        overlayEnvironment={typeof overlay === 'function' ? { getContainer: overlay } : overlay}
                        rendererSetup={{ 'cratis-primereact.license-configured': true }}
                    >
                        {children}
                    </CratisComponentsProvider>
                </PrimeThemeProvider>
            </PassThroughProvider>
        </LocaleProvider>
    </PrimeReactContext.Provider>
);

let root: Root | undefined;
let container: HTMLElement | undefined;

const render = async (props: Partial<DialogProps>, getContainer?: () => HTMLElement | null) => {
    const dialogProps: DialogProps = { title: 'Edit account', children: 'Dialog body', ...props };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
        root?.render(
            application(createElement(Dialog, dialogProps), getContainer),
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

describe('when rendering the PrimeReact dialog', () => {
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

describe('when Escape is consumed by an overlay nested in the PrimeReact dialog', () => {
    it('should keep the dialog open when a nested overlay prevents the default Escape handling', async () => {
        const results: DialogResult[] = [];
        await render({ onClose: recordInto(results) });
        const nested = document.createElement('div');
        nested.addEventListener('keydown', (event) => event.preventDefault());
        dialog()?.appendChild(nested);

        await pressEscape(nested);

        expect(results).to.deep.equal([]);
        expect(dialog()).not.to.equal(null);
    });

    it('should close only the topmost dialog when two dialogs are open', async () => {
        const first: DialogResult[] = [];
        const second: DialogResult[] = [];
        await render({ title: 'Parent', onClose: recordInto(first) });
        const secondContainer = document.createElement('div');
        document.body.appendChild(secondContainer);
        const secondRoot = createRoot(secondContainer);
        await act(async () => {
            secondRoot.render(application(createElement(Dialog, { title: 'Child', children: 'Child body', onClose: recordInto(second) })));
        });

        await pressEscape(document.body);
        await act(async () => secondRoot.unmount());
        secondContainer.remove();

        expect(second).to.deep.equal([DialogResult.Cancelled]);
        expect(first).to.deep.equal([]);
    });
});

describe('when the PrimeReact dialog is idle', () => {
    it('should not keep a transform or will-change that would contain fixed descendants', async () => {
        await render({});

        const style = dialog()?.style;
        expect(style?.transform).to.equal('none');
        expect(style?.willChange).to.equal('auto');
    });
});

describe('when the PrimeReact dialog has a configured overlay container', () => {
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

describe('when the PrimeReact dialog closes in the configured container', () => {
    it('should return focus to the element that opened it', async () => {
        const host = document.body.appendChild(document.createElement('div'));
        const opener = document.body.appendChild(document.createElement('button'));
        opener.focus();
        const app = (visible: boolean) =>
            application(createElement(Dialog, { title: 'Edit account', children: 'Dialog body', visible }), () => host);
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
        await act(async () => root?.render(app(true)));
        expect(document.activeElement).not.to.equal(opener);

        await act(async () => root?.render(app(false)));

        expect(document.activeElement).to.equal(opener);
        host.remove();
        opener.remove();
    });
});

describe('when the portal container changes while the PrimeReact dialog is open', () => {
    it('should not return focus to the element that opened it', async () => {
        const first = document.body.appendChild(document.createElement('div'));
        const second = document.body.appendChild(document.createElement('div'));
        const opener = document.body.appendChild(document.createElement('button'));
        opener.focus();
        let target: HTMLElement | null = first;
        const app = () =>
            application(<Dialog title='Edit account'><input aria-label='Name' /></Dialog>, { getContainer: () => target });
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
        await act(async () => root?.render(app()));
        expect(document.activeElement).not.to.equal(opener);

        target = null;
        await act(async () => root?.render(app()));
        expect(document.activeElement).not.to.equal(opener);
        target = second;
        await act(async () => root?.render(app()));

        expect(second.contains(dialog())).to.equal(true);
        expect(document.activeElement).not.to.equal(opener);
        first.remove();
        second.remove();
        opener.remove();
    });
});

describe('when the portal container registers after the PrimeReact dialog commits', () => {
    it('should mount the dialog without rerendering the application', async () => {
        let attached: HTMLElement | null = null;
        const Target = () => {
            const [show, setShow] = useState(false);
            return (
                <div>
                    <button onClick={() => setShow(true)}>Attach</button>
                    {show && <div data-deferred-host='' ref={(element) => { attached = element; }} />}
                </div>
            );
        };
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
        await act(async () => root?.render(application(
            <>
                <Target />
                <Dialog title='Edit account'>Dialog body</Dialog>
            </>,
            () => attached,
        )));
        expect(dialog()).to.equal(null);

        await act(async () => container?.querySelector('button')?.click());

        expect(dialog()).not.to.equal(null);
        expect(document.querySelector('[data-deferred-host]')?.contains(dialog())).to.equal(true);
    });
});

describe('when the configured overlay container is replaced while the PrimeReact dialog is closed', () => {
    it('should mount the next opening inside the new container', async () => {
        const first = document.body.appendChild(document.createElement('div'));
        const second = document.createElement('div');
        let target = first;
        const environment = { getContainer: () => target };
        const app = (visible: boolean) =>
            application(<Dialog title='Edit account' visible={visible}>Dialog body</Dialog>, environment);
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

describe('when a new overlay environment resolves the container the PrimeReact dialog is open in', () => {
    it('should keep the mounted dialog and what was typed into it', async () => {
        const host = document.body.appendChild(document.createElement('div'));
        const app = () =>
            application(<Dialog title='Edit account'><input aria-label='Name' /></Dialog>, () => host);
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
            root?.render(application(createElement(PrimeDialogSlot, { title: 'Legacy', host: legacyHost, children: null })));
        });

        expect(dialog()).not.to.equal(null);
    });
});
