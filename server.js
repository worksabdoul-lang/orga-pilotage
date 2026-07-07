const express = require('express');
const session = require('express-session');
const path = require('path');

require('./db/database'); // initialise la base + applique le schéma
const { seed } = require('./db/seed');
seed(); // idempotent : ne crée que les utilisateurs manquants

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const projectRoutes = require('./routes/projects');
const apportRoutes = require('./routes/apports');
const notificationRoutes = require('./routes/notifications');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'orga-pilotage-secret-dev',
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 8, // 8h
      httpOnly: true
    }
  })
);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/apports', apportRoutes);
app.use('/api/notifications', notificationRoutes);

app.use(express.static(path.join(__dirname, 'public')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`ORGA Pilotage — serveur démarré sur http://localhost:${PORT}`);
});
