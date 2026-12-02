// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { DEFAULT_COLORS, type CardColors } from './constants';

export type CssColorResolver = (
    cssValue: string,
    fallback: string,
    element?: Element,
) => string;

/** A color source to resolve and the color to use when it cannot be resolved. */
interface ColorRequest {
    cssValue: string;
    fallback: string;
}

const byteAsHex = (value: number) => value.toString(16).padStart(2, '0');
const clamp = (value: number, maximum: number) => Math.max(0, Math.min(maximum, value));
const parseChannel = (value: string) =>
    value.endsWith('%')
        ? clamp(Number.parseFloat(value) * 2.55, 255)
        : clamp(Number.parseFloat(value), 255);
const parseAlpha = (value: string | undefined) => {
    if (!value) return 1;
    const parsed = value.endsWith('%')
        ? Number.parseFloat(value) / 100
        : Number.parseFloat(value);
    return clamp(parsed, 1);
};

interface Rgba {
    red: number;
    green: number;
    blue: number;
    alpha: number;
}

const formatRgba = ({ red, green, blue, alpha }: Rgba) => `rgba(${red},${green},${blue},${alpha})`;

/** The color of a `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa` serialization, if it is one. */
const rgbaFromHex = (value: string): Rgba | undefined => {
    const hex = value.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
    if (!hex) return undefined;

    const expanded = hex.length <= 4 ? hex.replace(/./gu, '$&$&') : hex;
    const [red, green, blue, alpha] = expanded.match(/../gu)!.map((byte) => Number.parseInt(byte, 16));
    return { red, green, blue, alpha: alpha === undefined ? 1 : alpha / 255 };
};

/** Splits the inside of `rgb(...)`/`rgba(...)` into channel texts and an optional alpha text. */
const splitFunctionalComponents = (slashParts: string[]) => {
    const commaSeparated = slashParts[0].includes(',');
    const parts = commaSeparated
        ? slashParts[0].split(',').map((part) => part.trim())
        : slashParts[0].trim().split(/\s+/u);
    const hasCommaAlpha = commaSeparated && parts.length === 4;
    const alphaPart = slashParts[1] ?? (hasCommaAlpha ? parts.pop() : undefined);
    return { parts, alphaPart };
};

const rgbaFromRgbFunction = (value: string): Rgba | undefined => {
    const functional = value.match(/^rgba?\((.*)\)$/i)?.[1];
    if (!functional) return undefined;

    const { parts, alphaPart } = splitFunctionalComponents(functional.split(/\s*\/\s*/u));
    if (parts.length !== 3) return undefined;

    const channels = parts.map(parseChannel);
    const alpha = parseAlpha(alphaPart);
    if ([...channels, alpha].some((component) => !Number.isFinite(component)))
        return undefined;

    const [red, green, blue] = channels.map(Math.round);
    return { red, green, blue, alpha };
};

const colorFromCanvas = (
    context: CanvasRenderingContext2D,
    cssValue: string,
): string | undefined => {
    context.fillStyle = '#010203';
    context.fillStyle = cssValue;
    const firstSerialization = context.fillStyle;

    context.fillStyle = '#fefdfc';
    context.fillStyle = cssValue;
    const secondSerialization = context.fillStyle;

    // An unsupported assignment leaves each different sentinel in place. A
    // supported color serializes identically after both assignments.
    if (firstSerialization !== secondSerialization) return undefined;

    context.clearRect(0, 0, 1, 1);
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;

    return `#${byteAsHex(red)}${byteAsHex(green)}${byteAsHex(blue)}${byteAsHex(alpha)}`;
};

const hasComputedStyles = () =>
    typeof document !== 'undefined' && typeof getComputedStyle !== 'undefined';

const isColorSupported = (resolved: string) => {
    const canQuery = typeof CSS !== 'undefined' && typeof CSS.supports === 'function';
    return canQuery && CSS.supports('color', resolved);
};

const createCanvasContext = (): CanvasRenderingContext2D | null => {
    try {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        return canvas.getContext('2d', { willReadFrequently: true });
    } catch {
        return null;
    }
};

