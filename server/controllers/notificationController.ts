import { Request, Response } from 'express';
import Notification from '../models/Notification';
import { AppError } from '../utils/AppError';

// @desc    Get all notifications for a user
// @route   GET /api/notifications
// @access  Private
export const getNotifications = async (req: Request, res: Response): Promise<void> => {
  const notifications = await Notification.find({ user: req.user?._id }).sort({ createdAt: -1 });
  res.status(200).json({ success: true, data: notifications });
};

// @desc    Mark a notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
export const markAsRead = async (req: Request, res: Response): Promise<void> => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user?._id },
    { isRead: true },
    { new: true }
  );

  if (!notification) {
    throw new AppError('Notification not found', 404);
  }

  res.status(200).json({ success: true, data: notification });
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
export const markAllAsRead = async (req: Request, res: Response): Promise<void> => {
  await Notification.updateMany(
    { user: req.user?._id, isRead: false },
    { isRead: true }
  );
  res.status(200).json({ success: true, message: 'All notifications marked as read' });
};

// @desc    Delete a notification
// @route   DELETE /api/notifications/:id
// @access  Private
export const deleteNotification = async (req: Request, res: Response): Promise<void> => {
  const notification = await Notification.findOneAndDelete({ _id: req.params.id, user: req.user?._id });
  if (!notification) {
    throw new AppError('Notification not found', 404);
  }
  res.status(200).json({ success: true, message: 'Notification deleted' });
};
