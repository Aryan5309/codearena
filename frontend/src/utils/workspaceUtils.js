export const WORKSPACE_LANGUAGES = [
  { id: 'java', label: 'Java 21' },
  { id: 'python', label: 'Python 3' },
  { id: 'cpp', label: 'C++' },
  { id: 'c', label: 'C' },
  { id: 'javascript', label: 'JavaScript' },
];

export const DEFAULT_STARTER_CODE = {
  java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        // Write your solution reading from System.in and printing to System.out
    }
}
`,
  python: `import sys

def solve():
    data = sys.stdin.read().strip().split()
    # Write your solution and print output to stdout

if __name__ == "__main__":
    solve()
`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    // Write your solution here
    return 0;
}
`,
  c: `#include <stdio.h>

int main(void) {
    // Write your solution here
    return 0;
}
`,
  javascript: `const fs = require('fs');

const input = fs.readFileSync(0, 'utf8').trim();
// Write your solution and print with console.log
`,
};

export function getStarterCode(language) {
  return DEFAULT_STARTER_CODE[language] || DEFAULT_STARTER_CODE.java;
}

/**
 * Splits a backend constraints string into crisp list items.
 */
export function parseConstraintsList(constraintsText) {
  if (!constraintsText || !constraintsText.trim()) {
    return [];
  }
  return constraintsText
    .split(/[\n;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Normalizes visible sample test cases from ProblemDetailResponse.
 */
export function extractSampleCases(problemDetail) {
  if (!problemDetail) {
    return [];
  }
  if (Array.isArray(problemDetail.sampleTestCases) && problemDetail.sampleTestCases.length > 0) {
    return problemDetail.sampleTestCases.map((tc, index) => ({
      id: tc.id ?? `sample-${index + 1}`,
      orderIndex: tc.orderIndex ?? index + 1,
      label: `Case ${tc.orderIndex ?? index + 1}`,
      inputData: tc.inputData ?? '',
      expectedOutput: tc.expectedOutput ?? '',
    }));
  }
  if (problemDetail.sampleInput != null || problemDetail.sampleOutput != null) {
    return [
      {
        id: 'sample-1',
        orderIndex: 1,
        label: 'Case 1',
        inputData: problemDetail.sampleInput ?? '',
        expectedOutput: problemDetail.sampleOutput ?? '',
      },
    ];
  }
  return [];
}

const VERDICT_META = {
  ACCEPTED: {
    label: 'Accepted',
    badgeClass: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
    tone: 'success',
  },
  WRONG_ANSWER: {
    label: 'Wrong Answer',
    badgeClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
    tone: 'error',
  },
  COMPILATION_ERROR: {
    label: 'Compilation Error',
    badgeClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
    tone: 'warning',
  },
  RUNTIME_ERROR: {
    label: 'Runtime Error',
    badgeClass: 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]',
    tone: 'error',
  },
  TIME_LIMIT_EXCEEDED: {
    label: 'Time Limit Exceeded',
    badgeClass: 'border-[#E4E4E7] bg-[#F4F4F5] text-[#3F3F46]',
    tone: 'neutral',
  },
};

export function getVerdictDisplay(verdict) {
  return (
    VERDICT_META[verdict] || {
      label: verdict || 'Unknown',
      badgeClass: 'border-[#D9D5CB] bg-[#F2EFE7] text-[#20283D]',
      tone: 'neutral',
    }
  );
}

/**
 * Selects the currently visible execution verdict strictly for the active mode,
 * hiding stale previous outcomes while executing or when the latest attempt failed.
 */
export function selectActiveExecutionOutcome({
  executionMode,
  runResult,
  submitResult,
  executionError,
  isExecuting,
}) {
  if (isExecuting || executionError) {
    return null;
  }
  if (executionMode === 'submit') {
    return submitResult ? { type: 'submit', data: submitResult } : null;
  }
  if (executionMode === 'run') {
    return runResult ? { type: 'run', data: runResult } : null;
  }
  return null;
}

const TECHNICAL_JARGON_PATTERN =
  /judge0|mock mode|base_url|api key|onlinecompiler|restclient|spring|sandbox|stack ?trace|exception|http \d{3}/i;

function sanitizeUserErrorMessage(rawMessage, fallbackMessage) {
  if (!rawMessage || typeof rawMessage !== 'string') {
    return fallbackMessage;
  }
  const trimmed = rawMessage.trim();
  if (!trimmed || TECHNICAL_JARGON_PATTERN.test(trimmed)) {
    return fallbackMessage;
  }
  return trimmed;
}

function formatValidationErrorMessage(rawMessage) {
  if (!rawMessage || typeof rawMessage !== 'string') {
    return 'Please make sure you selected a language and wrote valid code before running.';
  }
  const lower = rawMessage.toLowerCase();
  if (lower.includes('must not be blank') || lower.includes('cannot be empty') || lower.includes('empty')) {
    return 'Your code editor cannot be empty. Write your solution before running.';
  }
  if (lower.includes('maximum allowed size') || lower.includes('too large') || lower.includes('length')) {
    return 'Your code is too long. Please shorten it and try again.';
  }
  if (lower.includes('language:') || lower.includes('unsupported language')) {
    return 'The selected programming language is not supported right now. Please choose another language.';
  }
  // Strip Spring field prefix like "sourceCode: ..." if present
  const cleaned = rawMessage.replace(/^[a-zA-Z0-9_]+:\s*/, '').trim();
  return sanitizeUserErrorMessage(
    cleaned,
    'Please check your selected language and code, then try again.',
  );
}

/**
 * Classifies an API/network failure into clear, user-friendly messages for Problem Workspace actions.
 */
export function classifyWorkspaceApiError(error, fallbackMessage) {
  const status = error?.response?.status ?? null;
  const serverMessage = error?.response?.data?.message;

  if (status === 503) {
    return {
      kind: 'service_unavailable',
      status: 503,
      title: 'Code Runner Unavailable',
      message:
        'Live code checking is temporarily turned off or busy right now. Please try again in a few minutes.',
    };
  }
  if (status === 429) {
    return {
      kind: 'rate_limited',
      status: 429,
      title: 'Too Many Attempts',
      message: 'You are running code too quickly. Please wait a few seconds and try again.',
    };
  }
  if (status === 401) {
    return {
      kind: 'unauthorized',
      status: 401,
      title: 'Sign In Required',
      message: 'Please sign in to run your code, submit solutions, or view your past attempts.',
    };
  }
  if (status === 409) {
    return {
      kind: 'conflict',
      status: 409,
      title: 'Submission Conflict',
      message: sanitizeUserErrorMessage(
        serverMessage,
        'This submission key was already used with a different problem, language, or source code. Please try submitting again.',
      ),
    };
  }
  if (status === 404) {
    return {
      kind: 'not_found',
      status: 404,
      title: 'Problem Not Found',
      message: 'This problem is unavailable or no longer listed. Please choose another problem from the catalogue.',
    };
  }
  if (status === 400) {
    return {
      kind: 'validation_error',
      status: 400,
      title: 'Please Check Your Code',
      message: formatValidationErrorMessage(serverMessage),
    };
  }
  if (!error?.response) {
    const isTimeout =
      error?.code === 'ECONNABORTED' ||
      String(error?.message || '').toLowerCase().includes('timeout');
    if (isTimeout) {
      return {
        kind: 'timeout',
        status: null,
        title: 'Code Took Too Long',
        message:
          'Your code took too long to finish checking. Make sure there are no infinite loops, or check the Submissions tab in a few seconds.',
      };
    }
    return {
      kind: 'network_error',
      status: null,
      title: 'Connection Issue',
      message: 'Could not connect to CodeArena right now. Please check your internet connection and try again.',
    };
  }
  return {
    kind: 'server_error',
    status,
    title: 'Could Not Run Code',
    message: sanitizeUserErrorMessage(
      serverMessage,
      fallbackMessage || 'Something went wrong while checking your code. Please try again in a moment.',
    ),
  };
}

/**
 * Pure helper deciding whether a full-submit execution outcome should trigger the
 * centered Accepted celebration modal. Never fires for sample runs, non-Accepted
 * verdicts, or duplicate job/submission IDs.
 */
export function buildAcceptedCelebration(result, { mode, problem, seenIds } = {}) {
  if (mode !== 'submit' || !result || result.verdict !== 'ACCEPTED') {
    return null;
  }
  const dedupeKey =
    result.submissionId != null
      ? `sub:${result.submissionId}`
      : result.submittedAt
        ? `ts:${problem?.slug || result.problemSlug || ''}:${result.submittedAt}`
        : null;
  if (dedupeKey && seenIds && seenIds.has(dedupeKey)) {
    return null;
  }
  return {
    dedupeKey,
    submissionId: result.submissionId ?? null,
    problemSlug: problem?.slug || result.problemSlug || '',
    problemTitle: problem?.title || '',
    language: result.language || '',
    passedCount: result.passedCount ?? 0,
    totalCount: result.totalCount ?? 0,
    executionTimeMs: result.executionTimeMs ?? null,
    memoryUsedKb: result.memoryUsedKb ?? null,
    xpAwarded: result.xpAwarded ?? 0,
    originalXp: result.originalXp ?? null,
    hintsUsed: result.hintsUsed ?? null,
    xpMultiplier: result.xpMultiplier ?? null,
    rewardPolicyVersion: result.rewardPolicyVersion ?? null,
    newlySolved: Boolean(result.newlySolved),
    submittedAt: result.submittedAt ?? null,
  };
}
