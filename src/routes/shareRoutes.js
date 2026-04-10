const express = require('express');
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const shareController = require('../controllers/shareController');

const router = express.Router();

router.post(
  '/',
  auth,
  [body('addressId').notEmpty(), body('recipientEmail').notEmpty()],
  validate,
  shareController.createShare,
);

router.get('/incoming', auth, shareController.listIncoming);
router.get('/outgoing', auth, shareController.listOutgoing);

router.post('/:shareId/accept', auth, shareController.acceptShare);
router.post('/:shareId/decline', auth, shareController.declineShare);

module.exports = router;
