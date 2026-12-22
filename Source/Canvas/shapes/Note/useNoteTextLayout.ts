// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { NoteData } from './NoteData';
import { findOptimalFontSize } from './fitText';
import { whenNoteFontReady } from './noteFont';
import { LINE_HEIGHT_RATIO, MAX_FONT_SIZE, PADDING } from './textMetrics';

export const useNoteTextLayout = (note: NoteData, displayText: string, noteRef: RefObject<HTMLDivElement | null>) => {
    const measurerRef = useRef<HTMLDivElement>(null);
    const [fontSize, setFontSize] = useState(MAX_FONT_SIZE);
    const [textareaTopPadding, setTextareaTopPadding] = useState(PADDING);
    // True once the text no longer fits even at the readability floor — shows the "see full text" button.
    const [isOverflowing, setIsOverflowing] = useState(false);
    // The height the note needs to show every line of its text at the fitted size.
    const [fullTextHeight, setFullTextHeight] = useState(0);
    // The note face is a webfont, so the first measurement can land against the fallback's metrics.
    // Flipping this re-runs the fit once the real face is in.
    const [isFontReady, setIsFontReady] = useState(false);
    // True while the current fit is unreliable because the note has no layout (an ancestor is
    // `display: none`), where every text measures as 0 high.
    const needsRefitRef = useRef(false);
    // Incremented to re-run the fit when a note without a reliable fit is laid out.
    const [refitCount, setRefitCount] = useState(0);

    useEffect(() => {
        let cancelled = false;
        void whenNoteFontReady().then(() => {
            if (!cancelled) setIsFontReady(true);
        });
        return () => { cancelled = true; };
    }, []);

    // Observes the note rather than the measurer: fitting resizes the measurer, which would notify again.
    useEffect(() => {
        if (!noteRef.current || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver((entries) => {
            const { width, height } = entries[entries.length - 1].contentRect;
            if (width === 0 && height === 0) {
                needsRefitRef.current = true;
            } else if (needsRefitRef.current) {
                setRefitCount((count) => count + 1);
            }
        });
        observer.observe(noteRef.current);
        return () => observer.disconnect();
    }, [noteRef]);

    // Measure optimal font size using an off-screen div that mirrors the note's
    // word-wrap behavior. Runs synchronously before paint so there is no flash.
    // Also measures actual text height so the textarea can be vertically centered.
    useLayoutEffect(() => {
        if (!measurerRef.current) return;
        const { fontSize: optimal, overflows } = findOptimalFontSize(measurerRef.current, displayText, note.width, note.height);
        setFontSize(optimal);
        setIsOverflowing(overflows);

        // After finding the font, read the actual rendered text height to compute
        // vertical padding that centers the text inside the textarea.
        const measurer = measurerRef.current;
        measurer.style.width = `${note.width - PADDING * 2}px`;
        measurer.style.fontSize = `${optimal}px`;
        measurer.style.lineHeight = `${LINE_HEIGHT_RATIO}`;
        measurer.textContent = displayText || '\u00A0';
        const renderedHeight = measurer.scrollHeight;
        needsRefitRef.current = renderedHeight === 0;
        const topPad = Math.max(PADDING, (note.height - renderedHeight) / 2);
        setTextareaTopPadding(topPad);
        // The same measurement answers how tall the note has to grow to show everything.
        setFullTextHeight(renderedHeight + PADDING * 2);
    }, [displayText, note.width, note.height, isFontReady, refitCount]);

    return { measurerRef, fontSize, textareaTopPadding, isOverflowing, fullTextHeight };
};
