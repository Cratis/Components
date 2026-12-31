// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useRef, useState, useCallback } from 'react';
import type {
    PivotStore,
    PivotIndexes,
    FilterSpec,
    FilterResult,
    GroupSpec,
    GroupingResult,
    WorkerInMessage,
    WorkerOutMessage,
    FieldValue,
} from '../engine/types';
import {
    buildStore,
    buildIndexes,
    applyFilters,
    computeGrouping,
    sortIds,
} from '../engine/store';
import { createRequestCorrelator, type RequestCorrelator } from '../engine/requestCorrelator';

export interface UsePivotEngineOptions<TItem extends object> {
    data: TItem[];
    fieldExtractors: Map<string, (item: TItem) => FieldValue>;
    indexFields: string[];
}

export interface UsePivotEngineResult {
    ready: boolean;
    applyFilters: (filters: FilterSpec[]) => Promise<FilterResult>;
    computeGrouping: (
        visibleIds: Uint32Array,
        groupBy: GroupSpec,
    ) => Promise<GroupingResult>;
    sortIds: (visibleIds: Uint32Array, sortBy: string) => Promise<Uint32Array>;
}

export function usePivotEngine<TItem extends object>({
    data,
    fieldExtractors,
    indexFields,
}: UsePivotEngineOptions<TItem>): UsePivotEngineResult {
    const [ready, setReady] = useState(false);
    const [workerAvailable, setWorkerAvailable] = useState(false);
    const workerRef = useRef<Worker | null>(null);
    // Set by the worker's first message. Until then it may still fail to load, so requests are
    // answered on the main thread.
    const runningWorkerRef = useRef<Worker | null>(null);
    // Re-runs each unanswered worker request on the main thread, for when the worker goes away.
    const unansweredRef = useRef(new Set<() => void>());
    const indexesRef = useRef<PivotIndexes | null>(null);
    const fallbackRef = useRef(false);
    const storeRef = useRef<PivotStore | null>(null);
    // Each operation owns a typed request correlator. Overlapping requests can share numeric ids
    // across operation types because worker responses are dispatched by type before correlation;
    // within one operation, every response resolves only its own promise even out of order.
    const filterCorrelatorRef = useRef(createRequestCorrelator<FilterResult>());
    const groupingCorrelatorRef = useRef(createRequestCorrelator<GroupingResult>());
    const sortCorrelatorRef = useRef(createRequestCorrelator<Uint32Array>());

    useEffect(() => {
        if (typeof window === 'undefined' || typeof Worker === 'undefined') {
            fallbackRef.current = true;
            setWorkerAvailable(false);
            return;
        }

        const enableFallback = () => {
            fallbackRef.current = true;
            setWorkerAvailable(false);
        };

        const createWorker = () => {
            try {
                // Bundlers only include the worker when `new URL(..., import.meta.url)` stands
                // directly inside `new Worker(...)`, so the address must not be hoisted out.
                return new Worker(new URL('../engine/pivot.worker.js', import.meta.url), {
                    type: 'module',
                });
            } catch {
                return null;
            }
        };

        const worker = createWorker();
        if (!worker) {
            enableFallback();
            return;
        }

        workerRef.current = worker;
        setWorkerAvailable(true);

        const release = () => {
            worker.onmessage = null;
            worker.onerror = null;
            worker.terminate();
            if (workerRef.current !== worker) return;
            workerRef.current = null;
            runningWorkerRef.current = null;
            unansweredRef.current.forEach((answer) => answer());
        };

        worker.onmessage = (e: MessageEvent<WorkerOutMessage>) => {
            if (workerRef.current !== worker) return;

            runningWorkerRef.current = worker;
            const message = e.data;

            switch (message.type) {
                case 'indexesReady':
                    setReady(true);
                    break;

                case 'filterResult': {
                    filterCorrelatorRef.current.resolve(
                        message.requestId,
                        message.result,
                    );
                    break;
                }

                case 'groupingResult': {
                    groupingCorrelatorRef.current.resolve(
                        message.requestId,
                        message.result,
                    );
                    break;
                }

                case 'sortResult': {
                    sortCorrelatorRef.current.resolve(
                        message.requestId,
                        message.result,
                    );
                    break;
                }
            }
        };

        worker.onerror = (error) => {
            if (workerRef.current !== worker) return;

            console.error('[PivotEngine] Worker error:', error);
            enableFallback();
            if (storeRef.current) {
                try {
                    indexesRef.current = buildIndexes(storeRef.current, indexFields);
                } catch (e) {
                    console.error(
                        '[PivotEngine] Failed to build indexes in fallback:',
                        e,
                    );
                    indexesRef.current = null;
                }
                setReady(true);
            }
            release();
        };

        return release;
    }, [indexFields]);

    useEffect(() => {
        setReady(false);

        const store = buildStore(data, fieldExtractors);
        storeRef.current = store;

        try {
            indexesRef.current = buildIndexes(store, indexFields);
        } catch (e) {
            console.error('[PivotEngine] buildIndexes failed:', e);
            indexesRef.current = null;
        }

        if (workerRef.current && !fallbackRef.current) {
            const fieldsArray = Array.from(store.fields.entries());
            const serializableStore = {
                ...store,
                fields: fieldsArray,
            };

            const message: WorkerInMessage = {
                type: 'buildIndexes',
                // SAFETY: serializableStore carries fields as a [string, Field][] tuple array (Map isn't
                // structured-clonable) which pivot.worker.ts converts back to a Map on receipt.
                store: serializableStore as unknown as PivotStore,
                fields: indexFields,
            };
            workerRef.current.postMessage(message);
        } else {
            setReady(true);
        }
    }, [data, fieldExtractors, indexFields, workerAvailable]);

    // Answers on the main thread unless the worker is running; a request it was sent is re-run
    // there if it goes away before replying.
    const request = <TResult,>(
        correlator: RequestCorrelator<TResult>,
        answerLocally: () => TResult,
        toMessage: (requestId: number) => WorkerInMessage,
    ): Promise<TResult> =>
        new Promise((resolve) => {
            const worker = runningWorkerRef.current;
            if (!worker) {
                resolve(answerLocally());
                return;
            }

            const requestId = correlator.nextId();
            const replay = () => correlator.resolve(requestId, answerLocally());
            unansweredRef.current.add(replay);
            correlator.register(requestId, (result) => {
                unansweredRef.current.delete(replay);
                resolve(result);
            });
            worker.postMessage(toMessage(requestId));
        });

    const applyFiltersCallback = useCallback(
        (filters: FilterSpec[]): Promise<FilterResult> =>
            request(
                filterCorrelatorRef.current,
                () => {
                    try {
                        const store = storeRef.current;
                        const indexes = indexesRef.current;
                        if (store && indexes) {
                            return applyFilters(store, indexes, filters);
                        }
                    } catch (e) {
                        console.error('[PivotEngine] fallback applyFilters error:', e);
                    }

                    // if fallback not possible, return empty result
                    return { visibleIds: new Uint32Array(0), count: 0 };
                },
                (requestId) => ({ type: 'applyFilters', requestId, filters }),
            ),
        [ready],
    );

    const computeGroupingCallback = useCallback(
        (visibleIds: Uint32Array, groupBy: GroupSpec): Promise<GroupingResult> =>
            request(
                groupingCorrelatorRef.current,
                () => {
                    try {
                        const store = storeRef.current;
                        const indexes = indexesRef.current;
                        if (store && indexes) {
                            return computeGrouping(store, indexes, visibleIds, groupBy);
                        }
                    } catch (e) {
                        console.error('[PivotEngine] fallback computeGrouping error:', e);
                    }

                    return { groups: [] };
                },
                (requestId) => ({ type: 'computeGrouping', requestId, visibleIds, groupBy }),
            ),
        [ready],
    );

    const sortIdsCallback = useCallback(
        (visibleIds: Uint32Array, sortBy: string): Promise<Uint32Array> =>
            request(
                sortCorrelatorRef.current,
                () => {
                    try {
                        const store = storeRef.current;
                        if (store) {
                            return sortIds(store, visibleIds, sortBy);
                        }
                    } catch (e) {
                        console.error('[PivotEngine] fallback sortIds error:', e);
                    }

                    return visibleIds;
                },
                (requestId) => ({ type: 'sort', requestId, ids: visibleIds, sortBy }),
            ),
        [ready],
    );

    return {
        ready,
        applyFilters: applyFiltersCallback,
        computeGrouping: computeGroupingCallback,
        sortIds: sortIdsCallback,
    };
}
