export enum Role { PATRON = 'PATRON', LIBRARIAN = 'LIBRARIAN' }
export enum BorrowStatus { REQUESTED = 'REQUESTED', APPROVED = 'APPROVED', REJECTED = 'REJECTED', BORROWED = 'BORROWED', RETURNED = 'RETURNED' }
export enum BookingStatus { PENDING = 'PENDING', CONFIRMED = 'CONFIRMED', CANCELLED = 'CANCELLED' }
export const ACTIVE_BORROW_STATUSES = [BorrowStatus.REQUESTED, BorrowStatus.APPROVED, BorrowStatus.BORROWED];
export const publicUser = (user: any) => ({ id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt });