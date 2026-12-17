/** Units still missing for the level change (0 = enough, or the balance is not known yet). The server's refusal counts even when the held balance looks enough. */
export function describeLevelShortfall(costUnits: number, balanceUnits: number | null, isRefusedAsShort: boolean): number {
  const held = balanceUnits ?? 0;
  if (balanceUnits !== null && balanceUnits < costUnits) return costUnits - balanceUnits;
  return isRefusedAsShort ? Math.max(1, costUnits - held) : 0;
}
