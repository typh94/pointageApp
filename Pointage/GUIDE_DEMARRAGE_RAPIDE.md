# 🚀 Guide de Démarrage Rapide

## Installation en 3 étapes

### 1️⃣ Installer Node.js

Si vous n'avez pas Node.js installé :

**Windows/Mac :**
- Téléchargez depuis [nodejs.org](https://nodejs.org/)
- Installez la version LTS (recommandée)
- Redémarrez votre terminal

**Vérification :**
```bash
node --version
# Devrait afficher : v16.x.x ou supérieur
```

### 2️⃣ Installer et Initialiser

Ouvrez un terminal dans le dossier `Pointage` et exécutez :

```bash
# Installer les dépendances
npm install

# Initialiser la base de données
npm run init-db
```

**⚠️ IMPORTANT :** Notez bien les mots de passe affichés !

### 3️⃣ Démarrer le Serveur

```bash
npm start
```

C'est tout ! Le serveur est démarré.

## 🌐 Accéder à l'Application

### Sur la machine serveur
Ouvrez votre navigateur et allez sur :
```
http://localhost:3000
```

### Depuis un autre ordinateur du réseau
```
http://[IP_DU_SERVEUR]:3000
```

L'IP du serveur est affichée au démarrage (ex: `http://192.168.1.100:3000`)

## 🔑 Se Connecter

### Premier utilisateur

1. Cliquez sur **"Utilisateur Standard"**
2. Entrez votre nom : `Jean Dupont`
3. Choisissez l'entité : `Byhumens (Holding)`
4. Choisissez le centre de coût : `80520000SG000`
5. Mot de passe : `Byh@92000`
6. Cliquez sur **"Se connecter"**

### Super Administrateur

1. Cliquez sur **"Super Administrateur"**
2. Choisissez l'entité : `Byhumens (Holding)`
3. Mot de passe : `SUPER_Byh@92000!`
4. Cliquez sur **"Se connecter"**

## 📝 Utilisation Basique

### Ajouter des heures

1. Cliquez sur un jour du calendrier
2. Cliquez sur "➕ Ajouter une tâche"
3. Choisissez l'entité, les heures et ajoutez un commentaire
4. Cliquez sur "💾 Enregistrer"

### Exporter en Excel

Cliquez sur "📥 Exporter mon pointage" pour télécharger votre feuille de pointage.

### Mode Admin

En mode Super Admin, cliquez sur "📥 EXPORTER TOUTES LES FEUILLES" pour obtenir un fichier Excel avec tous les utilisateurs.

## 🆘 Problèmes Courants

### "Cannot find module"
```bash
npm install
```

### "Port already in use"
Vérifiez qu'aucun autre serveur n'utilise le port 3000, ou modifiez le port dans `.env`

### Impossible d'accéder depuis un autre PC
- Vérifiez le firewall
- Assurez-vous d'être sur le même réseau local
- Utilisez l'IP affichée au démarrage du serveur

## 📋 Tous les Mots de Passe

| Entité | Utilisateur | Super Admin |
|--------|-------------|-------------|
| Versant Accès Difficile | `VAD@92` | `SUPER_VAD@92!` |
| Amont | `@Mont92` | `SUPER_@Mont92!` |
| Adequat | `94@dequat` | `SUPER_94@dequat!` |
| VersantEvent | `Event@77.com` | `SUPER_Event@77!` |
| M.A.E | `M@e2025.com` | `SUPER_M@e2025!` |
| Byhumens | `Byh@92000` | `SUPER_Byh@92000!` |

## 🔄 Redémarrer le Serveur

1. Dans le terminal, appuyez sur `Ctrl+C` pour arrêter
2. Exécutez à nouveau `npm start`

## 💾 Où sont les Données ?

- **Base de données :** `data/pointage.db`
- **Exports Excel :** `exports/`
- **Backups :** `backups/`

Les backups automatiques sont créés chaque jour à 2h00 du matin.

## ✅ C'est Tout !

Votre système de pointage est maintenant opérationnel pour 5+ utilisateurs simultanés sur votre réseau local.

Pour plus d'informations, consultez le [README.md](README.md) complet.
