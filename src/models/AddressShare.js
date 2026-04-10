const mongoose = require('mongoose');

const addressShareSchema = new mongoose.Schema(
  {
    fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sourceAddress: { type: mongoose.Schema.Types.ObjectId, ref: 'Address', required: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined'],
      default: 'pending',
    },
    /** Address row created for the recipient when status becomes accepted */
    createdAddress: { type: mongoose.Schema.Types.ObjectId, ref: 'Address', default: null },
  },
  { timestamps: true },
);

addressShareSchema.index({ fromUser: 1, toUser: 1, sourceAddress: 1 });

module.exports = mongoose.model('AddressShare', addressShareSchema);
