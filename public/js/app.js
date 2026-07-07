/* ==================================================================
   ORGA PILOTAGE — Front-end (vanilla JS, sans framework)
   SPA à routage par hash (#/dashboard, #/projets/12, ...)
   ================================================================== */

const app = document.getElementById('app');

const state = {
  user: null,
  route: '#/connexion',
  usersCache: null,
  notifCount: 0
};

/* ---------------------- Libellés (FR) ---------------------- */

const LABEL_STATUT_PROJET = {
  non_commence: 'Non commencé', en_cours: 'En cours', bloque: 'Bloqué',
  termine: 'Terminé', livre: 'Livré', valide: 'Validé'
};
const LABEL_STATUT_APPORT = {
  non_commence: 'Non commencé', en_cours: 'En cours', bloque: 'Bloqué', termine: 'Terminé'
};
const LABEL_PRIORITE = { basse: 'Basse', normale: 'Normale', haute: 'Haute', urgente: 'Urgente' };

/* ---------------------- Appels API ---------------------- */

async function api(method, path, body) {
  const res = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await res.json(); } catch (e) { /* pas de corps */ }
  if (!res.ok) {
    throw new Error((data && data.error) || `Erreur ${res.status}`);
  }
  return data;
}

/* ---------------------- Icônes (SVG ligne, style instrument) ---------------------- */

const ICONES = {
  compas: `<svg class="badge-compas" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="20" cy="20" r="18" stroke="#D98E3E" stroke-width="2"/>
    <circle cx="20" cy="20" r="2" fill="#D98E3E"/>
    <path d="M20 6 L23 18 L20 20 L17 18 Z" fill="#D98E3E"/>
    <path d="M20 34 L17 22 L20 20 L23 22 Z" fill="#4A5670"/>
  </svg>`,
  tableau: `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="11" width="8" height="10" rx="1.5"/><rect x="3" y="14" width="8" height="7" rx="1.5"/></svg>`,
  liste: `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="3.5" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="3.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="3.5" cy="18" r="1.4" fill="currentColor" stroke="none"/></svg>`,
  plus: `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  apport: `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 19V6a2 2 0 0 1 2-2h9l5 5v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><path d="M15 4v5h5"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
  cloche: `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>`,
  sortie: `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3"/><polyline points="15 16 20 12 15 8"/><line x1="20" y1="12" x2="9" y2="12"/></svg>`,
  retour: `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:16px;height:16px"><polyline points="14 6 8 12 14 18"/></svg>`,
  alerte: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:16px;height:16px"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>`,
  assign: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:16px;height:16px"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="16" y1="11" x2="22" y2="11"/></svg>`
};

/* ---------------------- Jauge circulaire (signature visuelle) ---------------------- */

function jaugeSVG(pourcentage, { taille = 64, epaisseur = 6 } = {}) {
  const p = Math.max(0, Math.min(100, Math.round(pourcentage)));
  const rayon = (taille - epaisseur) / 2;
  const circonference = 2 * Math.PI * rayon;
  const offset = circonference * (1 - p / 100);
  let couleur = 'var(--jade)';
  if (p < 40) couleur = 'var(--cuivre)';
  if (p === 0) couleur = 'var(--ardoise-clair)';
  return `
    <div class="jauge" style="width:${taille}px;height:${taille}px">
      <svg width="${taille}" height="${taille}" viewBox="0 0 ${taille} ${taille}">
        <circle cx="${taille/2}" cy="${taille/2}" r="${rayon}" fill="none" stroke="var(--brouillard)" stroke-width="${epaisseur}"/>
        <circle cx="${taille/2}" cy="${taille/2}" r="${rayon}" fill="none" stroke="${couleur}" stroke-width="${epaisseur}"
          stroke-linecap="round" stroke-dasharray="${circonference}" stroke-dashoffset="${offset}"
          transform="rotate(-90 ${taille/2} ${taille/2})"/>
      </svg>
      <span class="valeur" style="font-size:${taille/4.2}px">${p}%</span>
    </div>`;
}

/* ---------------------- Aides diverses ---------------------- */

