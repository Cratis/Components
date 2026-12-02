// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import React, { act, type ReactNode } from 'react';
import { expect } from 'chai';
import { vi } from 'vitest';
import { Guid } from '@cratis/fundamentals';
import { Canvas } from '../../Canvas/Canvas';
import { CanvasMinimap } from '../../Canvas/CanvasMinimap';
import { ChatSidebar } from '../../Chat/ChatSidebar';
import { ChatAuthorKind } from '../../Chat/Kit/ChatAuthorKind';
import { ChatComposer } from '../../Chat/Kit/ChatComposer';
import { ChatMessageBubble } from '../../Chat/Kit/ChatMessageBubble';
import { PersonAvatarCircle } from '../../Chat/Kit/Avatar/PersonAvatarCircle';
import { TypingIndicator } from '../../Chat/Kit/TypingIndicator';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { ObjectNavigationalBar } from '../../ObjectNavigationalBar/ObjectNavigationalBar';
import { previewPresentationChanges, registeredComponentFor } from '../../configuration/identity/componentInstances';
import { describeComponentElement } from '../describeComponentElement';
import { mountScreen, unmountScreen, type ScreenInTheDom } from './given/a_screen_in_the_dom';

vi.mock('pixi.js', async (importOriginal) => {
    const { FakeApplication: Application, fakeSystemTicker: system } = await import('../../Canvas/for_usePixiApplication/given/fake_pixi');
    return { ...(await importOriginal<typeof import('pixi.js')>()), Application, Ticker: { system } };
});

type Property = { name: string; type: string; values?: readonly string[] };

interface ChatCanvasCase {
    name: string;
    component: string;
    render: (onActivate: () => void) => ReactNode;
    properties: Property[];
    original: Record<string, unknown>;
    preview: Record<string, unknown>;
    /** The preview applied through the picker. */
    changes: { property: string; from: string | number | boolean; to: string | number | boolean }[];
    read: (root: HTMLElement) => Record<string, unknown>;
    /** Props that are data or behavior and must survive a preview untouched. */
    bound: Record<string, unknown>;
    /** Names that must never be listed. */
    excluded: string[];
}

const string = (name: string): Property => ({ name, type: 'string' });
const boolean = (name: string): Property => ({ name, type: 'boolean' });
const number = (name: string): Property => ({ name, type: 'number' });
const options = (name: string, values: string[]): Property => ({ name, type: 'enum', values });

const typingAuthors = [{ id: 'author-1', name: 'Alex', hasAvatar: false, kind: ChatAuthorKind.User }];
const avatarUrl = ({ ownerType, avatarSize }: { ownerType: string; avatarSize: string }) => `/${ownerType}/${avatarSize}.png`;
const authorId = Guid.create();
const message = {
    id: Guid.create(),
    authorId,
    authorName: 'Alex',
    authorInitials: 'A',
    hasAvatar: false,
    authorKind: ChatAuthorKind.User,
    text: 'Example message',
    timestamp: new Date('2026-01-01T10:00:00Z'),
};
const minimapItems = [{ x: 1000, y: 0, width: 100, height: 100 }];
const navigationPath = ['shipping'];
const topics: [] = [];
const messages: [] = [];
const authorOf = () => ({ name: 'Alex', kind: ChatAuthorKind.User });
// The sidebar's props are generic over its message and topic types, so the typed element is built through unknown.
const sidebarProps = { open: true, onClose: () => undefined, topics, messages, onSendMessage: () => undefined, authorOf };

