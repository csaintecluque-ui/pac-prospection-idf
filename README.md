# Registre

Application personnelle de suivi commercial (comptes, contacts, actions, campagnes, analyse SWOT, plan d'action, devis, analyse, bilan), utilisable partout en France.
L'adresse du dépôt et le nom interne des données (`pac-idf`) restent inchangés : rien à migrer.
Les données restent dans le navigateur (IndexedDB) : faire régulièrement une sauvegarde complète (Exporter / sauvegarder).

## Organisation des fichiers

- `index.html` : la page (structure, en-tête, chargement des fichiers)
- `css/app.css` : la feuille de style
- `js/` : le code, chargé dans l'ordre (les fichiers partagent leurs déclarations, l'ordre compte)
  - `01-socle.js` : référentiels, utilitaires, modèle de données, migration, enregistrement
  - `02-interface.js` : navigation, fenêtres, actions, contacts, comptes
  - `03-agenda-tableau-de-bord.js` : calendrier, tableau de bord, agenda
  - `04-comptes-cibles.js` : liste des comptes, fiche compte, cibles et campagnes, sélection multiple des cibles (cases à cocher : classer sans suite, retirer de la campagne, supprimer, avec annulation), gestion des campagnes (renommer, fusionner, supprimer)
  - `05-pac.js` : plan d'action commercial ; compléments du plan (budget, arbitrages…) sous le tableau, modifiables dans « Paramètres du plan »
  - `06-sauvegarde-doublons.js` : export, sauvegarde, restauration, copie de cibles, doublons
  - `08-excel.js` : export et import Excel
  - `09-historique-outils.js` : historique clients, stockage, actions rapides, comptes rendus, tableau de bord personnalisable, bloc-notes, bilan
  - `10-devis.js` : suivi des devis et imports Word / PDF / Excel ; devis en double (même n°, même client) signalés et fusionnables ; un devis accepté (fiche, prestation réalisée, imports) fait passer un compte Prospect en Client existant, un prescripteur reste prescripteur
  - `11-comptes-calendrier.js` : comptes à compléter, glisser-déposer dans le calendrier
  - `12-groupes.js` : groupes multi-sites (compte tête de groupe, sites rattachés, notes et comptes rendus communs)
  - `13-relances.js` : relances des devis en attente, mail prêt à envoyer
  - `14-quoi-de-neuf.js` : récapitulatif après chaque import Excel des pièces
  - `15-analyse.js` : page Analyse des devis (objectif, N/N-1, prévisionnel, répartitions)
  - `16-preparation-rdv.js` : fiche imprimable de préparation de RDV
  - `17-recherche.js` : recherche globale (Ctrl+K)
  - `19-comptes-rendus.js` : page Comptes rendus (recherche plein texte, filtres, impression de la sélection) et bloc du tableau de bord ; chargé juste avant le démarrage
  - `20-reunions.js` : réunions (Café Commerce, inter-BU, équipe, direction, formation, autre) : compte rendu sans compte obligatoire, affaires évoquées reliées aux fiches des clients cités ; réunions planifiées dans l'agenda (calendrier, À faire, glisser-déposer), compte rendu une fois tenues, lien vers un point d'agenda (action) ; intégrées à la page Comptes rendus, à la recherche globale et à la fiche compte
  - `21-fichiers.js` : fichiers reliés (réunions, comptes rendus et actions, fiches compte, cibles) : un lien vers le fichier du PC, rien n'est copié ; l'accès reste dans le navigateur, le nom et la taille suivent la sauvegarde. Chrome ou Edge, en pleine page
  - `22-selection-contacts.js` : sélection de contacts (typologie, sous-typologie, famille, type, département, agence, fonction) et copie des adresses pour un envoi depuis la messagerie
  - `23-comptes-contacts.js` : import « Comptes et contacts » (Comptes › Importer) : une base de contacts sans cible ni campagne ; comptes créés ou complétés (champs vides seulement), tous les contacts ajoutés sans doublon, annulation tant que le panneau reste ouvert
  - `24-swot.js` : analyses SWOT (forces, faiblesses, opportunités, menaces) sur l'entreprise (nom saisi), un compte (bouton SWOT de la fiche), un secteur ou une campagne, lignes à glisser d'un quadrant à l'autre, importance, stratégies croisées (S×O, W×O, S×T, W×T) envoyées dans le PAC, duplication pour la période suivante, impression, recherche globale ; analyse jointe à un plan du PAC (choisie dans la page du plan, sinon celle dont des axes sont dans le plan) : imprimée en première page du PAC et exportée dans un onglet « SWOT » après celui du plan
  - `25-swot-import.js` : import d'une analyse SWOT (Excel, Word, PowerPoint, PDF, .txt, .csv ou texte collé) : lignes classées d'après les titres Forces, Faiblesses, Opportunités, Menaces et les stratégies (et leur position sur la page), matrice TOWS reconnue (cases du croisement classées dans leur stratégie), aperçu corrigible (lignes non classées classables d'un coup), import dans une nouvelle analyse ou dans l'analyse affichée ; import des stratégies seules (bouton « Importer » du panneau Stratégies) : axes Offensive, Réorientation, Défensive, Repli ajoutés à l'analyse affichée, sans doublon
  - `26-pac-import.js` : import d'un PAC Excel (format PAC France ou export Registre retouché dans Excel) : priorité « P1 · » de l'élément, colonnes Attendus / Obtenus, cellules fusionnées, chiffres calculés de la colonne Obtenus ignorés (objectifs chiffrés, campagnes et secteurs reliés repris) ; le tableau s'arrête à la première ligne vide, la suite devient les compléments du plan ; mise à jour d'un plan (lignes reconnues par leur élément, liens et objectifs conservés), ajout à la suite ou nouveau plan ; annulation tant que le panneau reste ouvert
  - `27-prescripteurs.js` : prescripteurs : « Recommandé par » sur le compte, « Prescrit par » sur le devis (sinon celui qui a recommandé le compte) ; CA apporté direct et indirect sur toute la chaîne de recommandations (un compte déjà vu n'est jamais recompté, boucles comprises) ; panneau « Recommandations » de la fiche compte, tableau « Prescripteurs » de l'Analyse des devis, chiffres de la prescription sur les lignes « Prescripteurs » du PAC, vue « Apportés par un prescripteur » des comptes
  - `28-tournees.js` : page « Tournées de visites » : comptes localisés par la Géoplateforme de l'IGN (base adresse nationale ; seuls adresse, code postal et ville sont envoyés), tournée composée à partir des RDV d'une journée, des cibles d'une campagne ou des comptes autour d'un compte ; ordre au plus court (plus proche voisin puis 2-opt), RDV à heure fixe respectés, distances (vol d'oiseau × 1,3) et horaires estimés, itinéraire Google Maps, visites ajoutées à l'agenda ; bouton « Autour » de la fiche compte
  - `29-doublons-siret.js` : qualité des comptes (Comptes › Qualité des comptes) : SIRET contrôlés (clé de Luhn du SIREN et du SIRET, règle propre à La Poste), comptes en double malgré les variantes d'écriture (formes juridiques, accents, ponctuation, « Ville de » / « Mairie de »), fusion ou « Pas un doublon » ; contrôle à l'enregistrement d'un compte (« Enregistrer quand même »)
  - `30-alertes-marge.js` : contrôles des devis (Suivi des devis › Contrôles et coûts) : règles d'alerte modifiables sur les prestations associées (prélèvements chiffrés, PEMD…), vue « À vérifier », alerte ignorable devis par devis ; coûts d'analyses saisis par prestation (dans le navigateur et les sauvegardes, jamais dans le dépôt), marge « après analyses » du devis et de l'année
  - `31-theme.js` : thème automatique, clair ou sombre (bouton en bas du menu), mémorisé dans le navigateur
  - `32-export-powerbi.js` : export pour Power BI (Exporter / sauvegarder › Power BI) : un classeur `Registre_PowerBI.xlsx` en tableaux Excel nommés (`tComptes`, `tDevis`, `tLignes`, `tApports`, `tActions`, `tCibles`, `tPAC`, `tObjectifs`, `tExport`) reliés par leurs identifiants, sans contacts, notes ni comptes rendus ; dans Chrome ou Edge, l'emplacement est choisi une fois (dossier OneDrive ou SharePoint conseillé) et les exports suivants réécrivent le même fichier, que Power BI relit à chaque actualisation ; depuis Notion, un onglet dédié enregistre le fichier sans rien garder des données
  - `33-pricing-focus.js` : fiche compte, devis détaillés ligne par ligne (filtre Acceptés / Réalisés / Tous, sites du groupe) et pricing médian des prestations en cascade (compte → groupe → même typologie et famille → même famille → base globale, marchés publics isolés des clients privés), calculé séparément pour les prestations au forfait seul et au forfait + prélèvements, période de 24 ou 36 mois ou toute la base, revalorisation, alerte quand le PU passe sous le coût d'analyse × seuil ; dans la fenêtre devis, médiane proposée sous chaque ligne avec bouton Appliquer (le devis en cours n'entre pas dans le calcul)
  - `36-lightning.js` : affichage façon Lightning (barre du haut, onglets, action rapide) et composants du tableau de bord (performance des devis, assistant, événements du jour, devis clés, devis gagnés par famille) ; styles dans `css/lightning.css`
  - `40-crm.js` : V4, structure façon Salesforce : onglets d'objets (Accueil, Comptes, Contacts, Opportunités, Activités, Campagnes, Rapports, Tableaux de bord, Prévisions), vues de liste (tableau ou Kanban, sélecteur de vue, tri), fiches d'enregistrement (en-tête, chemin des étapes, éléments associés, détails, activité) ; une opportunité est un devis, un membre de campagne est une cible ; PAC, SWOT et Tournées retirés de l'interface, leurs données restent dans les sauvegardes
  - `41-rapports.js` : rapports (objet, filtres, regroupement, mesure, graphique), rapports standard, tableaux de bord composés de rapports, prévisions (objectif, gagné, pipeline, pondéré) ; synthèse des opportunités (émis, gagnés, perdus, en attente, en nombre et en montant) ; taux net (gagnés ÷ gagnés + perdus) et taux global (en attente compris), en nombre et en montant, avec le taux net des devis seuls à part ; les devis sans réponse depuis plus de N jours (réglable, 60 par défaut) sont comptés perdus
  - `18-demarrage.js` : événements et démarrage (toujours en dernier)

## Nouvelle version

Changer le numéro `VERSION` dans `js/01-socle.js`, la mention de version dans `index.html`
et le paramètre `?v=` de chaque fichier dans `index.html` (force le rechargement par le navigateur).
