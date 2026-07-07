# ORGA Pilotage — MVP réel

Application interne de suivi d'avancement des projets, conforme au brief de conception :
un cycle complet et fiable (création de projet → sélection des membres → notification →
apport/tâche → tableau de bord), sans fonctionnalité superflue.

## Stack technique

- **Front-end** : HTML / CSS / JavaScript natif (SPA à routage par hash, aucun framework, aucune dépendance de build)
- **Back-end** : Node.js + Express
- **Base de données** : SQLite, via le module natif `node:sqlite` (Node ≥ 22.5) — aucune compilation native requise
- **Email** : service mock (journalisé en base + console) prêt à être remplacé par Brevo ou Mailgun en production
- **Authentification** : session serveur (`express-session`) + mots de passe hashés (`bcryptjs`)

## Prérequis

- Node.js 22.5 ou supérieur (le module `node:sqlite` est requis — vérifiez avec `node -v`)

## Installation et démarrage

```bash
cd orga-pilotage
npm install
npm start
```

L'application est accessible sur **http://localhost:3000**.

Au premier démarrage, 6 comptes de démonstration sont créés automatiquement (script de seed idempotent, cf. brief §3) :

| Email                     | Poste                                  | Rôle          |
|---------------------------|-----------------------------------------|---------------|
| manager@orga.local        | Gérant / Manager                        | manager       |
| commercial@orga.local     | Commercial                              | collaborateur |
| chefprojet@orga.local     | Chef de projet                          | collaborateur |
| technique@orga.local      | Responsable technique et logistique     | collaborateur |
| raf@orga.local            | RAF                                     | collaborateur |
| assistante@orga.local     | Assistante de direction                 | collaborateur |

**Mot de passe initial (tous les comptes) : `orga2026`**

> À changer avant toute mise en production réelle — la création de compte se fait manuellement par le manager (pas de self-service), conformément au brief.

## Structure du projet

```
orga-pilotage/
├── server.js                # point d'entrée Express
├── db/
│   ├── schema.sql           # schéma SQL (users, projects, project_members, apports, notifications, emails_log)
│   ├── database.js          # connexion SQLite + application du schéma
│   └── seed.js               # création des 6 comptes initiaux
├── middleware/
│   └── auth.js               # requireAuth / requireManager
├── routes/
│   ├── auth.js                # connexion / déconnexion / session
│   ├── users.js                # annuaire + création manuelle de comptes (manager)
│   ├── projects.js             # cycle de vie des projets + notifications à la création
│   ├── apports.js              # entité fusionnée "Apport/Tâche" (cf. brief §6)
│   └── notifications.js        # centre de notifications
├── services/
│   └── emailService.js         # envoi d'email mocké (à brancher sur Brevo/Mailgun)
└── public/
    ├── index.html
    ├── css/style.css            # design "instruments de pilotage" (jauges circulaires)
    └── js/app.js                 # SPA : routage, appels API, rendu des 7 pages
```

## Les 7 pages du MVP (brief §8)

1. Connexion
2. Tableau de bord (vue manager = tout ; vue collaborateur = ses projets)
3. Liste des projets
4. Création d'un projet (manager)
5. Détail d'un projet (membres, apports, avancement global, blocages)
6. Mon apport au projet (création + mise à jour)
7. Centre de notifications

## Ce qui est fidèle au brief

- **Un seul type d'email automatique** : l'email d'assignation à la création du projet — aucun scheduler/cron nécessaire.
- **Entité fusionnée "Apport/Tâche"** : une seule table `apports`, pas de double saisie contradictoire possible.
- **Notification interne + email** générés automatiquement à l'ajout d'un membre à un projet.
- **Bonus utile, sans complexité ajoutée** : si un collaborateur signale un blocage dans son apport, le manager reçoit une notification interne (pas d'email, pas de scheduler — c'est un simple insert déclenché par l'action de l'utilisateur, pas une tâche planifiée).

## Ce qui reste hors MVP (V1.1, brief §11)

Emails automatiques de rappel/retard/livraison, export PDF/Excel, vues séparées collaborateur/projet,
gestion fine des tâches distincte des apports, rôle coursier/chauffeur — volontairement absents.

## Passer en production

- Remplacer `services/emailService.js` par un véritable appel API Brevo ou Mailgun (la fonction `envoyerEmail` est le seul point à modifier).
- Définir `SESSION_SECRET` en variable d'environnement.
- Déployer sur un VPS ou le cloud existant de l'entreprise (brief §10) ; le fichier SQLite (`db/orga_pilotage.db`) suffit pour 6 utilisateurs, mais peut être remplacé par PostgreSQL si besoin de montée en charge.
