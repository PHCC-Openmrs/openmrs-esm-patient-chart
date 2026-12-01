import { type NursingFormSection } from '../constants';
import { type NursingRecord } from './types';

/** Appends a unit to a label, e.g. `Spirometry (g)`, skipping the parentheses when there is no unit. */
export function withUnit(label: string, unit: string | null | undefined): string {
  return unit ? `${label} (${unit})` : label;
}

/** The nursing procedures, each recorded as a drug (coded) plus the quantity given. */
export const nursingProcedures = ['imInjection', 'ivInjection', 'oral', 'nebulization'] as const;
export type NursingProcedure = (typeof nursingProcedures)[number];

/** Fields whose obs hold a number rather than text. */
export const numericFields: ReadonlySet<string> = new Set([
  'spirometry',
  'monofilament',
  ...nursingProcedures.map((procedure) => `${procedure}Qty`),
]);

/** Fields whose obs hold a coded answer, which the form edits by concept uuid. */
export const codedFields: ReadonlySet<string> = new Set(nursingProcedures.map((procedure) => `${procedure}Drug`));

/** How a procedure reads in a table: `Hyoscine × 2`, or the older free-text answer when there is no drug. */
export function formatProcedure(drug?: string, quantity?: number, legacyText?: string): string | undefined {
  if (drug) {
    return quantity != null && !Number.isNaN(quantity) ? `${drug} × ${quantity}` : drug;
  }
  return legacyText || undefined;
}

/** The drug and quantity given for a procedure, or the older free-text answer recorded before them. */
export function procedureText(record: NursingRecord, procedure: NursingProcedure): string | undefined {
  return formatProcedure(record[`${procedure}Drug`], record[`${procedure}Qty`], record[procedure]);
}

/** Whether a nursing record holds anything for the Dressing and Other Measures card. */
export function hasDressingContent(record: NursingRecord): boolean {
  return (
    Boolean(record.typeOfWound) ||
    record.ointments.length > 0 ||
    Boolean(record.dressingGeneralNotes) ||
    Boolean(record.ecgImage) ||
    record.spirometry != null ||
    record.monofilament != null
  );
}

/** Whether a nursing record holds anything for the Nursing Procedures card. */
export function hasProceduresContent(record: NursingRecord): boolean {
  return nursingProcedures.some((procedure) => Boolean(procedureText(record, procedure)));
}

/**
 * Whether a record also holds data for the *other* card than `section`. Records saved before the
 * two cards had separate forms can hold both in one encounter, and deleting that encounter from
 * either card removes both.
 */
export function hasOtherSectionContent(record: NursingRecord, section: NursingFormSection): boolean {
  return section === 'dressing' ? hasProceduresContent(record) : hasDressingContent(record);
}
