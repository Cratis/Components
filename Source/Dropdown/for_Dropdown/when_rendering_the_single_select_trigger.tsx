// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { Dropdown, type DropdownProps } from '../Dropdown';

const options = [
    { label: 'One', value: 'one' },
    { label: 'Two', value: 'two' },
];

const pt: DropdownProps['pt'] = {
    input: { className: 'input-part', style: { color: 'red', margin: '1px' } },
    trigger: { className: 'trigger-part', style: { color: 'blue' } },
    value: { className: 'value-part' },
    indicator: { className: 'indicator-part', title: 'Indicator title' },
};

let container: HTMLDivElement;
let root: Root;

const trigger = () => container.querySelector<HTMLElement>('[data-cratis-part="trigger"]')!;
const value = () => container.querySelector<HTMLElement>('[data-cratis-part="value"]')!;
const indicator = () => container.querySelector<HTMLElement>('[data-cratis-part="indicator"]')!;
const states = (element: HTMLElement, attributes: string[]) => attributes.map((attribute) => element.getAttribute(attribute));
const hasClasses = (element: HTMLElement, classes: string[]) => classes.every((className) => element.classList.contains(className));

const render = async (props: Partial<DropdownProps>) => {
    await act(async () => {
        root.render(
            <CratisComponentsProvider>
                <Dropdown options={options} aria-label='Sample choice' pt={pt} {...props} />
            </CratisComponentsProvider>,
        );
    });
};

beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

describe('when rendering the single select trigger with a selected value', () => {
    beforeEach(async () => {
        await render({ value: 'two', placeholder: 'Pick one', invalid: true, disabled: true, tabIndex: -1 });
    });

    it('should show the selected label', () => value().textContent!.should.equal('Two'));
    it('should combine the input and trigger classes on the trigger', () => hasClasses(trigger(), ['cratis-dropdown__trigger', 'input-part', 'trigger-part']).should.equal(true));
    it('should let the trigger style win over the input style', () => [trigger().style.color, trigger().style.margin].should.deep.equal(['blue', '1px']));
    it('should take the trigger out of the tab order', () => trigger().getAttribute('tabindex')!.should.equal('-1'));
    it('should report the trigger as invalid', () => trigger().getAttribute('aria-invalid')!.should.equal('true'));
    it('should mark the trigger states', () => states(trigger(), ['data-disabled', 'data-invalid', 'data-selected']).should.deep.equal(['true', 'true', 'true']));
    it('should apply the value classes', () => hasClasses(value(), ['cratis-dropdown__value', 'value-part']).should.equal(true));
    it('should mark the value states', () => states(value(), ['data-disabled', 'data-invalid', 'data-open', 'data-selected']).should.deep.equal(['true', 'true', null, 'true']));
    it('should apply the indicator attributes and classes', () => [indicator().title, hasClasses(indicator(), ['cratis-dropdown__indicator', 'indicator-part'])].should.deep.equal(['Indicator title', true]));
    it('should hide the indicator from assistive technology', () => indicator().getAttribute('aria-hidden')!.should.equal('true'));
    it('should mark the indicator states', () => states(indicator(), ['data-disabled', 'data-invalid', 'data-open']).should.deep.equal(['true', 'true', null]));
});

describe('when rendering the single select trigger without a value', () => {
    beforeEach(async () => {
        await render({ placeholder: 'Pick one' });
    });

    it('should show the placeholder', () => value().textContent!.should.equal('Pick one'));
    it('should keep the trigger in the tab order', () => (trigger().getAttribute('tabindex') !== '-1').should.equal(true));
    it('should not report the trigger as invalid', () => trigger().hasAttribute('aria-invalid').should.equal(false));
    it('should leave the trigger states off', () => states(trigger(), ['data-disabled', 'data-invalid', 'data-selected']).should.deep.equal([null, null, null]));
    it('should leave the value states off', () => states(value(), ['data-disabled', 'data-invalid', 'data-open', 'data-selected']).should.deep.equal([null, null, null, null]));
    it('should leave the indicator states off', () => states(indicator(), ['data-disabled', 'data-invalid', 'data-open']).should.deep.equal([null, null, null]));
});

describe('when the single select is opened', () => {
    beforeEach(async () => {
        await render({ value: 'one' });
        await act(async () => trigger().click());
    });

    it('should mark the value and indicator open', () => [value().getAttribute('data-open'), indicator().getAttribute('data-open')].should.deep.equal(['true', 'true']));
});
