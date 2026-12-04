export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public data?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (what = 'Resource') => new AppError(404, `${what} not found`, 'NOT_FOUND');
export const conflict = (message: string, code = 'CONFLICT', data?: unknown) =>
  new AppError(409, message, code, data);
export const unauthorized = () => new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
