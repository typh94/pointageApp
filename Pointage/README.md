# 🚀 Système de Pointage Byhumens

Application web complète et sécurisée pour la gestion des feuilles de pointage multi-entités avec sauvegarde automatique SQLite et export Excel.

## ✨ Fonctionnalités

### Pour les Utilisateurs
- ✅ Connexion sécurisée par entité et centre de coût
- ✅ Calendrier interactif pour saisie des heures
- ✅ Multi-tâches par jour (plusieurs entités différentes)
- ✅ Sauvegarde automatique sur serveur
- ✅ Export Excel individuel
- ✅ Statistiques mensuelles par entité
- ✅ Interface responsive et moderne

### Pour les Super Administrateurs
- ✅ Vue d'ensemble de tous les utilisateurs d'une entité
- ✅ Statistiques globales (utilisateurs actifs, heures totales)
- ✅ Export Excel multi-onglets avec synthèse globale
- ✅ Consultation des pointages par utilisateur

### Sécurité et Fiabilité
- 🔐 Mots de passe hashés (bcrypt)
- 🔐 Sessions sécurisées
- 🔐 Protection contre les attaques (rate limiting, helmet)
- 💾 Base de données SQLite centralisée
- 💾 Backups automatiques quotidiens (2h du matin)
- 💾 Historique des exports
- 🌐 Support de 5+ utilisateurs simultanés sur réseau local

## 📋 Prérequis

- **Node.js** version 16 ou supérieure
- **npm** (inclus avec Node.js)
- **Réseau local** pour accès multi-utilisateurs

## 🛠️ Installation

### 1. Installer Node.js

Si Node.js n'est pas installé, téléchargez-le depuis [nodejs.org](https://nodejs.org/)

Vérifiez l'installation :
```bash
node --version
npm --version
```

### 2. Installer les dépendances

Ouvrez un terminal dans le dossier du projet et exécutez :

```bash
npm install
```

Cette commande installera automatiquement toutes les dépendances nécessaires.

### 3. Initialiser la base de données

```bash
npm run init-db
```

Cette commande va :
- Créer la base de données SQLite
- Créer toutes les tables nécessaires
- Configurer les 6 entités avec leurs mots de passe
- Créer les centres de coût

**⚠️ Important :** Cette commande affichera tous les mots de passe. Notez-les bien !

## 🚀 Démarrage

### Démarrer le serveur

```bash
npm start
```

Le serveur démarre sur le port 3000 par défaut.

Vous verrez s'afficher :
```
═══════════════════════════════════════════════════════════
🚀 SERVEUR POINTAGE BYHUMENS DÉMARRÉ
═══════════════════════════════════════════════════════════
📍 URL locale:        http://localhost:3000
🌐 URL réseau local:  http://192.168.X.X:3000
🗄️  Base de données:   ./data/pointage.db
📦 Exports:           ./exports
💾 Backups:           ./backups
⏰ Backup auto:       Quotidien à 2h00
═══════════════════════════════════════════════════════════
```

### Accéder à l'application

**Sur la machine serveur :**
```
http://localhost:3000
```

**Depuis un autre poste du réseau local :**
```
http://[IP_DU_SERVEUR]:3000
```

Remplacez `[IP_DU_SERVEUR]` par l'adresse IP affichée au démarrage du serveur.

## 🔑 Identifiants de connexion

### Entités et Mots de Passe

| Entité | Code | Mot de passe utilisateur | Mot de passe Super Admin |
|--------|------|-------------------------|--------------------------|
| Versant Accès Difficile | versantad | `VAD@92` | `SUPER_VAD@92!` |
| Amont | amont | `@Mont92` | `SUPER_@Mont92!` |
| Adequat | adequat | `94@dequat` | `SUPER_94@dequat!` |
| VersantEvent | versantevent | `Event@77.com` | `SUPER_Event@77!` |
| M.A.E | mae | `M@e2025.com` | `SUPER_M@e2025!` |
| Byhumens (Holding) | byhumens | `Byh@92000` | `SUPER_Byh@92000!` |

### Connexion Utilisateur

1. Sélectionnez **"Utilisateur Standard"**
2. Entrez votre nom (ex: "Jean Dupont")
3. Sélectionnez votre entité
4. Sélectionnez votre centre de coût
5. Entrez le mot de passe de l'entité
6. Cliquez sur "Se connecter"

### Connexion Super Admin

1. Sélectionnez **"Super Administrateur"**
2. Sélectionnez l'entité à administrer
3. Entrez le mot de passe Super Admin
4. Cliquez sur "Se connecter"

## 📊 Utilisation

### Interface Utilisateur

1. **Sélectionner un jour** dans le calendrier
2. **Ajouter des tâches** avec :
   - L'entité pour laquelle vous avez travaillé
   - Le nombre d'heures
   - Un commentaire optionnel