function initiales(prenom, nom) {
  return `${(prenom||'?')[0]}${(nom||'?')[0]}`.toUpperCase();
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso.replace(' ', 'T'));
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateHeure(iso) {
  if (!iso) return '—';
  const d = new Date(iso.replace(' ', 'T'));
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) + ' à ' +
    d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function toast(message, type = 'succes') {
  const div = document.createElement('div');
  div.className = 'toast';
  div.style.background = type === 'erreur' ? 'var(--braise)' : 'var(--abysse)';
  div.textContent = message;
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 3200);
}

function echapper(str) {
  if (str === null || str === undefined) return '';
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

async function getUsersCache() {
  if (!state.usersCache) state.usersCache = await api('GET', '/users');
  return state.usersCache;
}

/* ---------------------- Routeur ---------------------- */

window.addEventListener('hashchange', () => router());

function naviguer(route) {
  window.location.hash = route;
}

async function router() {
  const hash = window.location.hash || '#/connexion';
  state.route = hash;

  if (!state.user && hash !== '#/connexion') {
    try {
      state.user = await api('GET', '/auth/me');
    } catch (e) {
      window.location.hash = '#/connexion';
      return renderConnexion();
    }
  }

  if (hash === '#/connexion') {
    if (state.user) { window.location.hash = '#/tableau-de-bord'; return; }
    return renderConnexion();
  }

  const [, , segment, param] = hash.split('/');

  try {
    if (hash === '#/tableau-de-bord' || hash === '') return renderAvecCoquille(renderTableauDeBord);
    if (hash === '#/projets') return renderAvecCoquille(renderListeProjets);
    if (hash === '#/projets/nouveau') return renderAvecCoquille(renderFormulaireProjet);
    if (segment === 'projets' && param) return renderAvecCoquille(() => renderDetailProjet(Number(param)));
    if (hash === '#/mon-apport') return renderAvecCoquille(renderMonApport);
    if (hash === '#/notifications') return renderAvecCoquille(renderNotifications);
    return renderAvecCoquille(renderTableauDeBord);
  } catch (e) {
    app.innerHTML = `<div class="vide"><h3>Une erreur est survenue</h3><p>${echapper(e.message)}</p></div>`;
  }
}

/* ---------------------- Écran de connexion ---------------------- */

function renderConnexion() {
  app.innerHTML = `
    <div class="ecran-connexion">
      <div class="carte-connexion">
        <div class="logo-connexion">
          ${ICONES.compas}
          <div>
            <div class="nom-app">ORGA Pilotage</div>
            <div class="sous-titre">Suivi d'avancement projets</div>
          </div>
        </div>
        <div id="zone-erreur"></div>
        <form id="form-connexion">
          <div class="champ">
            <label>Email</label>
            <input type="email" name="email" required autocomplete="username" placeholder="prenom@orga.local">
          </div>
          <div class="champ">
            <label>Mot de passe</label>
            <input type="password" name="password" required autocomplete="current-password" placeholder="••••••••">
          </div>
          <button class="btn btn-primaire btn-large" type="submit">Se connecter</button>
        </form>
        <div class="comptes-demo">
          Comptes de démonstration (mot de passe : <code>orga2026</code>) :<br>
          <code>manager@orga.local</code> — Gérant / Manager<br>
          <code>chefprojet@orga.local</code> — Chef de projet<br>
          <code>commercial@orga.local</code>, <code>technique@orga.local</code>, <code>raf@orga.local</code>, <code>assistante@orga.local</code>
        </div>
      </div>
    </div>`;

  document.getElementById('form-connexion').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const zoneErreur = document.getElementById('zone-erreur');
    zoneErreur.innerHTML = '';
    try {
      state.user = await api('POST', '/auth/login', { email: fd.get('email'), password: fd.get('password') });
      naviguer('#/tableau-de-bord');
      router();
    } catch (err) {
      zoneErreur.innerHTML = `<div class="message-erreur">${echapper(err.message)}</div>`;
    }
  });
}

/* ---------------------- Coquille (sidebar + contenu) ---------------------- */

