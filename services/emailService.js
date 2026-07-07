const { run } = require('../db/database');

/**
 * Service email — un seul type d'email pour le MVP réel : l'email d'assignation
 * (cf. brief section 3, étape 3).
 *
 * Pour le prototype, l'envoi est simulé (mock) : le message est journalisé en
 * base (table emails_log) et affiché en console, plutôt que réellement envoyé.
 * En production, remplacer envoyerEmail() par un appel à l'API Brevo ou Mailgun
 * (le brief section 10 laisse le choix entre les deux).
 */
function envoyerEmail({ destinataire, sujet, corps }) {
  run(
    'INSERT INTO emails_log (destinataire, sujet, corps) VALUES (?, ?, ?)',
    [destinataire, sujet, corps]
  );
  console.log(`[EMAIL simulé] -> ${destinataire} | ${sujet}`);
  return true;
}

function envoyerEmailAssignation({ destinataire, prenom, nomProjet }) {
  const sujet = `Vous avez été ajouté au projet : ${nomProjet}`;
  const corps = `Bonjour ${prenom},\n\nVous avez été ajouté au projet : ${nomProjet}. Merci de vous connecter pour renseigner votre apport.\n\n— ORGA Pilotage`;
  return envoyerEmail({ destinataire, sujet, corps });
}

module.exports = { envoyerEmail, envoyerEmailAssignation };
