export function isAdminUser(user) {
  return Boolean(user && user.role === 'ADMIN');
}

export function slugifyValue(raw = '') {
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function validateAdminProblemForm(form, testCasesCount = 0) {
  const errors = {};
  if (!form.subjectId) {
    errors.subjectId = 'Please choose a subject.';
  }
  if (!form.title || form.title.trim().length < 2) {
    errors.title = 'Problem title must be at least 2 characters.';
  }
  const slug = (form.slug || '').trim();
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    errors.slug = 'Slug may contain only lowercase letters, numbers, and hyphens.';
  }
  if (!['EASY', 'MEDIUM', 'HARD'].includes(form.difficulty)) {
    errors.difficulty = 'Choose EASY, MEDIUM, or HARD.';
  }
  if (!form.statement || form.statement.trim().length < 10) {
    errors.statement = 'Problem statement must be at least 10 characters.';
  }
  const xp = Number(form.xpReward);
  if (!Number.isInteger(xp) || xp < 1 || xp > 1000) {
    errors.xpReward = 'XP reward must be a whole number between 1 and 1000.';
  }
  if (form.published && testCasesCount < 1) {
    errors.published = 'Add at least one test case before publishing this problem.';
  }
  if (Array.isArray(form.hints)) {
    const filledHints = form.hints.filter(
      (h) => (h?.title && h.title.trim().length > 0) || (h?.content && h.content.trim().length > 0),
    );
    if (filledHints.length > 0) {
      filledHints.forEach((h) => {
        const order = h.hintOrder;
        if (!h.title?.trim() || !h.content?.trim()) {
          errors[`hint${order}`] = `Hint ${order} requires both a title and content.`;
        }
      });
      if (form.published && filledHints.length !== 3) {
        errors.hints =
          'Provide all 3 progressive hints (Conceptual, Approach, Implementation) or leave all empty before publishing.';
      }
    }
  }
  return errors;
}

export function validateTestCaseInput(tc) {
  if (!tc || tc.inputData == null || String(tc.inputData).length === 0) {
    return 'Test case input cannot be empty (use whitespace/newline if blank input is intentional).';
  }
  if (tc.expectedOutput == null || String(tc.expectedOutput).trim().length === 0) {
    return 'Expected output is required.';
  }
  return '';
}

export function formatAdminDate(isoString) {
  if (!isoString) return '--';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