async function renderAvecCoquille(renderContenu) {
  let count = 0;
  try { count = (await api('GET', '/notifications/non-lues/count')).count; } catch (e) {}
  state.notifCount = count;

  const u = state.user;
  const estActif = (r) => state.route.startsWith(r) ? 'actif' : '';

  app.innerHTML = `
    <div class="coquille">
      <nav class="sidebar">
        <div class="logo-connexion">
          ${ICONES.compas}
          <div>
            <div class="nom-app">ORGA Pilotage</div>
            <div class="sous-titre">Suivi de projets</div>
          </div>
        </div>

        <button class="nav-item ${estActif('#/tableau-de-bord')}" data-route="#/tableau-de-bord">${ICONES.tableau}<span class="libelle">Tableau de bord</span></button>
        <button class="nav-item ${estActif('#/projets')}" data-route="#/projets">${ICONES.liste}<span class="libelle">Projets</span></button>
        ${u.role === 'manager' ? `<button class="nav-item ${estActif('#/projets/nouveau')}" data-route="#/projets/nouveau">${ICONES.plus}<span class="libelle">Nouveau projet</span></button>` : ''}
        <button class="nav-item ${estActif('#/mon-apport')}" data-route="#/mon-apport">${ICONES.apport}<span class="libelle">Mon apport</span></button>
        <button class="nav-item ${estActif('#/notifications')}" data-route="#/notifications">${ICONES.cloche}<span class="libelle">Notifications</span>${count > 0 ? `<span class="compteur">${count}</span>` : ''}</button>

        <div class="sidebar-bas">
          <div class="profil-mini">
            <div class="avatar">${initiales(u.prenom, u.nom)}</div>
            <div>
              <div class="nom">${echapper(u.prenom)} ${echapper(u.nom)}</div>
              <div class="poste">${echapper(u.poste)}</div>
            </div>
          </div>
          <button class="nav-item" id="btn-deconnexion">${ICONES.sortie}<span class="libelle">Déconnexion</span></button>
        </div>
      </nav>
      <main class="contenu" id="contenu"></main>
    </div>`;

  document.querySelectorAll('[data-route]').forEach(btn => {
    btn.addEventListener('click', () => naviguer(btn.dataset.route));
  });
  document.getElementById('btn-deconnexion').addEventListener('click', async () => {
    await api('POST', '/auth/logout');
    state.user = null;
    naviguer('#/connexion');
    router();
  });

  const contenu = document.getElementById('contenu');
  contenu.innerHTML = '<div class="chargement">Chargement…</div>';
  await renderContenu(contenu);
}

/* ---------------------- Tableau de bord ---------------------- */

async function renderTableauDeBord(contenu) {
  const projets = await api('GET', '/projects');
  const u = state.user;

  const enCours = projets.filter(p => p.statut === 'en_cours').length;
  const bloques = projets.filter(p => p.statut === 'bloque').length;
  const termines = projets.filter(p => ['termine', 'livre', 'valide'].includes(p.statut)).length;

  contenu.innerHTML = `
    <div class="entete-page">
      <div>
        <div class="eyebrow">${u.role === 'manager' ? "Vue d'ensemble" : 'Mes projets'}</div>
        <h1>Bonjour ${echapper(u.prenom)}</h1>
        <div class="sous-titre-page">${u.role === 'manager' ? "Voici l'état de vos projets en cours de pilotage." : 'Voici les projets auxquels vous contribuez.'}</div>
      </div>
      ${u.role === 'manager' ? `<button class="btn btn-primaire" data-route="#/projets/nouveau">${ICONES.plus} Nouveau projet</button>` : ''}
    </div>

    <div class="grille-cartes" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); margin-bottom:30px;">
      <div class="carte"><div class="eyebrow">Total projets</div><h2>${projets.length}</h2></div>
      <div class="carte"><div class="eyebrow">En cours</div><h2 style="color:var(--jade)">${enCours}</h2></div>
      <div class="carte"><div class="eyebrow">Bloqués</div><h2 style="color:var(--braise)">${bloques}</h2></div>
      <div class="carte"><div class="eyebrow">Terminés / livrés</div><h2 style="color:var(--cuivre)">${termines}</h2></div>
    </div>

    <div class="section-titre">Projets</div>
    <div class="grille-cartes" id="grille-projets"></div>`;

  contenu.querySelector('[data-route]')?.addEventListener('click', (e) => naviguer(e.currentTarget.dataset.route));

  const grille = document.getElementById('grille-projets');
  if (projets.length === 0) {
    grille.innerHTML = `<div class="vide" style="grid-column:1/-1"><h3>Aucun projet pour le moment</h3><p>${u.role === 'manager' ? 'Créez votre premier projet pour démarrer le suivi.' : "Vous serez notifié dès qu'un projet vous sera assigné."}</p></div>`;
    return;
  }
  grille.innerHTML = projets.map(carteProjetHTML).join('');
  grille.querySelectorAll('.carte-projet').forEach(c => {
    c.addEventListener('click', () => naviguer(`#/projets/${c.dataset.id}`));
  });
}

