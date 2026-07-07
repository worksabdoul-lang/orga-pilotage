const bcrypt = require('bcryptjs');
const { run, get } = require('./database');

// Les 6 utilisateurs prévus par le brief (section 3), avec un mot de passe
// initial identique pour la démo : chacun devra le changer en conditions réelles.
const MOT_DE_PASSE_INITIAL = 'orga2026';

const utilisateurs = [
  { nom: 'Kouassi',  prenom: 'Aya',      poste: 'Gérant / Manager',                     email: 'manager@orga.local',    role: 'manager' },
  { nom: 'Traoré',   prenom: 'Moussa',   poste: 'Commercial',                           email: 'commercial@orga.local', role: 'collaborateur' },
  { nom: 'Diallo',   prenom: 'Fatou',    poste: 'Chef de projet',                       email: 'chefprojet@orga.local', role: 'collaborateur' },
  { nom: 'Yao',      prenom: 'Kofi',     poste: 'Responsable technique et logistique',  email: 'technique@orga.local',  role: 'collaborateur' },
  { nom: 'Bamba',    prenom: 'Salimata', poste: 'RAF',                                  email: 'raf@orga.local',        role: 'collaborateur' },
  { nom: 'Coulibaly',prenom: 'Awa',      poste: 'Assistante de direction',              email: 'assistante@orga.local', role: 'collaborateur' }
];

function seed() {
  const hash = bcrypt.hashSync(MOT_DE_PASSE_INITIAL, 10);
  let created = 0;

  for (const u of utilisateurs) {
    const existing = get('SELECT id FROM users WHERE email = ?', [u.email]);
    if (existing) continue;
    run(
      `INSERT INTO users (nom, prenom, poste, email, password_hash, role, statut)
       VALUES (?, ?, ?, ?, ?, ?, 'actif')`,
      [u.nom, u.prenom, u.poste, u.email, hash, u.role]
    );
    created += 1;
  }

  console.log(`Seed terminé : ${created} utilisateur(s) créé(s) sur ${utilisateurs.length}.`);
  console.log(`Mot de passe initial pour tous les comptes : "${MOT_DE_PASSE_INITIAL}"`);
  console.log('Comptes disponibles :');
  utilisateurs.forEach(u => console.log(`  - ${u.email}  (${u.poste})`));
}

if (require.main === module) {
  seed();
}

module.exports = { seed, MOT_DE_PASSE_INITIAL };
