const router = require('express').Router();
const ctrl = require('../controllers/audit.controller');
const { protect } = require('../middleware/auth.middleware');
router.use(protect);
router.get('/', ctrl.getLogs);
module.exports = router;
