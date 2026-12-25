import { editorContentSchema, type EditorContentValues } from '@/features/editor/editorSchema';
import type { AiSuggestion } from '@/features/ai/api';

export interface ApplySuggestionResult {
  nextContent: EditorContentValues | null;
  error: string | null;
}

/**
 * Immutably apply a user-approved AI suggestion and validate against the canonical schema.
 * Never mutates input content in place.
 */
export function applyAiSuggestionToContent(
  content: EditorContentValues,
  suggestion: AiSuggestion,
  finalText: string,
): ApplySuggestionResult {
  const cleaned = finalText.trim();
  if (!cleaned) {
    return { nextContent: null, error: 'Proposed text cannot be empty.' };
  }

  let candidate: EditorContentValues | null = null;

  if (suggestion.target_section === 'summary' && suggestion.field === 'text') {
    candidate = {
      ...content,
      summary: { ...content.summary, text: cleaned },
    };
  } else if (suggestion.target_section === 'workExperience' && suggestion.entry_id) {
    const idx = content.workExperience.findIndex((item) => item.id === suggestion.entry_id);
    if (idx === -1) {
      return { nextContent: null, error: 'The target work experience entry no longer exists.' };
    }
    const target = content.workExperience[idx]!;
    let updatedEntry = target;
    if (suggestion.field === 'summary') {
      updatedEntry = { ...target, summary: cleaned };
    } else if (
      suggestion.field === 'highlight' &&
      suggestion.highlight_index !== null &&
      suggestion.highlight_index >= 0 &&
      suggestion.highlight_index < target.highlights.length
    ) {
      const nextHighlights = [...target.highlights];
      nextHighlights[suggestion.highlight_index] = cleaned;
      updatedEntry = { ...target, highlights: nextHighlights };
    } else {
      return { nextContent: null, error: 'Target field is no longer available in this entry.' };
    }
    const nextWork = [...content.workExperience];
    nextWork[idx] = updatedEntry;
    candidate = { ...content, workExperience: nextWork };
  } else if (suggestion.target_section === 'internships' && suggestion.entry_id) {
    const idx = content.internships.findIndex((item) => item.id === suggestion.entry_id);
    if (idx === -1) {
      return { nextContent: null, error: 'The target internship entry no longer exists.' };
    }
    const target = content.internships[idx]!;
    let updatedEntry = target;
    if (suggestion.field === 'summary') {
      updatedEntry = { ...target, summary: cleaned };
    } else if (
      suggestion.field === 'highlight' &&
      suggestion.highlight_index !== null &&
      suggestion.highlight_index >= 0 &&
      suggestion.highlight_index < target.highlights.length
    ) {
      const nextHighlights = [...target.highlights];
      nextHighlights[suggestion.highlight_index] = cleaned;
      updatedEntry = { ...target, highlights: nextHighlights };
    } else {
      return { nextContent: null, error: 'Target field is no longer available in this entry.' };
    }
    const nextInternships = [...content.internships];
    nextInternships[idx] = updatedEntry;
    candidate = { ...content, internships: nextInternships };
  } else if (suggestion.target_section === 'projects' && suggestion.entry_id) {
    const idx = content.projects.findIndex((item) => item.id === suggestion.entry_id);
    if (idx === -1) {
      return { nextContent: null, error: 'The target project entry no longer exists.' };
    }
    const target = content.projects[idx]!;
    let updatedEntry = target;
    if (suggestion.field === 'description') {
      updatedEntry = { ...target, description: cleaned };
    } else if (
      suggestion.field === 'highlight' &&
      suggestion.highlight_index !== null &&
      suggestion.highlight_index >= 0 &&
      suggestion.highlight_index < target.highlights.length
    ) {
      const nextHighlights = [...target.highlights];
      nextHighlights[suggestion.highlight_index] = cleaned;
      updatedEntry = { ...target, highlights: nextHighlights };
    } else {
      return { nextContent: null, error: 'Target field is no longer available in this entry.' };
    }
    const nextProjects = [...content.projects];
    nextProjects[idx] = updatedEntry;
    candidate = { ...content, projects: nextProjects };
  } else if (
    suggestion.target_section === 'skills' &&
    suggestion.entry_id &&
    suggestion.field === 'items'
  ) {
    const idx = content.skills.findIndex((item) => item.id === suggestion.entry_id);
    if (idx === -1) {
      return { nextContent: null, error: 'The target skill group no longer exists.' };
    }
    const parsedItems = cleaned
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    if (parsedItems.length === 0) {
      return { nextContent: null, error: 'Skill list must contain at least one skill.' };
    }
    const nextSkills = [...content.skills];
    nextSkills[idx] = { ...content.skills[idx]!, items: parsedItems };
    candidate = { ...content, skills: nextSkills };
  } else {
    return { nextContent: null, error: 'Unsupported suggestion target.' };
  }

  const parsed = editorContentSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      nextContent: null,
      error: 'Applying this edit would violate resume schema validation.',
    };
  }

  return { nextContent: parsed.data, error: null };
}
