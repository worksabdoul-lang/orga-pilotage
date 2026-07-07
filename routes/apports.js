const express = require('express');
const { run, get, all } = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const STATUTS_APPORT = ['non_commence', 'en_cours', 'bloque', 'termine'];

function estMembreDuProjet(projectId, userId) {
  return !!get('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, userId]);
}

// Mes apports (tous projets confondus) — utile pour "Mon apport au projet"
router.get('/mine', requireAuth, (req, res) => {
  const apports = all(
    `SELECT a.*, p.nom AS projet_nom, p.statut AS projet_statut
     FROM apports a
     JOIN projects p ON p.id = a.project_id
     WHERE a.user_id = ?
     ORDER BY a.updated_at DESC`,
    [req.session.userId]
  );
  res.json(apports);
});

// Apports d'un projet donné
router.get('/projet/:projectId', requireAuth, (req, res) => {
  const projectId = Number(req.params.projectId);
  if (req.session.role !== 'manager' && !estMembreDuProjet(projectId, req.session.userId)) {
    return res.status(403).json({ error: 'Accès non autorisé.' });
  }
  const apports = all(
    `SELECT a.*, u.nom AS user_nom, u.prenom AS user_prenom
     FROM apports a JOIN users u ON u.id = a.user_id
     WHERE a.project_id = ? ORDER BY a.updated_at DESC`,
    [projectId]
  );
  res.json(apports);
});

// Création d'un apport/tâche par un membre pour un projet auquel il participe
router.post('/', requireAuth, (req, res) => {
  const { project_id, role_projet, description_travail, delai, statut, avancement, blocage, prochaine_action, commentaire } = req.body;
  const projectId = Number(project_id);

  if (!projectId) return res.status(400).json({ error: 'project_id requis.' });

  if (req.session.role !== 'manager' && !estMembreDuProjet(projectId, req.session.userId)) {
    return res.status(403).json({ error: "Vous n'êtes pas membre de ce projet." });
  }

  if (statut && !STATUTS_APPORT.includes(statut)) {
    return res.status(400).json({ error: 'Statut invalide.' });
  }
  const av = avancement === undefined ? 0 : Math.max(0, Math.min(100, Number(avancement)));

  const result = run(
    `INSERT INTO apports
      (project_id, user_id, role_projet, description_travail, delai, statut, avancement, blocage, prochaine_action, commentaire)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      projectId, req.session.userId,
      role_projet || null, description_travail || null, delai || null,
      statut || 'non_commence', av, blocage || null, prochaine_action || null, commentaire || null
    ]
  );

  // Si l'apport signale un blocage, on notifie le manager (utile, léger, pas de scheduler nécessaire)
  if (blocage && blocage.trim()) {
    const managers = all("SELECT id FROM users WHERE role = 'manager'");
    const projet = get('SELECT nom FROM projects WHERE id = ?', [projectId]);
    const user = get('SELECT nom, prenom FROM users WHERE id = ?', [req.session.userId]);
    for (const m of managers) {
      run(
        `INSERT INTO notifications (user_id, type, titre, message, project_id) VALUES (?, 'blocage', ?, ?, ?)`,
        [m.id, `Blocage signalé — ${projet.nom}`, `${user.prenom} ${user.nom} a signalé un blocage : ${blocage.trim()}`, projectId]
      );
    }
  }

  const apport = get('SELECT * FROM apports WHERE id = ?', [result.lastInsertRowid]);
  res.status(201).json(apport);
});

// Mise à jour d'un apport (uniquement par son auteur, ou par le manager)
router.put('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existant = get('SELECT * FROM apports WHERE id = ?', [id]);
  if (!existant) return res.status(404).json({ error: 'Apport introuvable.' });

  if (req.session.role !== 'manager' && existant.user_id !== req.session.userId) {
    return res.status(403).json({ error: 'Vous ne pouvez modifier que vos propres apports.' });
  }

  const { role_projet, description_travail, delai, statut, avancement, blocage, prochaine_action, commentaire } = req.body;

  if (statut && !STATUTS_APPORT.includes(statut)) {
    return res.status(400).json({ error: 'Statut invalide.' });
  }
  const av = avancement === undefined ? existant.avancement : Math.max(0, Math.min(100, Number(avancement)));

  run(
    `UPDATE apports SET
      role_projet = ?, description_travail = ?, delai = ?, statut = ?,
      avancement = ?, blocage = ?, prochaine_action = ?, commentaire = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
    [
      role_projet ?? existant.role_projet,
      description_travail ?? existant.description_travail,
      delai ?? existant.delai,
      statut ?? existant.statut,
      av,
      blocage ?? existant.blocage,
      prochaine_action ?? existant.prochaine_action,
      commentaire ?? existant.commentaire,
      id
    ]
  );

  // Notifie le manager en cas de nouveau blocage signalé
  const nouveauBlocage = (blocage ?? existant.blocage);
  if (nouveauBlocage && nouveauBlocage.trim() && !(existant.blocage && existant.blocage.trim())) {
    const managers = all("SELECT id FROM users WHERE role = 'manager'");
    const projet = get('SELECT nom FROM projects WHERE id = ?', [existant.project_id]);
    const user = get('SELECT nom, prenom FROM users WHERE id = ?', [existant.user_id]);
    for (const m of managers) {
      run(
        `INSERT INTO notifications (user_id, type, titre, message, project_id) VALUES (?, 'blocage', ?, ?, ?)`,
        [m.id, `Blocage signalé — ${projet.nom}`, `${user.prenom} ${user.nom} a signalé un blocage : ${nouveauBlocage.trim()}`, existant.project_id]
      );
    }
  }

  const apport = get('SELECT * FROM apports WHERE id = ?', [id]);
  res.json(apport);
});

module.exports = router;
