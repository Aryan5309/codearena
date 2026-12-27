/**
 * Public site metadata configurable via Vite build-time environment variables.
 * Never store backend secrets, tokens, or credentials in VITE_ variables.
 * Unknown legal owner / jurisdiction values remain unset (null) unless supplied by the owner.
 */
function trimEnv(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export const SITE_CONFIG = {
  maintainerEmail: trimEnv(import.meta.env.VITE_MAINTAINER_EMAIL) || 'aryansingh12706@gmail.com',
  maintainerName: trimEnv(import.meta.env.VITE_MAINTAINER_NAME) || null,
  governingJurisdiction: trimEnv(import.meta.env.VITE_GOVERNING_JURISDICTION) || null,
  repositoryUrl:
    trimEnv(import.meta.env.VITE_REPOSITORY_URL) || 'https://github.com/Aryan5309/codearena',
  issuesUrl:
    trimEnv(import.meta.env.VITE_ISSUES_URL) || 'https://github.com/Aryan5309/codearena/issues',
};
