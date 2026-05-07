/**
 * Utility functions for date and time formatting in Indian Standard Time (IST)
 */

/**
 * Formats a date to Indian Standard Time (IST)
 * IST is UTC+5:30
 * 
 * @param {Date|string} date - Date object or date string to format
 * @returns {Date} - Date adjusted to IST
 */
const toIndianTime = (date) => {
  const utcDate = new Date(date);
  
  // IST offset is UTC+5:30 (330 minutes)
  const istOffset = 330; // 5 hours and 30 minutes in minutes
  const localOffset = utcDate.getTimezoneOffset();
  
  // Total offset in milliseconds (local to IST)
  const totalOffsetMs = (localOffset + istOffset) * 60 * 1000;
  
  // Create new date with the IST offset applied
  const istDate = new Date(utcDate.getTime() + totalOffsetMs);
  
  return istDate;
};

/**
 * Formats a date to Indian date string (IST timezone)
 * 
 * @param {Date|string} date - Date object or date string to format
 * @returns {string} - Formatted date string in IST
 */
const formatToIndianDateString = (date) => {
  const istDate = toIndianTime(date);
  return istDate.toDateString();
};

/**
 * Formats a date to Indian time string (IST timezone)
 * 
 * @param {Date|string} date - Date object or date string to format
 * @returns {string} - Formatted time string in IST
 */
const formatToIndianTimeString = (date) => {
  const istDate = toIndianTime(date);
  return istDate.toLocaleTimeString();
};

/**
 * Formats a date to full Indian date and time string (IST timezone)
 * 
 * @param {Date|string} date - Date object or date string to format
 * @returns {string} - Formatted date and time string in IST
 */
const formatToIndianDateTime = (date) => {
  const istDate = toIndianTime(date);
  return istDate.toLocaleString('en-IN', { 
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

module.exports = {
  toIndianTime,
  formatToIndianDateString,
  formatToIndianTimeString,
  formatToIndianDateTime
}; 