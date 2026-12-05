import { describe, expect, it } from "@jest/globals";

import { type Article, summarizeMyArticles } from "@/articles";
import { type HomeSummary, withoutForbiddenBlocks } from "@/home";

import { droits, type NomDuRole } from "./profils";

type Bloc = keyof HomeSummary;

/** Résumé complet, comme si le serveur envoyait tous les blocs à tout le monde. */
const resumeComplet: HomeSummary = {
  comptes: [{ devise: "USD", devise_label: "Dollar américain", solde: "250.00" }],
  aujourdhui: [],
  semaine: { tournages: [], nb_tournages: 2, nb_publications: 1 },
  production: { a_tourner: 1 } as HomeSummary["production"],
  dernieres_transactions: [],
  articles_a_valider: 3,
  mes_articles: { publies: 4, en_attente: 1, brouillons: 2, lecteurs: 120 },
  prochain_evenement: { slug: "concert" } as HomeSummary["prochain_evenement"],
};

function blocsAffiches(role: NomDuRole) {
  const resume = withoutForbiddenBlocks(resumeComplet, droits(role));
  return (Object.keys(resume) as Bloc[]).filter((bloc) => resume[bloc] !== null).sort();
}

// Blocs de l'accueil par rôle (lamarge/docs/PLAN_ROLES.md, section 1).
const attendu: Record<NomDuRole, Bloc[]> = {
  admin: [
    "articles_a_valider",
    "aujourdhui",
    "comptes",
    "dernieres_transactions",
    "mes_articles",
    "prochain_evenement",
    "production",
    "semaine",
  ],
  production: ["aujourdhui", "prochain_evenement", "production", "semaine"],
  journaliste: ["mes_articles"],
  journaliste_certifie: ["mes_articles"],
  redacteur_en_chef: ["articles_a_valider", "mes_articles"],
};

describe("accueil : blocs masqués selon les droits, même si le serveur les envoie", () => {
  it.each(Object.keys(attendu) as NomDuRole[])("%s", (role) => {
    expect(blocsAffiches(role)).toEqual([...attendu[role]].sort());
  });

  it("la Production ne voit jamais les soldes ni les transactions", () => {
    const resume = withoutForbiddenBlocks(resumeComplet, droits("production"));
    expect(resume.comptes).toBeNull();
    expect(resume.dernieres_transactions).toBeNull();
  });
});

describe("« Mes articles » : chiffres de l'espace journaliste", () => {
  const article = (status: Article["status"], readers_count?: number) =>
    ({ status, readers_count }) as Article;

  it("compte les articles par statut et additionne les lecteurs", () => {
    const resume = summarizeMyArticles([
      article("PB", 100),
      article("PB", 20),
      article("PD"),
      article("DF"),
      article("DF", 0),
    ]);
    expect(resume).toEqual({ publies: 2, en_attente: 1, brouillons: 2, lecteurs: 120 });
  });

  it("aucun article : tout à zéro", () => {
    expect(summarizeMyArticles([])).toEqual({ publies: 0, en_attente: 0, brouillons: 0, lecteurs: 0 });
  });
});
