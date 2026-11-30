// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useRef, useState } from 'react';

/**
 * Tracks the enter and exit animation state of the thinking indicator. The state lives in the
 * owning bubble so that ending the exit animation rerenders the whole bubble, as before.
 */
export function useThinkingBubbles(show: boolean) {
    const [visible, setVisible] = useState(show);
    const [exiting, setExiting] = useState(false);
    const previousShow = useRef(false);

    useEffect(() => {
        if (show && !previousShow.current) {
            setExiting(false);
            setVisible(true);
        } else if (!show && previousShow.current) {
            setExiting(true);
        }
        previousShow.current = show;
    }, [show]);

    const handleAnimationEnd = () => {
        if (exiting) {
            setVisible(false);
            setExiting(false);
        }
    };

    return { visible, exiting, handleAnimationEnd };
}
