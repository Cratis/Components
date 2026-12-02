// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ComponentType } from 'react';
import { primeReact10UiLibrary } from '../src/index.js';
import { withPrimeApplication } from '../given/a_prime_application.js';
import { describeProgressSlotContract } from '../../given/a_progress_slot_contract.js';

describeProgressSlotContract({
    name: 'PrimeReact 10',
    rootClass: 'cratis-primereact10-progress',
    // SAFETY: The shared contract supplies props that pair with the public slot contract.
    Slot: withPrimeApplication(primeReact10UiLibrary.slots['common.progress'].render as unknown as ComponentType<Record<string, unknown>>),
});
