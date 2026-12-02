// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/** Which side of its anchor a {@link FloatingToolbar} sits on. It flips to the other side when there is no room. */
export type FloatingToolbarSide = 'above' | 'below';

/** Which edge of the anchor a {@link FloatingToolbar} lines up with. These are physical edges and do not flip in right-to-left layouts. */
export type FloatingToolbarAlign = 'start' | 'center' | 'end';