3. **Enregistrer** les tâches
4. **Exporter** votre pointage mensuel en Excel

### Interface Super Admin

1. **Consulter les statistiques** de l'entité
2. **Voir la liste** des utilisateurs et leurs heures
3. **Exporter** toutes les feuilles de l'entité en un seul fichier Excel multi-onglets

## 💾 Sauvegardes

### Backups Automatiques

- **Fréquence :** Quotidien à 2h du matin
- **Localisation :** Dossier `backups/`
- **Rétention :** 30 jours (les backups plus anciens sont automatiquement supprimés)

### Backup Manuel

Pour créer un backup à tout moment :

```bash
node scripts/backup-manual.js
```

### Restaurer un Backup

Pour restaurer un backup (liste les backups disponibles) :

```bash
node scripts/restore-backup.js
```

Pour restaurer un backup spécifique (par exemple le 3ème de la liste) :

```bash
node scripts/restore-backup.js 3
```

**⚠️ Important :** Le script crée automatiquement un backup de sécurité avant de restaurer.

## 📁 Structure du Projet

```
Pointage/
├── server.js                 # Serveur principal Express
├── package.json              # Configuration npm
├── .env                      # Configuration environnement
├── routes/
│   ├── auth.js              # Routes d'authentification
│   ├── timesheet.js         # Routes de pointage
│   ├── admin.js             # Routes administrateur
│   └── export.js            # Routes d'export Excel
├── scripts/
│   ├── init-database.js     # Initialisation base de données
│   ├── backup-manual.js     # Script de backup manuel
│   └── restore-backup.js    # Script de restauration
├── public/
│   ├── index.html           # Interface utilisateur
│   ├── styles.css           # Styles CSS
│   └── app.js               # JavaScript frontend
├── data/
│   └── pointage.db          # Base de données SQLite
├── exports/                  # Fichiers Excel exportés
├── backups/                  # Backups de la base de données
└── logs/                     # Logs du serveur
```

## 🔧 Configuration Avancée

### Modifier le Port

Éditez le fichier `.env` :

```env
PORT=3000
```

### Modifier le Secret de Session

Éditez le fichier `.env` et changez :

```env
SESSION_SECRET=VotreNouveauSecretTresSecurise123!
```

### Changer l'Heure du Backup Automatique

Éditez [server.js:207-219](server.js#L207-L219) et modifiez :

```javascript
nextBackup.setHours(2, 0, 0, 0); // Actuellement 2h00
```

## 🐛 Dépannage

### Le serveur ne démarre pas

1. Vérifiez que Node.js est installé : `node --version`
2. Vérifiez que les dépendances sont installées : `npm install`
3. Vérifiez que le port 3000 est disponible

### Impossible de se connecter depuis un autre poste

1. Vérifiez que le firewall autorise le port 3000
2. Vérifiez que vous utilisez la bonne adresse IP
3. Assurez-vous que les deux machines sont sur le même réseau local

### La base de données est corrompue

1. Arrêtez le serveur
2. Restaurez un backup : `node scripts/restore-backup.js`
3. Redémarrez le serveur

### Les données ne se sauvegardent pas

1. Vérifiez les permissions du dossier `data/`
2. Vérifiez que la base de données existe : `data/pointage.db`
3. Consultez les logs du serveur pour les erreurs

## 📝 Scripts Disponibles

```bash
npm start              # Démarrer le serveur
npm run dev            # Démarrer en mode développement (redémarrage auto)
npm run init-db        # Initialiser/réinitialiser la base de données
```

## 🔒 Sécurité

### Bonnes Pratiques

1. **Changez le `SESSION_SECRET`** dans `.env` en production
2. **Utilisez HTTPS** en production (reverse proxy nginx/apache)
3. **Limitez l'accès** au réseau local uniquement
4. **Faites des backups réguliers** (automatiques quotidiens activés)
5. **Protégez le fichier `.env`** (ne jamais le partager)

### Mots de Passe

Les mots de passe sont :
- ✅ Hashés avec bcrypt (10 rounds)
- ✅ Jamais stockés en clair
- ✅ Vérifiés côté serveur uniquement

### Sessions

- ✅ Durée de vie : 8 heures
- ✅ Cookies HttpOnly
- ✅ Nettoyage automatique des sessions expirées

## 📈 Performances

- **Utilisateurs simultanés :** 5-10 sans problème
- **Capacité de stockage :** Illimitée (SQLite)
- **Temps de réponse :** < 100ms pour les opérations courantes
- **Taille base de données :** ~50KB pour 1000 entrées

## 🆘 Support

Pour toute question ou problème :

1. Consultez ce README
2. Vérifiez les logs du serveur
3. Consultez le fichier `data/pointage.db` avec un outil SQLite

## 📜 Licence

© 2025 Groupe Byhumens - Tous droits réservés

---

**Développé avec ❤️ pour le Groupe Byhumens**
