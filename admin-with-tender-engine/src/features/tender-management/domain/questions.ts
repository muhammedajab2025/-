import { GeneralQuestionDefinition, ProjectType, ScopeId } from '../types/domain';
import {
  QUESTION_VISIBILITY_RULES,
  getApplicableQuestions,
} from './visibilityRules';

/**
 * Re-exported from the single independent visibilityRules data module
 * so all callers share one unified source of truth without duplication.
 */
export const GENERAL_QUESTIONS: ReadonlyArray<GeneralQuestionDefinition> =
  QUESTION_VISIBILITY_RULES;

export function getQuestionsForScopes(
  activeScopes: ReadonlyArray<ScopeId>,
  projectType: ProjectType = 'villas'
): GeneralQuestionDefinition[] {
  return getApplicableQuestions(activeScopes, projectType);
}