function carteProjetHTML(p) {
  return `
    <div class="carte carte-projet" data-id="${p.id}">
      ${jaugeSVG(p.avancementGlobal, { taille: 56, epaisseur: 5 })}
      <div class="infos">
        <h3>${echapper(p.nom)}</h3>
        <div class="meta">${p.nbMembres} membre${p.nbMembres > 1 ? 's' : ''} · échéance ${formatDate(p.date_limite)}</div>
        <div class="pied">
          <span class="badge badge-${p.statut}">${LABEL_STATUT_PROJET[p.statut]}</span>
          <span class="badge badge-priorite-${p.priorite}">${LABEL_PRIORITE[p.priorite]}</span>
        </div>
      </div>
    </div>`;
}

/* ---------------------- Liste des projets ---------------------- */

async function renderListeProjets(contenu) {
  const projets = await api('GET', '/projects');
  const u = state.user;

  contenu.innerHTML = `
    <div class="entete-page">
      <div><div class="eyebrow">Pilotage</div><h1>Projets</h1></div>
      ${u.role === 'manager' ? `<button class="btn btn-primaire" data-route="#/projets/nouveau">${ICONES.plus} Nouveau projet</button>` : ''}
    </div>
    <div class="grille-cartes" id="grille-projets"></div>`;

  contenu.querySelector('[data-route]')?.addEventListener('click', (e) => naviguer(e.currentTarget.dataset.route));

  const grille = document.getElementById('grille-projets');
  if (projets.length === 0) {
    grille.innerHTML = `<div class="vide" style="grid-column:1/-1"><h3>Aucun projet</h3><p>Rien à afficher ici pour le moment.</p></div>`;
    return;
  }
  grille.innerHTML = projets.map(carteProjetHTML).join('');
  grille.querySelectorAll('.carte-projet').forEach(c => {
    c.addEventListener('click', () => naviguer(`#/projets/${c.dataset.id}`));
  });
}

/* ---------------------- Création de projet ---------------------- */

