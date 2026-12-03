// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ComponentsCatalog } from '../Localization/ComponentsCatalog';
import { formatComponentsMessage } from '../Localization/formatComponentsMessage';
import type { SchemaEditorLabels } from './SchemaEditorLabels';

/** Catalog labels with built-in English fallback. */
export const schemaEditorLabelsFor = (catalog?: ComponentsCatalog): Required<SchemaEditorLabels> => ({
    edit: formatComponentsMessage(catalog, 'components.schemaEditor.edit'),
    save: formatComponentsMessage(catalog, 'components.schemaEditor.save'),
    cancel: formatComponentsMessage(catalog, 'components.schemaEditor.cancel'),
    addProperty: formatComponentsMessage(catalog, 'components.schemaEditor.addProperty'),
    actions: formatComponentsMessage(catalog, 'components.schemaEditor.actions'),
    navigateBack: formatComponentsMessage(catalog, 'components.schemaEditor.navigateBack'),
    emptyMessage: formatComponentsMessage(catalog, 'components.schemaEditor.emptyMessage'),
    navigateToItemDefinition: formatComponentsMessage(catalog, 'components.schemaEditor.navigateToItemDefinition'),
    navigateToProperties: formatComponentsMessage(catalog, 'components.schemaEditor.navigateToProperties'),
    propertyName: formatComponentsMessage(catalog, 'components.schemaEditor.propertyName'),
    propertyType: formatComponentsMessage(catalog, 'components.schemaEditor.propertyType'),
    arrayItemType: formatComponentsMessage(catalog, 'components.schemaEditor.arrayItemType'),
    deleteProperty: formatComponentsMessage(catalog, 'components.schemaEditor.deleteProperty'),
    invalidJson: formatComponentsMessage(catalog, 'components.schemaEditor.invalidJson'),
    schema: formatComponentsMessage(catalog, 'components.schemaEditor.schema'),
    addPropertyTo: (propertyName) => formatComponentsMessage(catalog, 'components.schemaEditor.addPropertyTo', { propertyName }),
    nestedProperties: (propertyName) => formatComponentsMessage(catalog, 'components.schemaEditor.nestedProperties', { propertyName }),
    propertyNameFor: (propertyName) => formatComponentsMessage(catalog, 'components.schemaEditor.propertyNameFor', { propertyName }),
    renameHint: formatComponentsMessage(catalog, 'components.schemaEditor.renameHint'),
    deletePropertyFor: (propertyName) => formatComponentsMessage(catalog, 'components.schemaEditor.deletePropertyFor', { propertyName }),
    changeType: (propertyName, typeName) => formatComponentsMessage(catalog, 'components.schemaEditor.changeType', { propertyName, typeName }),
    propertyTypes: formatComponentsMessage(catalog, 'components.schemaEditor.propertyTypes'),
    concepts: formatComponentsMessage(catalog, 'components.schemaEditor.concepts'),
    noConcepts: formatComponentsMessage(catalog, 'components.schemaEditor.noConcepts'),
    required: formatComponentsMessage(catalog, 'components.schemaEditor.required'),
    requiredProperty: (propertyName) => formatComponentsMessage(catalog, 'components.schemaEditor.requiredProperty', { propertyName }),
    requiredHelp: formatComponentsMessage(catalog, 'components.schemaEditor.requiredHelp'),
    keyProperty: (propertyName) => formatComponentsMessage(catalog, 'components.schemaEditor.keyProperty', { propertyName }),
    setAsKey: formatComponentsMessage(catalog, 'components.schemaEditor.setAsKey'),
    isKey: formatComponentsMessage(catalog, 'components.schemaEditor.isKey'),
    generatedProperty: (propertyName) => formatComponentsMessage(catalog, 'components.schemaEditor.generatedProperty', { propertyName }),
    setAsGenerated: formatComponentsMessage(catalog, 'components.schemaEditor.setAsGenerated'),
    isGenerated: formatComponentsMessage(catalog, 'components.schemaEditor.isGenerated'),
    keyColumn: formatComponentsMessage(catalog, 'components.schemaEditor.keyColumn'),
    requiredColumn: formatComponentsMessage(catalog, 'components.schemaEditor.requiredColumn'),
    protectedProperty: formatComponentsMessage(catalog, 'components.schemaEditor.protectedProperty'),
    nameRequired: formatComponentsMessage(catalog, 'components.schemaEditor.nameRequired'),
    nameReserved: (name) => formatComponentsMessage(catalog, 'components.schemaEditor.nameReserved', { name }),
    nameDuplicate: (name) => formatComponentsMessage(catalog, 'components.schemaEditor.nameDuplicate', { name }),
    typeString: formatComponentsMessage(catalog, 'components.schemaEditor.typeString'),
    typeNumber: formatComponentsMessage(catalog, 'components.schemaEditor.typeNumber'),
    typeBoolean: formatComponentsMessage(catalog, 'components.schemaEditor.typeBoolean'),
    typeDate: formatComponentsMessage(catalog, 'components.schemaEditor.typeDate'),
    typeTime: formatComponentsMessage(catalog, 'components.schemaEditor.typeTime'),
    typeUniqueIdentifier: formatComponentsMessage(catalog, 'components.schemaEditor.typeUniqueIdentifier'),
    typeStringArray: formatComponentsMessage(catalog, 'components.schemaEditor.typeStringArray'),
    typeNumberArray: formatComponentsMessage(catalog, 'components.schemaEditor.typeNumberArray'),
    typeObject: formatComponentsMessage(catalog, 'components.schemaEditor.typeObject'),
    typeObjectArray: formatComponentsMessage(catalog, 'components.schemaEditor.typeObjectArray'),
});

export const completeSchemaEditorLabels = schemaEditorLabelsFor();

/**
 * English defaults for {@link SchemaEditorLabels}. The labels added for the tree layout and the capabilities are
 * optional on the type, and are present here with their English text.
 */
export const defaultSchemaEditorLabels: SchemaEditorLabels = completeSchemaEditorLabels;
