# 🛠️ Commandes Utiles

## 📦 Installation & Configuration

```bash
# Installer les dépendances
npm install

# Initialiser la base de données
npm run init-db

# Réinitialiser complètement la base de données (⚠️ efface toutes les données)
npm run init-db
```

## 🚀 Démarrage & Arrêt

```bash
# Démarrer le serveur
npm start

# Démarrer en mode développement (redémarrage automatique)
npm run dev

# Arrêter le serveur
# Dans le terminal, appuyez sur: Ctrl+C
```

## 💾 Backups

```bash
# Créer un backup manuel
node scripts/backup-manual.js

# Lister et restaurer un backup
node scripts/restore-backup.js

# Restaurer un backup spécifique (ex: le 3ème)
node scripts/restore-backup.js 3
```

## 🔍 Vérifications

```bash
# Vérifier la version de Node.js
node --version

# Vérifier la version de npm
npm --version

# Vérifier que le serveur répond
curl http://localhost:3000/api/health

# Lister les processus Node.js actifs
# Windows:
tasklist | findstr node

# Mac/Linux:
ps aux | grep node
```

## 📁 Gestion des Fichiers

```bash
# Voir la taille de la base de données
# Windows:
dir data\pointage.db

# Mac/Linux:
ls -lh data/pointage.db

# Lister les backups
# Windows:
dir backups

# Mac/Linux:
ls -lh backups/

# Lister les exports
# Windows:
dir exports

# Mac/Linux:
ls -lh exports/
```

## 🧹 Maintenance

```bash
# Nettoyer les exports anciens (+ de 90 jours)
# Windows:
forfiles /p exports /s /d -90 /c "cmd /c del @file"

# Mac/Linux:
find exports/ -name "*.xlsx" -mtime +90 -delete

# Nettoyer les backups anciens (+ de 60 jours)
# Mac/Linux:
find backups/ -name "*.db" -mtime +60 -delete

# Voir l'espace disque utilisé
# Windows:
dir /s data exports backups

# Mac/Linux:
du -sh data/ exports/ backups/
```

## 🔧 Dépannage

```bash
# Réinstaller toutes les dépendances
rm -rf node_modules package-lock.json
npm install

# Vérifier les dépendances manquantes
npm list

# Vérifier les mises à jour de sécurité
npm audit

# Corriger les vulnérabilités automatiquement
npm audit fix

# Voir les logs du serveur en temps réel
# (Si vous avez configuré un fichier de logs)
tail -f logs/server.log
```

## 🌐 Réseau

```bash
# Trouver votre adresse IP locale
# Windows:
ipconfig

# Mac/Linux:
ifconfig
# ou
ip addr show

# Tester l'accessibilité depuis un autre PC
# Sur l'autre PC, exécutez:
ping [IP_DU_SERVEUR]

# Vérifier que le port 3000 est ouvert
# Windows:
netstat -an | findstr :3000

# Mac/Linux:
netstat -an | grep 3000
# ou
lsof -i :3000
```

## 🗃️ Base de Données

```bash
# Ouvrir la base de données SQLite (nécessite sqlite3)
sqlite3 data/pointage.db

# Commandes SQLite utiles:
.tables              # Lister les tables
.schema users        # Voir la structure d'une table
SELECT COUNT(*) FROM timesheet_entries;  # Compter les entrées
.quit                # Quitter

# Exporter la base en SQL
sqlite3 data/pointage.db .dump > backup.sql

# Importer depuis SQL
sqlite3 data/pointage.db < backup.sql
```

## 📊 Statistiques Rapides

```bash
# Nombre d'utilisateurs
sqlite3 data/pointage.db "SELECT COUNT(*) FROM users;"

# Nombre de pointages ce mois
sqlite3 data/pointage.db "SELECT COUNT(*) FROM timesheet_entries WHERE strftime('%Y-%m', entry_date) = strftime('%Y-%m', 'now');"

# Total des heures ce mois
sqlite3 data/pointage.db "SELECT SUM(hours) FROM timesheet_entries WHERE strftime('%Y-%m', entry_date) = strftime('%Y-%m', 'now');"

# Dernières connexions
sqlite3 data/pointage.db "SELECT name, last_login FROM users ORDER BY last_login DESC LIMIT 5;"
```

## 🔒 Sécurité

```bash
# Changer le SECRET de session
# Éditez le fichier .env et modifiez SESSION_SECRET

# Vérifier les permissions des fichiers sensibles
# Mac/Linux:
ls -la .env data/pointage.db

# Sécuriser les permissions
# Mac/Linux:
chmod 600 .env
chmod 600 data/pointage.db
```

## 🔄 Mise à Jour

```bash
# Mettre à jour les dépendances (attention: testez avant!)
npm update

# Mettre à jour une dépendance spécifique
npm install express@latest

# Vérifier les versions installées
npm list --depth=0
```

## 🐳 Docker (Optionnel - Avancé)

Si vous souhaitez containériser l'application:

```bash
# Créer un fichier Dockerfile
# (À créer manuellement - voir documentation Docker)

# Build l'image
docker build -t pointage-byhumens .

# Lancer le conteneur
docker run -p 3000:3000 -v $(pwd)/data:/app/data pointage-byhumens

# Voir les conteneurs actifs
docker ps

# Arrêter le conteneur
docker stop [CONTAINER_ID]
```

## 📱 Accès Mobile

Pour accéder depuis un smartphone sur le même réseau:

```bash
# 1. Trouvez l'IP du serveur (voir section Réseau ci-dessus)
# 2. Sur votre téléphone, ouvrez le navigateur
# 3. Allez sur: http://[IP_DU_SERVEUR]:3000
```

## 🔥 Commandes d'Urgence

```bash
# Arrêter tous les processus Node.js
# Windows:
taskkill /F /IM node.exe

# Mac/Linux:
killall node

# Forcer l'arrêt du serveur sur le port 3000
# Windows:
netstat -ano | findstr :3000
# Note le PID puis:
taskkill /PID [PID] /F

# Mac/Linux:
lsof -ti:3000 | xargs kill -9

# Restaurer le dernier backup d'urgence
node scripts/restore-backup.js 1
```

## 📞 Support

En cas de problème:

1. Consultez les logs du serveur (terminal)
2. Vérifiez le fichier `data/pointage.db` existe
3. Testez avec `curl http://localhost:3000/api/health`
4. Consultez le README.md

---

**💡 Conseil:** Gardez ce fichier à portée de main pour référence rapide !