async function renderFormulaireProjet(contenu) {
  if (state.user.role !== 'manager') {
    contenu.innerHTML = `<div class="vide"><h3>Action réservée au manager</h3></div>`;
    return;
  }
  const utilisateurs = (await getUsersCache()).filter(u => u.id !== state.user.id && u.statut === 'actif');

  contenu.innerHTML = `
    <button class="lien-retour" id="btn-retour">${ICONES.retour} Retour</button>
    <div class="entete-page"><div><div class="eyebrow">Nouveau</div><h1>Créer un projet</h1><div class="sous-titre-page">Le manager crée le projet et sélectionne les membres impliqués.</div></div></div>

    <div id="zone-erreur"></div>
    <form id="form-projet" class="formulaire carte">
      <div class="champ"><label>Nom du projet *</label><input name="nom" required placeholder="Ex. Refonte du site vitrine"></div>
      <div class="champ"><label>Description courte</label><textarea name="description" placeholder="En quelques phrases..."></textarea></div>
      <div class="champ"><label>Objectif</label><input name="objectif" placeholder="Ce que le projet doit accomplir"></div>
      <div class="champ"><label>Client / bénéficiaire</label><input name="client" placeholder="Optionnel"></div>

      <div class="grille-2">
        <div class="champ"><label>Date de début</label><input type="date" name="date_debut"></div>
        <div class="champ"><label>Date limite</label><input type="date" name="date_limite"></div>
      </div>

      <div class="grille-2">
        <div class="champ">
          <label>Priorité</label>
          <select name="priorite">
            <option value="basse">Basse</option>
            <option value="normale" selected>Normale</option>
            <option value="haute">Haute</option>
            <option value="urgente">Urgente</option>
          </select>
        </div>
        <div class="champ">
          <label>Responsable principal</label>
          <select name="responsable_principal_id">
            <option value="">— Aucun —</option>
            ${utilisateurs.map(u => `<option value="${u.id}">${echapper(u.prenom)} ${echapper(u.nom)} — ${echapper(u.poste)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="champ">
        <label>Membres impliqués</label>
        <div class="liste-membres">
          ${utilisateurs.map(u => `
            <label class="option-membre">
              <input type="checkbox" name="membres" value="${u.id}">
              <span>${echapper(u.prenom)} ${echapper(u.nom)}</span>
              <span class="poste">— ${echapper(u.poste)}</span>
            </label>`).join('')}
        </div>
      </div>

      <div class="champ"><label>Observations</label><textarea name="observations" placeholder="Optionnel"></textarea></div>

      <div class="actions-formulaire">
        <button type="submit" class="btn btn-primaire">Créer le projet</button>
        <button type="button" class="btn btn-secondaire" id="btn-annuler">Annuler</button>
      </div>
    </form>`;

  document.getElementById('btn-retour').addEventListener('click', () => naviguer('#/projets'));
  document.getElementById('btn-annuler').addEventListener('click', () => naviguer('#/projets'));

  document.getElementById('form-projet').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const membres = fd.getAll('membres').map(Number);
    const payload = {
      nom: fd.get('nom'), description: fd.get('description'), objectif: fd.get('objectif'),
      client: fd.get('client'), date_debut: fd.get('date_debut') || null, date_limite: fd.get('date_limite') || null,
      priorite: fd.get('priorite'), responsable_principal_id: fd.get('responsable_principal_id') || null,
      observations: fd.get('observations'), membres
    };
    try {
      const projet = await api('POST', '/projects', payload);
      toast(`Projet "${projet.nom}" créé — ${membres.length} membre(s) notifié(s).`);
      naviguer(`#/projets/${projet.id}`);
    } catch (err) {
      document.getElementById('zone-erreur').innerHTML = `<div class="message-erreur">${echapper(err.message)}</div>`;
    }
  });
}

/* ---------------------- Détail d'un projet ---------------------- */