const cases: ChatCanvasCase[] = [
    {
        name: 'a ChatComposer', component: 'ChatComposer',
        render: (onActivate) => <ChatComposer onSend={onActivate} />,
        properties: [boolean('autoFocus'), boolean('disabled')],
        original: { disabled: false },
        preview: { disabled: true },
        changes: [{ property: 'disabled', from: false, to: true }],
        read: (root) => ({ disabled: root.querySelector('textarea')!.disabled }),
        bound: {},
        excluded: ['mentionCandidates', 'resolveMentionCandidates', 'onSend', 'buildAvatarUrl', 'labels'],
    },
    {
        name: 'a TypingIndicator', component: 'TypingIndicator',
        render: () => <TypingIndicator authors={typingAuthors} label='Example label' />,
        properties: [string('label')],
        original: { label: 'Example label' },
        preview: { label: 'Preview label' },
        changes: [{ property: 'label', from: 'Example label', to: 'Preview label' }],
        read: (root) => ({ label: root.querySelector('.chat-typing__label')!.textContent }),
        bound: { authors: typingAuthors },
        excluded: ['authors', 'buildAvatarUrl'],
    },
    {
        name: 'a PersonAvatarCircle', component: 'PersonAvatarCircle',
        render: () => <PersonAvatarCircle userId='user-1' name='Alex' hasAvatar size={32} buildAvatarUrl={avatarUrl} />,
        properties: [number('size'), options('ownerType', ['Users', 'Personas', 'Agents']), options('avatarSize', ['Small', 'Medium'])],
        original: { width: '32px', src: '/Users/Small.png' },
        preview: { width: '48px', src: '/Agents/Medium.png' },
        changes: [
            { property: 'size', from: 32, to: 48 },
            { property: 'ownerType', from: 'Users', to: 'Agents' },
            { property: 'avatarSize', from: 'Small', to: 'Medium' },
        ],
        read: (root) => ({ width: root.style.width, src: root.querySelector('img')?.getAttribute('src') }),
        bound: { userId: 'user-1', name: 'Alex', hasAvatar: true },
        excluded: ['userId', 'name', 'hasAvatar', 'version', 'buildAvatarUrl'],
    },
    {
        name: 'a ChatMessageBubble', component: 'ChatMessageBubble',
        render: () => <ChatMessageBubble message={message} showAuthor showTimestamp formattedTimestamp='Just now' />,
        properties: [boolean('showAuthor'), boolean('showTimestamp')],
        original: { continuation: false, timestamp: true },
        preview: { continuation: true, timestamp: false },
        changes: [{ property: 'showAuthor', from: true, to: false }, { property: 'showTimestamp', from: true, to: false }],
        read: (root) => ({
            continuation: root.classList.contains('chat-bubble--continuation'),
            timestamp: root.querySelector('.chat-bubble-time') !== null,
        }),
        bound: { message, formattedTimestamp: 'Just now' },
        excluded: ['message', 'formattedTimestamp', 'currentUserId', 'onReact', 'onQuickReply', 'onAct', 'buildAvatarUrl', 'labels'],
    },
    {
        name: 'a ChatSidebar', component: 'ChatSidebar',
        render: () => <ChatSidebar {...(sidebarProps as unknown as React.ComponentProps<typeof ChatSidebar>)} />,
        properties: [options('position', ['left', 'right']), string('width'), boolean('modal')],
        original: { position: 'right', width: '24rem' },
        preview: { position: 'left', width: '30rem' },
        changes: [{ property: 'position', from: 'right', to: 'left' }, { property: 'width', from: '24rem', to: '30rem' }],
        read: (root) => ({ position: root.dataset.position, width: root.style.width }),
        bound: { open: true, topics, messages },
        excluded: ['open', 'onClose', 'topics', 'messages', 'topicsStatus', 'messagesStatus', 'selectedTopicId', 'onSendMessage', 'labels', 'pt'],
    },
    {
        name: 'a Canvas', component: 'Canvas',
        render: () => <Canvas showControls />,
        properties: [
            number('minZoom'), number('maxZoom'), boolean('showControls'), boolean('showMinimap'), number('minimapWorldWidth'),
            number('minimapWorldHeight'), options('controlsPlacement', ['bottom-left', 'bottom-right']), string('helpTitle'),
            boolean('controlsFollowViewportInsets'), boolean('disableControlsGlass'),
        ],
        original: { controls: true },
        preview: { controls: false },
        changes: [{ property: 'showControls', from: true, to: false }],
        read: (root) => ({ controls: root.querySelector('button') !== null }),
        bound: { showControls: true },
        excluded: ['initialZoom', 'initialPan', 'items', 'children', 'renderItem', 'onReady', 'onTransformChange', 'readOnly', 'backgroundDragPans', 'captureAttributes', 'controlsLabels'],
    },
    {
        name: 'a CanvasMinimap', component: 'CanvasMinimap',
        render: () => <CanvasMinimap items={minimapItems} worldWidth={4000} worldHeight={3000} />,
        properties: [number('worldWidth'), number('worldHeight')],
        original: { left: '45px' },
        preview: { left: '90px' },
        changes: [{ property: 'worldWidth', from: 4000, to: 2000 }],
        read: (root) => ({ left: root.querySelector<HTMLElement>('.canvas-minimap-item')!.style.left }),
        bound: { items: minimapItems },
        excluded: ['items', 'onRequestPan'],
    },
    {
        name: 'an ObjectNavigationalBar', component: 'ObjectNavigationalBar',
        render: (onActivate) => <ObjectNavigationalBar navigationPath={navigationPath} onNavigate={onActivate} backLabel='Example back' />,
        properties: [string('backLabel')],
        original: { backLabel: 'Example back' },
        preview: { backLabel: 'Preview back' },
        changes: [{ property: 'backLabel', from: 'Example back', to: 'Preview back' }],
        read: (root) => ({ backLabel: root.querySelector('button')!.getAttribute('aria-label') }),
        bound: { navigationPath },
        excluded: ['navigationPath', 'onNavigate', 'className'],
    },
];

