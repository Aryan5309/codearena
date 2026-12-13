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

/**
 * Classifies an API/network failure for Problem Workspace actions.
 */
export function classifyWorkspaceApiError(error, fallbackMessage) {
  const status = error?.response?.status ?? null;
  const serverMessage = error?.response?.data?.message;

  if (status === 503) {
    return {
      kind: 'service_unavailable',
      status: 503,
      title: 'Execution Sandbox Unavailable',
      message:
        serverMessage ||
        'Code execution is temporarily unavailable. Real sandbox execution is not enabled right now.',
    };
  }
  if (status === 401) {
    return {
      kind: 'unauthorized',
      status: 401,
      title: 'Authentication Required',
      message: 'Please sign in to run code, submit solutions, or view submission history.',
    };
  }
  if (status === 404) {
    return {
      kind: 'not_found',
      status: 404,
      title: 'Problem Not Found',
      message: serverMessage || 'This problem could not be found or is not published.',
    };
  }
  if (status === 400) {
    return {
      kind: 'validation_error',
      status: 400,
      title: 'Invalid Submission Request',
      message: serverMessage || 'Please check your language and source code before submitting.',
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
        title: 'Execution Request Timed Out',
        message:
          'Waiting for a verdict took too long. Do not re-submit immediately — check the Submissions tab in a few seconds before retrying.',
      };
    }
    return {
      kind: 'network_error',
      status: null,
      title: 'Network Error',
      message: 'Unable to reach the CodeArena server. Ensure the backend is running and try again.',
    };
  }
  return {
    kind: 'server_error',
    status,
    title: 'Request Failed',
    message: serverMessage || fallbackMessage,
  };
}
