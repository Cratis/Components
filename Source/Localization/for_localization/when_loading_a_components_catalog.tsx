// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { createLocale } from '@cratis/arc/localization';
import { createCatalogRegistry } from '@cratis/arc/localization/catalog';
import { Arc } from '@cratis/arc.react';
import { expect } from 'chai';
import { act } from 'react';
import { useLocale } from 'react-aria-components/I18nProvider';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { userEvent, within } from 'storybook/test';
import { beforeEach, describe, it, onTestFinished, vi } from 'vitest';
import { useCratisComponentsConfig } from '../../configuration/CratisComponentsContext';
import { TablePaginator } from '../../DataTables/TablePaginator';
import { useFormatting } from '../../Formatting/useFormatting';
import { ArcComponentsProvider, LanguageSelector, type ArcComponentsProviderProps, type ComponentsCatalog } from '..';

const nextPage = 'components.paginator.next';
const sample = 1234.5;
const labels = (next: string) => ({ [nextPage]: next });

type Messages = ReturnType<typeof labels>;

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<T>((success, failure) => { resolve = success; reject = failure; });
    return { promise, resolve, reject };
}

const failed = () => new Error('Synthetic loader failure');

const LocaleProbe = ({ explicit }: { explicit?: ComponentsCatalog }) => {
    const { locale } = useLocale();
    const { formatNumber } = useFormatting();
    const { catalog } = useCratisComponentsConfig();
    return <>
        <output aria-label='UI locale'>{locale}</output>
        <output aria-label='Sample amount'>{formatNumber(sample)}</output>
        {explicit && <output aria-label='Catalog identity'>{String(catalog === explicit)}</output>}
    </>;
};

function createExample(supported: string[]) {
    const locale = createLocale({ defaultLocale: supported[0], supported });
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    onTestFinished(async () => {
        await act(async () => root.unmount());
        container.remove();
    });
    const controls = within(container);
    const render = (props: Omit<ArcComponentsProviderProps, 'children'>) => root.render(
        <Arc locale={locale}>
            <ArcComponentsProvider {...props}>
                <LanguageSelector />
                <TablePaginator page={0} pageCount={3} onPageChange={() => undefined} />
                <LocaleProbe explicit={props.value?.catalog} />
            </ArcComponentsProvider>
        </Arc>,
    );
    return {
        show: (props: Omit<ArcComponentsProviderProps, 'children'>) => act(async () => render(props)),
        // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- The spec needs the committed DOM before queued loader updates run.
        showNow: (props: Omit<ArcComponentsProviderProps, 'children'>) => flushSync(() => render(props)),
        select: (tag: string) => act(async () => userEvent.selectOptions(controls.getByRole('combobox'), tag)),
        setLocale: (tag: string) => act(async () => locale.setLocale(tag)),
        selected: () => locale.getSnapshot().locale,
        next: (name: string) => expect(controls.getByRole('button', { name })).to.be.instanceOf(HTMLElement),
        selectorName: (name: string) => expect(controls.getByRole('combobox', { name })).to.be.instanceOf(HTMLElement),
        status: (name: string) => controls.getByRole('status', { name }).textContent,
    };
}

function watchWarnings() {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    onTestFinished(() => { warn.mockRestore(); });
    return () => warn.mock.calls.map(([message]) => String(message)).filter(message => message.startsWith('[ArcComponentsProvider]'));
}