/** A hidden element whose computed color is the resolved value, or `undefined` when the value is rejected. */
const createProbe = ({ cssValue }: ColorRequest): HTMLSpanElement | undefined => {
    const probe = document.createElement('span');
    probe.style.position = 'absolute';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.color = cssValue.trim();
    return probe.style.color ? probe : undefined;
};

const colorFromProbe = (
    probe: HTMLSpanElement,
    { fallback }: ColorRequest,
    getContext: () => CanvasRenderingContext2D | null,
): string => {
    const resolved = getComputedStyle(probe).color;
    if (!resolved) return fallback;

    const simpleColor = rgbaFromHex(resolved) ?? rgbaFromRgbFunction(resolved);
    if (simpleColor) return formatRgba(simpleColor);

    if (!isColorSupported(resolved)) return fallback;

    const canvasContext = getContext();
    return canvasContext
        ? (colorFromCanvas(canvasContext, resolved) ?? fallback)
        : fallback;
};

/**
 * Creates a browser CSS-color resolver for Pixi-compatible color sources.
 *
 * A detached canvas's `fillStyle` setter cannot resolve relative functions such
 * as `light-dark(...)` or custom-property chains. Resolve on an attached DOM
 * element first. Pixi handles common CSS serializations directly; modern CSS
 * Color 4 values are rasterized through a one-pixel canvas so `oklch()`, `lab()`,
 * and wide-gamut `color(...)` values become sRGB while preserving alpha.
 */
export function createCssColorResolver(): CssColorResolver {
    let context: CanvasRenderingContext2D | null | undefined;
    const getContext = () => {
        if (context === undefined) context = createCanvasContext();
        return context;
    };

    return (cssValue: string, fallback: string, element?: Element): string => {
        if (!hasComputedStyles() || cssValue.trim().length === 0) return fallback;

        const host = element ?? document.body ?? document.documentElement;
        if (!host) return fallback;

        const request: ColorRequest = { cssValue, fallback };
        const probe = createProbe(request);
        if (!probe) return fallback;

        host.append(probe);

        try {
            return colorFromProbe(probe, request, getContext);
        } finally {
            probe.remove();
        }
    };
}

/**
 * Observes the environment that can change inherited semantic colors.
 * @returns A cleanup callback that disconnects every observer/listener.
 */
export function observeColorEnvironment(element: Element, onChange: () => void) {
    if (typeof MutationObserver === 'undefined') return () => undefined;

    const observer = new MutationObserver(onChange);
    let ancestor: Element | null = element;
    while (ancestor) {
        observer.observe(ancestor, {
            attributes: true,
            attributeFilter: ['class', 'style', 'data-theme'],
        });
        ancestor = ancestor.parentElement;
    }

    const colorScheme =
        typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            ? window.matchMedia('(prefers-color-scheme: dark)')
            : undefined;
    colorScheme?.addEventListener('change', onChange);

    return () => {
        observer.disconnect();
        colorScheme?.removeEventListener('change', onChange);
    };
}

export function resolveCardColors(
    cssColorResolver: CssColorResolver,
    element?: Element,
): CardColors {
    if (!hasComputedStyles()) return DEFAULT_COLORS;

    const style = getComputedStyle(element ?? document.documentElement);
    const getVar = (name: string, fallback: string) => {
        const value = style.getPropertyValue(name).trim();
        return value ? cssColorResolver(value, fallback, element) : fallback;
    };

    return {
        base: getVar('--cratis-surface-card', DEFAULT_COLORS.base),
        mid: getVar('--cratis-surface-section', DEFAULT_COLORS.mid),
        gradient: getVar('--cratis-surface-ground', DEFAULT_COLORS.gradient),
        border: getVar('--cratis-surface-border', DEFAULT_COLORS.border),
        text: getVar('--cratis-text-color', DEFAULT_COLORS.text),
        textSecondary: getVar(
            '--cratis-text-color-secondary',
            DEFAULT_COLORS.textSecondary,
        ),
    };
}
