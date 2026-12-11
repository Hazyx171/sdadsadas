const express = require('express');
const router = express.Router();
let currentOverlay = '<div id="overlay">Welcome!</db>';

router.get('/', (req, res) => res.send(currentOverlay));

router.post('/', (req, res) => {
  currentOverlay = req.body.html;
  logEvent('overlay_update', { 
    overlayLength: typeof currentOverlay === 'string' ? currentOverlay.length : 0, 
    timestamp: new Date().toISOString() 
  });
  res.json({ status: 'updated' });
});

module.exports = router;