async function renderDetailProjet(id) {
  const contenu = document.getElementById('contenu');
  const p = await api('GET', `/projects/${id}`);
  const u = state.user;
  const estMembre = p.membres.some(m => m.id === u.id);
  const monApport = p.apports.find(a => a.user_id === u.id);

  contenu.innerHTML = `
    <button class="lien-retour" id="btn-retour">${ICONES.retour} Retour aux projets</button>

    <div class="entete-projet">
      ${jaugeSVG(p.avancementGlobal, { taille: 84, epaisseur: 7 })}
      <div>
        <div class="eyebrow">Projet · ${p.client ? echapper(p.client) : 'Interne'}</div>
        <h1>${echapper(p.nom)}</h1>
        <div class="sous-titre-page">${echapper(p.description || 'Pas de description.')}</div>
        <div class="badges">
          <span class="badge badge-${p.statut}">${LABEL_STATUT_PROJET[p.statut]}</span>
          <span class="badge badge-priorite-${p.priorite}">${LABEL_PRIORITE[p.priorite]}</span>
          ${p.enBlocage ? `<span class="badge badge-bloque">${ICONES.alerte} Blocage signalé</span>` : ''}
        </div>
      </div>
    </div>

    <div class="grille-cartes" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));">
      <div class="carte"><div class="eyebrow">Responsable principal</div><h3 style="font-size:14px">${p.resp_prenom ? echapper(p.resp_prenom) + ' ' + echapper(p.resp_nom) : '—'}</h3></div>
      <div class="carte"><div class="eyebrow">Date de début</div><h3 style="font-size:14px">${formatDate(p.date_debut)}</h3></div>
      <div class="carte"><div class="eyebrow">Date limite</div><h3 style="font-size:14px">${formatDate(p.date_limite)}</h3></div>
      <div class="carte"><div class="eyebrow">Objectif</div><h3 style="font-size:14px">${echapper(p.objectif || '—')}</h3></div>
    </div>

    ${u.role === 'manager' ? `
    <div class="section-titre">Statut du projet</div>
    <div class="carte" style="max-width:420px">
      <div class="champ" style="margin-bottom:12px">
        <label>Changer le statut</label>
        <select id="select-statut">
          ${Object.entries(LABEL_STATUT_PROJET).map(([v,l]) => `<option value="${v}" ${v===p.statut?'selected':''}>${l}</option>`).join('')}
        </select>
      </div>
      <button class="btn btn-primaire" id="btn-maj-statut">Mettre à jour</button>
    </div>` : ''}

    <div class="section-titre">Membres (${p.membres.length})</div>
    <div class="carte">
      ${p.membres.length ? p.membres.map(m => `
        <div class="ligne-membre">
          <div class="avatar" style="background:var(--brume-2);color:var(--ardoise)">${initiales(m.prenom, m.nom)}</div>
          <div><div class="nom">${echapper(m.prenom)} ${echapper(m.nom)}</div><div class="poste">${echapper(m.poste)}</div></div>
        </div>`).join('') : '<div class="vide">Aucun membre assigné.</div>'}
    </div>

    <div class="section-titre">Apports / tâches</div>
    ${estMembre && !monApport ? `<button class="btn btn-primaire" id="btn-ajouter-apport" style="margin-bottom:14px">${ICONES.plus} Renseigner mon apport</button>` : ''}
    <div id="liste-apports">
      ${p.apports.length ? p.apports.map(apportCarteHTML).join('') : "<div class=\"vide\">Aucun apport renseigné pour l'instant.</div>"}
    </div>`;

  document.getElementById('btn-retour').addEventListener('click', () => naviguer('#/projets'));

  const btnStatut = document.getElementById('btn-maj-statut');
  if (btnStatut) {
    btnStatut.addEventListener('click', async () => {
      const statut = document.getElementById('select-statut').value;
      await api('PUT', `/projects/${id}`, { statut });
      toast('Statut du projet mis à jour.');
      renderDetailProjet(id);
    });
  }

  const btnAjouter = document.getElementById('btn-ajouter-apport');
  if (btnAjouter) {
    btnAjouter.addEventListener('click', () => ouvrirFormulaireApport({ project_id: id }, () => renderDetailProjet(id)));
  }

  document.querySelectorAll('.carte-apport[data-editable="1"]').forEach(carte => {
    carte.querySelector('.btn-modifier-apport')?.addEventListener('click', () => {
      const apportId = Number(carte.dataset.apportId);
      const apport = p.apports.find(a => a.id === apportId);
      ouvrirFormulaireApport(apport, () => renderDetailProjet(id));
    });
  });
}

function apportCarteHTML(a) {
  const modifiable = a.user_id === state.user.id || state.user.role === 'manager';
  return `
    <div class="carte carte-apport" data-editable="${modifiable ? '1' : '0'}" data-apport-id="${a.id}">
      <div class="entete-apport">
        <div>
          <div class="auteur">${echapper(a.user_prenom)} ${echapper(a.user_nom)}</div>
          <div class="meta" style="font-size:12px;color:var(--ardoise-clair)">${echapper(a.role_projet || 'Rôle non précisé')} · maj ${formatDateHeure(a.updated_at)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <span class="badge badge-${a.statut}">${LABEL_STATUT_APPORT[a.statut]}</span>
          ${modifiable ? `<button class="btn btn-secondaire btn-modifier-apport" style="padding:6px 10px;font-size:12px">Modifier</button>` : ''}
        </div>
      </div>
      ${a.description_travail ? `<div class="champ-lecture"><div class="label">Travail</div>${echapper(a.description_travail)}</div>` : ''}
      <div class="barre-avancement"><div style="width:${a.avancement}%"></div></div>
      <div class="meta" style="margin-top:4px;font-family:var(--font-mono);font-size:12px">${a.avancement}% d'avancement</div>
      ${a.prochaine_action ? `<div class="champ-lecture"><div class="label">Prochaine action</div>${echapper(a.prochaine_action)}</div>` : ''}
      ${a.blocage ? `<div class="blocage-alerte">${ICONES.alerte} Blocage signalé : ${echapper(a.blocage)}</div>` : ''}
      ${a.commentaire ? `<div class="champ-lecture"><div class="label">Commentaire</div>${echapper(a.commentaire)}</div>` : ''}
    </div>`;
}

