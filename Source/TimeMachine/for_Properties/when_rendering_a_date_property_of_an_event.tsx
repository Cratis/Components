// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { createCatalogRegistry } from '@cratis/arc/localization/catalog';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { EventsView } from '../EventsView';
import { Properties } from '../Properties';

describe('when rendering a date property of an event', () => {
    const occurred = new Date(Date.UTC(2024, 0, 2, 13, 45));
    const dueDate = new Date(Date.UTC(2024, 5, 7, 8, 30));
    const registry = createCatalogRegistry({
        default: 'en',
        catalog: [{ xx: () => ({ 'components.timeMachine.eventTimestamp': 'Event on {date}' }) }],
    });
    let catalog: Awaited<ReturnType<typeof registry.load>>;
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(async () => {
        catalog = await registry.load('xx');
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
    });

    const render = (formatLocale?: string) => act(async () => {
        root.render(
            <CratisComponentsProvider value={{ catalog, formatLocale }}>
                <EventsView events={[{ sequenceNumber: 1, type: 'Planned', occurred, content: { dueDate } }]} />
            </CratisComponentsProvider>,
        );
    });

    it('should use the event wording for the event timestamp only', async () => {
        await render();
        container.querySelector('.events-view-event-timestamp')!.textContent
            .should.equal(`Event on ${occurred.toLocaleString()}`);
    });

    it('should format the property with the plain date and no event wording', async () => {
        await render();
        container.querySelector('.tm-properties-date')!.textContent
            .should.equal(dueDate.toLocaleString());
    });

    it('should format the property with the configured format locale', async () => {
        await render('de-DE');
        container.querySelector('.tm-properties-date')!.textContent
            .should.equal(dueDate.toLocaleString('de-DE'));
    });

    it('should format a standalone date property the same way', async () => {
        await act(async () => root.render(
            <CratisComponentsProvider value={{ catalog }}><Properties data={{ dueDate }} /></CratisComponentsProvider>,
        ));
        container.querySelector('.tm-properties-date')!.textContent
            .should.equal(dueDate.toLocaleString());
    });
});
