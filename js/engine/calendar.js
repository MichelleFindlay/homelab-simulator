// The lab's calendar: twelve months of thirty days, because someone hard-coded it.
const MONTHS = ['Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb'];

export function dateText(hour) {
  const days = Math.floor(hour / 24);
  return `${(days % 30) + 1} ${MONTHS[Math.floor(days / 30) % 12]}, year ${Math.floor((days + 60) / 360) + 1}`;
}

export function durationText(hours) {
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.round(hours / 24);
  if (days < 60) return `${days} days`;
  return `${Math.floor(days / 30)} months, ${days % 30} days`;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** The day and the time, which matter when you change things. Hour 0 was a Monday. */
export const clockText = (hour) => `${DAYS[Math.floor(hour / 24) % 7]} ${String(hour % 24).padStart(2, '0')}:00`;
