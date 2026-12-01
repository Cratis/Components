// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { describe, it } from 'vitest';
import { defaultOrderedItemLabels } from '../defaultOrderedItemLabels';
import type { OrderedItem } from '../OrderedItem';
import type { OrderedItemCapabilities } from '../OrderedItemCapabilities';
import type { OrderedItemValidation } from '../OrderedItemValidation';
import { hasOrderedItemValidation, validateOrderedItem } from '../validateOrderedItem';

const editableLabel: OrderedItemCapabilities = { add: true, remove: true, reorder: true, fields: { label: 'editable' } };

describe('when merging host rules for an ordered item', () => {
    it('should hand the host the item and the collection as they would be', () => {
        const item: OrderedItem = { id: 'page-a', label: 'Page A' };
        const items: OrderedItem[] = [item, { id: 'page-b', label: 'Page B' }];
        const received: [OrderedItem, ReadonlyArray<OrderedItem>][] = [];

        validateOrderedItem(item, items, editableLabel, defaultOrderedItemLabels, (candidate, collection) => {
            received.push([candidate, collection]);
            return undefined;
        });

        expect(received).to.have.length(1);
        expect(received[0][0]).to.equal(item);
        expect(received[0][1]).to.equal(items);
    });

    it('should report nothing when the host answers undefined', () => {
        const messages = validateOrderedItem({ id: 'page-a', label: 'A' }, [], editableLabel, defaultOrderedItemLabels, () => undefined);

        expect(messages).to.deep.equal({});
    });

    it('should ignore host messages that are not text', () => {
        const supplied = { label: 42, item: 'Not allowed here' } as unknown as OrderedItemValidation;

        const messages = validateOrderedItem({ id: 'page-a', label: 'A' }, [], editableLabel, defaultOrderedItemLabels, () => supplied);

        expect(messages).to.deep.equal({ item: 'Not allowed here' });
    });

    it('should keep host messages for other fields alongside its own', () => {
        const messages = validateOrderedItem(
            { id: 'page-a', label: '' },
            [],
            editableLabel,
            defaultOrderedItemLabels,
            () => ({ label: 'Host says no', item: 'Not allowed here' }),
        );

        expect(messages).to.deep.equal({ label: defaultOrderedItemLabels.labelRequired, item: 'Not allowed here' });
    });

    it('should not hold any message for a result with only empty messages', () => {
        expect(hasOrderedItemValidation({ label: '', item: '' })).to.equal(false);
    });

    it('should hold a message for a result with one non-empty message', () => {
        expect(hasOrderedItemValidation({ label: '', item: 'Not allowed here' })).to.equal(true);
    });

    it('should not hold any message for a missing result', () => {
        expect(hasOrderedItemValidation(undefined)).to.equal(false);
    });
});
