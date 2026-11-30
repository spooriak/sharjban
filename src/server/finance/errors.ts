export class FinanceError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = "FinanceError";
  }
}
