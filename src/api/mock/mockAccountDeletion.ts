import type { MockState, MockUser } from './mockState';

/** Removes an account and everything of its own, as reviewer-api does when an account is deleted. */
export function deleteMockAccount(state: MockState, user: MockUser): void {
  state.users = state.users.filter((candidate) => candidate.id !== user.id);
  state.transactions = state.transactions.filter((row) => row.userId !== user.id);
  state.storePurchases = state.storePurchases.filter((purchase) => purchase.userId !== user.id);
  state.transfers = state.transfers.filter((transfer) => transfer.senderId !== user.id);
  state.transferChecks = state.transferChecks.filter((check) => check.userId !== user.id);
  for (const [token, userId] of Object.entries(state.tokens)) if (userId === user.id) delete state.tokens[token];
}
