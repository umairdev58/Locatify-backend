/**
 * Phone Number Utilities
 * Handles phone number normalization to international format (+92)
 */

/**
 * Normalize phone number to international format (+92)
 * Supports various Pakistani phone number formats:
 * - 03001234567
 * - 3001234567
 * - +923001234567
 * - 923001234567
 * - 0300-123-4567
 * - 0300 123 4567
 * 
 * @param {string} phone - Raw phone number
 * @returns {string|null} Normalized phone number in +92 format or null if invalid
 */
const normalizePhone = (phone) => {
  if (!phone || typeof phone !== 'string') {
    return null;
  }

  // Remove all non-digit characters except +
  let cleaned = phone.replace(/[^\d+]/g, '');

  // Handle different formats
  if (cleaned.startsWith('+92')) {
    // Already in +92 format
    cleaned = cleaned.substring(3);
  } else if (cleaned.startsWith('92')) {
    // 92 prefix without +
    cleaned = cleaned.substring(2);
  } else if (cleaned.startsWith('0')) {
    // Remove leading 0
    cleaned = cleaned.substring(1);
  }

  // Validate length (should be 10 digits for Pakistani numbers)
  if (cleaned.length !== 10) {
    return null;
  }

  // Validate first digit (should be 3 for mobile numbers)
  if (!cleaned.startsWith('3')) {
    return null;
  }

  // Return in +92 format
  return `+92${cleaned}`;
};

/**
 * Validate if a phone number is in correct format
 * @param {string} phone - Phone number to validate
 * @returns {boolean} True if valid
 */
const isValidPhone = (phone) => {
  const normalized = normalizePhone(phone);
  return normalized !== null;
};

module.exports = {
  normalizePhone,
  isValidPhone,
};

