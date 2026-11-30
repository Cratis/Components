// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useRef } from 'react';

/** The part of an Arc query result that says which page was returned out of how many. */
export interface PagedResultState {
    isSuccess: boolean;
    isPerforming: boolean;
    paging: { page: number; totalItems: number; totalPages: number };
}

/**
 * Whether a settled result reports matching rows but for a page beyond the last one. Arc counts the
 * matching rows before it applies the requested offset, so a narrowed or refreshed result can
 * legitimately come back empty on a page that no longer exists.
 * @param result - The query result.
 * @returns True when the requested page is past the last page of a nonempty result.
 */
export const isPastLastPage = (result: PagedResultState) =>
    result.isSuccess &&
    !result.isPerforming &&
    result.paging.totalItems > 0 &&
    result.paging.totalPages > 0 &&
    result.paging.page >= result.paging.totalPages;

/**
 * Requests the last valid page when the current one is past it, so a nonempty result is never
 * shown as empty with its paginator hidden.
 * @param result - The query result.
 * @param setPage - The paging hook's page delegate.
 * @returns True while the correction is pending, so callers can show loading instead of empty.
 */
export const useLastPageFallback = (
    result: PagedResultState,
    setPage: (page: number) => unknown,
): boolean => {
    const isPast = isPastLastPage(result);
    const lastPage = result.paging.totalPages - 1;

    // Arc hands back a new delegate on every render. The request is made once per out-of-range page,
    // not once per render, so the latest delegate is read through a ref.
    const setPageRef = useRef(setPage);
    setPageRef.current = setPage;

    useEffect(() => {
        if (isPast) setPageRef.current(lastPage);
    }, [isPast, lastPage]);

    return isPast;
};