/* ---------------------- Formulaire d'apport (modale simple in-page) ---------------------- */

function ouvrirFormulaireApport(apport, onSuccess) {
  const estNouveau = !apport.id;
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,26,46,0.5);display:flex;align-items:center;justify-content:center;z-index:200;padding:20px;';
  overlay.innerHTML = `
    <div class="carte" style="max-width:520px;width:100%;max-height:88vh;overflow-y:auto">
      <h2 style="margin-bottom:16px">${estNouveau ? 'Renseigner mon apport' : 'Mettre à jour mon apport'}</h2>
      <div id="zone-erreur-apport"></div>
      <form id="form-apport">
        <div class="champ"><label>Mon rôle sur ce projet</label><input name="role_projet" value="${echapper(apport.role_projet || '')}" placeholder="Ex. Intégration front-end"></div>
        <div class="champ"><label>Description du travail / tâches prévues</label><textarea name="description_travail">${echapper(apport.description_travail || '')}</textarea></div>
        <div class="grille-2">
          <div class="champ"><label>Délai prévu</label><input type="date" name="delai" value="${apport.delai || ''}"></div>
          <div class="champ">
            <label>Statut</label>
            <select name="statut">
              ${Object.entries(LABEL_STATUT_APPORT).map(([v,l]) => `<option value="${v}" ${v===(apport.statut||'non_commence')?'selected':''}>${l}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="champ">
          <label>Avancement : <span id="valeur-avancement">${apport.avancement || 0}</span>%</label>
          <input type="range" name="avancement" min="0" max="100" value="${apport.avancement || 0}" id="slider-avancement" style="width:100%">
        </div>
        <div class="champ"><label>Blocage éventuel</label><textarea name="blocage" placeholder="Laisser vide si aucun blocage">${echapper(apport.blocage || '')}</textarea></div>
        <div class="champ"><label>Prochaine action</label><input name="prochaine_action" value="${echapper(apport.prochaine_action || '')}"></div>
        <div class="champ"><label>Commentaire</label><textarea name="commentaire">${echapper(apport.commentaire || '')}</textarea></div>
        <div class="actions-formulaire">
          <button type="submit" class="btn btn-primaire">Enregistrer</button>
          <button type="button" class="btn btn-secondaire" id="btn-fermer-apport">Annuler</button>
        </div>
      </form>
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelector('#slider-avancement').addEventListener('input', (e) => {
    overlay.querySelector('#valeur-avancement').textContent = e.target.value;
  });
  overlay.querySelector('#btn-fermer-apport').addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

  overlay.querySelector('#form-apport').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      role_projet: fd.get('role_projet'), description_travail: fd.get('description_travail'),
      delai: fd.get('delai') || null, statut: fd.get('statut'), avancement: Number(fd.get('avancement')),
      blocage: fd.get('blocage'), prochaine_action: fd.get('prochaine_action'), commentaire: fd.get('commentaire')
    };
    try {
      if (estNouveau) {
        payload.project_id = apport.project_id;
        await api('POST', '/apports', payload);
        toast('Apport enregistré.');
      } else {
        await api('PUT', `/apports/${apport.id}`, payload);
        toast('Apport mis à jour.');
      }
      overlay.remove();
      onSuccess();
    } catch (err) {
      overlay.querySelector('#zone-erreur-apport').innerHTML = `<div class="message-erreur">${echapper(err.message)}</div>`;
    }
  });
}

/* ---------------------- Mon apport (vue transverse tous projets) ---------------------- */

