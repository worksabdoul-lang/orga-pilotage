const express = require('express');
const bcrypt = require('bcryptjs');
const { get } = require('../db/database');

const router = express.Router();

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email et mot de passe requis.' });
  }

  const user = get('SELECT * FROM users WHERE email = ?', [email.trim().toLowerCase()]);
  if (!user || user.statut !== 'actif') {
    return res.status(401).json({ error: 'Identifiants incorrects.' });
  }

  const valide = bcrypt.compareSync(password, user.password_hash);
  if (!valide) {
    return res.status(401).json({ error: 'Identifiants incorrects.' });
  }

  req.session.userId = user.id;
  req.session.role = user.role;

  res.json({
    id: user.id,
    nom: user.nom,
    prenom: user.prenom,
    poste: user.poste,
    email: user.email,
    role: user.role
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

router.get('/me', (req, res) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Non authentifié.' });
  }
  const user = get(
    'SELECT id, nom, prenom, poste, email, role FROM users WHERE id = ?',
    [req.session.userId]
  );
  if (!user) {
    return res.status(401).json({ error: 'Non authentifié.' });
  }
  res.json(user);
});

module.exports = router;