describe('when loading a Components catalog', () => {
    beforeEach(() => { Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); });

    it('should delegate exact and parent lookup to Arc without changing the UI locale', async () => {
        const regional = deferred<Messages>();
        const loadRegional = vi.fn(() => regional.promise);
        const loadParent = vi.fn(() => import('@cratis/components.locale.nb'));
        const catalogRegistry = createCatalogRegistry({ default: 'en', catalog: [{ 'nb-NO': loadRegional, nb: loadParent }] });
        const example = createExample(['en-US', 'nb-NO', 'fi-FI']);
        await example.show({ catalogRegistry });

        await example.select('nb-NO');
        expect(example.selected()).to.equal('nb-NO');
        expect(loadRegional.mock.calls).to.have.length(1);
        expect(loadParent.mock.calls).to.have.length(1);
        example.next('Next page');
        example.selectorName('Select language');
        await act(async () => {
            await loadParent.mock.results[0].value;
            regional.resolve(labels('Sample regional next'));
        });
        example.next('Sample regional next');
        example.selectorName('Velg språk');
        expect(example.status('UI locale')).to.equal('nb-NO');

        await example.select('fi-FI');
        example.next('Next page');
        example.selectorName('Select language');
        expect(example.status('UI locale')).to.equal('fi-FI');
    });

    it.each(['success', 'failure'])('should ignore stale %s after a newer language loads', async (outcome) => {
        const warnings = watchWarnings();
        const earlier = deferred<Messages>();
        const later = deferred<Messages>();
        const catalogRegistry = createCatalogRegistry({ default: 'en', catalog: [{
            fr: () => labels('Sample first'), de: () => earlier.promise, sv: () => later.promise,
        }] });
        const example = createExample(['fr-FR', 'de-DE', 'sv-SE']);
        await example.show({ catalogRegistry });
        await example.setLocale('de-DE');
        await example.setLocale('sv-SE');
        example.next('Sample first');
        expect(example.status('UI locale')).to.equal('sv-SE');
        expect(example.status('Sample amount')).to.equal(new Intl.NumberFormat('sv-SE').format(sample));

        await act(async () => later.resolve(labels('Sample latest')));
        await act(async () => {
            if (outcome === 'success') earlier.resolve(labels('Sample stale'));
            else earlier.reject(failed());
        });
        example.next('Sample latest');
        expect(warnings()).to.deep.equal([]);
    });

    it('should ignore the first request when returning to the same tag', async () => {
        const stale = deferred<ComponentsCatalog>();
        const catalogRegistry = createCatalogRegistry({ default: 'en', catalog: [{ fr: () => labels('Sample return') }] });
        const load = vi.spyOn(catalogRegistry, 'load').mockImplementationOnce(() => stale.promise);
        const example = createExample(['fr-FR', 'en-US']);
        await example.show({ catalogRegistry });
        await example.setLocale('en-US');
        await example.setLocale('fr-FR');
        example.next('Sample return');
        expect(load.mock.calls.map(([tag]) => tag)).to.deep.equal(['fr-FR', 'en-US', 'fr-FR']);

        await act(async () => stale.resolve({ t: () => 'Sample stale snapshot' }));
        example.next('Sample return');
    });

    it.each(['cold', 'warm'])('should retain the available labels on a %s parent load failure and recover on the next language', async (start) => {
        const warnings = watchWarnings();
        const parent = deferred<Messages>();
        const exact = vi.fn(() => labels('Sample exact'));
        const catalogRegistry = createCatalogRegistry({ default: 'en', catalog: [{
            fr: () => labels('Sample retained'), 'pt-BR': exact, pt: () => parent.promise, sv: () => labels('Sample recovered'),
        }] });
        const supported = ['pt-BR', 'sv-SE'];
        if (start === 'warm') supported.unshift('fr-FR');
        const example = createExample(supported);
        await example.show({ catalogRegistry });
        if (start === 'warm') await example.setLocale('pt-BR');
        const retained = start === 'warm' ? 'Sample retained' : 'Next page';
        example.next(retained);

        await act(async () => parent.reject(failed()));
        example.next(retained);
        expect(exact.mock.calls).to.have.length(1);
        expect(warnings()).to.have.length(1);
        expect(warnings()[0]).to.include('pt-BR').and.not.include('Synthetic loader failure');
        expect(example.selected()).to.equal('pt-BR');
        expect(example.status('UI locale')).to.equal('pt-BR');
        await example.setLocale('sv-SE');
        example.next('Sample recovered');
    });

    it('should prefer an explicit catalog, ignore late failure and restore legacy labels without a registry', async () => {
        const warnings = watchWarnings();
        const pending = deferred<Messages>();
        const loader = vi.fn(() => pending.promise);
        const catalogRegistry = createCatalogRegistry({ default: 'en', catalog: [{ nb: loader }] });
        const load = vi.spyOn(catalogRegistry, 'load');
        const catalog = { t: (id: string) => id === nextPage ? 'Sample explicit next' : undefined };
        const example = createExample(['nb-NO']);
        await example.show({ catalogRegistry, value: { catalog } });
        example.next('Sample explicit next');
        expect(example.status('Catalog identity')).to.equal('true');
        expect(load.mock.calls).to.have.length(0);
        expect(loader.mock.calls).to.have.length(0);

        await example.show({ catalogRegistry });
        example.next('Next page');
        expect(loader.mock.calls).to.have.length(1);
        await example.show({ catalogRegistry, value: { catalog } });
        await act(async () => pending.reject(failed()));
        example.next('Sample explicit next');
        expect(warnings()).to.deep.equal([]);

        await example.show({});
        example.next('Neste side');
    });

    it('should stay cold when the same registry is re-enabled before a queued success renders', async () => {
        const stale = deferred<ComponentsCatalog>();
        const fresh = deferred<ComponentsCatalog>();
        const catalogRegistry = { load: vi.fn(() => fresh.promise).mockImplementationOnce(() => stale.promise) };
        const catalog = { t: (id: string) => id === nextPage ? 'Sample explicit next' : undefined };
        const example = createExample(['fr-FR']);
        await example.show({ catalogRegistry });
        expect(catalogRegistry.load.mock.calls).to.have.length(1);

        await act(async () => {
            stale.resolve({ t: (id) => id === nextPage ? 'Sample stale next' : undefined });
            // The loader's existing await resumes first and queues its update before either switch.
            await stale.promise;
            example.next('Next page');
            example.showNow({ catalogRegistry, value: { catalog } });
            example.next('Sample explicit next');
            example.showNow({ catalogRegistry });
            example.next('Next page');
        });
        expect(catalogRegistry.load.mock.calls).to.have.length(2);
        example.next('Next page');

        await act(async () => fresh.resolve({ t: (id) => id === nextPage ? 'Sample fresh next' : undefined }));
        example.next('Sample fresh next');
    });

    it('should not publish a queued success for the previous tag after a higher-priority locale switch', async () => {
        const stale = deferred<ComponentsCatalog>();
        const fresh = deferred<ComponentsCatalog>();
        const published = { t: (id: string) => id === nextPage ? 'Sample published next' : undefined };
        const catalogRegistry = { load: vi.fn(() => fresh.promise)
            .mockResolvedValueOnce(published)
            .mockImplementationOnce(() => stale.promise) };
        const example = createExample(['en-US']);
        await example.show({ catalogRegistry });
        await example.show({ catalogRegistry, value: { locale: 'fr-FR' } });
        expect(catalogRegistry.load.mock.calls).to.have.length(2);

        await act(async () => {
            stale.resolve({ t: (id) => id === nextPage ? 'Sample stale next' : undefined });
            await stale.promise;
            example.next('Sample published next');
            example.showNow({ catalogRegistry, value: { locale: 'de-DE' } });
            expect(example.status('UI locale')).to.equal('de-DE');
            example.next('Sample published next');
        });
        expect(catalogRegistry.load.mock.calls).to.have.length(3);
        example.next('Sample published next');

        await act(async () => fresh.resolve({ t: (id) => id === nextPage ? 'Sample fresh next' : undefined }));
        example.next('Sample fresh next');
    });

    it('should reset on registry replacement and avoid reloading for formatting-only changes', async () => {
        const example = createExample(['fr-FR']);
        const first = createCatalogRegistry({ default: 'en', catalog: [{ fr: () => labels('Sample first registry') }] });
        const loadFirst = vi.spyOn(first, 'load');
        await example.show({ catalogRegistry: first });
        await example.show({ catalogRegistry: first, value: { formatLocale: 'de-DE' } });
        example.next('Sample first registry');
        expect(example.status('Sample amount')).to.equal(new Intl.NumberFormat('de-DE').format(sample));
        expect(loadFirst.mock.calls).to.have.length(1);

        const pending = deferred<Messages>();
        const replacement = createCatalogRegistry({ default: 'en', catalog: [{ fr: () => pending.promise }] });
        await example.show({ catalogRegistry: replacement });
        example.next('Next page');
        await act(async () => pending.resolve(labels('Sample replacement registry')));
        example.next('Sample replacement registry');
    });
});
