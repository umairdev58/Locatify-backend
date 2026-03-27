/**
 * SMS Service (Mock Implementation)
 * In production, this would integrate with a real SMS provider like Twilio, AWS SNS, etc.
 */

/**
 * Send OTP via SMS
 * @param {string} phone - Phone number in international format
 * @param {string} otp - 6-digit OTP to send
 * @returns {Promise<{success: boolean, messageId?: string}>}
 */
const sendOTP = async (phone, otp) => {
  try {
    // Mock SMS sending - in production, replace with actual SMS API call
    // Example: await twilioClient.messages.create({ to: phone, body: `Your OTP is: ${otp}` });
    
    // Log to console for development (NEVER log actual OTP in production)
    console.log(`[SMS MOCK] Sending OTP to ${phone}: ${otp}`);
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Mock success response
    return {
      success: true,
      messageId: `mock_${Date.now()}`,
    };
  } catch (error) {
    console.error('[SMS Service] Error sending OTP:', error);
    throw new Error('Failed to send SMS');
  }
};

module.exports = {
  sendOTP,
};

