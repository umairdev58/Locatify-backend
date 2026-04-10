const mongoose = require('mongoose');
const Address = require('../models/Address');
const AddressShare = require('../models/AddressShare');
const User = require('../models/User');
const ensureUniqueAddressCode = require('../utils/ensureUniqueAddressCode');

const normalizeEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

exports.createShare = async (req, res) => {
  const { addressId, recipientEmail } = req.body;
  const email = normalizeEmail(recipientEmail);

  if (!addressId || !email) {
    return res.status(400).json({ message: 'Address and recipient email are required' });
  }

  if (!mongoose.Types.ObjectId.isValid(addressId)) {
    return res.status(400).json({ message: 'Invalid address id' });
  }

  try {
    const source = await Address.findOne({ _id: addressId, user: req.user.id });
    if (!source) {
      return res.status(404).json({ message: 'Address not found' });
    }

    const recipient = await User.findOne({ email });
    if (!recipient) {
      return res.status(404).json({ message: 'No Locatify account found for that email' });
    }

    const senderId = req.user.id;
    if (recipient._id.toString() === senderId.toString()) {
      return res.status(400).json({ message: 'You cannot share an address with yourself' });
    }

    const duplicate = await AddressShare.findOne({
      fromUser: senderId,
      toUser: recipient._id,
      sourceAddress: source._id,
      status: { $in: ['pending', 'accepted'] },
    });

    if (duplicate) {
      const msg =
        duplicate.status === 'pending'
          ? 'You already have a pending share for this person and address'
          : 'This address was already shared with that user';
      return res.status(409).json({ message: msg });
    }

    const share = await AddressShare.create({
      fromUser: senderId,
      toUser: recipient._id,
      sourceAddress: source._id,
      status: 'pending',
    });

    const populated = await AddressShare.findById(share._id)
      .populate('fromUser', 'name email')
      .populate('toUser', 'name email')
      .populate('sourceAddress');

    return res.status(201).json(populated);
  } catch (error) {
    console.error('Create share error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.listIncoming = async (req, res) => {
  try {
    const shares = await AddressShare.find({ toUser: req.user.id, status: 'pending' })
      .populate('fromUser', 'name email')
      .populate('sourceAddress')
      .sort({ createdAt: -1 });
    return res.json(shares);
  } catch (error) {
    console.error('List incoming shares error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.listOutgoing = async (req, res) => {
  try {
    const shares = await AddressShare.find({ fromUser: req.user.id })
      .populate('toUser', 'name email')
      .populate('sourceAddress')
      .populate('createdAddress')
      .sort({ createdAt: -1 });
    return res.json(shares);
  } catch (error) {
    console.error('List outgoing shares error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.acceptShare = async (req, res) => {
  const { shareId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(shareId)) {
    return res.status(400).json({ message: 'Invalid share id' });
  }

  try {
    const share = await AddressShare.findOne({
      _id: shareId,
      toUser: req.user.id,
      status: 'pending',
    });

    if (!share) {
      return res.status(404).json({ message: 'Share request not found' });
    }

    const source = await Address.findById(share.sourceAddress);
    if (!source) {
      await AddressShare.deleteOne({ _id: share._id });
      return res.status(410).json({ message: 'This address no longer exists' });
    }

    const publicCode = await ensureUniqueAddressCode();

    const newAddress = await Address.create({
      user: req.user.id,
      fullTextAddress: source.fullTextAddress,
      landmark: source.landmark ?? '',
      notes: source.notes ?? '',
      cardName: source.cardName ?? 'My card',
      location: {
        latitude: source.location.latitude,
        longitude: source.location.longitude,
      },
      houseImages: Array.isArray(source.houseImages) ? [...source.houseImages] : [],
      publicCode,
      sharedFromUser: share.fromUser,
    });

    share.status = 'accepted';
    share.createdAddress = newAddress._id;
    await share.save();

    const addressOut = await Address.findById(newAddress._id).populate('sharedFromUser', 'name email');

    return res.json({ share, address: addressOut });
  } catch (error) {
    console.error('Accept share error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.declineShare = async (req, res) => {
  const { shareId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(shareId)) {
    return res.status(400).json({ message: 'Invalid share id' });
  }

  try {
    const share = await AddressShare.findOne({
      _id: shareId,
      toUser: req.user.id,
      status: 'pending',
    });

    if (!share) {
      return res.status(404).json({ message: 'Share request not found' });
    }

    share.status = 'declined';
    await share.save();

    return res.json({ message: 'Share declined', share });
  } catch (error) {
    console.error('Decline share error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};
