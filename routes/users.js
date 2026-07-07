const express = require('express');
const bcrypt = require('bcryptjs');
const { run, get, all } = require('../db/database');
const { requireAuth, requireManager } = require('../middleware/auth');

const router = express.Router();

// Liste des utilisateurs (pour la sélection des membres, l'annuaire, etc.)
router.get('/', requireAuth, (req, res) => {
  const users = all(
    `SELECT id, nom, prenom, poste, email, role, statut FROM users ORDER BY role DESC, nom ASC`
  );
  res.json(users);
});

// Création manuelle d'un utilisateur (réservée au manager — pas de self-service, cf. brief §6)
router.post('/', requireAuth, requireManager, (req, res) => {
  const { nom, prenom, poste, email, password, role } = req.body;
  if (!nom || !prenom || !poste || !email || !password || !role) {
    return res.status(400).json({ error: 'Tous les champs sont requis.' });
  }
  if (!['manager', 'collaborateur'].includes(role)) {
    return res.status(400).json({ error: 'Rôle invalide.' });
  }

  const existing = get('SELECT id FROM users WHERE email = ?', [email.trim().toLowerCase()]);
  if (existing) {
    return res.status(409).json({ error: 'Un utilisateur avec cet email existe déjà.' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = run(
    `INSERT INTO users (nom, prenom, poste, email, password_hash, role, statut)
     VALUES (?, ?, ?, ?, ?, ?, 'actif')`,
    [nom.trim(), prenom.trim(), poste.trim(), email.trim().toLowerCase(), hash, role]
  );

  const user = get(
    'SELECT id, nom, prenom, poste, email, role, statut FROM users WHERE id = ?',
    [result.lastInsertRowid]
  );
  res.status(201).json(user);
});

// Activer / désactiver un compte (le manager ne peut pas se désactiver lui-même)
router.patch('/:id/statut', requireAuth, requireManager, (req, res) => {
  const { statut } = req.body;
  const id = Number(req.params.id);
  if (!['actif', 'inactif'].includes(statut)) {
    return res.status(400).json({ error: 'Statut invalide.' });
  }
  if (id === req.session.userId) {
    return res.status(400).json({ error: 'Vous ne pouvez pas modifier votre propre statut.' });
  }
  run('UPDATE users SET statut = ? WHERE id = ?', [statut, id]);
  res.json({ ok: true });
});

module.exports = router;
