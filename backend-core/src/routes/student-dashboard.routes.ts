import { Router } from 'express';
import { getDashboardData, submitAnnouncementResponse } from '../controllers/student-dashboard.controller';
import {
  updateProfile,
  getAnnouncements,
  markAnnouncementsSeen,
  dismissAnnouncement,
  restoreAnnouncement,
  restoreAllAnnouncements
} from '../controllers/student.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

// Student dashboard requires authentication
router.use(authenticate, authorize(['STUDENT']));

router.get('/dashboard', getDashboardData);
router.post('/announcements/respond', submitAnnouncementResponse);

// Profile and Announcements (called at /api/v1/student/...)
router.put('/profile', updateProfile);
router.get('/announcements', getAnnouncements);
router.post('/announcements/seen', markAnnouncementsSeen);
router.post('/announcements/restore-all', restoreAllAnnouncements);
router.delete('/announcements/:announcementId', dismissAnnouncement);
router.post('/announcements/:announcementId/restore', restoreAnnouncement);

export default router;
