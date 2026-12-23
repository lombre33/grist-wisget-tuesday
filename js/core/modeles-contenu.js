// Le contenu des modèles de départ garnis, en français et en anglais : [titre fr, titre en], statut, responsable (un rôle, jamais un prénom), jours depuis aujourd'hui (début ou null, échéance),
// priorité, phase, type. Des données seulement.
export const LIBELLES = {
  fr: {
    colonnes: ['Titre', 'Statut', 'Responsable', 'Début', 'Échéance', 'Priorité', 'Phase', 'Type'],
    ids: ['Titre', 'Statut', 'Responsable', 'Debut', 'Echeance', 'Priorite', 'Phase', 'Type'],
    statuts: ['À faire', 'En cours', 'En revue', 'Terminé', 'Bloqué'], priorites: ['Haute', 'Moyenne', 'Basse'], types: ['Tâche', 'Jalon', 'Décision', 'Risque'],
  },
  en: {
    colonnes: ['Title', 'Status', 'Owner', 'Start', 'Due', 'Priority', 'Phase', 'Type'],
    ids: ['Title', 'Status', 'Owner', 'Start', 'Due', 'Priority', 'Phase', 'Type'],
    statuts: ['To do', 'In progress', 'In review', 'Done', 'Blocked'], priorites: ['High', 'Medium', 'Low'], types: ['Task', 'Milestone', 'Decision', 'Risk'],
  },
};

// Statut : 0 à faire, 1 en cours, 3 terminé. Priorité : 0 haute, 1 moyenne, 2 basse. Type : 0 tâche, 1 jalon, 2 décision, 3 risque.
export const CONTENUS = {
  comites: {
    phases: [['Cadrage', 'Framing'], ['Réalisation', 'Build'], ['Recette', 'Acceptance'], ['Déploiement', 'Rollout']],
    roles: [['Chef de projet', 'Project lead'], ['Équipe technique', 'Tech team'], ['Métier', 'Business team']],
    lignes: [
      [['Cadrer le besoin', 'Frame the need'], 3, 0, -21, -12, 0, 0, 0],
      [['Rédiger la note de cadrage', 'Write the project brief'], 3, 0, -14, -8, 1, 0, 0],
      [['COPIL de lancement', 'Kick-off steering committee'], 3, 0, null, -7, 0, 0, 1],
      [['Valider le périmètre de la première version', 'Approve the first release scope'], 3, 2, null, -7, 0, 0, 2],
      [['Concevoir la solution', 'Design the solution'], 1, 1, -6, 4, 0, 1, 0],
      [['Développer la première version', 'Build the first release'], 1, 1, -2, 30, 0, 1, 0],
      [['Indisponibilité d\'une personne clé', 'A key person becomes unavailable'], 0, 0, null, 10, 1, 1, 3],
      [['COPIL intermédiaire', 'Mid-project steering committee'], 0, 0, null, 14, 1, 1, 1],
      [['Préparer le plan de recette', 'Prepare the acceptance test plan'], 0, 2, 20, 27, 1, 2, 0],
      [['Recette avec les utilisateurs', 'User acceptance testing'], 0, 2, 30, 44, 0, 2, 0],
      [['Décider de la mise en service', 'Go or no-go decision'], 0, 0, null, 45, 0, 2, 2],
      [['Former les équipes', 'Train the teams'], 0, 2, 40, 55, 1, 3, 0],
      [['Mise en service', 'Go live'], 0, 1, null, 58, 0, 3, 1],
      [['COPIL de clôture', 'Closing steering committee'], 0, 0, null, 70, 2, 3, 1],
    ],
  },
  evenement: {
    phases: [['Préparation', 'Preparation'], ['Communication', 'Communication'], ['Jour J', 'Event day'], ['Après', 'After']],
    roles: [['Organisation', 'Organisers'], ['Communication', 'Communications'], ['Logistique', 'Logistics']],
    lignes: [
      [['Fixer la date et le budget', 'Set the date and budget'], 3, 0, -15, -10, 0, 0, 2],
      [['Réserver la salle', 'Book the venue'], 3, 2, -9, -5, 0, 0, 0],
      [['Construire le programme', 'Build the programme'], 1, 0, -4, 6, 0, 0, 0],
      [['Inviter les intervenants', 'Invite the speakers'], 1, 0, -2, 10, 0, 0, 0],
      [['Salle ou intervenant indisponible', 'Venue or speaker unavailable'], 0, 0, null, 8, 1, 0, 3],
      [['Annoncer l\'événement', 'Announce the event'], 0, 1, 8, 10, 1, 1, 0],
      [['Ouverture des inscriptions', 'Registration opens'], 0, 1, null, 12, 0, 1, 1],
      [['Relancer les personnes invitées', 'Send reminders to guests'], 0, 1, 25, 32, 2, 1, 0],
      [['Prévoir le matériel et le traiteur', 'Arrange equipment and catering'], 0, 2, 20, 35, 1, 2, 0],
      [['Jour de l\'événement', 'Event day'], 0, 0, null, 42, 0, 2, 1],
      [['Envoyer les remerciements', 'Send thank-you notes'], 0, 1, 43, 45, 2, 3, 0],
      [['Bilan partagé', 'Shared review'], 0, 0, null, 52, 1, 3, 1],
    ],
  },
  deploiement: {
    phases: [['Cadrage', 'Framing'], ['Expérimentation', 'Pilot'], ['Généralisation', 'Scale-up']],
    roles: [['Chef de projet', 'Project lead'], ['Référents', 'Champions'], ['Support', 'Support']],
    lignes: [
      [['Recenser les besoins des équipes', 'Collect team needs'], 3, 0, -20, -10, 0, 0, 0],
      [['Choisir l\'outil', 'Choose the tool'], 3, 0, null, -8, 0, 0, 2],
      [['Vérifier la sécurité et les données personnelles', 'Check security and personal data'], 1, 2, -7, 3, 0, 0, 0],
      [['Nommer des référents', 'Appoint champions'], 1, 0, -3, 5, 1, 0, 0],
      [['Faible adoption par les équipes', 'Low adoption by the teams'], 0, 0, null, 15, 1, 1, 3],
      [['Lancement de l\'expérimentation', 'Pilot launch'], 0, 0, null, 10, 0, 1, 1],
      [['Accompagner les équipes pilotes', 'Support the pilot teams'], 0, 1, 10, 40, 0, 1, 0],
      [['Recueillir les retours', 'Gather feedback'], 0, 1, 30, 40, 1, 1, 0],
      [['Décider de la généralisation', 'Decide whether to scale up'], 0, 0, null, 45, 0, 1, 2],
      [['Rédiger le guide d\'utilisation', 'Write the user guide'], 0, 2, 35, 50, 2, 2, 0],
      [['Former les agents', 'Train the staff'], 0, 1, 50, 75, 1, 2, 0],
      [['Généralisation', 'General rollout'], 0, 0, null, 80, 0, 2, 1],
    ],
  },
};
