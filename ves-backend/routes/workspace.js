const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { uploadWorkspaceFile } = require('../middleware/upload');
const workspaceController = require('../controllers/workspaceController');
const postWorkspace = require('../controllers/postWorkspaceController');

router.post('/workspace/create', protect, authorize('procurement', 'admin'), workspaceController.createWorkspace);
router.get('/workspace/my', protect, authorize('vendor', 'procurement', 'manager', 'admin'), workspaceController.listMyWorkspaces);
router.get('/workspace/:id', protect, workspaceController.getWorkspace);

/* Post-agreement workspace */
router.post('/workspace/:workspaceId/post/meetings', protect, authorize('vendor', 'procurement', 'manager', 'admin'), postWorkspace.createMeeting);
router.get('/workspace/:workspaceId/post/meetings', protect, authorize('vendor', 'procurement', 'manager', 'admin'), postWorkspace.listMeetings);
router.patch('/workspace/:workspaceId/post/meetings/:meetingId', protect, authorize('vendor', 'procurement', 'manager', 'admin'), postWorkspace.updateMeeting);
router.delete('/workspace/:workspaceId/post/meetings/:meetingId', protect, authorize('procurement', 'admin'), postWorkspace.deleteMeeting);

router.post('/workspace/:workspaceId/post/submissions', protect, authorize('vendor', 'procurement'), postWorkspace.createSubmission);
router.get('/workspace/:workspaceId/post/submissions', protect, authorize('vendor', 'procurement', 'manager', 'admin'), postWorkspace.listSubmissions);
router.patch('/workspace/:workspaceId/post/submissions/:submissionId', protect, authorize('procurement', 'admin'), postWorkspace.updateSubmission);

router.post('/workspace/:workspaceId/post/milestones', protect, authorize('vendor', 'procurement', 'admin'), postWorkspace.addMilestone);
router.get('/workspace/:workspaceId/post/milestones', protect, authorize('vendor', 'procurement', 'manager', 'admin'), postWorkspace.listMilestones);
router.patch('/workspace/:workspaceId/post/milestones/:milestoneId', protect, authorize('vendor', 'procurement', 'admin'), postWorkspace.updateMilestone);

router.post('/workspace/message', protect, authorize('vendor', 'procurement', 'manager', 'admin'), workspaceController.sendMessage);
router.post('/message/send', protect, authorize('vendor', 'procurement', 'manager', 'admin'), workspaceController.sendMessage);
router.get('/message/:workspaceId', protect, authorize('vendor', 'procurement', 'manager', 'admin'), workspaceController.getMessages);

router.post(
  '/workspace/file',
  protect,
  authorize('vendor', 'procurement', 'admin'),
  uploadWorkspaceFile.single('file'),
  workspaceController.uploadFile
);
router.post(
  '/file/upload',
  protect,
  authorize('vendor', 'procurement', 'admin'),
  uploadWorkspaceFile.single('file'),
  workspaceController.uploadFile
);
router.get('/file/:workspaceId', protect, authorize('vendor', 'procurement', 'manager', 'admin'), workspaceController.getFiles);
router.delete('/file/:fileId', protect, authorize('procurement', 'admin'), workspaceController.deleteFile);

router.patch('/progress/update', protect, authorize('vendor', 'procurement', 'admin'), workspaceController.updateProgress);
router.get('/activity/:workspaceId', protect, authorize('vendor', 'procurement', 'manager', 'admin'), workspaceController.getActivities);

module.exports = router;
