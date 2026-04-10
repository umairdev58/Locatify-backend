const Address = require('../models/Address');
const generatePublicCode = require('./publicCode');

/**
 * @returns {Promise<string>}
 */
async function ensureUniqueAddressCode() {
  let code;
  let exists;
  do {
    code = generatePublicCode();
    exists = await Address.findOne({ publicCode: code });
  } while (exists);
  return code;
}

module.exports = ensureUniqueAddressCode;