async function renderMonApport(contenu) {
  const apports = await api('GET', '/apports/mine');
  const projets = await api('GET', '/projects');

  contenu.innerHTML = `
    <div class="entete-page"><div><div class="eyebrow">Mon activité</div><h1>Mon apport au projet</h1><div class="sous-titre-page">Retrouvez et mettez à jour vos apports sur chaque projet.</div></div></div>
    <div id="liste-mes-apports">
      ${apports.length ? apports.map(a => `
        <div class="carte carte-apport" style="margin-bottom:12px">
          <div class="entete-apport">
            <div>
              <div class="auteur">${echapper(a.projet_nom)}</div>
              <div class="meta" style="font-size:12px;color:var(--ardoise-clair)">${echapper(a.role_projet || 'Rôle non précisé')} · maj ${formatDateHeure(a.updated_at)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px">
              <span class="badge badge-${a.statut}">${LABEL_STATUT_APPORT[a.statut]}</span>
              <button class="btn btn-secondaire btn-voir-projet" data-id="${a.project_id}" style="padding:6px 10px;font-size:12px">Voir le projet</button>
            </div>
          </div>
          <div class="barre-avancement"><div style="width:${a.avancement}%"></div></div>
          <div class="meta" style="margin-top:4px;font-family:var(--font-mono);font-size:12px">${a.avancement}% d'avancement</div>
          ${a.blocage ? `<div class="blocage-alerte">${ICONES.alerte} ${echapper(a.blocage)}</div>` : ''}
        </div>`).join('') : '<div class="vide"><h3>Aucun apport pour le moment</h3><p>Ouvrez un projet auquel vous participez pour renseigner votre apport.</p></div>'}
    </div>

    ${projets.filter(p => !apports.some(a => a.project_id === p.id)).length ? `
    <div class="section-titre">Projets sans apport renseigné</div>
    <div class="grille-cartes">
      ${projets.filter(p => !apports.some(a => a.project_id === p.id)).map(p => `
        <div class="carte carte-projet" data-id="${p.id}">
          ${jaugeSVG(p.avancementGlobal, { taille: 48, epaisseur: 5 })}
          <div class="infos"><h3>${echapper(p.nom)}</h3><div class="meta">Pas encore d'apport renseigné</div></div>
        </div>`).join('')}
    </div>` : ''}`;

  contenu.querySelectorAll('.btn-voir-projet').forEach(btn => btn.addEventListener('click', (e) => naviguer(`#/projets/${e.currentTarget.dataset.id}`)));
  contenu.querySelectorAll('.carte-projet').forEach(c => c.addEventListener('click', () => naviguer(`#/projets/${c.dataset.id}`)));
}

/* ---------------------- Centre de notifications ---------------------- */

async function renderNotifications(contenu) {
  const notifications = await api('GET', '/notifications');

  contenu.innerHTML = `
    <div class="entete-page">
      <div><div class="eyebrow">Centre de notifications</div><h1>Notifications</h1></div>
      ${notifications.some(n => !n.lu) ? `<button class="btn btn-secondaire" id="btn-tout-lire">Tout marquer comme lu</button>` : ''}
    </div>
    <div class="liste-notifications">
      ${notifications.length ? notifications.map(n => `
        <div class="notif ${n.lu ? '' : 'non-lue'}" data-id="${n.id}" data-project="${n.project_id || ''}">
          <div class="icone-notif ${n.type === 'blocage' ? 'blocage' : ''}">${n.type === 'blocage' ? ICONES.alerte : ICONES.assign}</div>
          <div style="flex:1">
            <div class="titre-notif">${echapper(n.titre)}</div>
            <div class="message-notif">${echapper(n.message)}</div>
            <div class="date-notif">${formatDateHeure(n.created_at)}${n.projet_nom ? ' · ' + echapper(n.projet_nom) : ''}</div>
          </div>
        </div>`).join('') : '<div class="vide"><h3>Aucune notification</h3><p>Vous serez averti ici lors de vos assignations à un projet.</p></div>'}
    </div>`;

  document.getElementById('btn-tout-lire')?.addEventListener('click', async () => {
    await api('PATCH', '/notifications/tout-lire');
    renderNotifications(contenu);
  });

  contenu.querySelectorAll('.notif').forEach(el => {
    el.addEventListener('click', async () => {
      const id = el.dataset.id;
      if (el.classList.contains('non-lue')) {
        await api('PATCH', `/notifications/${id}/lu`);
        el.classList.remove('non-lue');
      }
      if (el.dataset.project) naviguer(`#/projets/${el.dataset.project}`);
    });
  });
}

/* ---------------------- Démarrage ---------------------- */

router();
