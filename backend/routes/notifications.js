const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const auth = require('../middleware/auth');
const Notification = require('../models/Notification');

// 1. GET LOGGED-IN USER'S NOTIFICATIONS
router.get('/', auth, async (req, res) => {
  try {
    const notifications = await Notification.find({
      recipientId: req.user.id,
      organizationId: req.user.orgId
    })
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = notifications.filter((item) => !item.isRead).length;

    res.json({ notifications, unreadCount });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. MARK ALL NOTIFICATIONS AS READ
router.put('/read-all', auth, async (req, res) => {
  try {
    await Notification.updateMany(
      {
        recipientId: req.user.id,
        organizationId: req.user.orgId,
        isRead: false
      },
      { isRead: true }
    );

    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. MARK A SINGLE NOTIFICATION AS READ
router.put('/:id/read', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid notification ID.' });
    }

    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        recipientId: req.user.id,
        organizationId: req.user.orgId
      },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    res.json(notification);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
