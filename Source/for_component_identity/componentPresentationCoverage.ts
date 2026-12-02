// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/**
 * How each identity-marked component satisfies the presentation-descriptor rule: the component
 * picker lists the props its root's `describeComponent` descriptor declares.
 *
 * - `described`: a `describeComponent<Props>('<Name>'` descriptor exists in production source.
 * - `delegatesTo`: the root carries another component's marker, so that component's descriptor is
 *   what the picker shows; the target must itself be `described`.
 * - `notApplicable`: the component has no presentation props; the reason is recorded.
 * - `pending`: not classified yet. This list only shrinks: a component that gains a descriptor
 *   must move to `described`, and a new marked component can never be added here.
 */
export type ComponentPresentationCoverage =
    | { described: true }
    | { delegatesTo: string }
    | { notApplicable: string }
    | { pending: true };

export const componentPresentationCoverage: Readonly<Record<string, ComponentPresentationCoverage>> = {
    ActionMenubar: { described: true },
    Avatar: { described: true },
    Badge: { described: true },
    Breadcrumbs: { described: true },
    Button: { described: true },
    CalendarField: { delegatesTo: 'DatePickerInput' },
    Canvas: { described: true },
    CanvasMinimap: { described: true },
    ChatComposer: { described: true },
    ChatConversation: { pending: true },
    ChatMessageBody: { pending: true },
    ChatMessageBubble: { described: true },
    ChatSidebar: { described: true },
    ChatTopicList: { pending: true },
    Checkbox: { described: true },
    CheckboxField: { described: true },
    CheckboxListFilter: { described: true },
    Chip: { described: true },
    ChipsField: { described: true },
    ColorPickerField: { described: true },
    ColumnFilterMenu: { pending: true },
    ComboBox: { described: true },
    CommandStepper: { described: true },
    DataPage: { pending: true },
    DataTableCore: { pending: true },
    DatePickerInput: { described: true },
    Dialog: { described: true },
    Dropdown: { described: true },
    EmojiPicker: { pending: true },
    EventsView: { pending: true },
    FailedReply: { pending: true },
    FilterPanel: { described: true },
    FloatingToolbar: { described: true },
    FormElement: { notApplicable: 'Its props are ReactNode content (icon, children) with nothing to preview.' },
    GlyphMenu: { described: true },
    IconButton: { described: true },
    IconPicker: { described: true },
    InputTextField: { described: true },
    MarkdownEditor: { described: true },
    MentionSuggestions: { pending: true },
    Menu: { described: true },
    MenuItem: { described: true },
    Message: { described: true },
    MessageReactions: { pending: true },
    NumberField: { described: true },
    NumberInput: { described: true },
    NumberInputField: { delegatesTo: 'NumberInput' },
    NumericInput: { described: true },
    ObjectContentEditor: { notApplicable: 'Its only presentation-like prop is editMode, a read/edit mode the host binds to its own save flow; the rest is data (object, schema, timestamp) and callbacks.' },
    ObjectNavigationalBar: { described: true },
    OrderedItemEditor: { pending: true },
    Page: { described: true },
    PasswordField: { described: true },
    PersonAvatarCircle: { described: true },
    PivotViewer: { pending: true },
    PresentationPropertyEditor: { notApplicable: 'Picker chrome: the editor for picked presentation properties; describing its own presentation is not a meaningful pick target.' },
    ProgressBar: { described: true },
    ProgressSpinner: { described: true },
    PropertyControls: { pending: true },
    PropertyTypeGlyph: { pending: true },
    Radio: { described: true },
    RadioButtonField: { described: true },
    RadioGroupField: { described: true },
    RangeHistogramFilter: { described: true },
    RatingField: { described: true },
    ReactionPicker: { pending: true },
    Region: { pending: true },
    SchemaEditor: { described: true },
    Skeleton: { described: true },
    SliderField: { described: true },
    Surface: { described: true },
    Switch: { described: true },
    TablePaginator: { notApplicable: 'Its props are page/record counts and callbacks (data and state) plus pageLinks, a boolean-or-object union, and ariaLabels, an object; none is a plain presentation value.' },
    Tabs: { described: true },
    Tag: { described: true },
    TagGroup: { described: true },
    TextArea: { described: true },
    TextAreaField: { described: true },
    TextInput: { described: true },
    Toaster: { described: true },
    ToggleGroup: { described: true },
    ToggleSwitchField: { described: true },
    Toolbar: { described: true },
    ToolbarButton: { described: true },
    ToolbarFanOutItem: { described: true },
    ToolbarFolder: { described: true },
    ToolbarGroup: { described: true },
    ToolbarLayout: { described: true },
    ToolbarSection: { described: true },
    ToolbarSeparator: { described: true },
    TypingIndicator: { described: true },
};
