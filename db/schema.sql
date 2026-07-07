-- ORGA Pilotage — Schéma MVP réel
-- Cf. brief section 9 : Données principales (simplifiées)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  prenom TEXT NOT NULL,
  poste TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('manager', 'collaborateur')),
  statut TEXT NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'inactif')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  description TEXT,
  objectif TEXT,
  client TEXT,
  responsable_principal_id INTEGER REFERENCES users(id),
  date_debut TEXT,
  date_limite TEXT,
  priorite TEXT NOT NULL DEFAULT 'normale' CHECK (priorite IN ('basse', 'normale', 'haute', 'urgente')),
  statut TEXT NOT NULL DEFAULT 'non_commence' CHECK (statut IN ('non_commence', 'en_cours', 'bloque', 'termine', 'livre', 'valide')),
  observations TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Membres impliqués dans un projet (table de liaison)
CREATE TABLE IF NOT EXISTS project_members (
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (project_id, user_id)
);

-- Entité fusionnée "Apport / Tâche" (cf. brief section 6, note de fusion)
CREATE TABLE IF NOT EXISTS apports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_projet TEXT,
  description_travail TEXT,
  delai TEXT,
  statut TEXT NOT NULL DEFAULT 'non_commence' CHECK (statut IN ('non_commence', 'en_cours', 'bloque', 'termine')),
  avancement INTEGER NOT NULL DEFAULT 0 CHECK (avancement BETWEEN 0 AND 100),
  blocage TEXT,
  prochaine_action TEXT,
  commentaire TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'assignation',
  titre TEXT NOT NULL,
  message TEXT NOT NULL,
  project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  lu INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Journal des emails envoyés (mock du provider Brevo/Mailgun pour le prototype)
CREATE TABLE IF NOT EXISTS emails_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  destinataire TEXT NOT NULL,
  sujet TEXT NOT NULL,
  corps TEXT NOT NULL,
  envoye_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_apports_project ON apports(project_id);
CREATE INDEX IF NOT EXISTS idx_apports_user ON apports(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_members_project ON project_members(project_id);
