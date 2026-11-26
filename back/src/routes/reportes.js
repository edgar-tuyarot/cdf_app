const express = require('express');
const router = express.Router();
const reportesController = require('../controllers/reportesController');

router.get('/demanda-insatisfecha', reportesController.getDemandaInsatisfecha);

module.exports = router;
