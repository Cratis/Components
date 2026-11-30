import { Dropdown as Select, type DropdownChangeEvent as LegacyChange } from '@cratis/components/Dropdown';
import type * as DropdownTypes from '@cratis/components/Dropdown';
import * as Fields from '@cratis/components/CommandForm';
import { CheckboxField as Check } from '@cratis/components/CommandForm/fields';

export const FieldsView = () => (
    <>
        <Select onChange={(value) => consume(value)} />
        <Fields.InputTextField onChange={(event) => consume(event.target.value)} />
        <Fields.NumberField onChange={(event: React.ChangeEvent<HTMLInputElement>) => consume(event.currentTarget.valueAsNumber)} />
        <Check onChange={({ target: { checked } }) => consume(checked)} />
        <Check onValueChange={(value) => consume(value)} />
        <Select onChange={(value) => consume(value)} />
    </>
);
