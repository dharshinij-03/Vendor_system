const fs = require('fs');
const path = require('path');
const multer = require('multer');

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const allowedMimeTypes = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
]);

const baseWorkspacePath = path.join(process.cwd(), 'workspace');

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const proposalId = req.body.proposalId || 'general';
    const category = req.body.category || 'documents';
    const safeCategory = ['documents', 'deliverables', 'agreements'].includes(category)
      ? category
      : 'documents';
    const targetDir = path.join(baseWorkspacePath, proposalId, safeCategory);
    fs.mkdirSync(targetDir, { recursive: true });
    cb(null, targetDir);
  },
  filename(req, file, cb) {
    const timestamp = Date.now();
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${timestamp}_${safeName}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (!allowedMimeTypes.has(file.mimetype)) {
    return cb(new Error('Unsupported file type. Allowed: PDF, images, DOC, DOCX, XLS, XLSX, TXT'));
  }
  cb(null, true);
};

exports.uploadWorkspaceFile = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter,
});
