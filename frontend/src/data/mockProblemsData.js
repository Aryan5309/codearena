/**
 * Mock problem specifications and multi-language starter templates.
 * Structured to match future Spring Boot ProblemDetail DTO responses.
 */

export const SUPPORTED_LANGUAGES = [
  { id: 'java', label: 'Java 21' },
  { id: 'python', label: 'Python 3' },
  { id: 'cpp', label: 'C++' },
  { id: 'c', label: 'C' },
  { id: 'javascript', label: 'JavaScript' },
];

export const MOCK_PROBLEMS = {
  '104': {
    id: '104',
    subject: 'Java Programming',
    category: 'Classes & Objects',
    title: 'Implement BankAccount Class',
    difficulty: 'Easy',
    xp: 10,
    description:
      'Create a BankAccount model supporting an accountNumber, accountHolder, and initialBalance. Implement deposit(amount) to add positive deposits and withdraw(amount) to deduct funds only when sufficient balance is available.',
    constraints: [
      'accountNumber and accountHolder are non-empty strings.',
      '0 <= initialBalance <= 1,000,000',
      'Ignore non-positive amounts in deposit() and withdraw().',
      'Time limit: 2.0 seconds per test suite.',
    ],
    inputFormat:
      'Line 1: accountNumber, accountHolder, initialBalance\nLine 2: depositAmount, withdrawAmount',
    outputFormat:
      'Print the final balance formatted to two decimal places.',
    sampleCases: [
      {
        id: 'case-1',
        label: 'Case 1',
        input: 'AC-1042 Rohan 1000.00\ndeposit 500.00\nwithdraw 250.00',
        expectedOutput: '1250.00',
      },
      {
        id: 'case-2',
        label: 'Case 2',
        input: 'AC-2091 Ananya 400.00\nwithdraw 600.00\ndeposit 100.00',
        expectedOutput: '500.00',
      },
    ],
    starterCode: {
      java: `public class BankAccount {
    private String accountNumber;
    private String accountHolder;
    private double balance;

    public BankAccount(String accountNumber, String accountHolder, double initialBalance) {
        this.accountNumber = accountNumber;
        this.accountHolder = accountHolder;
        this.balance = initialBalance;
    }

    public void deposit(double amount) {
        if (amount > 0) {
            balance += amount;
        }
    }

    public boolean withdraw(double amount) {
        if (amount > 0 && amount <= balance) {
            balance -= amount;
            return true;
        }
        return false;
    }

    public double getBalance() {
        return balance;
    }
}`,
      python: `class BankAccount:
    def __init__(self, account_number: str, account_holder: str, initial_balance: float):
        self.account_number = account_number
        self.account_holder = account_holder
        self.balance = initial_balance

    def deposit(self, amount: float) -> None:
        if amount > 0:
            self.balance += amount

    def withdraw(self, amount: float) -> bool:
        if 0 < amount <= self.balance:
            self.balance -= amount
            return True
        return False
`,
      cpp: `#include <string>

class BankAccount {
private:
    std::string accountNumber;
    std::string accountHolder;
    double balance;

public:
    BankAccount(std::string num, std::string holder, double initialBalance)
        : accountNumber(num), accountHolder(holder), balance(initialBalance) {}

    void deposit(double amount) {
        if (amount > 0) balance += amount;
    }

    bool withdraw(double amount) {
        if (amount > 0 && amount <= balance) {
            balance -= amount;
            return true;
        }
        return false;
    }
};`,
      c: `#include <stdbool.h>

typedef struct {
    const char *accountNumber;
    const char *accountHolder;
    double balance;
} BankAccount;

void deposit(BankAccount *acc, double amount) {
    if (amount > 0) acc->balance += amount;
}

bool withdraw(BankAccount *acc, double amount) {
    if (amount > 0 && amount <= acc->balance) {
        acc->balance -= amount;
        return true;
    }
    return false;
}`,
      javascript: `class BankAccount {
  constructor(accountNumber, accountHolder, initialBalance) {
    this.accountNumber = accountNumber;
    this.accountHolder = accountHolder;
    this.balance = initialBalance;
  }

  deposit(amount) {
    if (amount > 0) {
      this.balance += amount;
    }
  }

  withdraw(amount) {
    if (amount > 0 && amount <= this.balance) {
      this.balance -= amount;
      return true;
    }
    return false;
  }
}`,
    },
  },
};

export function getProblemById(problemId) {
  return MOCK_PROBLEMS[problemId] || MOCK_PROBLEMS['104'];
}
