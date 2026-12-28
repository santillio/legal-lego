/**
 * Месячный расчётный показатель по годам (устанавливается законом о республиканском бюджете).
 * Новое значение предлагает Adilet Watcher pull request'ом, когда на adilet.zan.kz выходит бюджет на следующий год.
 */
export const MRP_BY_YEAR: Record<number, number> = { 2026: 4325, 2027: 4693 };

/** МРП на дату: значение года даты, а если его ещё нет — последнего известного года. */
export function mrp(date: Date = new Date()): number {
  const years = Object.keys(MRP_BY_YEAR).map(Number).sort((a, b) => a - b);
  const y = years.filter((x) => x <= date.getFullYear()).pop() ?? years[0];
  return MRP_BY_YEAR[y];
}
