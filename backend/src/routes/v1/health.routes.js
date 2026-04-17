const express = require('express');

const { sendSuccess } = require('../../common/apiResponse');

const router = express.Router();

router.get('/', (req, res) => {
  return sendSuccess(res, {
    data: {
      status: 'ok'
    },
    meta: {
      service: 'od-system-backend'
    }
  });
});

module.exports = router;