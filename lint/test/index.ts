// The test data that colocated tests in src/ may use. The black-box tests in this folder import
// their helpers directly.
export { fixture } from './fixtures';
export { SCHEMA_HINT_CASES, type SchemaHintCase } from './schema-hint-cases';
export {
  WELL_FORMEDNESS_HINT_CASES,
  type WellFormednessHintCase,
} from './well-formedness-hint-cases';
