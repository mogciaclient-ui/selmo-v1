// Midnight is a valid appointment time. Only an explicitly undecided start
// time is hidden; an undecided end time does not hide the appointment.
export function hasCalendarStartTime(activity:{scheduleDetails?:Record<string,string|boolean>}) {
  return activity.scheduleDetails?.timeUndecided !== true;
}
