const express = require('express');
const { run, get, all } = require('../db/database');
const { requireAuth, requireManager } = require('../middleware/auth');
const { envoyerEmailAssignation } = require('../services/emailService');

const router = express.Router();

const STATUTS_PROJET = ['non_commence', 'en_cours', 'bloque', 'termine', 'livre', 'valide'];
const PRIORITES = ['basse', 'normale', 'haute', 'urgente'];

function projetAvecDetails(projectId) {
  const projet = get(
    `SELECT p.*, u.nom AS resp_nom, u.prenom AS resp_prenom
     FROM projects p
     LEFT JOIN users u ON u.id = p.responsable_principal_id
     WHERE p.id = ?`,
    [projectId]
  );
  if (!projet) return null;

  const membres = all(
    `SELECT u.id, u.nom, u.prenom, u.poste, u.email
     FROM project_members pm
     JOIN users u ON u.id = pm.user_id
     WHERE pm.project_id = ?
     ORDER BY u.nom ASC`,
    [projectId]
  );

  const apports = all(
    `SELECT a.*, u.nom AS user_nom, u.prenom AS user_prenom
     FROM apports a
     JOIN users u ON u.id = a.user_id
     WHERE a.project_id = ?
     ORDER BY a.updated_at DESC`,
    [projectId]
  );

  const avancementGlobal = apports.length
    ? Math.round(apports.reduce((s, a) => s + a.avancement, 0) / apports.length)
    : 0;

  const enBlocage = apports.some(a => a.statut === 'bloque' || (a.blocage && a.blocage.trim() !== ''));

  return { ...projet, membres, apports, avancementGlobal, enBlocage };
}

// Liste des projets — le manager voit tout, le collaborateur voit ses projets (brief §7)
router.get('/', requireAuth, (req, res) => {
  const { userId, role } = req.session;

  let projets;
  if (role === 'manager') {
    projets = all(`SELECT * FROM projects ORDER BY created_at DESC`);
  } else {
    projets = all(
      `SELECT p.* FROM projects p
       JOIN project_members pm ON pm.project_id = p.id
       WHERE pm.user_id = ?
       ORDER BY p.created_at DESC`,
      [userId]
    );
  }

  const enrichis = projets.map(p => {
    const apports = all('SELECT avancement FROM apports WHERE project_id = ?', [p.id]);
    const avancementGlobal = apports.length
      ? Math.round(apports.reduce((s, a) => s + a.avancement, 0) / apports.length)
      : 0;
    const nbMembres = get('SELECT COUNT(*) AS n FROM project_members WHERE project_id = ?', [p.id]).n;
    return { ...p, avancementGlobal, nbMembres };
  });

  res.json(enrichis);
});

// Détail d'un projet
router.get('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const projet = projetAvecDetails(id);
  if (!projet) return res.status(404).json({ error: 'Projet introuvable.' });

  if (req.session.role !== 'manager') {
    const estMembre = projet.membres.some(m => m.id === req.session.userId);
    if (!estMembre) return res.status(403).json({ error: 'Accès non autorisé à ce projet.' });
  }

  res.json(projet);
});

// Création d'un projet (manager uniquement, brief §7)
router.post('/', requireAuth, requireManager, (req, res) => {
  const {
    nom, description, objectif, client,
    responsable_principal_id, date_debut, date_limite,
    priorite, observations, membres
  } = req.body;

  if (!nom || !nom.trim()) {
    return res.status(400).json({ error: 'Le nom du projet est requis.' });
  }
  if (priorite && !PRIORITES.includes(priorite)) {
    return res.status(400).json({ error: 'Priorité invalide.' });
  }
  const membresIds = Array.isArray(membres) ? [...new Set(membres.map(Number))] : [];

  const result = run(
    `INSERT INTO projects
      (nom, description, objectif, client, responsable_principal_id, date_debut, date_limite, priorite, statut, observations, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'non_commence', ?, ?)`,
    [
      nom.trim(),
      description || null,
      objectif || null,
      client || null,
      responsable_principal_id || null,
      date_debut || null,
      date_limite || null,
      priorite || 'normale',
      observations || null,
      req.session.userId
    ]
  );

  const projectId = result.lastInsertRowid;

  // Sélection des membres + notification automatique (brief §5, étape 2 & 3)
  for (const userId of membresIds) {
    const user = get('SELECT * FROM users WHERE id = ?', [userId]);
    if (!user) continue;

    run('INSERT OR IGNORE INTO project_members (project_id, user_id) VALUES (?, ?)', [projectId, userId]);

    const titre = `Ajouté au projet : ${nom.trim()}`;
    const message = `Vous avez été ajouté au projet : ${nom.trim()}. Merci de vous connecter pour renseigner votre apport.`;
    run(
      `INSERT INTO notifications (user_id, type, titre, message, project_id) VALUES (?, 'assignation', ?, ?, ?)`,
      [userId, titre, message, projectId]
    );

    envoyerEmailAssignation({ destinataire: user.email, prenom: user.prenom, nomProjet: nom.trim() });
  }

  res.status(201).json(projetAvecDetails(projectId));
});

// Modification d'un projet (manager uniquement)
router.put('/:id', requireAuth, requireManager, (req, res) => {
  const id = Number(req.params.id);
  const existant = get('SELECT * FROM projects WHERE id = ?', [id]);
  if (!existant) return res.status(404).json({ error: 'Projet introuvable.' });

  const {
    nom, description, objectif, client,
    responsable_principal_id, date_debut, date_limite,
    priorite, statut, observations, membres
  } = req.body;

  if (statut && !STATUTS_PROJET.includes(statut)) {
    return res.status(400).json({ error: 'Statut invalide.' });
  }
  if (priorite && !PRIORITES.includes(priorite)) {
    return res.status(400).json({ error: 'Priorité invalide.' });
  }

  run(
    `UPDATE projects SET
      nom = ?, description = ?, objectif = ?, client = ?,
      responsable_principal_id = ?, date_debut = ?, date_limite = ?,
      priorite = ?, statut = ?, observations = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [
      nom ?? existant.nom,
      description ?? existant.description,
      objectif ?? existant.objectif,
      client ?? existant.client,
      responsable_principal_id ?? existant.responsable_principal_id,
      date_debut ?? existant.date_debut,
      date_limite ?? existant.date_limite,
      priorite ?? existant.priorite,
      statut ?? existant.statut,
      observations ?? existant.observations,
      id
    ]
  );

  // Ajout de nouveaux membres avec notification (les membres existants ne sont pas re-notifiés)
  if (Array.isArray(membres)) {
    const membresActuels = all('SELECT user_id FROM project_members WHERE project_id = ?', [id]).map(m => m.user_id);
    const nouveaux = [...new Set(membres.map(Number))].filter(uid => !membresActuels.includes(uid));

    for (const userId of nouveaux) {
      const user = get('SELECT * FROM users WHERE id = ?', [userId]);
      if (!user) continue;
      run('INSERT OR IGNORE INTO project_members (project_id, user_id) VALUES (?, ?)', [id, userId]);

      const titre = `Ajouté au projet : ${nom ?? existant.nom}`;
      const message = `Vous avez été ajouté au projet : ${nom ?? existant.nom}. Merci de vous connecter pour renseigner votre apport.`;
      run(
        `INSERT INTO notifications (user_id, type, titre, message, project_id) VALUES (?, 'assignation', ?, ?, ?)`,
        [userId, titre, message, id]
      );
      envoyerEmailAssignation({ destinataire: user.email, prenom: user.prenom, nomProjet: nom ?? existant.nom });
    }
  }

  res.json(projetAvecDetails(id));
});

module.exports = router;
