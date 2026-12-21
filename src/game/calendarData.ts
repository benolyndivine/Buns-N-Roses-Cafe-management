import { CalendarInfo } from './types';

export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// Festival days across months (dayOfMonth -> Festival name)
const FESTIVALS: Record<number, Record<number, string>> = {
  1: { 14: 'Pongal Feast', 26: 'Republic Day' },
  2: { 14: "Valentine's Night" },
  3: { 14: 'Holi Color Rush' },
  4: { 14: 'Tamil New Year' },
  5: { 1: 'May Day Special' },
  6: { 21: 'Garden Music Fest' },
  7: { 7: 'Chocolate Day' },
  8: { 15: 'Independence Day', 28: 'Onam Sadya Rush' },
  9: { 10: 'Coffee Day Fest' },
  10: { 20: 'Diwali Lights Night' },
  11: { 14: 'Buns N Roses Anniv.' },
  12: { 25: 'Christmas Eve Feast', 31: "New Year's Eve" },
};

export function getCalendarInfo(globalDay: number): CalendarInfo {
  const zero = Math.max(0, globalDay - 1);
  const daysPerMonth = 30;
  const month = Math.floor(zero / daysPerMonth) + 1;
  const monthWrapped = ((month - 1) % 12) + 1;
  const dayOfMonth = (zero % daysPerMonth) + 1;
  const dayOfWeekIndex = zero % 7; // Day 1 starts on Monday
  const dayOfWeek = DAYS_OF_WEEK[dayOfWeekIndex];
  const isWeekend = dayOfWeekIndex === 5 || dayOfWeekIndex === 6; // Saturday or Sunday!
  const festivalName = FESTIVALS[monthWrapped]?.[dayOfMonth] ?? null;

  let rushMultiplier = 1.0;
  if (dayOfWeekIndex === 4) rushMultiplier = 1.15; // Friday slightly busy
  if (dayOfWeekIndex === 5) rushMultiplier = 2.05; // Saturday rush (₹80k–₹95k target!)
  if (dayOfWeekIndex === 6) rushMultiplier = 2.2;  // Sunday rush (₹85k–₹1L target!)
  if (festivalName) rushMultiplier = Math.max(rushMultiplier, 2.35) + (isWeekend ? 0.25 : 0); // Festival peak (₹90k–₹1L+!)

  return {
    globalDay,
    month,
    monthName: MONTH_NAMES[monthWrapped - 1],
    dayOfMonth,
    dayOfWeekIndex,
    dayOfWeek,
    isWeekend,
    festivalName,
    rushMultiplier,
    isSalaryDay: dayOfMonth === 3, // Salary is paid on the 3rd day of EVERY month!
  };
}

export function formatClock(timeMinutes: number): string {
  const clamped = Math.max(0, Math.floor(timeMinutes));
  const h24 = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
}

export function formatINR(amount: number): string {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}
