export function routeFleetCapacity(encodedCount, approvedLimit) {
  const known = Number.isInteger(approvedLimit) && approvedLimit >= 0
  return {
    known,
    remaining: known ? Math.max(0, approvedLimit - encodedCount) : 0,
    reached: known && encodedCount >= approvedLimit,
    canAdd: known && encodedCount < approvedLimit,
    over: known && encodedCount > approvedLimit,
  }
}