for (const { name, component, render, properties, original, preview, changes, read, bound, excluded } of cases) {
    describe(`when previewing ${name} presentation`, () => {
        let screen: ScreenInTheDom;
        const onActivate = vi.fn();
        const rootOf = () => document.querySelector<HTMLElement>(`[data-cratis-component="${component}"]`)!;
        beforeEach(async () => {
            // SAFETY: jsdom has no layout engine, so scrollIntoView is a test-only stub absent from its typings.
            (Element.prototype as unknown as { scrollIntoView?: () => void }).scrollIntoView ??= () => undefined;
            screen = await mountScreen(<CratisComponentsProvider>{render(onActivate)}</CratisComponentsProvider>);
        });

        afterEach(async () => {
            onActivate.mockClear();
            await unmountScreen(screen);
        });

        it('should list the described presentation properties of the picked component', () => {
            const listed = describeComponentElement(rootOf()).presentationProperties
                .map(({ name: property, type, values }) => ({ name: property, type, ...(values ? { values } : {}) }));
            expect(listed).to.deep.equal(properties);
            expect(rootOf().dataset.cratisComponentInstance).to.be.a('string').and.not.equal('');
        });

        it('should not describe data, content or behavior props', () => {
            const names = describeComponentElement(rootOf()).presentationProperties.map(({ name: property }) => property);
            expect(names.filter((property) => excluded.includes(property))).to.deep.equal([]);
        });

        it('should change the rendered component while previewing and keep the other props untouched', async () => {
            const registered = registeredComponentFor(rootOf())!.props;
            await act(async () => { previewPresentationChanges(rootOf(), changes); });
            expect(read(rootOf())).to.deep.include(preview);
            expect(registeredComponentFor(rootOf())!.props).to.equal(registered);
            expect(registeredComponentFor(rootOf())!.props).to.deep.include(bound);
            expect(onActivate.mock.calls).to.have.length(0);
        });

        it('should restore the original presentation when the preview ends', async () => {
            let revert!: () => void;
            await act(async () => { revert = previewPresentationChanges(rootOf(), changes); });
            await act(async () => { revert(); revert(); });
            expect(read(rootOf())).to.deep.include(original);
        });
    });
}
