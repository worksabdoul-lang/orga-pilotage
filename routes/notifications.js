const express = require('express');
const { run, get, all } = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const notifications = all(
    `SELECT n.*, p.nom AS projet_nom
     FROM notifications n
     LEFT JOIN projects p ON p.id = n.project_id
     WHERE n.user_id = ?
     ORDER BY n.created_at DESC`,
    [req.session.userId]
  );
  res.json(notifications);
});

router.get('/non-lues/count', requireAuth, (req, res) => {
  const { n } = get(
    'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND lu = 0',
    [req.session.userId]
  );
  res.json({ count: n });
});

router.patch('/:id/lu', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const notif = get('SELECT * FROM notifications WHERE id = ?', [id]);
  if (!notif || notif.user_id !== req.session.userId) {
    return res.status(404).json({ error: 'Notification introuvable.' });
  }
  run('UPDATE notifications SET lu = 1 WHERE id = ?', [id]);
  res.json({ ok: true });
});

router.patch('/tout-lire', requireAuth, (req, res) => {
  run('UPDATE notifications SET lu = 1 WHERE user_id = ?', [req.session.userId]);
  res.json({ ok: true });
});

module.exports = router;
