const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  fullTextAddress: { type: String, required: true },
  landmark: { type: String, default: '' },
  notes: { type: String, default: '' },
  cardName: { type: String, default: 'My card' },
  location: {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true }
  },
  houseImages: { type: [String], default: [] },
  publicCode: { type: String, required: true, unique: true },
  /** Set when this address was created by accepting a share from another Locatify user */
  sharedFromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

module.exports = mongoose.model('Address', addressSchema);
