// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

const common = '@cratis/components/Common';

// List only documented equivalents exported from public Components subpaths.
export const vendorControlMap = new Map([
    ['primereact/button', new Map([['Button', { name: 'Button', path: common }]])],
    ['primereact/checkbox', new Map([['Checkbox', { name: 'Checkbox', path: common }]])],
]);
