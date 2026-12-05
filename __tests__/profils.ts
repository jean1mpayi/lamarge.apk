/**
 * Réponses de `GET api/reservations/moi/` pour chaque rôle, telles que le serveur les calcule
 * (lamarge/reservation/roles.py, groupes du site : reservation 0010_roles_production, blog 0009_editorial_groups).
 * Si le serveur change un droit, mettre à jour ce fichier : les tests disent alors ce que l'app affichera.
 */
import { type Droits, parseProfil, type Profil } from "@/droits";

const tout = { voir: true, ajouter: true, modifier: true, supprimer: true };
const lecture = { voir: true, ajouter: false, modifier: false, supprimer: false };
const rien = { voir: false, ajouter: false, modifier: false, supprimer: false };
// Réservations : le serveur ajoute `changer_statut` (vrai pour qui peut modifier, et pour la Production).
const reservationsTout = { ...tout, changer_statut: true };
const reservationsProduction = { ...lecture, changer_statut: true };
const reservationsRien = { ...rien, changer_statut: false };

// Droits du groupe Journaliste : add, change, delete et view_article.
const articlesJournaliste = { voir: true, rediger: true, publier: false, valider: false, supprimer: true };

export const reponsesDuServeur = {
  // Superutilisateur : tous les droits.
  admin: {
    username: "admin",
    nom: "Admin",
    role: "admin",
    role_label: "Administration",
    droits: {
      voir_finances: true,
      reservations: reservationsTout,
      transactions: tout,
      soldes: true,
      articles: { voir: true, rediger: true, publier: true, valider: true, supprimer: true },
      evenements: tout,
    },
  },
  // Groupe Production : view_reservation, changer_statut et view_event, sans voir_finances ni statut staff.
  production: {
    username: "tournage",
    nom: "Équipe tournage",
    role: "production",
    role_label: "Production",
    droits: {
      voir_finances: false,
      reservations: reservationsProduction,
      transactions: rien,
      soldes: false,
      articles: { voir: false, rediger: false, publier: false, valider: false, supprimer: false },
      evenements: lecture,
    },
  },
  journaliste: {
    username: "journaliste",
    nom: "Journaliste",
    role: "journaliste",
    role_label: "Journaliste",
    droits: {
      voir_finances: false,
      reservations: reservationsRien,
      transactions: rien,
      soldes: false,
      articles: articlesJournaliste,
      evenements: rien,
    },
  },
  journaliste_certifie: {
    username: "certifie",
    nom: "Journaliste certifié",
    role: "journaliste_certifie",
    role_label: "Journaliste certifié",
    droits: {
      voir_finances: false,
      reservations: reservationsRien,
      transactions: rien,
      soldes: false,
      articles: { ...articlesJournaliste, publier: true },
      evenements: rien,
    },
  },
  redacteur_en_chef: {
    username: "chef",
    nom: "Rédacteur en chef",
    role: "redacteur_en_chef",
    role_label: "Rédacteur en chef",
    droits: {
      voir_finances: false,
      reservations: reservationsRien,
      transactions: rien,
      soldes: false,
      articles: { ...articlesJournaliste, publier: true, valider: true },
      evenements: rien,
    },
  },
} as const;

export type NomDuRole = keyof typeof reponsesDuServeur;

export const ROLES_TESTES = Object.keys(reponsesDuServeur) as NomDuRole[];

export function profil(role: NomDuRole): Profil {
  const resultat = parseProfil(reponsesDuServeur[role]);
  if (!resultat) throw new Error(`Profil illisible pour le rôle ${role}`);
  return resultat;
}

export function droits(role: NomDuRole): Droits {
  return profil(role).droits;
}
